import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  Clock,
  Trash2,
  Plus,
  Wallet,
  Scale,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import {
  formatCurrency,
  formatSettlementSentence,
  paiseToInputString,
  toPaise,
} from '../../utils/money';
import { formatDisplayDate, todayDateString } from '../../utils/date';
import { SettlementInstruction } from '../../types';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { InfoTip } from '../ui/InfoTip';
import { CURRENCIES } from '../../constants';

export function SettlementsView() {
  const recordSettlement = useAppStore((s) => s.recordSettlement);
  const updateSettlementStatus = useAppStore((s) => s.updateSettlementStatus);
  const deleteSettlement = useAppStore((s) => s.deleteSettlement);

  const {
    user,
    activeMembers,
    memberById,
    periodSettlements,
    periodFilter,
    summary,
    myBalance,
    currency,
  } = useRoomData();

  const currencySymbol = CURRENCIES[currency]?.symbol ?? '₹';

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayDateString());
  const [note, setNote] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [submitting, setSubmitting] = useState(false);

  const myInstructionsToPay = useMemo(
    () => summary.instructions.filter((i) => i.fromMemberId === user?.uid),
    [summary.instructions, user?.uid]
  );

  const myInstructionsToReceive = useMemo(
    () => summary.instructions.filter((i) => i.toMemberId === user?.uid),
    [summary.instructions, user?.uid]
  );

  const filteredSettlements = useMemo(
    () =>
      periodSettlements.filter((st) =>
        statusFilter === 'all' ? true : st.status === statusFilter
      ),
    [periodSettlements, statusFilter]
  );

  const openMarkPaid = (ins: SettlementInstruction) => {
    setFromId(ins.fromMemberId);
    setToId(ins.toMemberId);
    setAmountStr(paiseToInputString(ins.amountPaise));
    setPaymentDate(todayDateString());
    setNote('');
    setPayModalOpen(true);
  };

  const openManualSettlement = () => {
    setFromId(activeMembers[0]?.userId ?? '');
    setToId(activeMembers[1]?.userId ?? activeMembers[0]?.userId ?? '');
    setAmountStr('');
    setPaymentDate(todayDateString());
    setNote('');
    setPayModalOpen(true);
  };

  const handleSaveSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = toPaise(amountStr);
    if (!fromId || !toId || fromId === toId || amountPaise <= 0) return;

    setSubmitting(true);
    try {
      await recordSettlement({
        fromMemberId: fromId,
        toMemberId: toId,
        amountPaise,
        paymentDate,
        note,
        status: 'paid',
        periodKey: periodFilter.label,
      });
      setPayModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            Settlements
            <InfoTip
              title="How Settlements Work"
              text="Calculated using a minimum-transfer algorithm from shared expenses only. Marking a payment as paid never modifies historical expenses."
            />
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {periodFilter.label}
          </p>
        </div>

        {activeMembers.length >= 2 && (
          <button
            type="button"
            onClick={openManualSettlement}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Record Payment
          </button>
        )}
      </div>

      {/* Totals overview: Total Room, Total Shared, Total Personal */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Room Expenses</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold mt-1.5 tabular-nums">
            {formatCurrency(summary.totalRoomExpensePaise, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Shared + Personal</div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-teal-200 dark:border-teal-900/60">
          <div className="flex items-center justify-between text-xs font-medium text-teal-700 dark:text-teal-400">
            <span>Total Shared Expenses</span>
            <Scale className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1.5 text-teal-800 dark:text-teal-300 tabular-nums">
            {formatCurrency(summary.totalSharedExpensePaise, currency)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.sharedExpenseCount} split expenses
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-indigo-200 dark:border-indigo-900/60">
          <div className="flex items-center justify-between text-xs font-medium text-indigo-700 dark:text-indigo-400">
            <span>My Personal (Private)</span>
            <Wallet className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1.5 text-indigo-800 dark:text-indigo-300 tabular-nums">
            {formatCurrency(summary.totalPersonalExpensePaise, currency)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Only visible to you
          </div>
        </div>
      </div>

      {/* Personal 6-point summary */}
      {myBalance && (
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white p-5 sm:p-6 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                Your Personal Settlement Snapshot
              </div>
              <div className="text-lg font-bold mt-0.5">{myBalance.displayName}</div>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                myBalance.status === 'receives'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : myBalance.status === 'owes'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-white/10 text-white'
              }`}
            >
              {myBalance.status === 'receives' ? (
                <ArrowDownLeft className="w-3.5 h-3.5" />
              ) : myBalance.status === 'owes' ? (
                <ArrowUpRight className="w-3.5 h-3.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              {myBalance.status === 'receives'
                ? `You receive ${formatCurrency(myBalance.netBalancePaise, currency)}`
                : myBalance.status === 'owes'
                  ? `You owe ${formatCurrency(Math.abs(myBalance.netBalancePaise), currency)}`
                  : 'All settled up'}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white/10 rounded-xl p-3">
              <div className="text-slate-300">You Spent (Shared)</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {formatCurrency(myBalance.totalSharedPaidPaise, currency)}
              </div>
            </div>
            <div className="bg-white/10 rounded-xl p-3">
              <div className="text-slate-300">Your Assigned Share</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {formatCurrency(myBalance.totalAssignedSharePaise, currency)}
              </div>
            </div>
            <div className="bg-white/10 rounded-xl p-3">
              <div className="text-slate-300">You Owe</div>
              <div className="text-base font-bold mt-0.5 text-rose-300 tabular-nums">
                {formatCurrency(
                  myBalance.netBalancePaise < 0 ? Math.abs(myBalance.netBalancePaise) : 0,
                  currency
                )}
              </div>
            </div>
            <div className="bg-white/10 rounded-xl p-3">
              <div className="text-slate-300">You Receive</div>
              <div className="text-base font-bold mt-0.5 text-emerald-300 tabular-nums">
                {formatCurrency(myBalance.netBalancePaise > 0 ? myBalance.netBalancePaise : 0, currency)}
              </div>
            </div>
          </div>

          {(myInstructionsToPay.length > 0 || myInstructionsToReceive.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-1">
                <div className="font-semibold text-rose-300">Whom You Need to Pay</div>
                {myInstructionsToPay.length === 0 ? (
                  <div className="text-slate-400">Nobody! You owe nothing.</div>
                ) : (
                  myInstructionsToPay.map((i) => (
                    <div key={i.id} className="font-medium text-white">
                      • {i.toMemberName}:{' '}
                      <span className="font-bold tabular-nums">
                        {formatCurrency(i.amountPaise, currency)}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-1">
                <div className="font-semibold text-emerald-300">Who Needs to Pay You</div>
                {myInstructionsToReceive.length === 0 ? (
                  <div className="text-slate-400">Nobody owes you right now.</div>
                ) : (
                  myInstructionsToReceive.map((i) => (
                    <div key={i.id} className="font-medium text-white">
                      • {i.fromMemberName}:{' '}
                      <span className="font-bold tabular-nums">
                        {formatCurrency(i.amountPaise, currency)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Actionable Settlement Plan ("Satyam needs to pay Rahul ₹250.") */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Suggested Settlements ({summary.instructions.length})
          </h2>
        </div>

        {summary.instructions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Everyone is settled up!
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No pending balances remain for {periodFilter.label}.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {summary.instructions.map((ins) => {
              const fromMem = memberById.get(ins.fromMemberId);
              const toMem = memberById.get(ins.toMemberId);
              return (
                <div
                  key={ins.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center -space-x-2 shrink-0">
                      <Avatar
                        name={ins.fromMemberName}
                        color={fromMem?.avatarColor ?? '#ef4444'}
                        photoURL={fromMem?.photoURL}
                        size="sm"
                      />
                      <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center z-10 border border-white dark:border-slate-900">
                        <ArrowRight className="w-3 h-3 text-slate-600 dark:text-slate-300" />
                      </div>
                      <Avatar
                        name={ins.toMemberName}
                        color={toMem?.avatarColor ?? '#10b981'}
                        photoURL={toMem?.photoURL}
                        size="sm"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {formatSettlementSentence(ins, currency)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {ins.fromMemberName} owes {ins.toMemberName}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-lg font-extrabold text-teal-700 dark:text-teal-300 tabular-nums">
                      {formatCurrency(ins.amountPaise, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openMarkPaid(ins)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark as Paid
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Member Balance Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Member-wise Balances
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="text-left px-4 py-2.5 font-semibold">Member</th>
                <th className="text-right px-3 py-2.5 font-semibold">Shared Paid</th>
                <th className="text-right px-3 py-2.5 font-semibold">Share</th>
                <th className="text-right px-3 py-2.5 font-semibold">Settled</th>
                <th className="text-right px-4 py-2.5 font-semibold">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.memberBalances.map((mb) => (
                <tr key={mb.memberId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        name={mb.displayName}
                        color={mb.avatarColor}
                        photoURL={mb.photoURL}
                        size="sm"
                      />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {mb.displayName}
                          {mb.memberId === user?.uid ? ' (You)' : ''}
                        </div>
                        {mb.totalPersonalPaidPaise > 0 && (
                          <div className="text-[10px] text-indigo-600 dark:text-indigo-400 tabular-nums">
                            Personal: {formatCurrency(mb.totalPersonalPaidPaise, currency)}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">
                    {formatCurrency(mb.totalSharedPaidPaise, currency)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                    {formatCurrency(mb.totalAssignedSharePaise, currency)}
                  </td>
                  <td className="px-3 py-3 text-right text-xs text-slate-500 tabular-nums">
                    {mb.settlementsPaidPaise > 0 || mb.settlementsReceivedPaise > 0 ? (
                      <div>
                        {mb.settlementsPaidPaise > 0 && (
                          <div className="text-emerald-600">
                            +{formatCurrency(mb.settlementsPaidPaise, currency)} paid
                          </div>
                        )}
                        {mb.settlementsReceivedPaise > 0 && (
                          <div className="text-sky-600">
                            -{formatCurrency(mb.settlementsReceivedPaise, currency)} rcvd
                          </div>
                        )}
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div
                      className={`font-extrabold tabular-nums ${
                        mb.netBalancePaise > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : mb.netBalancePaise < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {formatCurrency(mb.netBalancePaise, currency, { showSign: true })}
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {mb.status === 'receives'
                        ? 'Gets back'
                        : mb.status === 'owes'
                          ? 'Owes'
                          : 'Clear'}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Settlement Payment History */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Settlement History ({filteredSettlements.length})
          </h2>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['all', 'paid', 'pending'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredSettlements.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No settlement payments recorded in {periodFilter.label}.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredSettlements.map((st) => {
              const fromName = memberById.get(st.fromMemberId)?.displayName ?? 'Member';
              const toName = memberById.get(st.toMemberId)?.displayName ?? 'Member';
              const isPaid = st.status === 'paid';
              return (
                <div
                  key={st.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {fromName} paid {toName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {isPaid ? 'Paid' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {formatDisplayDate(st.paymentDate)}
                      {st.note ? ` • ${st.note}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-extrabold tabular-nums">
                      {formatCurrency(st.amountPaise, currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateSettlementStatus(st.id, isPaid ? 'pending' : 'paid')
                      }
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      {isPaid ? 'Mark Pending' : 'Mark Paid'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this settlement record?')) {
                          void deleteSettlement(st.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete settlement"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mark as Paid Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Record Settlement Payment"
      >
        <form onSubmit={handleSaveSettlement} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                From (Payer)
              </label>
              <select
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                required
              >
                {activeMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                To (Receiver)
              </label>
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                required
              >
                {activeMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Amount ({currency}) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">
                  {currencySymbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Payment Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Paid via GPay / PhonePe / Cash"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {fromId && toId && fromId === toId && (
            <p className="text-xs text-rose-600 font-medium">
              Payer and receiver must be different members.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || fromId === toId || toPaise(amountStr) <= 0}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Saving…' : 'Confirm Paid'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
