# RoomKhata – Shared Room Expense Manager

A private, mobile-first, **local-first Progressive Web App (PWA)** built for roommates, flatmates, and friends living together.

## 1. Architecture Overview

RoomKhata follows a **Local-First + Cloud-Synced** architecture so it works instantaneously offline while keeping every roommate's phone synchronized in real time:

```text
User Action (Add/Edit/Delete Expense, Join Room, Mark Settlement Paid)
        │
        ▼
  Zustand Store (Optimistic UI Update — zero lag)
        │
        ├──► IndexedDB (`roomkhata-db`) ──► Instant offline reads & persistence
        │
        └──► Pending Sync Queue (`pendingSync` store)
                    │
                    ▼ (when online & Firebase configured)
           Firebase Firestore (with persistentLocalCache & LWW conflict guard)
                    │
                    ▼ (real-time `onSnapshot` listeners)
        All Connected Room Members receive live updates
```

> **Privacy & Storage Disclosure:** Shared room data is **not** stored exclusively on one phone. Local copies are cached in **IndexedDB** on each device for offline speed, while shared room records synchronize through **access-controlled cloud infrastructure (Firebase Firestore)** protected by Firebase Authentication and strict `firestore.rules`. Room data is never publicly readable.

### Dual Mode
- **Cloud Sync Mode (Production):** Add your Firebase keys to `.env.local` to enable multi-device anonymous/email auth and real-time Firestore sync across phones on the Firebase **Spark (free)** plan.
- **Local Device Mode (Out of the Box):** Works immediately without any `.env` configuration using IndexedDB persistence — ideal for testing or offline demos.

---

## 2. Database Schema (Firestore Collections)

Every document includes `id`, `createdAt`, `updatedAt`, and `createdBy`. All monetary fields use **integer paise** (`amountPaise`, `sharePaise`) — never floating-point arithmetic.

| Collection | Key Fields | Access Policy |
|---|---|---|
| `users/{uid}` | `uid`, `displayName`, `email?`, `photoURL?`, `avatarColor`, `defaultCurrency`, `theme`, `notifications` | Owner user only |
| `rooms/{roomId}` | `name`, `description?`, `ownerId`, `inviteCode` (6-digit), `currency`, `memberIds[]` | Room members only; self-join requires valid `_joinCode` |
| `roomInvites/{inviteCode}` | `roomId`, `roomName`, `memberCount`, `memberNames[]`, `active` | Authenticated `get` only (`list` disabled to prevent scraping) |
| `roomMembers/{roomId}_{userId}` | `roomId`, `userId`, `displayName`, `photoURL?`, `role`, `joinedAt`, `active`, `isManaged?` | Room members only |
| `expenses/{expenseId}` | `roomId`, `title`, `amountPaise`, `paidBy`, `date`, `monthKey`, `categoryId`, `categoryName`, `isShared`, `splitType`, `participantIds[]`, `clientRequestId?` | Room members only |
| `expenseSplits/{expenseId}_{memberId}` | `roomId`, `expenseId`, `memberId`, `sharePaise`, `percentage?` | Room members only |
| `settlements/{settlementId}` | `roomId`, `fromMemberId`, `toMemberId`, `amountPaise`, `status`, `paymentDate`, `note?`, `monthKey` | Room members only |
| `categories/{categoryId}` | `roomId`, `name`, `icon`, `color`, `isCustom` | Room members only |
| `customPeriods/{periodId}` | `roomId`, `name`, `startDate`, `endDate`, `description?` | Room members only |

### Spark (Free) Plan Optimizations
- Only subscribes to `onSnapshot` listeners for the **currently active room** (not every room the user belongs to).
- Single `array-contains` listener for the user's room list.
- Coalesces duplicate offline edits in the IndexedDB `pendingSync` queue before flushing.
- Uses Firestore `persistentLocalCache` so repeated reads come from local cache first.
- Profile avatars are compressed client-side to `160×160` JPEG data URLs (zero Firebase Storage cost!).

---

## 3. Financial Calculation Engine (Exact Integer Paise)

Implemented in `src/utils/money.ts` and verified with unit tests in `src/utils/money.test.ts`:

- **Conversion:** `toPaise(1250.50) === 125050` (string-safe parsing avoids `0.1 + 0.2` drift).
- **Equal Split:** Remainder paise are distributed deterministically (+1 paisa each to the first `R` members) so shares **always** sum to the exact total.
- **Percentage Split:** Uses the Largest Remainder Method; validated to equal `100%`.
- **Custom Amount Split:** Strictly validated so `sum(shares) === totalPaise` with zero diff.
- **Personal Expenses (`isShared: false`):** Shown in the payer's history and total room spending, but strictly excluded from shared balances and settlements.
- **Balances:**
  - `Raw Net Balance = Shared Paid − Assigned Share`
  - `Outstanding Balance = Raw Net Balance + Settlements Paid − Settlements Received`
  - Positive balance → **receives money**. Negative balance → **owes money**.
- **Settlement Algorithm:** Greedy min-transfer matching between largest debtor and largest creditor. Marking a settlement as paid **never modifies** historical expenses.
- **Historical Accuracy:** Adding a new member never modifies previous expenses. Removing a member soft-deactivates them so past reports remain exact.

---

## 4. Folder Structure

```text
src/
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx        # Desktop sidebar, mobile bottom nav, room switcher
│   │   └── PeriodSwitcher.tsx  # Monthly grouping + custom periods
│   ├── modals/
│   │   ├── ExpenseModal.tsx    # Mandatory YES/NO split + equal/amount/percent modes
│   │   └── RoomModal.tsx       # Create room / Join room via 6-digit code
│   ├── ui/                     # Avatar, CategoryIcon, Modal, SyncBadge, Toast
│   └── views/
│       ├── OnboardingView.tsx
│       ├── DashboardView.tsx   # KPIs, Recharts trends, recent expenses
│       ├── ExpensesView.tsx    # Filters, search, LEFT name+date / RIGHT ₹ amount
│       ├── MembersView.tsx     # Invite code copy/share/regenerate, member mgmt
│       ├── SettlementsView.tsx # Clear instructions, Mark as Paid, history
│       ├── ReportsView.tsx     # 5 reports + PDF / Print A4 / CSV exports
│       └── SettingsView.tsx    # Profile, avatar, theme, privacy, JSON backup
├── constants/index.ts          # Currencies, avatar colors, 11 default categories
├── db/indexedDb.ts             # Local-first IndexedDB wrapper (idb)
├── hooks/useRoomData.ts        # Memoized period filtering & summary hook
├── services/
│   ├── firebase.ts             # Firebase App, Auth, Firestore initialization
│   └── syncEngine.ts           # Pending queue flush, conflict guard, listeners
├── store/useAppStore.ts        # Zustand central state + CRUD actions
├── types/index.ts              # Complete TypeScript domain types
└── utils/
    ├── date.ts                 # date-fns helpers
    ├── export.ts               # jsPDF, CSV, JSON backup generators
    ├── id.ts                   # UUID & 6-digit crypto invite code generator
    ├── money.ts                # Integer-paise financial calculation engine
    └── money.test.ts           # Vitest unit tests
```

---

## 5. Firebase Setup Instructions (Spark Free Plan)

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project (Spark plan is free — no credit card required).
2. Enable **Authentication**:
   - Navigate to **Build → Authentication → Sign-in method**.
   - Enable **Anonymous** sign-in (and optionally **Email/Password** for cross-device account recovery).
3. Create **Cloud Firestore**:
   - Navigate to **Build → Firestore Database → Create database**.
   - Choose a region near your users (e.g., `asia-south1` for India).
   - Start in **production mode**.
4. Register a **Web App**:
   - Go to **Project Settings → Your apps → Web (`</>`)**.
   - Copy the config values.
5. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Fill in all `VITE_FIREBASE_*` keys in `.env.local` (never commit `.env.local`).
6. Deploy **Firestore Security Rules & Indexes**:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase init   # select existing project, keep firestore.rules & firestore.indexes.json
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 6. Local Development & Testing

```bash
# Install dependencies
npm install

# Run unit tests (financial engine & settlement algorithm)
npm test

# Start dev server
npm run dev

# Type-check & build for production
npm run build

# Preview production build locally
npm run preview
```

---

## 7. Production Deployment

### Option A: Firebase Hosting (Recommended)
```bash
npm run build
firebase deploy
```

### Option B: Vercel / Netlify
- Build command: `npm run build`
- Output directory: `dist`
- Add all `VITE_FIREBASE_*` environment variables in your host's Environment Settings dashboard.
- Both provide automatic HTTPS (required for Service Workers & PWA installation).

---

## 8. PWA Installation (Android & iPhone)

### Android (Chrome)
1. Open the deployed HTTPS URL in Chrome.
2. Tap the **⋮ menu → Add to Home screen / Install app**.
3. RoomKhata opens full-screen like a native app and works offline.

### iPhone / iPad (Safari)
1. Open the deployed HTTPS URL in Safari.
2. Tap the **Share icon** (`□↑`).
3. Scroll down and tap **Add to Home Screen → Add**.

---

## 9. Manual QA Checklist

- [ ] Create Room A → confirm 6-digit invite code is generated.
- [ ] Add member **Rahul** (or join from a second phone/browser with the code).
- [ ] Add shared expense: Satyam pays ₹1,000 (equal split).
- [ ] Add shared expense: Rahul pays ₹1,500 (equal split).
- [ ] Add personal expense: Satyam pays ₹2,000 with **Split? NO**.
- [ ] Open **Settlements**: verify Shared Total = ₹2,500, Share = ₹1,250 each, Satyam = `-₹250`, Rahul = `+₹250`, Instruction = `"Satyam needs to pay Rahul ₹250."`
- [ ] Click **Mark as Paid** → confirm balance becomes `₹0` while historical expenses remain unchanged.
- [ ] Add a new member **Amit** → confirm historical expenses are unaffected and Amit's balance is `₹0`.
- [ ] Switch months / create a Custom Period → confirm old monthly records persist intact.
- [ ] Open **Reports** → test **Download PDF**, **Print A4**, and **Export CSV**.
- [ ] Toggle Airplane Mode / Offline → add an expense → reconnect → confirm pending queue syncs automatically.
