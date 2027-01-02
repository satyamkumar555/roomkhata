import { create } from 'zustand';
import {
  Category,
  CurrencyCode,
  CustomPeriod,
  Expense,
  ExpenseEditLog,
  ExpenseSplit,
  JoinRequest,
  NavTab,
  PeriodFilter,
  Room,
  RoomInvite,
  RoomMember,
  Settlement,
  SettlementStatus,
  SplitType,
  SyncState,
  ThemeMode,
  UserProfile,
} from '../types';
import { DEFAULT_CATEGORIES } from '../constants';
import {
  ensureFirebaseAuth,
  isFirebaseConfigured,
  signInWithEmailAccount,
  upgradeAccountWithEmail,
} from '../services/firebase';
import {
  approveJoinRequestInFirestore,
  cancelJoinRequestInFirestore,
  createRoomInFirestore,
  deleteExpenseWithSplits,
  deleteRoomInFirestore,
  fetchUserProfile,
  lookupRemoteInvite,
  rejectJoinRequestInFirestore,
  removeDoc,
  saveExpenseWithSplits,
  submitJoinRequest,
  subscribeToActiveRoom,
  subscribeToMyJoinRequests,
  subscribeToRoomJoinRequests,
  subscribeToUserRooms,
  upsertDoc,
} from '../services/syncEngine';
import {
  currentMonthKey,
  formatMonthLabel,
  getMonthKey,
  nowIso,
  todayDateString,
} from '../utils/date';
import { generateId, generateInviteCode, pickAvatarColor } from '../utils/id';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface SaveExpenseInput {
  id?: string;
  title: string;
  amountPaise: number;
  paidBy: string;
  date: string;
  categoryId: string;
  categoryName: string;
  description?: string;
  isShared: boolean;
  splitType: SplitType;
  participantIds: string[];
  sharesPaise: Record<string, number>;
  percentages?: Record<string, number>;
  clientRequestId?: string;
}

interface AppState {
  initialized: boolean;
  initializing: boolean;
  initError: string | null;
  activeTab: NavTab;
  theme: ThemeMode;
  toasts: ToastItem[];

  isOnline: boolean;
  isCloudConfigured: boolean;
  syncState: SyncState;
  lastSyncedAt: string | null;
  pendingCount: number;
  syncError: string | null;

  user: UserProfile | null;

  rooms: Room[];
  activeRoomId: string | null;
  periodFilter: PeriodFilter;

  members: RoomMember[];
  expenses: Expense[];
  splits: ExpenseSplit[];
  settlements: Settlement[];
  customCategories: Category[];
  customPeriods: CustomPeriod[];
  pendingJoinRequests: JoinRequest[]; // incoming requests (host only)
  myJoinRequests: JoinRequest[]; // outgoing requests sent by current user

  expenseModalOpen: boolean;
  editingExpenseId: string | null;
  roomModalMode: 'create' | 'join' | null;

  initialize: () => Promise<void>;
  setActiveTab: (tab: NavTab) => void;
  setTheme: (theme: ThemeMode) => Promise<void>;
  addToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  openExpenseModal: (expenseId?: string | null) => void;
  closeExpenseModal: () => void;
  openRoomModal: (mode: 'create' | 'join' | null) => void;

  setPeriodFilter: (filter: PeriodFilter) => void;
  selectRoom: (roomId: string) => Promise<void>;

  updateUserProfile: (
    patch: Partial<Pick<UserProfile, 'displayName' | 'photoURL' | 'defaultCurrency' | 'notifications'>>
  ) => Promise<void>;
  linkEmailAccount: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;

  createRoom: (input: { name: string; description?: string; currency: CurrencyCode }) => Promise<Room | null>;
  updateRoom: (roomId: string, patch: Partial<Pick<Room, 'name' | 'description' | 'currency'>>) => Promise<void>;
  regenerateInviteCode: (roomId: string) => Promise<string | null>;
  previewRoomByCode: (code: string) => Promise<{ invite: RoomInvite | null; error?: string }>;
  joinRoomByCode: (invite: RoomInvite, displayName?: string) => Promise<{ ok: boolean; error?: string; request?: JoinRequest }>;
  cancelJoinRequest: (requestId: string) => Promise<void>;
  approveJoinRequest: (req: JoinRequest) => Promise<void>;
  rejectJoinRequest: (requestId: string) => Promise<void>;
  leaveRoom: (roomId: string) => Promise<void>;
  deleteRoom: (roomId: string) => Promise<void>;

  addManagedMember: (input: { displayName: string; photoURL?: string }) => Promise<RoomMember | null>;
  updateMemberProfile: (
    memberId: string,
    patch: Partial<Pick<RoomMember, 'displayName' | 'photoURL'>>
  ) => Promise<void>;
  removeMember: (memberRecordId: string, memberUserId: string) => Promise<void>;

  saveExpense: (input: SaveExpenseInput) => Promise<{ ok: boolean; error?: string }>;
  deleteExpense: (expenseId: string) => Promise<void>;

  addCustomCategory: (name: string, color: string) => Promise<Category | null>;
  deleteCustomCategory: (categoryId: string) => Promise<void>;
  addCustomPeriod: (input: {
    name: string;
    startDate: string;
    endDate: string;
    description?: string;
  }) => Promise<CustomPeriod | null>;
  deleteCustomPeriod: (periodId: string) => Promise<void>;

  recordSettlement: (input: {
    fromMemberId: string;
    toMemberId: string;
    amountPaise: number;
    paymentDate: string;
    note?: string;
    status?: SettlementStatus;
    periodKey?: string;
  }) => Promise<Settlement | null>;
  updateSettlementStatus: (settlementId: string, status: SettlementStatus, note?: string) => Promise<void>;
  deleteSettlement: (settlementId: string) => Promise<void>;
  triggerManualSync: () => Promise<void>;
}

let unsubRooms: (() => void) | null = null;
let unsubActiveRoom: (() => void) | null = null;
let unsubJoinRequests: (() => void) | null = null;
let unsubMyJoinRequests: (() => void) | null = null;
let networkListenersAttached = false;

const PREF_THEME_KEY = 'rk_theme';
const PREF_ROOM_KEY = 'rk_active_room';

function readPref(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writePref(key: string, value: string) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // ignore storage quota errors
  }
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', shouldDark);
}

function defaultPeriodFilter(): PeriodFilter {
  const mk = currentMonthKey();
  return { type: 'month', monthKey: mk, label: formatMonthLabel(mk) };
}

export function getAllCategoriesForRoom(customCategories: Category[]): Category[] {
  return [...DEFAULT_CATEGORIES, ...customCategories];
}

export const useAppStore = create<AppState>((set, get) => {
  const detachActiveRoomListener = () => {
    if (unsubActiveRoom) {
      unsubActiveRoom();
      unsubActiveRoom = null;
    }
    if (unsubJoinRequests) {
      unsubJoinRequests();
      unsubJoinRequests = null;
    }
  };

  const attachActiveRoom = (roomId: string | null) => {
    detachActiveRoomListener();
    const uid = get().user?.uid;
    if (!roomId || !uid || !isFirebaseConfigured) {
      set({ pendingJoinRequests: [] });
      return;
    }

    const room = get().rooms.find((r) => r.id === roomId);
    if (room && room.ownerId === uid) {
      unsubJoinRequests = subscribeToRoomJoinRequests(roomId, (pendingJoinRequests) => {
        set({ pendingJoinRequests });
      });
    } else {
      set({ pendingJoinRequests: [] });
    }

    unsubActiveRoom = subscribeToActiveRoom(roomId, uid, {
      onRoomsChanged: () => {},
      onRoomDataChanged: (payload) => {
        if (get().activeRoomId !== payload.roomId) return;
        set((s) => ({
          members: payload.members ?? s.members,
          expenses: payload.expenses
            ? [...payload.expenses].sort((a, b) => {
                const dc = b.date.localeCompare(a.date);
                return dc !== 0 ? dc : b.createdAt.localeCompare(a.createdAt);
              })
            : s.expenses,
          splits: payload.splits ?? s.splits,
          settlements: payload.settlements
            ? [...payload.settlements].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
            : s.settlements,
          customCategories: payload.categories ?? s.customCategories,
          customPeriods: payload.customPeriods ?? s.customPeriods,
        }));
      },
      onSynced: (ts) =>
        set({ lastSyncedAt: ts, syncState: navigator.onLine ? 'synced' : 'offline', syncError: null }),
      onError: (msg) => set({ syncError: msg, syncState: 'error' }),
    });
  };

  const attachRoomsListener = (userId: string) => {
    if (unsubRooms) {
      unsubRooms();
      unsubRooms = null;
    }
    if (unsubMyJoinRequests) {
      unsubMyJoinRequests();
      unsubMyJoinRequests = null;
    }
    unsubMyJoinRequests = subscribeToMyJoinRequests(userId, (myJoinRequests) => {
      const prev = get().myJoinRequests;
      // Notify & auto-open when a pending request gets approved by the host!
      for (const req of myJoinRequests) {
        const old = prev.find((p) => p.id === req.id);
        if (old && old.status === 'pending' && req.status === 'approved') {
          get().addToast(`Approved! Joined "${req.roomName}"`, 'success');
          writePref(PREF_ROOM_KEY, req.roomId);
          set({ roomModalMode: null, activeTab: 'home' });
        } else if (old && old.status === 'pending' && req.status === 'rejected') {
          get().addToast(`Join request declined for "${req.roomName}"`, 'error');
        }
      }
      set({ myJoinRequests });
    });
    unsubRooms = subscribeToUserRooms(userId, {
      onRoomsChanged: (rooms) => {
        const currentActive = get().activeRoomId;
        const savedRoom = readPref(PREF_ROOM_KEY);
        let nextActive = currentActive;

        if (!nextActive || !rooms.some((r) => r.id === nextActive)) {
          nextActive = rooms.find((r) => r.id === savedRoom)?.id ?? rooms[0]?.id ?? null;
        }

        set({ rooms, activeRoomId: nextActive });
        if (nextActive) {
          writePref(PREF_ROOM_KEY, nextActive);
          if (nextActive !== currentActive || !unsubActiveRoom) {
            attachActiveRoom(nextActive);
          }
        } else {
          detachActiveRoomListener();
          set({
            members: [],
            expenses: [],
            splits: [],
            settlements: [],
            customCategories: [],
            customPeriods: [],
          });
        }
      },
      onSynced: (ts) =>
        set({ lastSyncedAt: ts, syncState: navigator.onLine ? 'synced' : 'offline', syncError: null }),
      onError: (msg) => set({ syncError: msg, syncState: 'error' }),
    });
  };

  const updateInvitePreview = async (room: Room, membersList: RoomMember[]) => {
    const activeMembers = membersList.filter((m) => m.active);
    const invite: RoomInvite = {
      id: room.inviteCode,
      inviteCode: room.inviteCode,
      roomId: room.id,
      roomName: room.name,
      roomDescription: room.description,
      currency: room.currency,
      memberCount: activeMembers.length,
      memberNames: activeMembers.map((m) => m.displayName),
      active: true,
      createdAt: room.createdAt,
      updatedAt: nowIso(),
      createdBy: room.ownerId,
    };
    await upsertDoc('roomInvites', room.inviteCode, invite as unknown as Record<string, unknown>);
  };

  return {
    initialized: false,
    initializing: false,
    initError: null,
    activeTab: 'home',
    theme: 'system',
    toasts: [],

    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isCloudConfigured: isFirebaseConfigured,
    syncState: isFirebaseConfigured ? 'syncing' : 'error',
    lastSyncedAt: null,
    pendingCount: 0,
    syncError: null,

    user: null,
    rooms: [],
    activeRoomId: null,
    periodFilter: defaultPeriodFilter(),

    members: [],
    expenses: [],
    splits: [],
    settlements: [],
    customCategories: [],
    customPeriods: [],
    pendingJoinRequests: [],
    myJoinRequests: [],

    expenseModalOpen: false,
    editingExpenseId: null,
    roomModalMode: null,

    initialize: async () => {
      if (get().initializing || get().initialized) return;
      set({ initializing: true, initError: null });

      try {
        if (!networkListenersAttached && typeof window !== 'undefined') {
          networkListenersAttached = true;
          window.addEventListener('online', () => {
            set({ isOnline: true, syncState: 'synced' });
          });
          window.addEventListener('offline', () => {
            set({ isOnline: false, syncState: 'offline' });
          });
        }

        const storedTheme = (readPref(PREF_THEME_KEY) as ThemeMode | null) ?? 'system';
        applyThemeToDom(storedTheme);

        if (!isFirebaseConfigured) {
          set({
            initialized: true,
            initializing: false,
            theme: storedTheme,
            syncState: 'error',
            initError: 'Firebase configuration missing.',
          });
          return;
        }

        const fbUser = await ensureFirebaseAuth();
        if (!fbUser) {
          set({
            initialized: true,
            initializing: false,
            theme: storedTheme,
            syncState: 'offline',
            initError: 'Unable to authenticate with Firebase.',
          });
          return;
        }

        let user: UserProfile | null = null;
        try {
          user = await fetchUserProfile(fbUser.uid);
        } catch {
          user = null;
        }

        if (!user) {
          const ts = nowIso();
          user = {
            id: fbUser.uid,
            uid: fbUser.uid,
            displayName: fbUser.displayName || 'You',
            email: fbUser.email ?? undefined,
            photoURL: fbUser.photoURL ?? undefined,
            avatarColor: pickAvatarColor(fbUser.uid),
            isAnonymous: fbUser.isAnonymous,
            defaultCurrency: 'INR',
            theme: storedTheme,
            notifications: {
              expenseAdded: true,
              settlementUpdates: true,
              monthlySummary: true,
            },
            createdAt: ts,
            updatedAt: ts,
            createdBy: fbUser.uid,
          };
          try {
            await upsertDoc('users', user.id, user as unknown as Record<string, unknown>);
          } catch {
            // Firestore offline cache will send it once online
          }
        }

        set({
          initialized: true,
          initializing: false,
          theme: user.theme ?? storedTheme,
          user,
          syncState: navigator.onLine ? 'synced' : 'offline',
        });

        applyThemeToDom(user.theme ?? storedTheme);
        attachRoomsListener(fbUser.uid);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Initialization failed.';
        set({
          initialized: true,
          initializing: false,
          syncState: 'error',
          syncError: message,
          initError: message,
        });
      }
    },

    setActiveTab: (tab) => set({ activeTab: tab }),

    setTheme: async (theme) => {
      applyThemeToDom(theme);
      writePref(PREF_THEME_KEY, theme);
      set({ theme });
      const user = get().user;
      if (user) {
        const updated = { ...user, theme, updatedAt: nowIso() };
        set({ user: updated });
        await upsertDoc('users', updated.id, updated as unknown as Record<string, unknown>).catch(() => {});
      }
    },

    addToast: (message, type = 'info') => {
      const id = generateId('toast');
      set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
      setTimeout(() => {
        get().dismissToast(id);
      }, 3200);
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    openExpenseModal: (expenseId = null) =>
      set({ expenseModalOpen: true, editingExpenseId: expenseId }),

    closeExpenseModal: () => set({ expenseModalOpen: false, editingExpenseId: null }),

    openRoomModal: (mode) => set({ roomModalMode: mode }),

    setPeriodFilter: (filter) => set({ periodFilter: filter }),

    selectRoom: async (roomId) => {
      writePref(PREF_ROOM_KEY, roomId);
      set({
        activeRoomId: roomId,
        members: [],
        expenses: [],
        splits: [],
        settlements: [],
        customCategories: [],
        customPeriods: [],
        periodFilter: defaultPeriodFilter(),
      });
      attachActiveRoom(roomId);
    },

    updateUserProfile: async (patch) => {
      const user = get().user;
      if (!user) return;
      const updated: UserProfile = {
        ...user,
        ...patch,
        updatedAt: nowIso(),
      };
      set({ user: updated });
      try {
        await upsertDoc('users', updated.id, updated as unknown as Record<string, unknown>);
        if (patch.displayName !== undefined || patch.photoURL !== undefined) {
          const myMember = get().members.find((m) => m.userId === user.uid);
          if (myMember) {
            const updatedMember: RoomMember = {
              ...myMember,
              displayName: updated.displayName,
              photoURL: updated.photoURL,
              updatedAt: nowIso(),
            };
            await upsertDoc(
              'roomMembers',
              updatedMember.id,
              updatedMember as unknown as Record<string, unknown>
            );
            const activeRoom = get().rooms.find((r) => r.id === get().activeRoomId);
            if (activeRoom && activeRoom.ownerId === user.uid) {
              const nextMembers = get().members.map((m) =>
                m.id === updatedMember.id ? updatedMember : m
              );
              await updateInvitePreview(activeRoom, nextMembers);
            }
          }
        }
        get().addToast('Profile updated', 'success');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Update failed', 'error');
      }
    },

    linkEmailAccount: async (email, password) => {
      const user = get().user;
      const res = await upgradeAccountWithEmail(email, password, user?.displayName);
      if (!res.user) return { ok: false, error: res.error };
      if (user) {
        const updated: UserProfile = {
          ...user,
          email: res.user.email ?? email,
          isAnonymous: false,
          updatedAt: nowIso(),
        };
        set({ user: updated });
        await upsertDoc('users', updated.id, updated as unknown as Record<string, unknown>);
      }
      get().addToast('Email linked', 'success');
      return { ok: true };
    },

    signInEmail: async (email, password) => {
      const res = await signInWithEmailAccount(email, password);
      if (!res.user) return { ok: false, error: res.error };
      detachActiveRoomListener();
      if (unsubRooms) {
        unsubRooms();
        unsubRooms = null;
      }
      set({ initialized: false, rooms: [], activeRoomId: null });
      await get().initialize();
      get().addToast('Signed in', 'success');
      return { ok: true };
    },

    createRoom: async ({ name, description, currency }) => {
      const user = get().user;
      if (!user) {
        get().addToast('Please wait, connecting to Firestore…', 'error');
        return null;
      }
      const trimmed = name.trim();
      if (!trimmed) return null;

      const ts = nowIso();
      const roomId = generateId('room');
      const inviteCode = generateInviteCode();

      const room: Room = {
        id: roomId,
        name: trimmed,
        description: description?.trim() || undefined,
        ownerId: user.uid,
        inviteCode,
        currency,
        memberIds: [user.uid],
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };

      const ownerMember: RoomMember = {
        id: `${roomId}_${user.uid}`,
        roomId,
        userId: user.uid,
        displayName: user.displayName || 'Owner',
        photoURL: user.photoURL,
        avatarColor: user.avatarColor,
        role: 'owner',
        joinedAt: ts,
        active: true,
        isManaged: false,
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };

      const invite: RoomInvite = {
        id: inviteCode,
        inviteCode,
        roomId,
        roomName: room.name,
        roomDescription: room.description,
        currency,
        memberCount: 1,
        memberNames: [ownerMember.displayName],
        active: true,
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };

      try {
        await createRoomInFirestore(room, ownerMember, invite);
        writePref(PREF_ROOM_KEY, roomId);
        set((s) => ({
          rooms: [room, ...s.rooms.filter((r) => r.id !== roomId)],
          activeRoomId: roomId,
          members: [ownerMember],
          expenses: [],
          splits: [],
          settlements: [],
          customCategories: [],
          customPeriods: [],
          periodFilter: defaultPeriodFilter(),
          roomModalMode: null,
          activeTab: 'home',
        }));
        attachActiveRoom(roomId);
        get().addToast(`Room created (Code: ${inviteCode})`, 'success');
        return room;
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Failed to create room', 'error');
        return null;
      }
    },

    updateRoom: async (roomId, patch) => {
      const room = get().rooms.find((r) => r.id === roomId);
      if (!room) return;
      const updated: Room = { ...room, ...patch, updatedAt: nowIso() };
      try {
        await upsertDoc('rooms', roomId, updated as unknown as Record<string, unknown>);
        await updateInvitePreview(updated, get().members);
        get().addToast('Room updated', 'success');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Update failed', 'error');
      }
    },

    regenerateInviteCode: async (roomId) => {
      const room = get().rooms.find((r) => r.id === roomId);
      const user = get().user;
      if (!room || !user || room.ownerId !== user.uid) return null;

      const oldCode = room.inviteCode;
      const newCode = generateInviteCode();
      const updated: Room = { ...room, inviteCode: newCode, updatedAt: nowIso() };

      try {
        await upsertDoc('rooms', roomId, updated as unknown as Record<string, unknown>);
        await updateInvitePreview(updated, get().members);
        await removeDoc('roomInvites', oldCode).catch(() => {});
        get().addToast(`New code: ${newCode}`, 'success');
        return newCode;
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Failed to regenerate code', 'error');
        return null;
      }
    },

    previewRoomByCode: async (code) => {
      const clean = code.replace(/\D/g, '');
      if (clean.length !== 6) {
        return { invite: null, error: 'Enter a valid 6-digit code.' };
      }
      try {
        const remote = await lookupRemoteInvite(clean);
        if (!remote) {
          return { invite: null, error: 'No active room found with this code.' };
        }
        return { invite: remote };
      } catch (err) {
        return {
          invite: null,
          error: err instanceof Error ? err.message : 'Unable to find room.',
        };
      }
    },

    joinRoomByCode: async (invite, displayNameOverride) => {
      const user = get().user;
      if (!user) return { ok: false, error: 'Please wait, authenticating…' };

      const nameToUse = displayNameOverride?.trim() || user.displayName || 'Member';
      const { request, error } = await submitJoinRequest(invite, {
        displayName: nameToUse,
        photoURL: user.photoURL,
        avatarColor: user.avatarColor,
      });

      if (!request) return { ok: false, error: error ?? 'Failed to send request.' };

      get().addToast('Request sent! Waiting for host approval', 'info');
      return { ok: true, request };
    },

    cancelJoinRequest: async (requestId) => {
      try {
        await cancelJoinRequestInFirestore(requestId);
        get().addToast('Join request cancelled', 'info');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Unable to cancel request', 'error');
      }
    },

    approveJoinRequest: async (req) => {
      const room = get().rooms.find((r) => r.id === req.roomId);
      if (!room) return;
      try {
        await approveJoinRequestInFirestore(req, room, get().members);
        get().addToast(`${req.displayName} approved and added!`, 'success');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Approval failed', 'error');
      }
    },

    rejectJoinRequest: async (requestId) => {
      try {
        await rejectJoinRequestInFirestore(requestId);
        get().addToast('Join request declined', 'info');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Unable to decline request', 'error');
      }
    },

    leaveRoom: async (roomId) => {
      const user = get().user;
      const room = get().rooms.find((r) => r.id === roomId);
      if (!user || !room) return;

      try {
        const myMember = get().members.find((m) => m.userId === user.uid && m.roomId === roomId);
        if (myMember) {
          await upsertDoc('roomMembers', myMember.id, {
            ...myMember,
            active: false,
            updatedAt: nowIso(),
          } as unknown as Record<string, unknown>);
        }
        await upsertDoc('rooms', roomId, {
          ...room,
          memberIds: room.memberIds.filter((id) => id !== user.uid),
          updatedAt: nowIso(),
        } as unknown as Record<string, unknown>);
        get().addToast(`Left "${room.name}"`, 'info');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Unable to leave room', 'error');
      }
    },

    deleteRoom: async (roomId) => {
      const user = get().user;
      const room = get().rooms.find((r) => r.id === roomId);
      if (!user || !room || room.ownerId !== user.uid) return;

      try {
        detachActiveRoomListener();
        await deleteRoomInFirestore(room);
        get().addToast(`Deleted "${room.name}"`, 'info');
      } catch (err) {
        attachActiveRoom(roomId);
        get().addToast(err instanceof Error ? err.message : 'Failed to delete room', 'error');
      }
    },

    addManagedMember: async ({ displayName, photoURL }) => {
      const user = get().user;
      const roomId = get().activeRoomId;
      const room = get().rooms.find((r) => r.id === roomId);
      if (!user || !roomId || !room) return null;
      if (room.ownerId !== user.uid) {
        get().addToast('Only the room host can add offline members', 'error');
        return null;
      }

      const trimmed = displayName.trim();
      if (!trimmed) return null;

      const ts = nowIso();
      const memberUserId = generateId('mem');
      const member: RoomMember = {
        id: `${roomId}_${memberUserId}`,
        roomId,
        userId: memberUserId,
        displayName: trimmed,
        photoURL,
        avatarColor: pickAvatarColor(trimmed + memberUserId),
        role: 'member',
        joinedAt: ts,
        active: true,
        isManaged: true,
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };

      try {
        await upsertDoc('roomMembers', member.id, member as unknown as Record<string, unknown>);
        await updateInvitePreview(room, [...get().members, member]);
        get().addToast(`Added ${trimmed}`, 'success');
        return member;
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Failed to add member', 'error');
        return null;
      }
    },

    updateMemberProfile: async (memberId, patch) => {
      const user = get().user;
      const existing = get().members.find((m) => m.id === memberId);
      if (!existing || !user) return;
      const updated: RoomMember = { ...existing, ...patch, updatedAt: nowIso() };
      try {
        await upsertDoc('roomMembers', updated.id, updated as unknown as Record<string, unknown>);
        const room = get().rooms.find((r) => r.id === existing.roomId);
        if (room && room.ownerId === user.uid) {
          await updateInvitePreview(
            room,
            get().members.map((m) => (m.id === memberId ? updated : m))
          );
        }
        get().addToast('Member updated', 'success');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Update failed', 'error');
      }
    },

    removeMember: async (memberRecordId, memberUserId) => {
      const user = get().user;
      const room = get().rooms.find((r) => r.id === get().activeRoomId);
      if (!user || !room || room.ownerId !== user.uid || memberUserId === room.ownerId) return;

      const existing = get().members.find((m) => m.id === memberRecordId);
      if (!existing) return;

      try {
        const updatedMember: RoomMember = { ...existing, active: false, updatedAt: nowIso() };
        await upsertDoc(
          'roomMembers',
          updatedMember.id,
          updatedMember as unknown as Record<string, unknown>
        );
        const nextMembers = get().members.map((m) => (m.id === memberRecordId ? updatedMember : m));
        if (room.memberIds.includes(memberUserId)) {
          const updatedRoom: Room = {
            ...room,
            memberIds: room.memberIds.filter((id) => id !== memberUserId),
            updatedAt: nowIso(),
          };
          await upsertDoc('rooms', room.id, updatedRoom as unknown as Record<string, unknown>);
          await updateInvitePreview(updatedRoom, nextMembers);
        } else {
          await updateInvitePreview(room, nextMembers);
        }
        get().addToast(`${existing.displayName} removed`, 'info');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Failed to remove member', 'error');
      }
    },

    saveExpense: async (input) => {
      const user = get().user;
      const roomId = get().activeRoomId;
      if (!user || !roomId) return { ok: false, error: 'No active room selected.' };

      const title = input.title.trim();
      if (!title) return { ok: false, error: 'Expense name is required.' };
      if (!Number.isFinite(input.amountPaise) || input.amountPaise <= 0) {
        return { ok: false, error: 'Amount must be greater than zero.' };
      }

      if (!input.id && input.clientRequestId) {
        if (get().expenses.some((e) => e.clientRequestId === input.clientRequestId)) {
          return { ok: true };
        }
      }

      const ts = nowIso();
      const existing = input.id ? get().expenses.find((e) => e.id === input.id) : undefined;

      // STRICT ownership check: only the expense creator can edit it
      if (existing && existing.createdBy && existing.createdBy !== user.uid) {
        return { ok: false, error: 'You can only edit expenses that you added.' };
      }

      const expenseId = existing?.id ?? generateId('exp');
      const participantIds = input.isShared
        ? Array.from(new Set(input.participantIds))
        : [input.paidBy];

      if (input.isShared && participantIds.length === 0) {
        return { ok: false, error: 'Select at least one member.' };
      }

      // Build human-readable edit summary when editing an existing expense
      let editMeta: Pick<Expense, 'lastEditedBy' | 'lastEditedByName' | 'lastEditedAt' | 'editHistory'> = {};
      if (existing) {
        const changes: string[] = [];
        if (existing.title !== title) changes.push(`name "${existing.title}" → "${title}"`);
        if (existing.amountPaise !== Math.round(input.amountPaise)) {
          changes.push(`amount ₹${(existing.amountPaise / 100).toFixed(2).replace(/\.00$/, '')} → ₹${(Math.round(input.amountPaise) / 100).toFixed(2).replace(/\.00$/, '')}`);
        }
        if (existing.categoryId !== input.categoryId) changes.push(`category → ${input.categoryName}`);
        if (existing.isShared !== input.isShared) changes.push(input.isShared ? 'changed to Shared' : 'changed to Personal');
        if (existing.date !== input.date) changes.push(`date → ${input.date}`);
        if (existing.paidBy !== input.paidBy) changes.push('payer changed');
        if (existing.splitType !== input.splitType || existing.participantIds.join(',') !== participantIds.join(',')) {
          changes.push('split updated');
        }
        const editorName =
          get().members.find((m) => m.userId === user.uid)?.displayName || user.displayName || 'Member';
        const logEntry: ExpenseEditLog = {
          editedBy: user.uid,
          editedByName: editorName,
          editedAt: ts,
          summary: changes.length > 0 ? changes.join(', ') : 'Details updated',
        };
        const prevHistory = existing.editHistory ?? [];
        editMeta = {
          lastEditedBy: user.uid,
          lastEditedByName: editorName,
          lastEditedAt: ts,
          editHistory: [logEntry, ...prevHistory].slice(0, 15),
        };
      }

      const expense: Expense = {
        id: expenseId,
        roomId,
        title,
        amountPaise: Math.round(input.amountPaise),
        paidBy: input.paidBy,
        date: input.date,
        monthKey: getMonthKey(input.date),
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        description: input.description?.trim() || undefined,
        isShared: input.isShared,
        splitType: input.isShared ? input.splitType : 'equal',
        participantIds,
        clientRequestId: input.clientRequestId ?? existing?.clientRequestId,
        ...editMeta,
        createdAt: existing?.createdAt ?? ts,
        updatedAt: ts,
        createdBy: existing?.createdBy ?? user.uid,
      };

      const previousSplitIds = existing
        ? get()
            .splits.filter((s) => s.expenseId === expenseId)
            .map((s) => s.id)
        : [];

      const newSplits: ExpenseSplit[] = input.isShared
        ? participantIds.map((memberId) => ({
            id: `${expenseId}_${memberId}`,
            roomId,
            expenseId,
            memberId,
            sharePaise: Math.round(input.sharesPaise[memberId] ?? 0),
            percentage: input.percentages?.[memberId],
            createdAt: existing?.createdAt ?? ts,
            updatedAt: ts,
            createdBy: user.uid,
          }))
        : [];

      try {
        await saveExpenseWithSplits(expense, newSplits, previousSplitIds);
        set({ expenseModalOpen: false, editingExpenseId: null });
        get().addToast(
          existing ? 'Expense updated' : input.isShared ? 'Expense added' : 'Personal expense added',
          'success'
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to save expense.',
        };
      }
    },

    deleteExpense: async (expenseId) => {
      const user = get().user;
      const existing = get().expenses.find((e) => e.id === expenseId);
      if (existing && user && existing.createdBy && existing.createdBy !== user.uid) {
        get().addToast('Only the creator can delete this expense', 'error');
        return;
      }
      const splitIds = get()
        .splits.filter((s) => s.expenseId === expenseId)
        .map((s) => s.id);
      try {
        await deleteExpenseWithSplits(expenseId, splitIds);
        get().addToast('Expense deleted', 'info');
      } catch (err) {
        get().addToast(err instanceof Error ? err.message : 'Failed to delete expense', 'error');
      }
    },

    addCustomCategory: async (name, color) => {
      const user = get().user;
      const roomId = get().activeRoomId;
      if (!user || !roomId || !name.trim()) return null;
      const ts = nowIso();
      const cat: Category = {
        id: generateId('cat'),
        roomId,
        name: name.trim(),
        icon: 'Tag',
        color,
        isCustom: true,
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };
      await upsertDoc('categories', cat.id, cat as unknown as Record<string, unknown>);
      get().addToast(`Added "${cat.name}"`, 'success');
      return cat;
    },

    deleteCustomCategory: async (categoryId) => {
      await removeDoc('categories', categoryId);
      get().addToast('Category removed', 'info');
    },

    addCustomPeriod: async ({ name, startDate, endDate, description }) => {
      const user = get().user;
      const roomId = get().activeRoomId;
      if (!user || !roomId) return null;
      const ts = nowIso();
      const period: CustomPeriod = {
        id: generateId('prd'),
        roomId,
        name: name.trim(),
        startDate,
        endDate,
        description: description?.trim() || undefined,
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };
      await upsertDoc('customPeriods', period.id, period as unknown as Record<string, unknown>);
      set({
        periodFilter: {
          type: 'custom',
          periodId: period.id,
          label: period.name,
          startDate: period.startDate,
          endDate: period.endDate,
        },
      });
      get().addToast(`Created "${period.name}"`, 'success');
      return period;
    },

    deleteCustomPeriod: async (periodId) => {
      await removeDoc('customPeriods', periodId);
      set((s) => ({
        periodFilter:
          s.periodFilter.type === 'custom' && s.periodFilter.periodId === periodId
            ? defaultPeriodFilter()
            : s.periodFilter,
      }));
      get().addToast('Period deleted', 'info');
    },

    recordSettlement: async ({
      fromMemberId,
      toMemberId,
      amountPaise,
      paymentDate,
      note,
      status = 'paid',
      periodKey,
    }) => {
      const user = get().user;
      const roomId = get().activeRoomId;
      if (!user || !roomId || amountPaise <= 0) return null;
      const ts = nowIso();
      const settlement: Settlement = {
        id: generateId('stl'),
        roomId,
        fromMemberId,
        toMemberId,
        amountPaise: Math.round(amountPaise),
        status,
        paymentDate: paymentDate || todayDateString(),
        note: note?.trim() || undefined,
        monthKey: getMonthKey(paymentDate || todayDateString()),
        periodKey,
        createdAt: ts,
        updatedAt: ts,
        createdBy: user.uid,
      };
      await upsertDoc('settlements', settlement.id, settlement as unknown as Record<string, unknown>);
      get().addToast(status === 'paid' ? 'Marked as paid' : 'Saved as pending', 'success');
      return settlement;
    },

    updateSettlementStatus: async (settlementId, status, note) => {
      const existing = get().settlements.find((s) => s.id === settlementId);
      if (!existing) return;
      await upsertDoc('settlements', existing.id, {
        ...existing,
        status,
        note: note !== undefined ? note : existing.note,
        updatedAt: nowIso(),
      } as unknown as Record<string, unknown>);
      get().addToast(status === 'paid' ? 'Marked as paid' : 'Marked as pending', 'success');
    },

    deleteSettlement: async (settlementId) => {
      await removeDoc('settlements', settlementId);
      get().addToast('Settlement removed', 'info');
    },

    triggerManualSync: async () => {
      // Firestore handles real-time sync automatically via onSnapshot
    },
  };
});
