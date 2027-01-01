import { useMemo } from 'react';
import {
  Wallet,
  Users,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingUp,
  Plus,
  ChevronRight,
  CheckCircle2,
  User,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { formatCurrency, formatSettlementSentence, fromPaise } from '../../utils/money';
import { formatDisplayDate, formatShortMonthLabel, getMonthKey } from '../../utils/date';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Avatar } from '../ui/Avatar';
import { InfoTip } from '../ui/InfoTip';

export function DashboardView() {
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openExpenseModal = useAppStore((s) => s.openExpenseModal);
  const pendingJoinRequests = useAppStore((s) => s.pendingJoinRequests);

  const {
    activeRoom,
    periodFilter,
    activeMembers,
    memberById,
    categories,
    expenses,
    periodExpenses,
    summary,
    myBalance,
    currency,
    user,
  } = useRoomData();

  const recentExpenses = useMemo(() => periodExpenses.slice(0, 6), [periodExpenses]);

  // Monthly trend data across all stored months (last 6 months)
  const monthlyTrendData = useMemo(() => {
    const map = new Map<string, { shared: number; personal: number }>();
    expenses.forEach((e) => {
      const mk = e.monthKey || getMonthKey(e.date);
      const curr = map.get(mk) ?? { shared: 0, personal: 0 };
      if (e.isShared) curr.shared += e.amountPaise;
      else curr.personal += e.amountPaise;
      map.set(mk, curr);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([mk, vals]) => ({
        month: formatShortMonthLabel(mk),
        Shared: fromPaise(vals.shared),
        Personal: fromPaise(vals.personal),
      }));
  }, [expenses]);

  // Member-wise spending chart (Paid vs Assigned Share)
  const memberChartData = useMemo(
    () =>
      summary.memberBalances
        .filter((m) => m.active || m.totalSharedPaidPaise > 0 || m.totalAssignedSharePaise > 0)
        .map((m) => ({
          name: m.displayName.length > 10 ? `${m.displayName.slice(0, 9)}…` : m.displayName,
          Paid: fromPaise(m.totalSharedPaidPaise),
          Share: fromPaise(m.totalAssignedSharePaise),
        })),
    [summary.memberBalances]
  );

  const categoryMap = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c]));
    return map;
  }, [categories]);

  const myNetPaise = myBalance?.netBalancePaise ?? 0;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Hero Balance Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white p-5 sm:p-6 shadow-xl shadow-teal-900/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200">
              <span>{activeRoom?.name}</span>
              <span>•</span>
              <span>{periodFilter.label}</span>
            </div>
            <div className="text-xs uppercase tracking-wider text-teal-200/80 pt-1">
              Total Shared Room Expenses
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight">
              {formatCurrency(summary.totalSharedExpensePaise, currency)}
            </div>
            {summary.totalPersonalExpensePaise > 0 && (
              <div className="text-xs text-teal-100/80 tabular-nums">
                + {formatCurrency(summary.totalPersonalExpensePaise, currency)} my personal (private)
              </div>
            )}
          </div>

          {/* My Balance pill */}
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:min-w-[230px]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-100">
              My Balance
            </div>
            <div className="flex items-center gap-2 mt-1">
              {myNetPaise > 0 ? (
                <ArrowDownLeft className="w-5 h-5 text-emerald-300" />
              ) : myNetPaise < 0 ? (
                <ArrowUpRight className="w-5 h-5 text-rose-300" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-300" />
              )}
              <span
                className={`text-2xl font-extrabold tabular-nums ${
                  myNetPaise > 0
                    ? 'text-emerald-300'
                    : myNetPaise < 0
                      ? 'text-rose-200'
                      : 'text-white'
                }`}
              >
                {formatCurrency(myNetPaise, currency, { showSign: true })}
              </span>
            </div>
            <div className="text-xs text-teal-100/90 mt-1">
              {myNetPaise > 0
                ? 'You should receive money'
                : myNetPaise < 0
                  ? 'You owe money to roommates'
                  : 'All settled up!'}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Total Expenses</span>
            <Wallet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold mt-2 tabular-nums">
            {formatCurrency(summary.totalRoomExpensePaise, currency)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.expenseCount} {summary.expenseCount === 1 ? 'entry' : 'entries'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Per-Person Share</span>
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold mt-2 tabular-nums">
            {formatCurrency(summary.averageSharePerMemberPaise, currency)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {activeMembers.length} active {activeMembers.length === 1 ? 'member' : 'members'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">My Contribution</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold mt-2 tabular-nums">
            {formatCurrency(myBalance?.totalSharedPaidPaise ?? 0, currency)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Share: {formatCurrency(myBalance?.totalAssignedSharePaise ?? 0, currency)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">My Personal</span>
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold mt-2 tabular-nums">
            {formatCurrency(myBalance?.totalPersonalPaidPaise ?? 0, currency)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Excluded from splits
          </div>
        </div>
      </div>

      {/* Pending Join Request Alert (Host Only) */}
      {pendingJoinRequests.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Join Approval Needed ({pendingJoinRequests.length})
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
              {pendingJoinRequests[0].displayName} wants to join this room
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
          >
            Review
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pending settlement callout */}
      {summary.instructions.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Pending Settlements ({summary.instructions.length})
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {formatSettlementSentence(summary.instructions[0], currency, user?.uid)}
            </div>
            {summary.instructions.length > 1 && (
              <div className="text-xs text-slate-600 dark:text-slate-400">
                + {summary.instructions.length - 1} more transfer
                {summary.instructions.length > 2 ? 's' : ''}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('settlements')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 transition-colors"
          >
            Settle Up
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-1.5">
            Monthly Expense Trend
            <InfoTip text="Compares shared and personal spending across recent months." />
          </h3>
          {monthlyTrendData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrendData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: number) => formatCurrency(Math.round(val * 100), currency)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Shared" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Personal" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              Add expenses to see monthly spending trends.
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-1.5">
            Member-wise Spending
            <InfoTip text={`Shared amount paid vs assigned share per member for ${periodFilter.label}.`} />
          </h3>
          {memberChartData.length > 0 && summary.totalSharedExpensePaise > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={memberChartData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: number) => formatCurrency(Math.round(val * 100), currency)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Paid" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Share" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              Add shared expenses to compare member spending.
            </div>
          )}
        </div>
      </div>

      {/* Recent Expenses */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Expenses
          </h3>
          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-0.5"
          >
            View All
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentExpenses.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No expenses recorded for {periodFilter.label} yet.
            </p>
            <button
              type="button"
              onClick={() => openExpenseModal(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add First Expense
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentExpenses.map((exp) => {
              const cat = categoryMap.get(exp.categoryId);
              const payer = memberById.get(exp.paidBy);
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => openExpenseModal(exp.id)}
                  className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
                >
                  {/* LEFT: Expense name and date */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat?.color ?? '#64748b'}18` }}
                    >
                      <CategoryIcon
                        icon={cat?.icon ?? 'Tag'}
                        color={cat?.color ?? '#64748b'}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {exp.title}
                        </span>
                        {exp.lastEditedAt && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                            Edited
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                            exp.isShared
                              ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
                              : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                          }`}
                        >
                          {exp.isShared ? 'Shared' : 'Personal'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>{formatDisplayDate(exp.date)}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 truncate">
                          <Avatar
                            name={payer?.displayName ?? 'Member'}
                            color={payer?.avatarColor}
                            photoURL={payer?.photoURL}
                            size="xs"
                            className="w-4 h-4 text-[8px] ring-0"
                          />
                          Paid by {payer?.displayName ?? 'Former'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT: Amount in ₹ */}
                  <div className="text-right shrink-0">
                    <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatCurrency(exp.amountPaise, currency)}
                    </div>
                    <div className="text-[10px] text-slate-400">{exp.categoryName}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
