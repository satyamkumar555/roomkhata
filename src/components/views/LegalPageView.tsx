import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  LifeBuoy,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Lock,
  Send,
  Star,
  MessageSquare,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { ensureFirebaseAuth, getFirebaseServices } from '../../services/firebase';
import { useAppStore } from '../../store/useAppStore';
import { generateId } from '../../utils/id';
import { formatEditTimestamp, nowIso } from '../../utils/date';

export type LegalPageType = 'privacy' | 'terms' | 'support';

interface LegalPageViewProps {
  page: LegalPageType;
  onNavigate: (page: LegalPageType) => void;
  onBack: () => void;
}

interface AppReview {
  userId: string;
  displayName: string;
  rating: number;
  comment: string;
  updatedAt: string;
}

const LAST_UPDATED = 'January 2, 2027';

const FAQS = [
  {
    q: 'How do I join someone else’s room?',
    a: 'Tap "Join with 6-Digit Code", enter the invite code shared by your roommate, enter your name, and tap "Request to Join". Once the room host approves your request, the room opens automatically on your phone.',
  },
  {
    q: 'How do I open my phone account on the website or another device?',
    a: 'On your phone, go to Settings → Profile Management → Link Email and link an email and password. Then on the website, tap "Already have an account? Sign In" and enter the same email and password.',
  },
  {
    q: 'Can other roommates see my personal expenses?',
    a: 'No. When you select "NO – Personal" while adding an expense, it is strictly private to you. Other room members cannot view, edit, or include it in room balances or settlements.',
  },
  {
    q: 'Can someone else edit or delete my shared expense?',
    a: 'No. Only the person who created an expense can edit or delete it. Whenever an expense is edited, the app records who edited it and when, visible to all room members.',
  },
  {
    q: 'How do I add a roommate who hasn’t installed the app yet?',
    a: 'Open the Members tab and tap "Add Offline Member". This tracks their share for all joined room members. When they install the app later, share the 6-digit invite code so they can join with host approval.',
  },
];

export function LegalPageView({ page, onNavigate, onBack }: LegalPageViewProps) {
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [supportSubTab, setSupportSubTab] = useState<'message' | 'review'>('message');

  // In-app support form state
  const [senderName, setSenderName] = useState(
    user?.displayName && user.displayName !== 'You' ? user.displayName : ''
  );
  const [replyEmail, setReplyEmail] = useState(user?.email ?? '');
  const [category, setCategory] = useState<'bug' | 'feature' | 'account' | 'other'>('other');
  const [message, setMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgSent, setMsgSent] = useState(false);
  const [msgError, setMsgError] = useState('');

  // In-app rating & review state
  const [reviews, setReviews] = useState<AppReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewName, setReviewName] = useState(
    user?.displayName && user.displayName !== 'You' ? user.displayName : ''
  );
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSaved, setReviewSaved] = useState(false);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    if (user?.displayName && user.displayName !== 'You') {
      setSenderName((prev) => prev || user.displayName);
      setReviewName((prev) => prev || user.displayName);
    }
    if (user?.email) {
      setReplyEmail((prev) => prev || user.email || '');
    }
  }, [user?.displayName, user?.email]);

  const loadReviews = async () => {
    setLoadingReviews(true);
    try {
      const fbUser = await ensureFirebaseAuth();
      const services = getFirebaseServices();
      if (!fbUser || !services) return;
      const q = query(
        collection(services.db, 'appReviews'),
        orderBy('updatedAt', 'desc'),
        limit(20)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as AppReview);
      setReviews(list);

      const mine = list.find((r) => r.userId === fbUser.uid);
      if (mine) {
        setRating(mine.rating);
        setComment(mine.comment);
        setReviewName(mine.displayName);
      }
    } catch {
      // Ignore quietly if offline
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    if (page === 'support') {
      void loadReviews();
    }
  }, [page]);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((s, r) => s + r.rating, 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  }, [reviews]);

  const handleSendSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsgError('');
    if (!senderName.trim()) {
      setMsgError('Please enter your name.');
      return;
    }
    if (message.trim().length < 5) {
      setMsgError('Please write at least a short message (min 5 characters).');
      return;
    }

    setSendingMsg(true);
    try {
      const fbUser = await ensureFirebaseAuth();
      const services = getFirebaseServices();
      if (!fbUser || !services) {
        setMsgError('Unable to connect. Please check your internet connection.');
        return;
      }

      const ticketId = generateId('tkt');
      const payload: Record<string, unknown> = {
        id: ticketId,
        name: senderName.trim().slice(0, 60),
        category,
        message: message.trim().slice(0, 1000),
        status: 'open',
        createdBy: fbUser.uid,
        createdAt: nowIso(),
      };
      if (replyEmail.trim()) {
        payload.replyEmail = replyEmail.trim().slice(0, 160);
      }

      await setDoc(doc(services.db, 'supportTickets', ticketId), payload);
      setMsgSent(true);
      setMessage('');
      addToast('Support message sent!', 'success');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    if (!reviewName.trim()) {
      setReviewError('Please enter your name.');
      return;
    }
    if (comment.trim().length < 3) {
      setReviewError('Please write a brief review (min 3 characters).');
      return;
    }

    setSubmittingReview(true);
    try {
      const fbUser = await ensureFirebaseAuth();
      const services = getFirebaseServices();
      if (!fbUser || !services) {
        setReviewError('Unable to connect. Please check your internet connection.');
        return;
      }

      const reviewDoc: AppReview = {
        userId: fbUser.uid,
        displayName: reviewName.trim().slice(0, 60),
        rating: Math.max(1, Math.min(5, Math.round(rating))),
        comment: comment.trim().slice(0, 400),
        updatedAt: nowIso(),
      };

      await setDoc(doc(services.db, 'appReviews', fbUser.uid), reviewDoc);
      setReviewSaved(true);
      setReviews((prev) => [reviewDoc, ...prev.filter((r) => r.userId !== fbUser.uid)]);
      addToast('Thank you for your review!', 'success');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const navTabs: { id: LegalPageType; label: string; icon: typeof ShieldCheck }[] = [
    { id: 'privacy', label: 'Privacy Policy', icon: ShieldCheck },
    { id: 'terms', label: 'Terms & Conditions', icon: FileText },
    { id: 'support', label: 'Contact & Support', icon: LifeBuoy },
  ];

  return (
    <div className="min-h-screen pt-safe pb-safe bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:opacity-80 transition-opacity"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to RoomKhata</span>
          </button>

          <div className="flex items-center gap-2">
            <img src="/icon-192.png" alt="RoomKhata" className="w-6 h-6 rounded-md object-cover" />
            <span className="text-sm font-bold tracking-tight">RoomKhata</span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Page Switcher Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = page === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigate(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 border transition-colors ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content Card */}
        <article className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
          {page === 'privacy' && (
            <>
              <div className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  <ShieldCheck className="w-4 h-4" />
                  Privacy Policy
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Your Privacy Matters
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last updated: {LAST_UPDATED}
                </p>
              </div>

              <div className="space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    1. Information We Collect
                  </h2>
                  <p>
                    RoomKhata collects only the minimal data required to run your shared expense
                    rooms:
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Display name and optional profile photo (compressed on your device).</li>
                    <li>Optional email address if you choose to link your account for recovery.</li>
                    <li>
                      Rooms, members, expenses, splits, categories, custom periods, and settlement
                      records you create inside the app.
                    </li>
                    <li>Support messages and ratings you submit inside the app.</li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    2. How Your Data Is Protected
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/60 flex items-start gap-2.5">
                      <Lock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <div className="font-bold text-slate-900 dark:text-white">
                          Host-Approved Access
                        </div>
                        Room data is stored in secure, access-controlled cloud storage. Nobody can
                        enter a room without the room host’s approval.
                      </div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <div className="font-bold text-slate-900 dark:text-white">
                          Private Personal Expenses
                        </div>
                        Expenses marked as <strong>Personal</strong> are strictly private and never
                        visible to other roommates.
                      </div>
                    </div>
                  </div>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    3. Zero Ads & Zero Data Selling
                  </h2>
                  <p>
                    We do <strong>not</strong> sell, rent, or trade your personal or financial
                    information to any advertiser or third party. RoomKhata contains no ad networks
                    or behavioral tracking scripts.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    4. Offline Cache & Local Storage
                  </h2>
                  <p>
                    To keep the app fast and usable offline, RoomKhata caches your active room data
                    locally on your device and syncs updates automatically when your internet
                    connection returns.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    5. Your Controls & Data Deletion
                  </h2>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Export a complete JSON, CSV, or PDF copy of your room data anytime.</li>
                    <li>Edit or delete your own expenses from the Expenses screen.</li>
                    <li>Leave a room anytime, or permanently delete a room if you are the owner.</li>
                    <li>
                      To request complete account data deletion, send a message directly from the{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('support')}
                        className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        Contact & Support
                      </button>{' '}
                      page.
                    </li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    6. Children’s Privacy
                  </h2>
                  <p>
                    RoomKhata is intended for general audiences and roommates managing shared
                    living expenses. We do not knowingly collect data from children under 13.
                  </p>
                </section>
              </div>
            </>
          )}

          {page === 'terms' && (
            <>
              <div className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  <FileText className="w-4 h-4" />
                  Terms & Conditions
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Terms of Use
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last updated: {LAST_UPDATED}
                </p>
              </div>

              <div className="space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    1. Acceptance of Terms
                  </h2>
                  <p>
                    By accessing or using RoomKhata (web app or mobile app), you agree to these
                    Terms & Conditions. If you do not agree, please do not use the service.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    2. Expense Tracking Only (No Payment Processing)
                  </h2>
                  <p>
                    RoomKhata is strictly a record-keeping and calculation tool to help roommates
                    track shared expenses and compute settlements. RoomKhata does{' '}
                    <strong>not</strong> hold money, process bank/UPI transfers, or act as a
                    financial institution. All actual payments occur directly between members.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    3. User & Host Responsibilities
                  </h2>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Share your 6-digit room invite code only with people you trust.</li>
                    <li>
                      Room hosts are responsible for approving or declining incoming join requests.
                    </li>
                    <li>
                      Members are responsible for entering accurate expense details and marking
                      settlements paid only after verifying receipt.
                    </li>
                    <li>
                      Only the creator of an expense may edit or delete it; edits are logged in the
                      expense’s history visible to all room members.
                    </li>
                  </ul>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    4. Acceptable Use
                  </h2>
                  <p>
                    You agree not to misuse the service, attempt unauthorized access to rooms you
                    are not a member of, upload harmful content, or send automated spam requests.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    5. Service Availability & Limitation of Liability
                  </h2>
                  <p>
                    RoomKhata is provided “as is” without warranties of any kind. We recommend
                    periodically exporting PDF, CSV, or JSON backups of important records. To the
                    fullest extent permitted by law, RoomKhata shall not be liable for any disputes
                    or financial losses arising between members.
                  </p>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    6. Updates to These Terms
                  </h2>
                  <p>
                    We may update these terms as new features are introduced. Continued use of
                    RoomKhata after updates indicates acceptance of the revised terms.
                  </p>
                </section>
              </div>
            </>
          )}

          {page === 'support' && (
            <>
              <div className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  <LifeBuoy className="w-4 h-4" />
                  Contact & Support
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Message Us or Rate RoomKhata
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Send feedback directly inside the app — no external email app required.
                </p>
              </div>

              {/* Sub-tab switcher: Send Message | Rate & Review */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setSupportSubTab('message')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    supportSubTab === 'message'
                      ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Send Message
                </button>
                <button
                  type="button"
                  onClick={() => setSupportSubTab('review')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    supportSubTab === 'review'
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  Rate & Review {reviews.length > 0 ? `(${avgRating}★)` : ''}
                </button>
              </div>

              {/* 1. In-App Direct Support Message Form */}
              {supportSubTab === 'message' && (
                <div className="space-y-4">
                  {msgSent ? (
                    <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-emerald-600 text-white mx-auto flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Message Sent Successfully!
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        We received your message and will review it soon.
                      </p>
                      <button
                        type="button"
                        onClick={() => setMsgSent(false)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                      >
                        Send Another Message
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSendSupport} className="space-y-3.5">
                      {msgError && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
                          {msgError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Your Name *
                          </label>
                          <input
                            type="text"
                            value={senderName}
                            onChange={(e) => setSenderName(e.target.value)}
                            maxLength={60}
                            placeholder="e.g., Satyam"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Reply Email (Optional)
                          </label>
                          <input
                            type="email"
                            value={replyEmail}
                            onChange={(e) => setReplyEmail(e.target.value)}
                            maxLength={160}
                            placeholder="you@example.com"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Topic
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { id: 'bug' as const, label: 'Bug Report' },
                            { id: 'feature' as const, label: 'Feature Idea' },
                            { id: 'account' as const, label: 'Account Help' },
                            { id: 'other' as const, label: 'Other' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setCategory(opt.id)}
                              className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                                category === opt.id
                                  ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 text-teal-800 dark:text-teal-200'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Your Message *
                          </label>
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {message.length}/1000
                          </span>
                        </div>
                        <textarea
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          maxLength={1000}
                          rows={4}
                          placeholder="Describe your issue, suggestion, or question…"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                          required
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={sendingMsg}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold disabled:opacity-50 transition-colors shadow-sm"
                      >
                        <Send className="w-4 h-4" />
                        {sendingMsg ? 'Sending…' : 'Send Support Message'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* 2. In-App Rating & Reviews */}
              {supportSubTab === 'review' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSubmitReview}
                    className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {reviewSaved ? 'Update Your Review' : 'Rate Your Experience'}
                      </h3>
                      {reviews.length > 0 && (
                        <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {avgRating} / 5 ({reviews.length})
                        </div>
                      )}
                    </div>

                    {reviewError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-medium">
                        {reviewError}
                      </div>
                    )}

                    {/* Interactive 5-Star Selector */}
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= (hoverRating || rating);
                        return (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setRating(star)}
                            aria-label={`Rate ${star} stars`}
                            className="p-1 transition-transform hover:scale-110 active:scale-95"
                          >
                            <Star
                              className={`w-8 h-8 transition-colors ${
                                active
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300 dark:text-slate-600'
                              }`}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                        {rating === 5
                          ? 'Awesome!'
                          : rating === 4
                            ? 'Very Good'
                            : rating === 3
                              ? 'Good'
                              : rating === 2
                                ? 'Needs Work'
                                : 'Poor'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        value={reviewName}
                        onChange={(e) => setReviewName(e.target.value)}
                        maxLength={60}
                        placeholder="e.g., Rahul"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                        required
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Your Review *
                        </label>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {comment.length}/400
                        </span>
                      </div>
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        maxLength={400}
                        rows={3}
                        placeholder="What do you like or want improved in RoomKhata?"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold disabled:opacity-50 transition-colors"
                    >
                      <Star className="w-4 h-4 fill-slate-950" />
                      {submittingReview
                        ? 'Submitting…'
                        : reviewSaved
                          ? 'Update Review'
                          : 'Submit Review'}
                    </button>
                  </form>

                  {/* Community Reviews List */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Recent Reviews ({reviews.length})
                    </h3>
                    {loadingReviews ? (
                      <div className="text-xs text-slate-400 py-4 text-center">
                        Loading reviews…
                      </div>
                    ) : reviews.length === 0 ? (
                      <div className="text-xs text-slate-400 py-4 text-center">
                        Be the first to review RoomKhata!
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {reviews.map((rev) => (
                          <div
                            key={rev.userId}
                            className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-white">
                                {rev.displayName}
                              </span>
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3.5 h-3.5 ${
                                      s <= rev.rating
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-300 dark:text-slate-600'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {rev.comment}
                            </p>
                            <div className="text-[10px] text-slate-400">
                              {formatEditTimestamp(rev.updatedAt)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Quick FAQ */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Frequently Asked Questions
                </h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                  {FAQS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={idx} className="bg-slate-50/40 dark:bg-slate-800/30">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <span>{item.q}</span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </article>

        {/* Footer */}
        <footer className="text-center text-xs text-slate-500 dark:text-slate-400 space-y-2 pt-2">
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="hover:text-teal-700 dark:hover:text-teal-400 hover:underline"
            >
              Privacy Policy
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="hover:text-teal-700 dark:hover:text-teal-400 hover:underline"
            >
              Terms & Conditions
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => onNavigate('support')}
              className="hover:text-teal-700 dark:hover:text-teal-400 hover:underline"
            >
              Contact & Support
            </button>
          </div>
          <div>© {new Date().getFullYear()} RoomKhata. All rights reserved.</div>
        </footer>
      </main>
    </div>
  );
}
