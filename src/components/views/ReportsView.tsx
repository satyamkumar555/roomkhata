import { useMemo, useState } from 'react';
import {
  FileDown,
  Printer,
  FileSpreadsheet,
  Calendar,
  Users,
  PieChart as PieChartIcon,
  ListOrdered,
  ArrowLeftRight,
} from 'lucide-react';
import { useRoomData } from '../../hooks/useRoomData';
import { formatCurrency, formatSettlementSentence } from '../../utils/money';
import { formatDisplayDate } from '../../utils/date';
import { exportExpensesCSV, exportReportPDF } from '../../utils/export';
import { useAppStore } from '../../store/useAppStore';

type ReportTab = 'monthly' | 'member' | 'category' | 'date' | 'settlement';

export function ReportsView() {
  const addToast = useAppStore((s) => s.addToast);
  const {
    activeRoom,
    periodFilter,
    members,
    memberById,
    categories,
    periodExpenses,
    periodSettlements,
    summary,
    currency,
  } = useRoomData();

  const [tab, setTab] = useState<ReportTab>('monthly');

  const categoryReport = useMemo(() => {
    const map = new Map<string, { name: string; color: string; count: number; totalPaise: number; sharedPaise: number }>();
    periodExpenses.forEach((e) => {
      const cat = categories.find((c) => c.id === e.categoryId);
      const curr = map.get(e.categoryId) ?? {
        name: e.categoryName,
        color: cat?.color ?? '#64748b',
        count: 0,
        totalPaise: 0,
        sharedPaise: 0,
      };
      curr.count += 1;
      curr.totalPaise += e.amountPaise;
      if (e.isShared) curr.sharedPaise += e.amountPaise;
      map.set(e.categoryId, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.totalPaise - a.totalPaise);
  }, [periodExpenses, categories]);

  const dateReport = useMemo(() => {
    const map = new Map<string, { date: string; count: number; totalPaise: number; items: typeof periodExpenses }>();
    periodExpenses.forEach((e) => {
      const curr = map.get(e.date) ?? { date: e.date, count: 0, totalPaise: 0, items: [] };
      curr.count += 1;
      curr.totalPaise += e.amountPaise;
      curr.items.push(e);
      map.set(e.date, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [periodExpenses]);

  if (!activeRoom) return null;

  const handleDownloadPDF = () => {
    exportReportPDF({
      room: activeRoom,
      periodLabel: periodFilter.label,
      members,
      expenses: periodExpenses,
      settlements: periodSettlements,
      summary,
    });
    addToast('PDF report downloaded!', 'success');
  };

  const handleDownloadCSV = () => {
    exportExpensesCSV({
      room: activeRoom,
      periodLabel: periodFilter.label,
      members,
      expenses: periodExpenses,
      settlements: periodSettlements,
      summary,
    });
    addToast('CSV report exported!', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  const TABS: { id: ReportTab; label: string; icon: typeof Calendar }[] = [
    { id: 'monthly', label: 'Room Report', icon: Calendar },
    { id: 'member', label: 'By Member', icon: Users },
    { id: 'category', label: 'By Category', icon: PieChartIcon },
    { id: 'date', label: 'By Date', icon: ListOrdered },
    { id: 'settlement', label: 'Settlements', icon: ArrowLeftRight },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header & Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Reports & Exports
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeRoom.name} • {periodFilter.label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-2xs transition-colors"
          >
            <FileDown className="w-4 h-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print A4
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 text-xs font-semibold transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-print">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors border ${
                active
                  ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Printable A4 Sheet */}
      <div className="print-container bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        {/* Print header */}
        <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              RoomKhata Report
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              {activeRoom.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Period: {periodFilter.label} • Generated {formatDisplayDate(new Date().toISOString())}
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Total Shared Expense
            </div>
            <div className="text-2xl font-extrabold text-teal-700 dark:text-teal-300 tabular-nums">
              {formatCurrency(summary.totalSharedExpensePaise, currency)}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              All (incl. personal): {formatCurrency(summary.totalRoomExpensePaise, currency)}
            </div>
          </div>
        </div>

        {/* 1. Monthly Room Report */}
        {tab === 'monthly' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-500">Total Expenses</div>
                <div className="text-base font-bold tabular-nums mt-0.5">
                  {formatCurrency(summary.totalRoomExpensePaise, currency)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-500">Shared Total</div>
                <div className="text-base font-bold text-teal-700 dark:text-teal-300 tabular-nums mt-0.5">
                  {formatCurrency(summary.totalSharedExpensePaise, currency)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-500">My Personal (Private)</div>
                <div className="text-base font-bold text-indigo-700 dark:text-indigo-300 tabular-nums mt-0.5">
                  {formatCurrency(summary.totalPersonalExpensePaise, currency)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="text-[11px] text-slate-500">Avg. Share / Member</div>
                <div className="text-base font-bold tabular-nums mt-0.5">
                  {formatCurrency(summary.averageSharePerMemberPaise, currency)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="text-left py-2 pr-3">Date</th>
                    <th className="text-left py-2 pr-3">Expense</th>
                    <th className="text-left py-2 pr-3">Category</th>
                    <th className="text-left py-2 pr-3">Paid By</th>
                    <th className="text-left py-2 pr-3">Type</th>
                    <th className="text-right py-2">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {periodExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No expenses found in this period.
                      </td>
                    </tr>
                  ) : (
                    [...periodExpenses]
                      .sort((a, b) => a.date.localeCompare(b.date))
                      .map((e) => (
                        <tr key={e.id}>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                            {formatDisplayDate(e.date)}
                          </td>
                          <td className="py-2.5 pr-3 font-medium">
                            {e.title}
                            {e.description && (
                              <div className="text-[11px] text-slate-400 font-normal">
                                {e.description}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">
                            {e.categoryName}
                          </td>
                          <td className="py-2.5 pr-3">
                            {memberById.get(e.paidBy)?.displayName ?? 'Former'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                e.isShared
                                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                                  : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              }`}
                            >
                              {e.isShared ? 'Shared' : 'Personal'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-bold tabular-nums">
                            {formatCurrency(e.amountPaise, currency)}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. Individual Member Report (all 7 required metrics!) */}
        {tab === 'member' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="text-left py-2 pr-3">Member</th>
                  <th className="text-right py-2 px-2">Total Spent</th>
                  <th className="text-right py-2 px-2">Shared Paid</th>
                  <th className="text-right py-2 px-2">Personal</th>
                  <th className="text-right py-2 px-2">Assigned Share</th>
                  <th className="text-right py-2 px-2">Settled Paid</th>
                  <th className="text-right py-2 px-2">Settled Rcvd</th>
                  <th className="text-right py-2 pl-2">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.memberBalances.map((mb) => (
                  <tr key={mb.memberId}>
                    <td className="py-3 pr-3 font-bold">{mb.displayName}</td>
                    <td className="py-3 px-2 text-right font-semibold tabular-nums">
                      {formatCurrency(mb.totalMoneySpentPaise, currency)}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums">
                      {formatCurrency(mb.totalSharedPaidPaise, currency)}
                    </td>
                    <td className="py-3 px-2 text-right text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {formatCurrency(mb.totalPersonalPaidPaise, currency)}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums">
                      {formatCurrency(mb.totalAssignedSharePaise, currency)}
                    </td>
                    <td className="py-3 px-2 text-right text-emerald-600 tabular-nums">
                      {formatCurrency(mb.settlementsPaidPaise, currency)}
                    </td>
                    <td className="py-3 px-2 text-right text-sky-600 tabular-nums">
                      {formatCurrency(mb.settlementsReceivedPaise, currency)}
                    </td>
                    <td
                      className={`py-3 pl-2 text-right font-extrabold tabular-nums ${
                        mb.netBalancePaise > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : mb.netBalancePaise < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {formatCurrency(mb.netBalancePaise, currency, { showSign: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. Category-wise Report */}
        {tab === 'category' && (
          <div className="space-y-3">
            {categoryReport.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">
                No expenses recorded in this period.
              </p>
            ) : (
              categoryReport.map((cat) => {
                const pct =
                  summary.totalRoomExpensePaise > 0
                    ? Math.round((cat.totalPaise / summary.totalRoomExpensePaise) * 100)
                    : 0;
                return (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-semibold">{cat.name}</span>
                        <span className="text-xs text-slate-400">
                          ({cat.count} {cat.count === 1 ? 'item' : 'items'})
                        </span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-xs text-slate-500">{pct}%</span>
                        <span className="font-bold">
                          {formatCurrency(cat.totalPaise, currency)}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 4. Date-wise Report */}
        {tab === 'date' && (
          <div className="space-y-3">
            {dateReport.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">
                No expenses recorded in this period.
              </p>
            ) : (
              dateReport.map((group) => (
                <div
                  key={group.date}
                  className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-xs font-bold">{formatDisplayDate(group.date)}</span>
                    <span className="text-xs font-extrabold tabular-nums">
                      {formatCurrency(group.totalPaise, currency)} ({group.count})
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.items.map((e) => (
                      <div
                        key={e.id}
                        className="px-4 py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-medium">{e.title}</span>{' '}
                          <span className="text-slate-400">
                            • {memberById.get(e.paidBy)?.displayName ?? 'Member'} •{' '}
                            {e.isShared ? 'Shared' : 'Personal'}
                          </span>
                        </div>
                        <span className="font-bold tabular-nums">
                          {formatCurrency(e.amountPaise, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* 5. Settlement Report */}
        {tab === 'settlement' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Pending Settlement Instructions
              </h3>
              {summary.instructions.length === 0 ? (
                <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                  All balances are settled up!
                </p>
              ) : (
                <div className="space-y-2">
                  {summary.instructions.map((ins) => (
                    <div
                      key={ins.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 text-sm"
                    >
                      <span className="font-semibold">
                        {formatSettlementSentence(ins, currency)}
                      </span>
                      <span className="font-extrabold tabular-nums">
                        {formatCurrency(ins.amountPaise, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recorded Settlement Payments
              </h3>
              {periodSettlements.length === 0 ? (
                <p className="text-xs text-slate-400">No payments recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden">
                  {periodSettlements.map((s) => (
                    <div key={s.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold">
                          {memberById.get(s.fromMemberId)?.displayName ?? 'Member'} →{' '}
                          {memberById.get(s.toMemberId)?.displayName ?? 'Member'}
                        </span>
                        <span className="text-slate-500">
                          {' '}
                          • {formatDisplayDate(s.paymentDate)} •{' '}
                          {s.status === 'paid' ? 'Paid' : 'Pending'}
                          {s.note ? ` • ${s.note}` : ''}
                        </span>
                      </div>
                      <span className="font-bold tabular-nums">
                        {formatCurrency(s.amountPaise, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
