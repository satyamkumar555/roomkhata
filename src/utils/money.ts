import { CURRENCIES } from '../constants';
import {
  CurrencyCode,
  Expense,
  ExpenseSplit,
  MemberBalanceSummary,
  RoomMember,
  RoomPeriodSummary,
  Settlement,
  SettlementInstruction,
} from '../types';

/**
 * Convert a decimal rupee (or base currency unit) string/number into exact integer paise.
 * Avoids floating-point rounding drift (e.g., 19.99 * 100 = 1998.9999999999998).
 */
export function toPaise(amount: number | string): number {
  if (typeof amount === 'string') {
    const cleaned = amount.replace(/[^0-9.-]/g, '');
    if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
    const negative = cleaned.startsWith('-');
    const unsigned = negative ? cleaned.slice(1) : cleaned;
    const [wholePart = '0', fracPart = ''] = unsigned.split('.');
    const paddedFrac = (fracPart + '00').slice(0, 2);
    const extraDigit = fracPart.length > 2 ? Number(fracPart[2]) : 0;
    let total = Number(wholePart || '0') * 100 + Number(paddedFrac);
    if (extraDigit >= 5) total += 1;
    if (!Number.isFinite(total)) return 0;
    return negative ? -total : total;
  }
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100);
}

/**
 * Convert integer paise back to a decimal number for display inputs or charts.
 */
export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

/**
 * Format integer paise into a human-friendly currency string using locale grouping.
 * Always keeps exact precision when paise % 100 !== 0.
 */
export function formatCurrency(
  paise: number,
  currency: CurrencyCode = 'INR',
  options?: { showSign?: boolean; forceDecimals?: boolean; asciiSymbol?: boolean }
): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR;
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const hasRemainder = absPaise % 100 !== 0;
  const minFraction = options?.forceDecimals || hasRemainder ? 2 : 0;

  const formattedNum = fromPaise(absPaise).toLocaleString(meta.locale, {
    minimumFractionDigits: minFraction,
    maximumFractionDigits: 2,
  });

  const symbol = options?.asciiSymbol && currency === 'INR' ? 'Rs. ' : meta.symbol;
  if (isNegative) return `-${symbol}${formattedNum}`;
  if (options?.showSign && absPaise > 0) return `+${symbol}${formattedNum}`;
  return `${symbol}${formattedNum}`;
}

/**
 * Format integer paise into a plain editable input string like "1250" or "1250.50".
 */
export function paiseToInputString(paise: number): string {
  if (paise === 0) return '';
  const abs = Math.abs(Math.round(paise));
  if (abs % 100 === 0) return String(abs / 100);
  return (abs / 100).toFixed(2);
}

/**
 * Split integer paise equally across N members.
 * Distributes remainder paise deterministically (+1 paisa each to the first R members)
 * so the sum of shares ALWAYS equals totalPaise exactly.
 */
export function splitEqualPaise(totalPaise: number, memberIds: string[]): Record<string, number> {
  const uniqueIds = Array.from(new Set(memberIds));
  if (uniqueIds.length === 0) return {};

  const total = Math.round(totalPaise);
  const sign = total < 0 ? -1 : 1;
  const absTotal = Math.abs(total);
  const baseShare = Math.floor(absTotal / uniqueIds.length);
  const remainder = absTotal - baseShare * uniqueIds.length;

  const result: Record<string, number> = {};
  uniqueIds.forEach((id, index) => {
    const share = baseShare + (index < remainder ? 1 : 0);
    result[id] = sign * share;
  });
  return result;
}

/**
 * Split integer paise by percentages (expected sum = 100).
 * Uses the Largest Remainder Method so the sum ALWAYS equals totalPaise exactly.
 */
export function splitByPercentPaise(
  totalPaise: number,
  percentages: Record<string, number>
): { shares: Record<string, number>; percentSum: number; isValid: boolean } {
  const entries = Object.entries(percentages).filter(([, p]) => Number.isFinite(p) && p >= 0);
  const percentSumRaw = entries.reduce((sum, [, p]) => sum + p, 0);
  const percentSum = Math.round(percentSumRaw * 100) / 100;
  const isValid = entries.length > 0 && Math.abs(percentSum - 100) < 0.01;

  if (entries.length === 0) {
    return { shares: {}, percentSum: 0, isValid: false };
  }

  const total = Math.round(totalPaise);
  const exactItems = entries.map(([memberId, percent], index) => {
    const exact = (total * percent) / 100;
    const floored = Math.floor(exact);
    return {
      memberId,
      index,
      floored,
      fraction: exact - floored,
    };
  });

  const currentSum = exactItems.reduce((sum, item) => sum + item.floored, 0);
  let remainder = total - currentSum;

  const sortedByFraction = [...exactItems].sort((a, b) => {
    if (b.fraction !== a.fraction) return b.fraction - a.fraction;
    return a.index - b.index;
  });

  for (let i = 0; i < sortedByFraction.length && remainder > 0; i += 1) {
    sortedByFraction[i].floored += 1;
    remainder -= 1;
  }

  const shares: Record<string, number> = {};
  for (const item of exactItems) {
    shares[item.memberId] = item.floored;
  }

  return { shares, percentSum, isValid };
}

/**
 * Validate custom amount splits against totalPaise.
 */
export function validateCustomSplits(
  totalPaise: number,
  splitsPaise: Record<string, number>
): { sumPaise: number; diffPaise: number; isValid: boolean } {
  const values = Object.values(splitsPaise);
  const sumPaise = values.reduce((sum, v) => sum + Math.round(v), 0);
  const diffPaise = Math.round(totalPaise) - sumPaise;
  const hasNegative = values.some((v) => v < 0);
  return {
    sumPaise,
    diffPaise,
    isValid: totalPaise > 0 && !hasNegative && diffPaise === 0,
  };
}

/**
 * Minimum-transaction settlement algorithm.
 * Takes member balance summaries (using netBalancePaise in integer paise)
 * and computes optimal transfer instructions.
 */
export function calculateSettlementInstructions(
  memberBalances: Pick<MemberBalanceSummary, 'memberId' | 'displayName' | 'netBalancePaise'>[]
): SettlementInstruction[] {
  const debtors = memberBalances
    .filter((m) => m.netBalancePaise < 0)
    .map((m) => ({
      memberId: m.memberId,
      displayName: m.displayName,
      amount: Math.abs(Math.round(m.netBalancePaise)),
    }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = memberBalances
    .filter((m) => m.netBalancePaise > 0)
    .map((m) => ({
      memberId: m.memberId,
      displayName: m.displayName,
      amount: Math.round(m.netBalancePaise),
    }))
    .sort((a, b) => b.amount - a.amount);

  const instructions: SettlementInstruction[] = [];

  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);

    if (transfer > 0) {
      instructions.push({
        id: `${debtor.memberId}->${creditor.memberId}`,
        fromMemberId: debtor.memberId,
        fromMemberName: debtor.displayName,
        toMemberId: creditor.memberId,
        toMemberName: creditor.displayName,
        amountPaise: transfer,
      });
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return instructions;
}

/**
 * Compute complete, exact financial summary for a room period (month, custom range, or all-time).
 *
 * Formulas:
 * - Total Shared Expense = sum of valid shared expenses
 * - Total Personal Expense = sum of valid personal expenses (never affects shared settlement)
 * - Individual Shared Paid = sum of shared expenses paid by member
 * - Individual Assigned Share = sum of expenseSplits for shared expenses
 * - Raw Net Balance = Individual Shared Paid - Individual Assigned Share
 * - Net Balance (outstanding) = Raw Net Balance + Settlements Paid - Settlements Received
 */
export function calculateRoomPeriodSummary(
  members: RoomMember[],
  expenses: Expense[],
  splits: ExpenseSplit[],
  settlements: Settlement[]
): RoomPeriodSummary {
  const memberMap = new Map<string, RoomMember>();
  members.forEach((m) => memberMap.set(m.userId, m));

  // Ensure any historical member referenced in expenses/splits/settlements still gets accounted for
  const ensureMemberEntry = (memberId: string): MemberBalanceSummary => {
    const existing = summaryMap.get(memberId);
    if (existing) return existing;
    const member = memberMap.get(memberId);
    const created: MemberBalanceSummary = {
      memberId,
      displayName: member?.displayName ?? 'Former Member',
      avatarColor: member?.avatarColor ?? '#64748b',
      photoURL: member?.photoURL,
      role: member?.role ?? 'member',
      active: member?.active ?? false,
      totalSharedPaidPaise: 0,
      totalPersonalPaidPaise: 0,
      totalMoneySpentPaise: 0,
      totalAssignedSharePaise: 0,
      rawNetBalancePaise: 0,
      settlementsPaidPaise: 0,
      settlementsReceivedPaise: 0,
      netBalancePaise: 0,
      status: 'settled',
    };
    summaryMap.set(memberId, created);
    return created;
  };

  const summaryMap = new Map<string, MemberBalanceSummary>();
  members.forEach((m) => ensureMemberEntry(m.userId));

  // Index splits by expenseId for O(1) lookup
  const splitsByExpense = new Map<string, ExpenseSplit[]>();
  splits.forEach((s) => {
    const arr = splitsByExpense.get(s.expenseId);
    if (arr) arr.push(s);
    else splitsByExpense.set(s.expenseId, [s]);
  });

  let totalSharedExpensePaise = 0;
  let totalPersonalExpensePaise = 0;
  let sharedExpenseCount = 0;
  let personalExpenseCount = 0;

  for (const exp of expenses) {
    const amount = Math.round(exp.amountPaise);
    const payer = ensureMemberEntry(exp.paidBy);
    payer.totalMoneySpentPaise += amount;

    if (!exp.isShared) {
      totalPersonalExpensePaise += amount;
      personalExpenseCount += 1;
      payer.totalPersonalPaidPaise += amount;
      continue;
    }

    totalSharedExpensePaise += amount;
    sharedExpenseCount += 1;
    payer.totalSharedPaidPaise += amount;

    const expSplits = splitsByExpense.get(exp.id);
    if (expSplits && expSplits.length > 0) {
      for (const sp of expSplits) {
        const participant = ensureMemberEntry(sp.memberId);
        participant.totalAssignedSharePaise += Math.round(sp.sharePaise);
      }
    } else if (exp.participantIds.length > 0) {
      // Defensive fallback if splits haven't hydrated yet
      const equal = splitEqualPaise(amount, exp.participantIds);
      for (const [mId, share] of Object.entries(equal)) {
        const participant = ensureMemberEntry(mId);
        participant.totalAssignedSharePaise += share;
      }
    } else {
      payer.totalAssignedSharePaise += amount;
    }
  }

  let totalSettlementsPaidPaise = 0;
  for (const st of settlements) {
    if (st.status !== 'paid') continue;
    const amount = Math.round(st.amountPaise);
    if (amount <= 0) continue;
    totalSettlementsPaidPaise += amount;
    const from = ensureMemberEntry(st.fromMemberId);
    const to = ensureMemberEntry(st.toMemberId);
    from.settlementsPaidPaise += amount;
    to.settlementsReceivedPaise += amount;
  }

  const memberBalances = Array.from(summaryMap.values()).map((mb) => {
    const rawNet = mb.totalSharedPaidPaise - mb.totalAssignedSharePaise;
    const net = rawNet + mb.settlementsPaidPaise - mb.settlementsReceivedPaise;
    const status: MemberBalanceSummary['status'] =
      net > 0 ? 'receives' : net < 0 ? 'owes' : 'settled';
    return {
      ...mb,
      rawNetBalancePaise: rawNet,
      netBalancePaise: net,
      status,
    };
  });

  // Sort: active members first, then alphabetical
  memberBalances.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });

  const activeCount = members.filter((m) => m.active).length || memberBalances.length || 1;
  const averageSharePerMemberPaise = Math.round(totalSharedExpensePaise / activeCount);
  const instructions = calculateSettlementInstructions(memberBalances);

  return {
    totalRoomExpensePaise: totalSharedExpensePaise + totalPersonalExpensePaise,
    totalSharedExpensePaise,
    totalPersonalExpensePaise,
    totalSettlementsPaidPaise,
    averageSharePerMemberPaise,
    expenseCount: expenses.length,
    sharedExpenseCount,
    personalExpenseCount,
    memberBalances,
    instructions,
  };
}

/**
 * Format a clear human-readable settlement sentence.
 * Example: "Satyam needs to pay Rahul ₹250."
 */
export function formatSettlementSentence(
  instruction: SettlementInstruction,
  currency: CurrencyCode = 'INR',
  currentUserId?: string
): string {
  const amt = formatCurrency(instruction.amountPaise, currency);
  if (currentUserId && instruction.fromMemberId === currentUserId) {
    return `You need to pay ${instruction.toMemberName} ${amt}.`;
  }
  if (currentUserId && instruction.toMemberId === currentUserId) {
    return `${instruction.fromMemberName} needs to pay you ${amt}.`;
  }
  return `${instruction.fromMemberName} needs to pay ${instruction.toMemberName} ${amt}.`;
}
