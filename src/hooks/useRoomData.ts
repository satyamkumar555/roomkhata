import { useMemo } from 'react';
import { useAppStore, getAllCategoriesForRoom } from '../store/useAppStore';
import { calculateRoomPeriodSummary } from '../utils/money';
import { formatMonthLabel, getMonthKey, matchesPeriod } from '../utils/date';
import { RoomMember } from '../types';

export function useRoomData() {
  const user = useAppStore((s) => s.user);
  const rooms = useAppStore((s) => s.rooms);
  const activeRoomId = useAppStore((s) => s.activeRoomId);
  const periodFilter = useAppStore((s) => s.periodFilter);
  const members = useAppStore((s) => s.members);
  const expenses = useAppStore((s) => s.expenses);
  const splits = useAppStore((s) => s.splits);
  const settlements = useAppStore((s) => s.settlements);
  const customCategories = useAppStore((s) => s.customCategories);
  const customPeriods = useAppStore((s) => s.customPeriods);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const activeMembers = useMemo(
    () => members.filter((m) => m.active),
    [members]
  );

  const isOwner = Boolean(activeRoom && user && activeRoom.ownerId === user.uid);

  const categories = useMemo(
    () => getAllCategoriesForRoom(customCategories),
    [customCategories]
  );

  // Defensive privacy guard: personal expenses (`isShared === false`) are ONLY visible to their creator
  const visibleExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.isShared || (user && e.createdBy === user.uid)
      ),
    [expenses, user]
  );

  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    const nowKey = getMonthKey(new Date().toISOString());
    keys.add(nowKey);
    visibleExpenses.forEach((e) => keys.add(e.monthKey || getMonthKey(e.date)));
    settlements.forEach((s) => keys.add(s.monthKey || getMonthKey(s.paymentDate)));
    if (periodFilter.type === 'month') keys.add(periodFilter.monthKey);
    return Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((mk) => ({ key: mk, label: formatMonthLabel(mk) }));
  }, [visibleExpenses, settlements, periodFilter]);

  const periodExpenses = useMemo(
    () => visibleExpenses.filter((e) => matchesPeriod(e.date, periodFilter)),
    [visibleExpenses, periodFilter]
  );

  const periodExpenseIds = useMemo(
    () => new Set(periodExpenses.map((e) => e.id)),
    [periodExpenses]
  );

  const periodSplits = useMemo(
    () => splits.filter((sp) => periodExpenseIds.has(sp.expenseId)),
    [splits, periodExpenseIds]
  );

  const periodSettlements = useMemo(
    () => settlements.filter((st) => matchesPeriod(st.paymentDate, periodFilter)),
    [settlements, periodFilter]
  );

  const summary = useMemo(
    () => calculateRoomPeriodSummary(members, periodExpenses, periodSplits, periodSettlements),
    [members, periodExpenses, periodSplits, periodSettlements]
  );

  const memberById = useMemo(() => {
    const map = new Map<string, RoomMember>();
    members.forEach((m) => map.set(m.userId, m));
    return map;
  }, [members]);

  const myBalance = useMemo(
    () =>
      user ? summary.memberBalances.find((m) => m.memberId === user.uid) ?? null : null,
    [summary, user]
  );

  return {
    user,
    rooms,
    activeRoom,
    isOwner,
    periodFilter,
    members,
    activeMembers,
    memberById,
    categories,
    customCategories,
    customPeriods,
    availableMonths,
    expenses: visibleExpenses,
    splits,
    settlements,
    periodExpenses,
    periodSplits,
    periodSettlements,
    summary,
    myBalance,
    currency: activeRoom?.currency ?? user?.defaultCurrency ?? 'INR',
  };
}
