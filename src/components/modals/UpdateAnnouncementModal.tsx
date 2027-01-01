import { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, ArrowRight, X } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '../../services/firebase';

export interface AppUpdateConfig {
  enabled: boolean;
  version: string;
  title: string;
  message: string;
  highlights?: string[];
  actionLabel?: string;
  actionUrl?: string;
  forceUpdate?: boolean;
  updatedAt?: string;
}

const DISMISS_KEY_PREFIX = 'rk_dismissed_update_';

export function UpdateAnnouncementModal() {
  const [config, setConfig] = useState<AppUpdateConfig | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const services = getFirebaseServices();
    if (!services) return;

    let cancelled = false;
    getDoc(doc(services.db, 'appConfig', 'update'))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as Partial<AppUpdateConfig>;
        if (!data.enabled || !data.version || !data.title) return;

        const dismissKey = `${DISMISS_KEY_PREFIX}${data.version}`;
        const alreadyDismissed =
          !data.forceUpdate &&
          typeof localStorage !== 'undefined' &&
          localStorage.getItem(dismissKey) === '1';

        if (!alreadyDismissed) {
          setConfig({
            enabled: true,
            version: String(data.version),
            title: String(data.title),
            message: String(data.message ?? ''),
            highlights: Array.isArray(data.highlights)
              ? data.highlights.map(String).filter(Boolean).slice(0, 6)
              : undefined,
            actionLabel: data.actionLabel ? String(data.actionLabel) : undefined,
            actionUrl: data.actionUrl ? String(data.actionUrl) : undefined,
            forceUpdate: Boolean(data.forceUpdate),
            updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
          });
          setOpen(true);
        }
      })
      .catch(() => {
        // Silently ignore if offline or doc doesn't exist yet
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!open || !config) return null;

  const dismiss = () => {
    if (config.forceUpdate) return;
    try {
      localStorage.setItem(`${DISMISS_KEY_PREFIX}${config.version}`, '1');
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  };

  const handleAction = async () => {
    // Save dismissal for non-forced updates before navigating/reloading
    if (!config.forceUpdate) {
      try {
        localStorage.setItem(`${DISMISS_KEY_PREFIX}${config.version}`, '1');
      } catch {
        // ignore
      }
    }

    if (config.actionUrl) {
      const target = config.actionUrl.trim();
      const sameOrigin = target.startsWith(window.location.origin);
      if (sameOrigin || target === '/') {
        if ('caches' in window) {
          const names = await caches.keys();
          await Promise.all(names.map((n) => caches.delete(n)));
        }
        window.location.reload();
        return;
      }
      window.open(target, '_blank', 'noopener,noreferrer');
      if (!config.forceUpdate) setOpen(false);
      return;
    }

    // Default: refresh latest web version
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
    }
    window.location.reload();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-fade-in">
        {/* Header gradient */}
        <div className="bg-gradient-to-br from-teal-700 to-emerald-600 text-white p-5 relative">
          {!config.forceUpdate && (
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close update popup"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/15 hover:bg-white/25 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-2.5">
            <Sparkles className="w-3 h-3" />
            Update v{config.version}
          </div>
          <h2 className="text-lg font-extrabold leading-snug">{config.title}</h2>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {config.message && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {config.message}
            </p>
          )}

          {config.highlights && config.highlights.length > 0 && (
            <ul className="space-y-2">
              {config.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-2 pt-1">
            {config.actionLabel && (
              <button
                type="button"
                onClick={() => void handleAction()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm transition-colors"
              >
                {config.actionLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            {!config.forceUpdate && (
              <button
                type="button"
                onClick={dismiss}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                Got it
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
