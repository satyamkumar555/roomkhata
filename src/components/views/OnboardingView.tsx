import { Plus, KeyRound, ShieldCheck, Cloud, Smartphone, Calculator } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { InfoTip } from '../ui/InfoTip';
import { InstallAppButton } from '../ui/InstallAppButton';

export function OnboardingView() {
  const openRoomModal = useAppStore((s) => s.openRoomModal);

  return (
    <div className="min-h-screen pt-safe pb-safe bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950 text-white flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Hero */}
        <div className="space-y-6 animate-fade-in">
          <div className="inline-flex items-center gap-2.5 bg-white/10 backdrop-blur-md border border-white/15 px-3.5 py-2 rounded-full">
            <img src="/icon-192.png" alt="RoomKhata" className="w-6 h-6 rounded-md object-cover" />
            <span className="text-sm font-bold tracking-tight">RoomKhata</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Shared room expenses,{' '}
            <span className="text-emerald-300">settled cleanly.</span>
          </h1>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
              <Calculator className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-semibold text-white">Exact Paise Split</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
              <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-semibold text-white">Offline-First</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
              <Cloud className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-semibold text-white">Real-Time Sync</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-semibold text-white">Private Rooms</span>
            </div>
          </div>
        </div>

        {/* Action Card */}
        <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200/80 dark:border-slate-800 space-y-5 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Get started</h2>
            <InfoTip
              align="right"
              title="Privacy & Storage"
              text="All room data is stored securely in Firebase Firestore with built-in offline cache and restricted strictly to room members."
            />
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => openRoomModal('create')}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm shadow-lg shadow-teal-900/20 transition-all active:scale-[0.99]"
            >
              <Plus className="w-5 h-5" />
              Create Room
            </button>

            <button
              type="button"
              onClick={() => openRoomModal('join')}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm transition-all"
            >
              <KeyRound className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              Join with 6-Digit Code
            </button>
          </div>

          <InstallAppButton variant="card" />
        </div>
      </div>
    </div>
  );
}
