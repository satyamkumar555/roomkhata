import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  Category,
  CustomPeriod,
  Expense,
  ExpenseSplit,
  PendingSyncItem,
  Room,
  RoomMember,
  Settlement,
  UserProfile,
} from '../types';

export interface SyncMetaRecord {
  key: string;
  value: string;
}

interface RoomKhataDB extends DBSchema {
  users: {
    key: string;
    value: UserProfile;
  };
  rooms: {
    key: string;
    value: Room;
    indexes: { 'by-inviteCode': string };
  };
  roomMembers: {
    key: string;
    value: RoomMember;
    indexes: { 'by-roomId': string; 'by-userId': string };
  };
  expenses: {
    key: string;
    value: Expense;
    indexes: { 'by-roomId': string; 'by-monthKey': string };
  };
  expenseSplits: {
    key: string;
    value: ExpenseSplit;
    indexes: { 'by-roomId': string; 'by-expenseId': string };
  };
  settlements: {
    key: string;
    value: Settlement;
    indexes: { 'by-roomId': string };
  };
  categories: {
    key: string;
    value: Category;
    indexes: { 'by-roomId': string };
  };
  customPeriods: {
    key: string;
    value: CustomPeriod;
    indexes: { 'by-roomId': string };
  };
  pendingSync: {
    key: string;
    value: PendingSyncItem;
    indexes: { 'by-timestamp': string };
  };
  meta: {
    key: string;
    value: SyncMetaRecord;
  };
}

const DB_NAME = 'roomkhata-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<RoomKhataDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<RoomKhataDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RoomKhataDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('rooms')) {
          const store = db.createObjectStore('rooms', { keyPath: 'id' });
          store.createIndex('by-inviteCode', 'inviteCode');
        }
        if (!db.objectStoreNames.contains('roomMembers')) {
          const store = db.createObjectStore('roomMembers', { keyPath: 'id' });
          store.createIndex('by-roomId', 'roomId');
          store.createIndex('by-userId', 'userId');
        }
        if (!db.objectStoreNames.contains('expenses')) {
          const store = db.createObjectStore('expenses', { keyPath: 'id' });
          store.createIndex('by-roomId', 'roomId');
          store.createIndex('by-monthKey', 'monthKey');
        }
        if (!db.objectStoreNames.contains('expenseSplits')) {
          const store = db.createObjectStore('expenseSplits', { keyPath: 'id' });
          store.createIndex('by-roomId', 'roomId');
          store.createIndex('by-expenseId', 'expenseId');
        }
        if (!db.objectStoreNames.contains('settlements')) {
          const store = db.createObjectStore('settlements', { keyPath: 'id' });
          store.createIndex('by-roomId', 'roomId');
        }
        if (!db.objectStoreNames.contains('categories')) {
          const store = db.createObjectStore('categories', { keyPath: 'id' });
          store.createIndex('by-roomId', 'roomId');
        }
        if (!db.objectStoreNames.contains('customPeriods')) {
          const store = db.createObjectStore('customPeriods', { keyPath: 'id' });
          store.createIndex('by-roomId', 'roomId');
        }
        if (!db.objectStoreNames.contains('pendingSync')) {
          const store = db.createObjectStore('pendingSync', { keyPath: 'id' });
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const rec = await db.get('meta', key);
  return rec?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key, value });
}

export async function loadLocalSnapshot() {
  const db = await getDb();
  const [
    users,
    rooms,
    roomMembers,
    expenses,
    expenseSplits,
    settlements,
    categories,
    customPeriods,
    pendingSync,
  ] = await Promise.all([
    db.getAll('users'),
    db.getAll('rooms'),
    db.getAll('roomMembers'),
    db.getAll('expenses'),
    db.getAll('expenseSplits'),
    db.getAll('settlements'),
    db.getAll('categories'),
    db.getAll('customPeriods'),
    db.getAllFromIndex('pendingSync', 'by-timestamp'),
  ]);
  return {
    users,
    rooms,
    roomMembers,
    expenses,
    expenseSplits,
    settlements,
    categories,
    customPeriods,
    pendingSync,
  };
}

export async function loadRoomData(roomId: string) {
  const db = await getDb();
  const [members, expenses, splits, settlements, categories, customPeriods] = await Promise.all([
    db.getAllFromIndex('roomMembers', 'by-roomId', roomId),
    db.getAllFromIndex('expenses', 'by-roomId', roomId),
    db.getAllFromIndex('expenseSplits', 'by-roomId', roomId),
    db.getAllFromIndex('settlements', 'by-roomId', roomId),
    db.getAllFromIndex('categories', 'by-roomId', roomId),
    db.getAllFromIndex('customPeriods', 'by-roomId', roomId),
  ]);
  return { members, expenses, splits, settlements, categories, customPeriods };
}

type StoreName =
  | 'users'
  | 'rooms'
  | 'roomMembers'
  | 'expenses'
  | 'expenseSplits'
  | 'settlements'
  | 'categories'
  | 'customPeriods';

export async function putRecord<T extends { id: string }>(
  storeName: StoreName,
  record: T
): Promise<void> {
  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await db.put(storeName as any, record as any);
}

export async function putRecords<T extends { id: string }>(
  storeName: StoreName,
  records: T[]
): Promise<void> {
  if (records.length === 0) return;
  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tx = db.transaction(storeName as any, 'readwrite');
  for (const r of records) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await tx.store.put(r as any);
  }
  await tx.done;
}

export async function deleteRecord(storeName: StoreName, id: string): Promise<void> {
  const db = await getDb();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await db.delete(storeName as any, id);
}

export async function deleteSplitsForExpense(expenseId: string): Promise<ExpenseSplit[]> {
  const db = await getDb();
  const existing = await db.getAllFromIndex('expenseSplits', 'by-expenseId', expenseId);
  const tx = db.transaction('expenseSplits', 'readwrite');
  for (const sp of existing) {
    await tx.store.delete(sp.id);
  }
  await tx.done;
  return existing;
}

export async function deleteAllRoomLocalData(roomId: string): Promise<void> {
  const db = await getDb();
  const stores: ('roomMembers' | 'expenses' | 'expenseSplits' | 'settlements' | 'categories' | 'customPeriods')[] = [
    'roomMembers',
    'expenses',
    'expenseSplits',
    'settlements',
    'categories',
    'customPeriods',
  ];
  for (const storeName of stores) {
    const items = await db.getAllFromIndex(storeName, 'by-roomId', roomId);
    const tx = db.transaction(storeName, 'readwrite');
    for (const item of items) {
      await tx.store.delete(item.id);
    }
    await tx.done;
  }
  await db.delete('rooms', roomId);
}

export async function findLocalRoomByInviteCode(code: string): Promise<Room | undefined> {
  const db = await getDb();
  return db.getFromIndex('rooms', 'by-inviteCode', code.trim());
}

export async function enqueuePendingSync(item: PendingSyncItem): Promise<void> {
  const db = await getDb();
  // Coalesce duplicate pending mutations for the same collection + docId
  const all = await db.getAll('pendingSync');
  const existing = all.find(
    (p) => p.collection === item.collection && p.docId === item.docId
  );
  if (existing) {
    await db.put('pendingSync', {
      ...item,
      id: existing.id,
      retries: 0,
    });
    return;
  }
  await db.put('pendingSync', item);
}

export async function getPendingSyncItems(): Promise<PendingSyncItem[]> {
  const db = await getDb();
  return db.getAllFromIndex('pendingSync', 'by-timestamp');
}

export async function removePendingSyncItem(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('pendingSync', id);
}

export async function updatePendingSyncItem(item: PendingSyncItem): Promise<void> {
  const db = await getDb();
  await db.put('pendingSync', item);
}

export async function getPendingDocKeySet(): Promise<Set<string>> {
  const items = await getPendingSyncItems();
  return new Set(items.map((i) => `${i.collection}:${i.docId}`));
}
