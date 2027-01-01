import { useState } from 'react';
import { Calendar, Plus, Trash2, ChevronDown } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { formatMonthLabel, todayDateString } from '../../utils/date';
import { Modal } from '../ui/Modal';

export function PeriodSwitcher() {
  const { periodFilter, availableMonths, customPeriods } = useRoomData();
  const setPeriodFilter = useAppStore((s) => s.setPeriodFilter);
  const addCustomPeriod = useAppStore((s) => s.addCustomPeriod);
  const deleteCustomPeriod = useAppStore((s) => s.deleteCustomPeriod);

  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(todayDateString());
  const [endDate, setEndDate] = useState(todayDateString());
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a period name.');
      return;
    }
    if (endDate < startDate) {
      setError('End date must be on or after start date.');
      return;
    }
    await addCustomPeriod({ name, startDate, endDate, description });
    setName('');
    setDescription('');
    setError('');
    setCreateOpen(false);
  };

  return (
    <div className="relative no-print">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs"
      >
        <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
        <span className="truncate max-w-[140px] sm:max-w-[180px]">{periodFilter.label}</span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-40 p-2 animate-fade-in">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              View Period
            </div>
            <button
              type="button"
              onClick={() => {
                setPeriodFilter({ type: 'all', label: 'All Time' });
                setMenuOpen(false);
              }}
              className={`w-full text-left px-2.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                periodFilter.type === 'all'
                  ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Time
            </button>

            <div className="px-2 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Monthly Records
            </div>
            <div className="max-h-44 overflow-y-auto space-y-0.5">
              {availableMonths.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setPeriodFilter({
                      type: 'month',
                      monthKey: m.key,
                      label: formatMonthLabel(m.key),
                    });
                    setMenuOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                    periodFilter.type === 'month' && periodFilter.monthKey === m.key
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {customPeriods.length > 0 && (
              <>
                <div className="px-2 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Custom Periods
                </div>
                <div className="max-h-36 overflow-y-auto space-y-0.5">
                  {customPeriods.map((cp) => (
                    <div
                      key={cp.id}
                      className={`flex items-center justify-between gap-1 rounded-xl px-2 py-1.5 ${
                        periodFilter.type === 'custom' && periodFilter.periodId === cp.id
                          ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter({
                            type: 'custom',
                            periodId: cp.id,
                            label: cp.name,
                            startDate: cp.startDate,
                            endDate: cp.endDate,
                          });
                          setMenuOpen(false);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-sm font-medium truncate">{cp.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {cp.startDate} to {cp.endDate}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCustomPeriod(cp.id)}
                        className="p-1 text-slate-400 hover:text-rose-500"
                        title="Delete custom period"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="border-t border-slate-100 dark:border-slate-800 mt-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setCreateOpen(true);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Custom Period
              </button>
            </div>
          </div>
        </>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Custom Period"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Period Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Weekend Trip, Move-in Costs"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional note"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 transition-colors"
            >
              Create Period
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
