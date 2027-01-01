import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  onSnapshot,
  arrayUnion,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseServices } from './firebase';
import {
  BaseRecord,
  Category,
  CollectionName,
  CustomPeriod,
  Expense,
  ExpenseSplit,
  JoinRequest,
  Room,
  RoomInvite,
  RoomMember,
  Settlement,
  UserProfile,
} from '../types';
import { nowIso } from '../utils/date';

/**
 * Strip `undefined` fields because Firestore rejects undefined values.
 */
export function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      cleaned[k] = stripUndefined(v as Record<string, unknown>);
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

function getDbOrThrow() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return services;
}

export async function upsertDoc(
  colName: CollectionName,
  docId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const { db } = getDbOrThrow();
  await setDoc(doc(db, colName, docId), stripUndefined(payload), { merge: true });
}

export async function removeDoc(colName: CollectionName, docId: string): Promise<void> {
  const { db } = getDbOrThrow();
  await deleteDoc(doc(db, colName, docId));
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const { db } = getDbOrThrow();
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

/**
 * Create a room in strict order so Firestore security rules always pass:
 * 1. `rooms/{roomId}` (makes caller owner + member)
 * 2. `roomMembers/{roomId}_{uid}`
 * 3. `roomInvites/{inviteCode}`
 */
export async function createRoomInFirestore(
  room: Room,
  ownerMember: RoomMember,
  invite: RoomInvite
): Promise<void> {
  const { db } = getDbOrThrow();
  await setDoc(doc(db, 'rooms', room.id), stripUndefined(room as unknown as Record<string, unknown>));
  await setDoc(
    doc(db, 'roomMembers', ownerMember.id),
    stripUndefined(ownerMember as unknown as Record<string, unknown>)
  );
  await setDoc(
    doc(db, 'roomInvites', invite.inviteCode),
    stripUndefined(invite as unknown as Record<string, unknown>)
  );
}

/**
 * Delete a room and all child documents in reverse dependency order so
 * `isRoomMember(roomId)` / `isRoomOwner(roomId)` passes for every single delete.
 */
export async function deleteRoomInFirestore(room: Room): Promise<void> {
  const { db } = getDbOrThrow();
  const childCollections: CollectionName[] = [
    'expenseSplits',
    'expenses',
    'settlements',
    'categories',
    'customPeriods',
    'joinRequests',
    'roomMembers',
  ];

  for (const colName of childCollections) {
    if (colName === 'expenses') {
      // Query shared expenses + caller's own personal expenses to satisfy private expense rules
      const uid = getDbOrThrow().auth.currentUser?.uid;
      const queries = [
        query(collection(db, 'expenses'), where('roomId', '==', room.id), where('isShared', '==', true)),
        ...(uid
          ? [
              query(
                collection(db, 'expenses'),
                where('roomId', '==', room.id),
                where('isShared', '==', false),
                where('createdBy', '==', uid)
              ),
            ]
          : []),
      ];
      for (const q of queries) {
        const snap = await getDocs(q);
        if (snap.empty) continue;
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = writeBatch(db);
          docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      continue;
    }

    const q = query(collection(db, colName), where('roomId', '==', room.id));
    const snap = await getDocs(q);
    if (snap.empty) continue;
    const docs = snap.docs;
    // Firestore batch limit is 500
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  try {
    await deleteDoc(doc(db, 'roomInvites', room.inviteCode));
  } catch {
    // Invite may already be regenerated/deleted
  }

  await deleteDoc(doc(db, 'rooms', room.id));
}

export async function saveExpenseWithSplits(
  expense: Expense,
  newSplits: ExpenseSplit[],
  previousSplitIds: string[]
): Promise<void> {
  const { db } = getDbOrThrow();
  const batch = writeBatch(db);

  batch.set(
    doc(db, 'expenses', expense.id),
    stripUndefined(expense as unknown as Record<string, unknown>),
    { merge: true }
  );

  const newSplitIdSet = new Set(newSplits.map((s) => s.id));
  for (const oldId of previousSplitIds) {
    if (!newSplitIdSet.has(oldId)) {
      batch.delete(doc(db, 'expenseSplits', oldId));
    }
  }

  for (const sp of newSplits) {
    batch.set(
      doc(db, 'expenseSplits', sp.id),
      stripUndefined(sp as unknown as Record<string, unknown>),
      { merge: true }
    );
  }

  await batch.commit();
}

export async function deleteExpenseWithSplits(
  expenseId: string,
  splitIds: string[]
): Promise<void> {
  const { db } = getDbOrThrow();
  const batch = writeBatch(db);
  for (const spId of splitIds) {
    batch.delete(doc(db, 'expenseSplits', spId));
  }
  batch.delete(doc(db, 'expenses', expenseId));
  await batch.commit();
}

export async function lookupRemoteInvite(inviteCode: string): Promise<RoomInvite | null> {
  const { db, auth } = getDbOrThrow();
  if (!auth.currentUser) throw new Error('Signing in… please wait a moment and try again.');

  const ref = doc(db, 'roomInvites', inviteCode.trim());
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data() as RoomInvite;
  if (!data.active) return null;
  return data;
}

/**
 * Join a shared room from ANY phone without reading the room document before joining!
 * Step 1: Atomic `arrayUnion` self-join on `rooms/{roomId}` with `_joinCode` verification.
 * Step 2: Now caller is a member -> read room doc, create `roomMembers` doc, update `roomInvites`.
 */
/**
 * Submit a pending Join Request to a room's host/owner.
 * Nobody can enter a room until the host approves!
 */
export async function submitJoinRequest(
  invite: RoomInvite,
  profile: { displayName: string; photoURL?: string; avatarColor: string }
): Promise<{ request: JoinRequest | null; error?: string }> {
  const { db, auth } = getDbOrThrow();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { request: null, error: 'Authentication not ready yet. Please try again.' };
  }

  const uid = currentUser.uid;
  const reqId = `${invite.roomId}_${uid}`;
  const ts = nowIso();

  const request: JoinRequest = {
    id: reqId,
    roomId: invite.roomId,
    roomName: invite.roomName,
    inviteCode: invite.inviteCode,
    requesterUid: uid,
    displayName: profile.displayName.trim() || 'Member',
    photoURL: profile.photoURL,
    avatarColor: profile.avatarColor,
    status: 'pending',
    createdAt: ts,
    updatedAt: ts,
    createdBy: uid,
  };

  try {
    await setDoc(
      doc(db, 'joinRequests', reqId),
      stripUndefined(request as unknown as Record<string, unknown>),
      { merge: true }
    );
    return { request };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to send join request.';
    return { request: null, error: msg };
  }
}

export async function cancelJoinRequestInFirestore(requestId: string): Promise<void> {
  const { db } = getDbOrThrow();
  await deleteDoc(doc(db, 'joinRequests', requestId));
}

/**
 * Host approves a pending join request:
 * 1. Adds requesterUid to `rooms/{roomId}.memberIds` (host-only permission!)
 * 2. Creates `roomMembers/{roomId}_{requesterUid}`
 * 3. Marks `joinRequests/{req.id}` as `'approved'`
 * 4. Updates `roomInvites/{inviteCode}` preview count & names
 */
export async function approveJoinRequestInFirestore(
  req: JoinRequest,
  room: Room,
  currentMembers: RoomMember[]
): Promise<void> {
  const { db, auth } = getDbOrThrow();
  const hostUid = auth.currentUser?.uid;
  if (!hostUid || room.ownerId !== hostUid) {
    throw new Error('Only the room host can approve join requests.');
  }

  const ts = nowIso();
  const roomRef = doc(db, 'rooms', room.id);

  await updateDoc(roomRef, {
    memberIds: arrayUnion(req.requesterUid),
    updatedAt: ts,
  });

  const newMember: RoomMember = {
    id: `${room.id}_${req.requesterUid}`,
    roomId: room.id,
    userId: req.requesterUid,
    displayName: req.displayName,
    photoURL: req.photoURL,
    avatarColor: req.avatarColor,
    role: 'member',
    joinedAt: ts,
    active: true,
    isManaged: false,
    createdAt: ts,
    updatedAt: ts,
    createdBy: hostUid,
  };

  await setDoc(
    doc(db, 'roomMembers', newMember.id),
    stripUndefined(newMember as unknown as Record<string, unknown>),
    { merge: true }
  );

  await updateDoc(doc(db, 'joinRequests', req.id), {
    status: 'approved',
    updatedAt: ts,
  });

  // Update invite preview metadata (best-effort)
  try {
    const activeNames = Array.from(
      new Set([
        ...currentMembers.filter((m) => m.active).map((m) => m.displayName),
        req.displayName,
      ])
    );
    await updateDoc(doc(db, 'roomInvites', room.inviteCode), {
      memberNames: activeNames,
      memberCount: Math.max(activeNames.length, room.memberIds.length + 1),
      updatedAt: ts,
    });
  } catch {
    // Non-critical preview update
  }
}

export async function rejectJoinRequestInFirestore(requestId: string): Promise<void> {
  const { db } = getDbOrThrow();
  await updateDoc(doc(db, 'joinRequests', requestId), {
    status: 'rejected',
    updatedAt: nowIso(),
  });
}

export function subscribeToRoomJoinRequests(
  roomId: string,
  onChange: (requests: JoinRequest[]) => void
): Unsubscribe {
  const { db } = getDbOrThrow();
  const q = query(
    collection(db, 'joinRequests'),
    where('roomId', '==', roomId),
    where('status', '==', 'pending')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as JoinRequest)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(items);
    },
    () => {
      onChange([]);
    }
  );
}

export function subscribeToMyJoinRequests(
  userId: string,
  onChange: (requests: JoinRequest[]) => void
): Unsubscribe {
  const { db } = getDbOrThrow();
  const q = query(
    collection(db, 'joinRequests'),
    where('requesterUid', '==', userId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => d.data() as JoinRequest)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onChange(items);
    },
    () => {
      onChange([]);
    }
  );
}

export interface RoomRealtimeCallbacks {
  onRoomsChanged: (rooms: Room[]) => void;
  onRoomDataChanged: (payload: {
    roomId: string;
    members?: RoomMember[];
    expenses?: Expense[];
    splits?: ExpenseSplit[];
    settlements?: Settlement[];
    categories?: Category[];
    customPeriods?: CustomPeriod[];
  }) => void;
  onSynced: (iso: string) => void;
  onError: (message: string) => void;
}

export function subscribeToUserRooms(
  userId: string,
  callbacks: Pick<RoomRealtimeCallbacks, 'onRoomsChanged' | 'onSynced' | 'onError'>
): Unsubscribe {
  const { db } = getDbOrThrow();
  const q = query(collection(db, 'rooms'), where('memberIds', 'array-contains', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const rooms = snapshot.docs
        .map((d) => d.data() as Room)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      callbacks.onRoomsChanged(rooms);
      callbacks.onSynced(nowIso());
    },
    (err) => {
      callbacks.onError(err.message);
    }
  );
}

export function subscribeToActiveRoom(
  roomId: string,
  userId: string,
  callbacks: RoomRealtimeCallbacks
): () => void {
  const { db } = getDbOrThrow();
  const unsubs: Unsubscribe[] = [];

  // Expenses are split into TWO private-safe real-time queries:
  // 1. Shared expenses (visible to all room members)
  // 2. Caller's personal expenses ONLY (never downloads anyone else's personal spending!)
  let sharedExpenses: Expense[] = [];
  let myPersonalExpenses: Expense[] = [];

  const emitMergedExpenses = () => {
    const byId = new Map<string, Expense>();
    sharedExpenses.forEach((e) => byId.set(e.id, e));
    myPersonalExpenses.forEach((e) => byId.set(e.id, e));
    callbacks.onRoomDataChanged({
      roomId,
      expenses: Array.from(byId.values()),
    });
    callbacks.onSynced(nowIso());
  };

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'expenses'),
        where('roomId', '==', roomId),
        where('isShared', '==', true)
      ),
      (snapshot) => {
        sharedExpenses = snapshot.docs.map((d) => d.data() as Expense);
        emitMergedExpenses();
      },
      (err) => callbacks.onError(err.message)
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'expenses'),
        where('roomId', '==', roomId),
        where('isShared', '==', false),
        where('createdBy', '==', userId)
      ),
      (snapshot) => {
        myPersonalExpenses = snapshot.docs.map((d) => d.data() as Expense);
        emitMergedExpenses();
      },
      (err) => callbacks.onError(err.message)
    )
  );

  const attach = <T extends BaseRecord>(
    colName:
      | 'roomMembers'
      | 'expenseSplits'
      | 'settlements'
      | 'categories'
      | 'customPeriods',
    field: 'members' | 'splits' | 'settlements' | 'categories' | 'customPeriods'
  ) => {
    const q = query(collection(db, colName), where('roomId', '==', roomId));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as T);
        callbacks.onRoomDataChanged({
          roomId,
          [field]: items,
        });
        callbacks.onSynced(nowIso());
      },
      (err) => {
        callbacks.onError(err.message);
      }
    );
    unsubs.push(unsub);
  };

  attach<RoomMember>('roomMembers', 'members');
  attach<ExpenseSplit>('expenseSplits', 'splits');
  attach<Settlement>('settlements', 'settlements');
  attach<Category>('categories', 'categories');
  attach<CustomPeriod>('customPeriods', 'customPeriods');

  return () => {
    unsubs.forEach((u) => u());
  };
}
