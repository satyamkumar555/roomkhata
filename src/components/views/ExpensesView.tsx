import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Filter,
  X,
  Receipt,
  Lock,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { formatCurrency } from '../../utils/money';
import { formatDisplayDate, formatEditTimestamp } from '../../utils/date';
import { CategoryIcon } from '../ui/CategoryIcon';
import { Avatar } from '../ui/Avatar';

export function ExpensesView() {
  const openExpenseModal = useAppStore((s) => s.openExpenseModal);
  const deleteExpense = useAppStore((s) => s.deleteExpense);

  const {
    user,
    periodExpenses,
    periodSplits,
    categories,
    members,
    memberById,
    currency,
    periodFilter,
  } = useRoomData();

  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'shared' | 'personal'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const splitsByExpense = useMemo(() => {
    const map = new Map<string, typeof periodSplits>();
    periodSplits.forEach((sp) => {
      const arr = map.get(sp.expenseId);
      if (arr) arr.push(sp);
      else map.set(sp.expenseId, [sp]);
    });
    return map;
  }, [periodSplits]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodExpenses.filter((exp) => {
      if (categoryFilter !== 'all' && exp.categoryId !== categoryFilter) return false;
      if (memberFilter !== 'all' && exp.paidBy !== memberFilter) return false;
      if (typeFilter === 'shared' && !exp.isShared) return false;
      if (typeFilter === 'personal' && exp.isShared) return false;
      if (dateFilter && exp.date !== dateFilter) return false;
      if (q) {
        const payerName = memberById.get(exp.paidBy)?.displayName.toLowerCase() ?? '';
        const match =
          exp.title.toLowerCase().includes(q) ||
          exp.categoryName.toLowerCase().includes(q) ||
          (exp.description ?? '').toLowerCase().includes(q) ||
          payerName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [periodExpenses, search, categoryFilter, memberFilter, typeFilter, dateFilter, memberById]);

  const filteredTotalPaise = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amountPaise, 0),
    [filteredExpenses]
  );

  const hasActiveFilter =
    categoryFilter !== 'all' || memberFilter !== 'all' || typeFilter !== 'all' || dateFilter !== '';

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setMemberFilter('all');
    setTypeFilter('all');
    setDateFilter('');
  };

  const handleDelete = (id: string, title: string) => {
    if (window.confirm(`Delete expense "${title}"? Balances will recalculate automatically.`)) {
      void deleteExpense(id);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Expenses
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {periodFilter.label} • {filteredExpenses.length}{' '}
            {filteredExpenses.length === 1 ? 'item' : 'items'} • Total{' '}
            <strong className="text-slate-800 dark:text-slate-100 tabular-nums">
              {formatCurrency(filteredTotalPaise, currency)}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => openExpenseModal(null)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      </div>

      {/* Search & Filter bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses, categories, or payer…"
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              showFilters || hasActiveFilter
                ? 'bg-teal-50 border-teal-400 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
          </button>
          {(hasActiveFilter || search) && (
            <button
              type="button"
              onClick={clearFilters}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Clear filters"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Type quick pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'all', label: 'All Expenses' },
            { id: 'shared', label: 'Shared Only' },
            { id: 'personal', label: 'Personal Only' },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setTypeFilter(pill.id as 'all' | 'shared' | 'personal')}
              className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition-colors ${
                typeFilter === pill.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Category
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Paid By Member
              </label>
              <select
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              >
                <option value="all">All Members</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.displayName} {!m.active ? '(Former)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Exact Date
              </label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Expense List: LEFT = Name + Date + Payer, RIGHT = Amount in ₹ */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {filteredExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 mx-auto flex items-center justify-center text-slate-400">
              <Receipt className="w-6 h-6" />
            </div>
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No matching expenses
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hasActiveFilter || search
                ? 'Try clearing your search or filters.'
                : 'Tap "Add Expense" to log your first shared or personal expense.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredExpenses.map((exp) => {
              const cat = categoryMap.get(exp.categoryId);
              const payer = memberById.get(exp.paidBy);
              const expSplits = splitsByExpense.get(exp.id) ?? [];
              const creatorName = memberById.get(exp.createdBy)?.displayName ?? payer?.displayName ?? 'Member';
              const canEdit = !exp.createdBy || exp.createdBy === user?.uid;
              const editHistory = exp.editHistory ?? [];
              const isExpanded = expandedHistoryId === exp.id;

              return (
                <div
                  key={exp.id}
                  className="px-4 sm:px-5 py-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* LEFT SIDE: Expense name and date */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: `${cat?.color ?? '#64748b'}18` }}
                      >
                        <CategoryIcon
                          icon={cat?.icon ?? 'Tag'}
                          color={cat?.color ?? '#64748b'}
                          className="w-4 h-4"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {exp.title}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                              exp.isShared
                                ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
                                : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                            }`}
                          >
                            {exp.isShared
                              ? `Split (${exp.participantIds.length})`
                              : 'Personal'}
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {exp.categoryName}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
                          <span>{formatDisplayDate(exp.date)}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Avatar
                              name={payer?.displayName ?? 'Member'}
                              color={payer?.avatarColor}
                              photoURL={payer?.photoURL}
                              size="xs"
                              className="w-4 h-4 text-[8px] ring-0"
                            />
                            Paid by <strong className="text-slate-700 dark:text-slate-200">{payer?.displayName ?? 'Former'}</strong>
                          </span>
                        </div>

                        {exp.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            {exp.description}
                          </p>
                        )}

                        {exp.isShared && expSplits.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {expSplits.map((sp) => {
                              const mem = memberById.get(sp.memberId);
                              return (
                                <span
                                  key={sp.id}
                                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums"
                                >
                                  {mem?.displayName ?? 'Member'}:{' '}
                                  {formatCurrency(sp.sharePaise, currency)}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {/* Edit Audit Trail (visible to all room members) */}
                        {exp.lastEditedAt && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHistoryId(isExpanded ? null : exp.id)
                              }
                              className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                            >
                              <History className="w-2.5 h-2.5 shrink-0" />
                              <span>
                                Edited by <strong>{exp.lastEditedByName || creatorName}</strong> •{' '}
                                {formatEditTimestamp(exp.lastEditedAt)}
                              </span>
                              {editHistory.length > 0 &&
                                (isExpanded ? (
                                  <ChevronUp className="w-2.5 h-2.5" />
                                ) : (
                                  <ChevronDown className="w-2.5 h-2.5" />
                                ))}
                            </button>

                            {isExpanded && editHistory.length > 0 && (
                              <div className="mt-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-1 text-[10px] text-slate-600 dark:text-slate-300">
                                {editHistory.map((log, idx) => (
                                  <div key={`${log.editedAt}_${idx}`} className="flex flex-wrap items-baseline justify-between gap-1">
                                    <span>
                                      <strong className="text-slate-800 dark:text-slate-100">
                                        {log.editedByName}
                                      </strong>
                                      {log.summary ? `: ${log.summary}` : ' updated'}
                                    </span>
                                    <span className="text-slate-400 whitespace-nowrap">
                                      {formatEditTimestamp(log.editedAt)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* RIGHT SIDE: Amount in ₹ + creator-only actions */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(exp.amountPaise, currency)}
                      </div>
                      {canEdit ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openExpenseModal(exp.id)}
                            aria-label="Edit expense"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(exp.id, exp.title)}
                            aria-label="Delete expense"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openExpenseModal(exp.id)}
                          title={`Only ${creatorName} can edit this expense`}
                          className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          View
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
