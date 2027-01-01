import { ReactNode, useState } from 'react';
import {
  Home,
  Receipt,
  Users,
  ArrowLeftRight,
  BarChart3,
  Settings,
  Plus,
  ChevronDown,
  KeyRound,
  Moon,
  Sun,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { NavTab } from '../../types';
import { SyncBadge } from '../ui/SyncBadge';
import { Avatar } from '../ui/Avatar';
import { PeriodSwitcher } from './PeriodSwitcher';

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'expenses', label: 'Expenses', shortLabel: 'Expenses', icon: Receipt },
  { id: 'members', label: 'Members', shortLabel: 'Members', icon: Users },
  { id: 'settlements', label: 'Settlements', shortLabel: 'Settle', icon: ArrowLeftRight },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const selectRoom = useAppStore((s) => s.selectRoom);
  const openRoomModal = useAppStore((s) => s.openRoomModal);
  const openExpenseModal = useAppStore((s) => s.openExpenseModal);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const pendingJoinCount = useAppStore((s) => s.pendingJoinRequests.length);

  const { rooms, activeRoom, user, activeMembers } = useRoomData();
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const toggleQuickTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    void setTheme(next);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 no-print">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <img src="/icon-192.png" alt="RoomKhata" className="w-9 h-9 rounded-xl shadow-xs object-cover" />
          <div>
            <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              RoomKhata
            </div>
            <div className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
              Shared Room Ledger
            </div>
          </div>
        </div>

        {/* Room Switcher */}
        <div className="px-3 pt-4 pb-2 relative">
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 hover:border-teal-400 transition-colors text-left"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Room
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {activeRoom?.name ?? 'Select Room'}
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {switcherOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setSwitcherOpen(false)} />
              <div className="absolute left-3 right-3 mt-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-40 p-1.5 space-y-0.5 animate-fade-in">
                {rooms.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      void selectRoom(r.id);
                      setSwitcherOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors flex items-center justify-between ${
                      r.id === activeRoom?.id
                        ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{r.name}</span>
                    <span className="text-[10px] font-mono opacity-60">{r.inviteCode}</span>
                  </button>
                ))}
                <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      openRoomModal('create');
                    }}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      openRoomModal('join');
                    }}
                    className="flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Join
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'members' && pendingJoinCount > 0 ? (
                  <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500 text-white animate-pulse">
                    {pendingJoinCount}
                  </span>
                ) : item.id === 'members' && activeMembers.length > 0 ? (
                  <span
                    className={`ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {activeMembers.length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Add Expense CTA + User footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {activeRoom && (
            <button
              type="button"
              onClick={() => openExpenseModal(null)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Expense
            </button>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <Avatar
                name={user?.displayName ?? 'You'}
                color={user?.avatarColor}
                photoURL={user?.photoURL}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{user?.displayName ?? 'You'}</div>
                <div className="text-[10px] text-slate-400 truncate">
                  {user?.email ?? (user?.isAnonymous ? 'Local / Guest' : 'Signed In')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 pt-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 min-h-14 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon-192.png" alt="RoomKhata" className="w-8 h-8 rounded-lg lg:hidden shrink-0 object-cover" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((v) => !v)}
                  className="lg:cursor-default flex items-center gap-1 text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
                >
                  <span className="truncate">{activeRoom?.name ?? 'RoomKhata'}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 lg:hidden shrink-0" />
                </button>
                {activeRoom && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    Code: {activeRoom.inviteCode}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                {activeRoom?.description || `${activeMembers.length} active members`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeRoom && <PeriodSwitcher />}
            <SyncBadge compact={false} />
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle theme"
              className="lg:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile room switcher popover */}
        {switcherOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs no-print" onClick={() => setSwitcherOpen(false)}>
            <div
              className="absolute top-16 left-4 right-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-2 space-y-1"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Switch Room
              </div>
              {rooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    void selectRoom(r.id);
                    setSwitcherOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between ${
                    r.id === activeRoom?.id
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{r.name}</span>
                  <span className="text-xs font-mono opacity-60">{r.inviteCode}</span>
                </button>
              ))}
              <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    openRoomModal('create');
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-teal-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Room
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    openRoomModal('join');
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Join with Code
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Page body */}
        <main className="flex-1 px-4 sm:px-6 py-4 pb-28 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Floating Action Button */}
        {activeRoom && (
          <button
            type="button"
            onClick={() => openExpenseModal(null)}
            aria-label="Add Expense"
            className="lg:hidden fixed right-4 bottom-20 z-30 flex items-center gap-2 px-4 py-3 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm shadow-lg shadow-teal-900/30 active:scale-95 transition-transform no-print"
          >
            <Plus className="w-5 h-5" />
            <span>Add</span>
          </button>
        )}

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe no-print">
          <div className="grid grid-cols-6 h-16">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <div
                    className={`relative p-1 rounded-xl transition-colors ${
                      active ? 'bg-teal-50 dark:bg-teal-950/60' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.id === 'members' && pendingJoinCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                        {pendingJoinCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-semibold leading-none">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
