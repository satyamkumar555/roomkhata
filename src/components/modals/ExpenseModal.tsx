import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  User,
  Check,
  AlertCircle,
  Plus,
  Percent,
  IndianRupee,
  Equal,
  Lock,
  History,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { SplitType } from '../../types';
import { CURRENCIES, CATEGORY_COLOR_OPTIONS } from '../../constants';
import {
  formatCurrency,
  paiseToInputString,
  splitByPercentPaise,
  splitEqualPaise,
  toPaise,
  validateCustomSplits,
} from '../../utils/money';
import { formatEditTimestamp, todayDateString } from '../../utils/date';
import { generateId } from '../../utils/id';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';
import { CategoryIcon } from '../ui/CategoryIcon';
import { InfoTip } from '../ui/InfoTip';

export function ExpenseModal() {
  const open = useAppStore((s) => s.expenseModalOpen);
  const editingExpenseId = useAppStore((s) => s.editingExpenseId);
  const closeExpenseModal = useAppStore((s) => s.closeExpenseModal);
  const saveExpense = useAppStore((s) => s.saveExpense);
  const addCustomCategory = useAppStore((s) => s.addCustomCategory);

  const { user, activeMembers, members, expenses, splits, categories, currency } = useRoomData();
  const currencySymbol = CURRENCIES[currency]?.symbol ?? '₹';

  const editingExpense = useMemo(
    () => (editingExpenseId ? expenses.find((e) => e.id === editingExpenseId) ?? null : null),
    [editingExpenseId, expenses]
  );

  const isReadOnly = Boolean(
    editingExpense && editingExpense.createdBy && user && editingExpense.createdBy !== user.uid
  );
  const creatorName = useMemo(() => {
    if (!editingExpense) return '';
    return members.find((m) => m.userId === editingExpense.createdBy)?.displayName ?? 'another member';
  }, [editingExpense, members]);

  // Idempotency token regenerated whenever modal opens for a new expense
  const requestIdRef = useRef<string>(generateId('req'));

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [date, setDate] = useState(todayDateString());
  const [categoryId, setCategoryId] = useState('food');
  const [description, setDescription] = useState('');

  // Mandatory Split Decision: null until user confirms (defaults to true for new expenses, prominently selectable YES/NO)
  const [isShared, setIsShared] = useState<boolean>(true);
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [customPercents, setCustomPercents] = useState<Record<string, string>>({});

  // Inline custom category creation
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLOR_OPTIONS[0]);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Available selectable members: active members plus any historical member already on an edited expense
  const selectableMembers = useMemo(() => {
    const map = new Map(activeMembers.map((m) => [m.userId, m]));
    if (editingExpense) {
      editingExpense.participantIds.forEach((id) => {
        if (!map.has(id)) {
          const hist = members.find((m) => m.userId === id);
          if (hist) map.set(id, hist);
        }
      });
      if (!map.has(editingExpense.paidBy)) {
        const payer = members.find((m) => m.userId === editingExpense.paidBy);
        if (payer) map.set(payer.userId, payer);
      }
    }
    return Array.from(map.values());
  }, [activeMembers, members, editingExpense]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSubmitting(false);
    setShowAddCat(false);
    requestIdRef.current = generateId('req');

    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountStr(paiseToInputString(editingExpense.amountPaise));
      setPaidBy(editingExpense.paidBy);
      setDate(editingExpense.date);
      setCategoryId(editingExpense.categoryId);
      setDescription(editingExpense.description ?? '');
      setIsShared(editingExpense.isShared);
      setSplitType(editingExpense.splitType);
      setSelectedIds(editingExpense.participantIds);

      const expSplits = splits.filter((s) => s.expenseId === editingExpense.id);
      const amtMap: Record<string, string> = {};
      const pctMap: Record<string, string> = {};
      expSplits.forEach((sp) => {
        amtMap[sp.memberId] = paiseToInputString(sp.sharePaise);
        if (sp.percentage !== undefined) {
          pctMap[sp.memberId] = String(sp.percentage);
        }
      });
      setCustomAmounts(amtMap);
      setCustomPercents(pctMap);
    } else {
      const defaultPayer =
        activeMembers.find((m) => m.userId === user?.uid)?.userId ??
        activeMembers[0]?.userId ??
        user?.uid ??
        '';
      setTitle('');
      setAmountStr('');
      setPaidBy(defaultPayer);
      setDate(todayDateString());
      setCategoryId('food');
      setDescription('');
      setIsShared(true);
      setSplitType('equal');
      setSelectedIds(activeMembers.map((m) => m.userId));
      setCustomAmounts({});
      setCustomPercents({});
    }
  }, [open, editingExpense, activeMembers, splits, user?.uid]);

  const totalPaise = useMemo(() => toPaise(amountStr), [amountStr]);

  const toggleMember = (memberId: string) => {
    setSelectedIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const selectAllMembers = () => {
    setSelectedIds(selectableMembers.map((m) => m.userId));
  };

  // Live computed split preview in exact integer paise
  const computedSplit = useMemo(() => {
    if (!isShared || selectedIds.length === 0 || totalPaise <= 0) {
      return {
        shares: {} as Record<string, number>,
        percentages: undefined as Record<string, number> | undefined,
        isValid: !isShared && totalPaise > 0,
        message: '',
      };
    }

    if (splitType === 'equal') {
      const shares = splitEqualPaise(totalPaise, selectedIds);
      return { shares, percentages: undefined, isValid: true, message: '' };
    }

    if (splitType === 'custom_amount') {
      const parsed: Record<string, number> = {};
      selectedIds.forEach((id) => {
        parsed[id] = toPaise(customAmounts[id] ?? '');
      });
      const check = validateCustomSplits(totalPaise, parsed);
      return {
        shares: parsed,
        percentages: undefined,
        isValid: check.isValid,
        message: check.isValid
          ? 'Exact match'
          : check.diffPaise > 0
            ? `${formatCurrency(check.diffPaise, currency)} remaining to assign`
            : `${formatCurrency(Math.abs(check.diffPaise), currency)} over the total amount`,
      };
    }

    // custom_percent
    const pctMap: Record<string, number> = {};
    selectedIds.forEach((id) => {
      pctMap[id] = Number(customPercents[id] ?? 0) || 0;
    });
    const res = splitByPercentPaise(totalPaise, pctMap);
    return {
      shares: res.shares,
      percentages: pctMap,
      isValid: res.isValid,
      message: res.isValid
        ? '100% allocated'
        : `Total is ${res.percentSum}% (must equal 100%)`,
    };
  }, [isShared, selectedIds, totalPaise, splitType, customAmounts, customPercents, currency]);

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    const cat = await addCustomCategory(newCatName.trim(), newCatColor);
    if (cat) {
      setCategoryId(cat.id);
      setNewCatName('');
      setShowAddCat(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (!title.trim()) {
      setError('Please enter an expense name.');
      return;
    }
    if (totalPaise <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }
    if (!paidBy) {
      setError('Please select who paid for this expense.');
      return;
    }
    if (isShared) {
      if (selectedIds.length === 0) {
        setError('Select at least one member to split this expense with.');
        return;
      }
      if (!computedSplit.isValid) {
        setError(computedSplit.message || 'Please check your custom split values.');
        return;
      }
    }

    const cat = categories.find((c) => c.id === categoryId) ?? categories[0];

    setSubmitting(true);
    try {
      const res = await saveExpense({
        id: editingExpense?.id,
        title: title.trim(),
        amountPaise: totalPaise,
        paidBy,
        date,
        categoryId: cat?.id ?? 'other',
        categoryName: cat?.name ?? 'Other',
        description: description.trim() || undefined,
        isShared,
        splitType: isShared ? splitType : 'equal',
        participantIds: isShared ? selectedIds : [paidBy],
        sharesPaise: isShared ? computedSplit.shares : { [paidBy]: totalPaise },
        percentages: computedSplit.percentages,
        clientRequestId: editingExpense ? undefined : requestIdRef.current,
      });
      if (!res.ok) {
        setError(res.error ?? 'Failed to save expense.');
        setSubmitting(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
      setSubmitting(false);
    }
  };

  const fillEqualIntoCustom = () => {
    if (totalPaise <= 0 || selectedIds.length === 0) return;
    if (splitType === 'custom_amount') {
      const eq = splitEqualPaise(totalPaise, selectedIds);
      const next: Record<string, string> = {};
      Object.entries(eq).forEach(([id, p]) => {
        next[id] = paiseToInputString(p);
      });
      setCustomAmounts(next);
    } else if (splitType === 'custom_percent') {
      const base = Math.floor((10000 / selectedIds.length)) / 100;
      let used = 0;
      const next: Record<string, string> = {};
      selectedIds.forEach((id, idx) => {
        if (idx === selectedIds.length - 1) {
          next[id] = String(Math.round((100 - used) * 100) / 100);
        } else {
          next[id] = String(base);
          used += base;
        }
      });
      setCustomPercents(next);
    }
  };

  return (
    <Modal
      open={open}
      onClose={closeExpenseModal}
      title={isReadOnly ? 'Expense Details' : editingExpense ? 'Edit Expense' : 'Add Expense'}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {isReadOnly && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Added by <strong>{creatorName}</strong>. Only they can edit or delete this expense.
            </span>
          </div>
        )}

        <fieldset disabled={isReadOnly} className="space-y-4 disabled:opacity-85">
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Expense Name & Amount */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Expense Name *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Groceries, Milk, Wi-Fi Bill"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Amount ({currency}) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">
                {currencySymbol}
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
            </div>
          </div>
        </div>

        {/* Paid By & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Paid By *
            </label>
            <select
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            >
              {selectableMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName} {m.userId === user?.uid ? '(You)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Expense Date *
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
        </div>

        {/* Category */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Category
            </label>
            <button
              type="button"
              onClick={() => setShowAddCat((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline"
            >
              <Plus className="w-3 h-3" />
              Custom category
            </button>
          </div>

          {showAddCat && (
            <div className="flex items-center gap-2 mb-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g., Maid, Laundry, Drinking Water"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <select
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                aria-label="Category color"
              >
                {CATEGORY_COLOR_OPTIONS.map((c, idx) => (
                  <option key={c} value={c}>
                    Color {idx + 1}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleCreateCategory()}
                className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
              >
                Add
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 text-teal-800 dark:text-teal-200 shadow-2xs'
                      : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <CategoryIcon icon={cat.icon} className="w-3.5 h-3.5" color={cat.color} />
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* MANDATORY Split Decision: YES / NO */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
            <span>Split this expense? <span className="text-rose-500">*</span></span>
            <InfoTip
              title="Shared vs Personal"
              text="YES splits this amount across selected members. NO saves it as a personal expense excluded from room balances and settlements."
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsShared(true)}
              className={`flex items-center gap-2.5 p-3 rounded-xl border-2 text-left transition-all ${
                isShared
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-100'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isShared
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                <Users className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">YES – Split</div>
                <div className="text-[11px] opacity-80">Shared room expense</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsShared(false)}
              className={`flex items-center gap-2.5 p-3 rounded-xl border-2 text-left transition-all ${
                !isShared
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-100'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  !isShared
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">NO – Personal</div>
                <div className="text-[11px] opacity-80">Excluded from split</div>
              </div>
            </button>
          </div>

          {!isShared ? (
            <div className="text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/30 px-3 py-2 rounded-xl flex items-center justify-between gap-2">
              <span>Personal expense (excluded from split)</span>
              <InfoTip
                align="right"
                text="Visible in your expense history and room total, but never affects other members' balances or settlements."
              />
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {/* Split Mode tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700">
                  {[
                    { id: 'equal' as SplitType, label: 'Equal', icon: Equal },
                    { id: 'custom_amount' as SplitType, label: 'Amounts', icon: IndianRupee },
                    { id: 'custom_percent' as SplitType, label: 'Percent', icon: Percent },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSplitType(tab.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          splitType === tab.id
                            ? 'bg-teal-700 text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-teal-700 dark:text-teal-300">
                    {selectedIds.length}/{selectableMembers.length} selected
                  </span>
                  {selectedIds.length < selectableMembers.length && (
                    <button
                      type="button"
                      onClick={selectAllMembers}
                      className="text-slate-500 hover:text-teal-600 underline"
                    >
                      All
                    </button>
                  )}
                  {splitType !== 'equal' && totalPaise > 0 && selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={fillEqualIntoCustom}
                      className="text-teal-700 dark:text-teal-400 font-semibold hover:underline"
                    >
                      Auto-fill equal
                    </button>
                  )}
                </div>
              </div>

              {/* Member checklist */}
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                {selectableMembers.map((m) => {
                  const checked = selectedIds.includes(m.userId);
                  const computedShare = computedSplit.shares[m.userId] ?? 0;

                  return (
                    <div
                      key={m.userId}
                      className={`flex items-center justify-between gap-2.5 p-2 rounded-xl border transition-colors ${
                        checked
                          ? 'bg-white dark:bg-slate-900 border-teal-300 dark:border-teal-800'
                          : 'bg-slate-100/60 dark:bg-slate-900/30 border-transparent opacity-70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMember(m.userId)}
                        className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                      >
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                            checked
                              ? 'bg-teal-600 border-teal-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <Avatar
                          name={m.displayName}
                          color={m.avatarColor}
                          photoURL={m.photoURL}
                          size="xs"
                        />
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                          {m.displayName}
                          {m.userId === user?.uid ? ' (You)' : ''}
                        </span>
                      </button>

                      {checked && (
                        <div className="flex items-center gap-2 shrink-0">
                          {splitType === 'equal' && (
                            <span className="text-sm font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                              {formatCurrency(computedShare, currency)}
                            </span>
                          )}

                          {splitType === 'custom_amount' && (
                            <div className="relative w-28">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                {currencySymbol}
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                inputMode="decimal"
                                value={customAmounts[m.userId] ?? ''}
                                onChange={(e) =>
                                  setCustomAmounts((prev) => ({
                                    ...prev,
                                    [m.userId]: e.target.value,
                                  }))
                                }
                                placeholder="0.00"
                                className="w-full pl-6 pr-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-teal-500"
                              />
                            </div>
                          )}

                          {splitType === 'custom_percent' && (
                            <div className="flex items-center gap-1.5">
                              <div className="relative w-20">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max="100"
                                  inputMode="decimal"
                                  value={customPercents[m.userId] ?? ''}
                                  onChange={(e) =>
                                    setCustomPercents((prev) => ({
                                      ...prev,
                                      [m.userId]: e.target.value,
                                    }))
                                  }
                                  placeholder="0"
                                  className="w-full pl-2 pr-5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-teal-500"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                  %
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 w-16 text-right tabular-nums">
                                {formatCurrency(computedShare, currency)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Validation summary pill */}
              {totalPaise > 0 && selectedIds.length > 0 && (
                <div
                  className={`flex items-center justify-between text-xs font-semibold px-3 py-2 rounded-xl ${
                    computedSplit.isValid
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <span>
                    {splitType === 'equal'
                      ? `Equal share: ~${formatCurrency(Math.floor(totalPaise / selectedIds.length), currency)} × ${selectedIds.length}`
                      : computedSplit.message}
                  </span>
                  <span className="tabular-nums">Total: {formatCurrency(totalPaise, currency)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Optional Note */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Description / Note (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Receipt note, shop name, or details"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        </fieldset>

        {editingExpense?.editHistory && editingExpense.editHistory.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <History className="w-3.5 h-3.5 text-amber-600" />
              Edit History
            </div>
            <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {editingExpense.editHistory.map((log, idx) => (
                <div key={`${log.editedAt}_${idx}`} className="flex flex-wrap justify-between gap-1">
                  <span>
                    <strong>{log.editedByName}</strong>
                    {log.summary ? `: ${log.summary}` : ' updated'}
                  </span>
                  <span className="text-slate-400">{formatEditTimestamp(log.editedAt)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={closeExpenseModal}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>
          {!isReadOnly && (
            <button
              type="submit"
              disabled={submitting || (isShared && totalPaise > 0 && !computedSplit.isValid)}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 transition-colors shadow-sm"
            >
              {submitting
                ? 'Saving…'
                : editingExpense
                  ? 'Save Changes'
                  : isShared
                    ? 'Save Shared Expense'
                    : 'Save Personal Expense'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
