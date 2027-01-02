import { useState } from 'react';
import {
  Copy,
  Check,
  RefreshCw,
  UserPlus,
  Crown,
  Trash2,
  LogOut,
  Share2,
  Shield,
  Clock,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useRoomData } from '../../hooks/useRoomData';
import { formatDisplayDate, formatEditTimestamp } from '../../utils/date';
import { formatCurrency } from '../../utils/money';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { InfoTip } from '../ui/InfoTip';

export function MembersView() {
  const regenerateInviteCode = useAppStore((s) => s.regenerateInviteCode);
  const addManagedMember = useAppStore((s) => s.addManagedMember);
  const removeMember = useAppStore((s) => s.removeMember);
  const leaveRoom = useAppStore((s) => s.leaveRoom);
  const addToast = useAppStore((s) => s.addToast);
  const pendingJoinRequests = useAppStore((s) => s.pendingJoinRequests);
  const approveJoinRequest = useAppStore((s) => s.approveJoinRequest);
  const rejectJoinRequest = useAppStore((s) => s.rejectJoinRequest);

  const { activeRoom, isOwner, activeMembers, members, summary, user, currency } = useRoomData();

  const [copied, setCopied] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  if (!activeRoom) return null;

  const formerMembers = members.filter((m) => !m.active);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeRoom.inviteCode);
      setCopied(true);
      addToast('Invite code copied!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast(`Code: ${activeRoom.inviteCode}`, 'info');
    }
  };

  const handleShare = async () => {
    const text = `Join our shared room "${activeRoom.name}" on RoomKhata using invite code: ${activeRoom.inviteCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join RoomKhata', text });
        return;
      } catch {
        // user cancelled share
      }
    }
    await handleCopy();
  };

  const handleRegenerate = async () => {
    if (
      window.confirm(
        'Generate a new 6-digit invite code? The previous code will stop working for new members.'
      )
    ) {
      await regenerateInviteCode(activeRoom.id);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await addManagedMember({ displayName: newName.trim() });
      setNewName('');
      setAddOpen(false);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Room Members
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeMembers.length} active {activeMembers.length === 1 ? 'member' : 'members'} in{' '}
            {activeRoom.name}
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Offline Member
          </button>
        )}
      </div>

      {/* Invite Code Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-teal-950 text-white p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300">
              <Shield className="w-3.5 h-3.5" />
              Invite Code
              <InfoTip
                light
                title="Private Invite Code"
                text="Share this 6-digit code only with trusted roommates. Owners can regenerate it anytime."
              />
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2.5">
            <div className="text-3xl sm:text-4xl font-extrabold tracking-[0.25em] font-mono tabular-nums text-emerald-300">
              {activeRoom.inviteCode}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-xs font-semibold transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => void handleRegenerate()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
                  title="Regenerate code"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Host-only Pending Join Requests */}
      {isOwner && pendingJoinRequests.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 rounded-2xl border-2 border-amber-300 dark:border-amber-700 overflow-hidden shadow-sm">
          <div className="px-4 sm:px-5 py-3 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Pending Approval ({pendingJoinRequests.length})
            </h2>
          </div>
          <div className="divide-y divide-amber-200/70 dark:divide-amber-800/70">
            {pendingJoinRequests.map((req) => (
              <div
                key={req.id}
                className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    name={req.displayName}
                    color={req.avatarColor}
                    photoURL={req.photoURL}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {req.displayName}
                    </div>
                    <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                      Requested {formatEditTimestamp(req.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void approveJoinRequest(req)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void rejectJoinRequest(req.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-xs font-semibold transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Members List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            Active Members ({activeMembers.length})
            <InfoTip
              title="Historical Accuracy"
              text="Adding a new member never changes past expenses. Removing a member preserves past reports and balances."
            />
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {activeMembers.map((member) => {
            const bal = summary.memberBalances.find((b) => b.memberId === member.userId);
            const isMe = member.userId === user?.uid;
            const net = bal?.netBalancePaise ?? 0;

            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    name={member.displayName}
                    color={member.avatarColor}
                    photoURL={member.photoURL}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {member.displayName}
                      </span>
                      {isMe && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                          You
                        </span>
                      )}
                      {member.role === 'owner' && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          <Crown className="w-2.5 h-2.5" />
                          Owner
                        </span>
                      )}
                      {member.isManaged && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                          Added manually
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Joined {formatDisplayDate(member.joinedAt)} • Paid{' '}
                      <span className="tabular-nums font-medium">
                        {formatCurrency(bal?.totalSharedPaidPaise ?? 0, currency)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div
                      className={`text-sm font-bold tabular-nums ${
                        net > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : net < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                      }`}
                    >
                      {formatCurrency(net, currency, { showSign: true })}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {net > 0 ? 'Receives' : net < 0 ? 'Owes' : 'Settled'}
                    </div>
                  </div>

                  {isOwner && member.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${member.displayName} from this room? Their past expenses and settlement history will be preserved.`
                          )
                        ) {
                          void removeMember(member.id, member.userId);
                        }
                      }}
                      title="Remove member"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  {isMe && !isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Leave "${activeRoom.name}"?`)) {
                          void leaveRoom(activeRoom.id);
                        }
                      }}
                      title="Leave room"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {formerMembers.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden opacity-85">
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Former Members (Archived for History)
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {formerMembers.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                <Avatar name={m.displayName} color="#64748b" size="sm" />
                <div>
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {m.displayName}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Joined {formatDisplayDate(m.joinedAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Offline Member Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Offline Member"
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Use this only for a roommate who hasn&apos;t installed RoomKhata yet. They will show up
            in splits for all joined members. To let someone use their own phone, share the{' '}
            <strong>6-digit Invite Code</strong> instead.
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Member Display Name *
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Rahul, Amit, Priya"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adding}
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50"
            >
              {adding ? 'Adding…' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
