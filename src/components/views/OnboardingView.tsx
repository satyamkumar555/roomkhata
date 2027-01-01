import { useState } from 'react';
import { Plus, KeyRound, ShieldCheck, Cloud, Smartphone, Calculator, LogIn, AlertCircle, Clock, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { InfoTip } from '../ui/InfoTip';
import { InstallAppButton } from '../ui/InstallAppButton';
import { Modal } from '../ui/Modal';

export function OnboardingView() {
  const openRoomModal = useAppStore((s) => s.openRoomModal);
  const signInEmail = useAppStore((s) => s.signInEmail);
  const myJoinRequests = useAppStore((s) => s.myJoinRequests);
  const cancelJoinRequest = useAppStore((s) => s.cancelJoinRequest);
  const pendingOutgoing = myJoinRequests.filter((r) => r.status === 'pending');

  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and password (min 6 characters).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await signInEmail(email.trim(), password);
      if (!res.ok) {
        setError(res.error ?? 'Invalid email or password.');
        return;
      }
      setLoginOpen(false);
      setEmail('');
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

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
              text="All room data is stored securely in encrypted cloud storage with built-in offline cache and restricted strictly to room members."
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

            <button
              type="button"
              onClick={() => {
                setError('');
                setLoginOpen(true);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Already have an account? Sign In
            </button>
          </div>

          <InstallAppButton variant="card" />

          {pendingOutgoing.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {pendingOutgoing.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5 animate-pulse shrink-0" />
                      <span className="truncate">Waiting: {req.roomName}</span>
                    </div>
                    <div className="text-[10px] text-amber-700/80 dark:text-amber-200/70">
                      Host approval pending
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void cancelJoinRequest(req.id)}
                    className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                    title="Cancel request"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Clean Legal & Support Footer Links */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-300/80">
        <a
          href="/privacy"
          onClick={(e) => {
            e.preventDefault();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (window as any).__rkOpenLegal?.('privacy');
          }}
          className="hover:text-emerald-300 transition-colors"
        >
          Privacy Policy
        </a>
        <span>•</span>
        <a
          href="/terms"
          onClick={(e) => {
            e.preventDefault();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (window as any).__rkOpenLegal?.('terms');
          }}
          className="hover:text-emerald-300 transition-colors"
        >
          Terms & Conditions
        </a>
        <span>•</span>
        <a
          href="/support"
          onClick={(e) => {
            e.preventDefault();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (window as any).__rkOpenLegal?.('support');
          }}
          className="hover:text-emerald-300 transition-colors"
        >
          Contact / Support
        </a>
      </div>

      <Modal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        title="Sign In to Existing Account"
      >
        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Linked Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in…' : 'Open My Rooms'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
