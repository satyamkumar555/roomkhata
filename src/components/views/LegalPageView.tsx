import { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  LifeBuoy,
  Mail,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Lock,
} from 'lucide-react';

export type LegalPageType = 'privacy' | 'terms' | 'support';

interface LegalPageViewProps {
  page: LegalPageType;
  onNavigate: (page: LegalPageType) => void;
  onBack: () => void;
}

const LAST_UPDATED = 'January 2, 2027';
const SUPPORT_EMAIL = 'st311913@gmail.com';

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
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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
                      To request complete account data deletion, email{' '}
                      <a
                        href={`mailto:${SUPPORT_EMAIL}?subject=RoomKhata%20Account%20Deletion%20Request`}
                        className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        {SUPPORT_EMAIL}
                      </a>
                      .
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
                  How can we help?
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Questions, feedback, bug reports, or account help — we’re happy to help.
                </p>
              </div>

              {/* Direct Email Contact Card */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-700 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-teal-100">
                    Email Support
                  </div>
                  <div className="text-lg font-bold break-all">{SUPPORT_EMAIL}</div>
                  <div className="text-xs text-teal-100/90">
                    Typical reply time: within 24–48 hours
                  </div>
                </div>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=RoomKhata%20Support`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-teal-800 font-bold text-xs shadow-sm hover:bg-teal-50 transition-colors shrink-0"
                >
                  <Mail className="w-4 h-4" />
                  Send Email
                </a>
              </div>

              {/* Quick FAQ */}
              <div className="space-y-3">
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
