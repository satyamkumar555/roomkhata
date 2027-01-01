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
export async function joinRemoteRoom(
  invite: RoomInvite,
  member: RoomMember
): Promise<{ room: Room | null; error?: string }> {
  const { db, auth } = getDbOrThrow();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { room: null, error: 'Authentication not ready yet. Please try again.' };
  }

  // Always use the live Firebase Auth UID so security rules never see a stale ID
  const uid = currentUser.uid;
  const safeMember: RoomMember = {
    ...member,
    id: `${invite.roomId}_${uid}`,
    userId: uid,
    createdBy: uid,
  };

  const roomRef = doc(db, 'rooms', invite.roomId);
  const ts = nowIso();

  // STEP 1: Join atomically via arrayUnion (NO prior getDoc needed)
  try {
    await updateDoc(roomRef, {
      memberIds: arrayUnion(uid),
      _joinCode: invite.inviteCode,
      updatedAt: ts,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to join room.';
    return { room: null, error: `Join room failed: ${msg}` };
  }

  // STEP 2: Caller is now in `memberIds` -> safely read room & create member profile
  let roomData: Room;
  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) {
      return { room: null, error: 'Room no longer exists.' };
    }
    roomData = roomSnap.data() as Room;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load room.';
    return { room: null, error: `Load room failed: ${msg}` };
  }

  try {
    await setDoc(
      doc(db, 'roomMembers', safeMember.id),
      stripUndefined(safeMember as unknown as Record<string, unknown>),
      { merge: true }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to save member.';
    return { room: null, error: `Member profile failed: ${msg}` };
  }

  // STEP 3: Update invite preview metadata (best-effort)
  try {
    const updatedNames = Array.from(new Set([...(invite.memberNames ?? []), safeMember.displayName]));
    await updateDoc(doc(db, 'roomInvites', invite.inviteCode), {
      memberNames: updatedNames,
      memberCount: roomData.memberIds?.length ?? updatedNames.length,
      updatedAt: ts,
    });
  } catch {
    // Non-critical preview update
  }

  return { room: roomData };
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
