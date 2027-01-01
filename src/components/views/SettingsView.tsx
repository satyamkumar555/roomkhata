import { useEffect, useState, useRef } from 'react';
import {
  User,
  Home,
  Palette,
  Bell,
  ShieldCheck,
  Download,
  LogOut,
  Trash2,
  Camera,
  Mail,
  Plus,
  KeyRound,
  CheckCircle2,
  Crown,
  Layers,
  FileText,
  LifeBuoy,
  ChevronRight,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { CURRENCIES } from '../../constants';
import { CurrencyCode, ThemeMode } from '../../types';
import { exportRoomBackupJSON } from '../../utils/export';
import { formatRelativeTime } from '../../utils/date';
import { Avatar } from '../ui/Avatar';
import { InfoTip } from '../ui/InfoTip';
import { InstallAppButton } from '../ui/InstallAppButton';

export function SettingsView() {
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);
  const updateRoom = useAppStore((s) => s.updateRoom);
  const selectRoom = useAppStore((s) => s.selectRoom);
  const openRoomModal = useAppStore((s) => s.openRoomModal);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setTheme = useAppStore((s) => s.setTheme);
  const theme = useAppStore((s) => s.theme);
  const leaveRoom = useAppStore((s) => s.leaveRoom);
  const deleteRoom = useAppStore((s) => s.deleteRoom);
  const linkEmailAccount = useAppStore((s) => s.linkEmailAccount);
  const signInEmail = useAppStore((s) => s.signInEmail);
  const addToast = useAppStore((s) => s.addToast);

  const isCloudConfigured = useAppStore((s) => s.isCloudConfigured);
  const isOnline = useAppStore((s) => s.isOnline);
  const lastSyncedAt = useAppStore((s) => s.lastSyncedAt);

  const {
    user,
    rooms,
    activeRoom,
    isOwner,
    members,
    expenses,
    splits,
    settlements,
    customCategories,
    customPeriods,
  } = useRoomData();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [roomName, setRoomName] = useState(activeRoom?.name ?? '');
  const [roomDesc, setRoomDesc] = useState(activeRoom?.description ?? '');
  const [roomCurrency, setRoomCurrency] = useState<CurrencyCode>(activeRoom?.currency ?? 'INR');

  useEffect(() => {
    setRoomName(activeRoom?.name ?? '');
    setRoomDesc(activeRoom?.description ?? '');
    setRoomCurrency(activeRoom?.currency ?? 'INR');
  }, [activeRoom?.id, activeRoom?.name, activeRoom?.description, activeRoom?.currency]);

  useEffect(() => {
    if (user?.displayName) setDisplayName(user.displayName);
  }, [user?.displayName]);

  // Optional email link
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    await updateUserProfile({ displayName: displayName.trim() });
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      addToast('Choose an image smaller than 1.5 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compress avatar to 160x160 data URL to stay within Spark plan doc limits
        const canvas = document.createElement('canvas');
        const size = 160;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        void updateUserProfile({ photoURL: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !roomName.trim()) return;
    await updateRoom(activeRoom.id, {
      name: roomName.trim(),
      description: roomDesc.trim() || undefined,
      currency: roomCurrency,
    });
  };

  const handleExportBackup = () => {
    if (!activeRoom) return;
    exportRoomBackupJSON(
      {
        exportedAt: new Date().toISOString(),
        app: 'RoomKhata',
        room: activeRoom,
        members,
        expenses,
        expenseSplits: splits,
        settlements,
        customCategories,
        customPeriods,
      },
      activeRoom.name
    );
    addToast('Room JSON backup downloaded!', 'success');
  };

  const handleLinkEmail = async (mode: 'link' | 'signin') => {
    if (!email.trim() || password.length < 6) {
      setAuthMsg('Enter a valid email and password (at least 6 characters).');
      return;
    }
    setAuthMsg('');
    const res =
      mode === 'link'
        ? await linkEmailAccount(email.trim(), password)
        : await signInEmail(email.trim(), password);
    if (!res.ok) {
      setAuthMsg(res.error ?? 'Authentication failed.');
    } else {
      setPassword('');
    }
  };

  return (
    <div className="space-y-5 max-w-3xl animate-fade-in">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Profile, room preferences, privacy, and backups
        </p>
      </div>

      {/* Profile Management */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <User className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          Profile Management
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            <Avatar
              name={user?.displayName ?? 'You'}
              color={user?.avatarColor}
              photoURL={user?.photoURL}
              size="xl"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-teal-700 text-white shadow-md hover:bg-teal-800"
              aria-label="Upload profile photo"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
          </div>

          <form onSubmit={handleSaveProfile} className="flex-1 min-w-[200px] space-y-2">
            <label className="block text-xs font-semibold text-slate-500">Display Name</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                Save
              </button>
            </div>
          </form>
        </div>

        {/* Optional Email Backup Account */}
        {isCloudConfigured && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Mail className="w-3.5 h-3.5 text-teal-600" />
              {user?.email ? user.email : 'Link Email'}
              <InfoTip
                title="Optional Account Recovery"
                text="You are already signed in automatically. Link an email only if you want to recover your rooms on another device."
              />
            </div>
            {!user?.email && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min 6 chars)"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleLinkEmail('link')}
                  className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                >
                  Link Email to Account
                </button>
                <button
                  type="button"
                  onClick={() => void handleLinkEmail('signin')}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
                >
                  Sign In Existing Email
                </button>
              </div>
            )}
            {authMsg && <p className="text-xs text-rose-600 font-medium">{authMsg}</p>}
          </div>
        )}
      </section>

      {/* My Rooms (Create / Join / Switch unlimited isolated rooms) */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            My Rooms ({rooms.length})
            <InfoTip
              title="Multiple Rooms"
              text="Create or join as many rooms as you need. Every room keeps its own separate members, expenses, and settlements."
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openRoomModal('create')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New Room
            </button>
            <button
              type="button"
              onClick={() => openRoomModal('join')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Join Code
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {rooms.map((r) => {
            const isActive = r.id === activeRoom?.id;
            const amOwner = user && r.ownerId === user.uid;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  void selectRoom(r.id);
                  setActiveTab('home');
                  addToast(`Switched to "${r.name}"`, 'success');
                }}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                  isActive
                    ? 'bg-teal-50/80 dark:bg-teal-950/40 border-teal-400 dark:border-teal-700'
                    : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-teal-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {r.name}
                    </span>
                    {amOwner && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                        <Crown className="w-2.5 h-2.5" />
                        Owner
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Code: <span className="font-mono font-semibold">{r.inviteCode}</span> •{' '}
                    {r.memberIds.length} {r.memberIds.length === 1 ? 'member' : 'members'} •{' '}
                    {r.currency}
                  </div>
                </div>
                {isActive ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 dark:text-teal-300 shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    Active
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                    Open →
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Room Settings */}
      {activeRoom && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Home className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            Room Settings
          </div>

          <form onSubmit={handleSaveRoom} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Room Name</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Currency</label>
                <select
                  value={roomCurrency}
                  onChange={(e) => setRoomCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>
                      {CURRENCIES[c].symbol} {c} – {CURRENCIES[c].name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Description</label>
              <input
                type="text"
                value={roomDesc}
                onChange={(e) => setRoomDesc(e.target.value)}
                placeholder="Shared apartment expenses"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
            >
              Save Room Settings
            </button>
          </form>
        </section>
      )}

      {/* Theme Settings */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Palette className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          Appearance / Theme
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => void setTheme(mode)}
              className={`py-2.5 rounded-xl text-xs font-semibold capitalize border transition-all ${
                theme === mode
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </section>

      {/* Notification Preferences */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Bell className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          Notification Preferences
        </div>
        <div className="space-y-2.5">
          {[
            { key: 'expenseAdded' as const, label: 'New expense added in room' },
            { key: 'settlementUpdates' as const, label: 'Settlement marked paid / updated' },
            { key: 'monthlySummary' as const, label: 'Monthly report reminder' },
          ].map((item) => {
            const checked = user?.notifications?.[item.key] ?? true;
            return (
              <label
                key={item.key}
                className="flex items-center justify-between py-1 cursor-pointer"
              >
                <span className="text-sm text-slate-700 dark:text-slate-300">{item.label}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    if (!user) return;
                    void updateUserProfile({
                      notifications: {
                        ...user.notifications,
                        [item.key]: e.target.checked,
                      },
                    });
                  }}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* Privacy & Cloud Sync Status */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            Cloud Storage & Privacy
            <InfoTip
              title="Secure Cloud Storage"
              text="All room data is stored securely in the cloud with built-in offline cache and strict member-only access control."
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div className="text-slate-400 text-[10px] uppercase">Status</div>
            <div className="font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
              {isOnline ? 'Live (Cloud Sync)' : 'Offline Cache'}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
            <div className="text-slate-400 text-[10px] uppercase">Last Update</div>
            <div className="font-bold mt-0.5 truncate">{formatRelativeTime(lastSyncedAt)}</div>
          </div>
        </div>
      </section>

      {/* Help & Legal */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          Help & Legal
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {[
            { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
            { id: 'terms', label: 'Terms & Conditions', icon: FileText },
            { id: 'support', label: 'Contact / Support', icon: LifeBuoy },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.id}
                href={`/${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  (window as any).__rkOpenLegal?.(item.id);
                }}
                className="flex items-center justify-between px-5 py-3.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-slate-400" />
                  {item.label}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </a>
            );
          })}
        </div>
      </section>

      {/* Install App (hidden automatically inside native APK / installed PWA) */}
      <InstallAppButton variant="compact" />

      {/* Export & Danger Zone */}
      {activeRoom && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Data & Room Actions</h2>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              Export Room Data (JSON)
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Leave room "${activeRoom.name}"?`)) {
                  void leaveRoom(activeRoom.id);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold hover:bg-amber-100"
            >
              <LogOut className="w-4 h-4" />
              Leave Room
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `PERMANENTLY DELETE "${activeRoom.name}" and all its expenses, members, and settlements? This cannot be undone.`
                    )
                  ) {
                    void deleteRoom(activeRoom.id);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Room (Owner)
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
