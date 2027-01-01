import { useState } from 'react';
import { Users, KeyRound, Plus, ArrowRight, CheckCircle2, AlertCircle, Clock, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { CURRENCIES } from '../../constants';
import { CurrencyCode, RoomInvite } from '../../types';
import { Modal } from '../ui/Modal';

export function RoomModal() {
  const mode = useAppStore((s) => s.roomModalMode);
  const openRoomModal = useAppStore((s) => s.openRoomModal);
  const createRoom = useAppStore((s) => s.createRoom);
  const previewRoomByCode = useAppStore((s) => s.previewRoomByCode);
  const joinRoomByCode = useAppStore((s) => s.joinRoomByCode);
  const cancelJoinRequest = useAppStore((s) => s.cancelJoinRequest);
  const myJoinRequests = useAppStore((s) => s.myJoinRequests);
  const user = useAppStore((s) => s.user);
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(user?.defaultCurrency ?? 'INR');
  const [ownerName, setOwnerName] = useState(user?.displayName === 'You' ? '' : user?.displayName ?? '');

  const [code, setCode] = useState('');
  const [joinName, setJoinName] = useState(user?.displayName === 'You' ? '' : user?.displayName ?? '');
  const [preview, setPreview] = useState<RoomInvite | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const close = () => {
    setError('');
    setPreview(null);
    openRoomModal(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a room name.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (ownerName.trim() && ownerName.trim() !== user?.displayName) {
        await updateUserProfile({ displayName: ownerName.trim() });
      }
      await createRoom({ name: name.trim(), description: description.trim(), currency });
      setName('');
      setDescription('');
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setPreview(null);
    setLoading(true);
    try {
      const res = await previewRoomByCode(code);
      if (!res.invite) {
        setError(res.error ?? 'Room not found.');
        return;
      }
      setPreview(res.invite);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!preview) return;
    setLoading(true);
    setError('');
    try {
      const nameToUse = joinName.trim() || user?.displayName || 'Member';
      if (joinName.trim() && joinName.trim() !== user?.displayName) {
        await updateUserProfile({ displayName: joinName.trim() });
      }
      const res = await joinRoomByCode(preview, nameToUse);
      if (!res.ok) {
        setError(res.error ?? 'Unable to send join request.');
        return;
      }
    } finally {
      setLoading(false);
    }
  };

  const activeReqForPreview = preview
    ? myJoinRequests.find((r) => r.roomId === preview.roomId) ?? null
    : null;

  return (
    <Modal
      open={mode !== null}
      onClose={close}
      title={mode === 'create' ? 'Create Room' : 'Join Room'}
    >
      {/* Mode switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-4">
        <button
          type="button"
          onClick={() => {
            setError('');
            setPreview(null);
            openRoomModal('create');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            mode === 'create'
              ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          Create Room
        </button>
        <button
          type="button"
          onClick={() => {
            setError('');
            openRoomModal('join');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            mode === 'join'
              ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          Join with Code
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mode === 'create' ? (
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Room Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Flat 302 Koramangala, Boys PG"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Your Display Name
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={user?.displayName || 'e.g., Satyam'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shared groceries, utilities & rent"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>
                  {CURRENCIES[c].symbol} {c} – {CURRENCIES[c].name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 transition-colors shadow-sm"
          >
            {loading ? 'Creating Room…' : 'Create Room & Generate Code'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleLookup} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                6-Digit Invitation Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setPreview(null);
                  setError('');
                }}
                placeholder="123456"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center text-2xl font-bold tracking-[0.4em] tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                required
              />
            </div>

            {!preview && (
              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Validating Code…' : 'Find Room'}
              </button>
            )}
          </form>

          {preview && (
            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 space-y-3 animate-fade-in">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    Room Found
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {preview.roomName}
                  </h3>
                  {preview.roomDescription && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {preview.roomDescription}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/60 px-3 py-2 rounded-xl">
                <Users className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>
                  {preview.memberCount} {preview.memberCount === 1 ? 'member' : 'members'}:{' '}
                  <strong>{preview.memberNames.join(', ') || 'None yet'}</strong>
                </span>
              </div>

              {activeReqForPreview?.status === 'pending' ? (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 space-y-2.5 text-center">
                  <div className="flex items-center justify-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-bold">
                    <Clock className="w-4 h-4 animate-pulse" />
                    Waiting for host approval…
                  </div>
                  <p className="text-[11px] text-amber-700/90 dark:text-amber-200/80">
                    Your request to join <strong>{preview.roomName}</strong> has been sent. You will
                    enter automatically once approved.
                  </p>
                  <button
                    type="button"
                    onClick={() => void cancelJoinRequest(activeReqForPreview.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel Request
                  </button>
                </div>
              ) : (
                <>
                  {activeReqForPreview?.status === 'rejected' && (
                    <div className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 rounded-xl">
                      Your previous request was declined. You can send a new request.
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Your Name in this Room
                    </label>
                    <input
                      type="text"
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      placeholder={user?.displayName || 'e.g., Rahul'}
                      className="w-full px-3.5 py-2 rounded-xl border border-teal-200 dark:border-teal-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleConfirmJoin()}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 transition-colors"
                  >
                    {loading ? 'Sending Request…' : `Request to Join "${preview.roomName}"`}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
