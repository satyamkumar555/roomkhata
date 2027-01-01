export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';

export type ThemeMode = 'light' | 'dark' | 'system';

export type NavTab = 'home' | 'expenses' | 'members' | 'settlements' | 'reports' | 'settings';

export type SplitType = 'equal' | 'custom_amount' | 'custom_percent';

export type SettlementStatus = 'pending' | 'paid';

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error' | 'local_only';

export type PendingOpType = 'upsert' | 'delete';

export type CollectionName =
  | 'users'
  | 'rooms'
  | 'roomMembers'
  | 'roomInvites'
  | 'joinRequests'
  | 'expenses'
  | 'expenseSplits'
  | 'settlements'
  | 'categories'
  | 'customPeriods';

export interface BaseRecord {
  id: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  createdBy: string; // user UID
  version?: number;
}

export interface UserProfile extends BaseRecord {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string; // optional data URL or https URL
  avatarColor: string;
  isAnonymous: boolean;
  defaultCurrency: CurrencyCode;
  theme: ThemeMode;
  notifications: {
    expenseAdded: boolean;
    settlementUpdates: boolean;
    monthlySummary: boolean;
  };
}

export interface Room extends BaseRecord {
  name: string;
  description?: string;
  ownerId: string;
  inviteCode: string; // unique 6-digit code
  currency: CurrencyCode;
  memberIds: string[]; // kept in sync for fast Firestore security checks
  archived?: boolean;
}

export interface RoomInvite extends BaseRecord {
  inviteCode: string;
  roomId: string;
  roomName: string;
  roomDescription?: string;
  currency: CurrencyCode;
  memberCount: number;
  memberNames: string[];
  active: boolean;
}

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected';

export interface JoinRequest extends BaseRecord {
  roomId: string;
  roomName: string;
  inviteCode: string;
  requesterUid: string;
  displayName: string;
  photoURL?: string;
  avatarColor: string;
  status: JoinRequestStatus;
}

export interface RoomMember extends BaseRecord {
  roomId: string;
  userId: string; // matches Firebase UID for real users, or local-generated ID for managed/offline member
  displayName: string;
  photoURL?: string;
  avatarColor: string;
  role: 'owner' | 'member';
  joinedAt: string;
  active: boolean;
  isManaged?: boolean; // true if added manually by owner before the roommate joins on their phone
}

export interface Category extends BaseRecord {
  roomId: string; // 'default' for global built-ins, or room ID for custom
  name: string;
  icon: string;
  color: string;
  isCustom: boolean;
}

export interface CustomPeriod extends BaseRecord {
  roomId: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  description?: string;
}

export interface ExpenseEditLog {
  editedBy: string;
  editedByName: string;
  editedAt: string; // ISO 8601
  summary?: string;
}

export interface Expense extends BaseRecord {
  roomId: string;
  title: string;
  amountPaise: number; // integer paise (INR * 100) — never floating point!
  paidBy: string; // member userId
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  categoryId: string;
  categoryName: string;
  description?: string;
  isShared: boolean; // MANDATORY split decision: YES = true, NO = false (personal)
  splitType: SplitType;
  participantIds: string[]; // member userIds participating in split (empty or [paidBy] for personal)
  clientRequestId?: string; // idempotency token preventing duplicate submissions
  lastEditedBy?: string;
  lastEditedByName?: string;
  lastEditedAt?: string;
  editHistory?: ExpenseEditLog[];
}

export interface ExpenseSplit extends BaseRecord {
  roomId: string;
  expenseId: string;
  memberId: string; // userId
  sharePaise: number; // integer paise
  percentage?: number; // 0..100 when splitType === 'custom_percent'
}

export interface Settlement extends BaseRecord {
  roomId: string;
  fromMemberId: string; // payer userId
  toMemberId: string; // receiver userId
  amountPaise: number; // integer paise
  status: SettlementStatus;
  paymentDate: string; // YYYY-MM-DD
  note?: string;
  monthKey: string; // YYYY-MM (optional scoping/display)
  periodKey?: string; // 'all' | 'YYYY-MM' | 'custom:<id>'
}

export interface PendingSyncItem {
  id: string;
  collection: CollectionName;
  docId: string;
  roomId?: string;
  operation: PendingOpType;
  payload?: Record<string, unknown>;
  timestamp: string;
  retries: number;
  lastError?: string;
}

export interface MemberBalanceSummary {
  memberId: string;
  displayName: string;
  avatarColor: string;
  photoURL?: string;
  role: 'owner' | 'member';
  active: boolean;
  totalSharedPaidPaise: number;
  totalPersonalPaidPaise: number;
  totalMoneySpentPaise: number; // shared + personal paid
  totalAssignedSharePaise: number; // sum of expenseSplits for shared expenses
  rawNetBalancePaise: number; // sharedPaid - assignedShare
  settlementsPaidPaise: number; // money this member paid out in settlements
  settlementsReceivedPaise: number; // money this member received in settlements
  netBalancePaise: number; // rawNetBalance + settlementsPaid - settlementsReceived
  status: 'owes' | 'receives' | 'settled';
}

export interface SettlementInstruction {
  id: string;
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  amountPaise: number;
}

export interface RoomPeriodSummary {
  totalRoomExpensePaise: number;
  totalSharedExpensePaise: number;
  totalPersonalExpensePaise: number;
  totalSettlementsPaidPaise: number;
  averageSharePerMemberPaise: number;
  expenseCount: number;
  sharedExpenseCount: number;
  personalExpenseCount: number;
  memberBalances: MemberBalanceSummary[];
  instructions: SettlementInstruction[];
}

export type PeriodFilter =
  | { type: 'month'; monthKey: string; label: string }
  | { type: 'custom'; periodId: string; label: string; startDate: string; endDate: string }
  | { type: 'all'; label: string };
