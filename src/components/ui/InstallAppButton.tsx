import { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, ExternalLink } from 'lucide-react';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { Modal } from './Modal';

const APK_RELEASE_URL = 'https://github.com/satyamkumar555/roomkhata/releases/tag/v1.3';

interface InstallAppButtonProps {
  variant?: 'card' | 'compact';
}

export function InstallAppButton({ variant = 'card' }: InstallAppButtonProps) {
  const { isInstalled, isNative, isIOS, canPrompt, triggerInstall } = useInstallPrompt();
  const [guideOpen, setGuideOpen] = useState(false);

  // Hide inside native APK or already-installed standalone PWA
  if (isNative || isInstalled) return null;

  const handleClick = async () => {
    const result = await triggerInstall();
    if (result === 'manual') {
      setGuideOpen(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => void handleClick()}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-colors"
          >
            <Download className="w-4 h-4" />
            {canPrompt ? 'Install RoomKhata App' : isIOS ? 'Install on iPhone' : 'Install App on Phone'}
          </button>
          <a
            href={APK_RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300 transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Download Android APK (v1.3)
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors"
          >
            <Download className="w-4 h-4" />
            Install App
          </button>
          <a
            href={APK_RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition-colors"
          >
            <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            Android APK (v1.3)
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Install RoomKhata App"
      >
        <div className="space-y-4 text-sm text-slate-700 dark:text-slate-200">
          {isIOS ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <Share className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">1. Tap Share in Safari</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Tap the Share icon at the bottom of your screen.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <PlusSquare className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">2. Add to Home Screen</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Scroll down and tap <strong>Add to Home Screen → Add</strong>.
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <Smartphone className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Android Chrome / Edge</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Tap the <strong>⋮ menu</strong> (top right) → <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </div>
                </div>
              </div>
              <a
                href={APK_RELEASE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                Or Download Direct APK (v1.3)
              </a>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
