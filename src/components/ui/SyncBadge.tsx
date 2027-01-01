import { Wifi, WifiOff } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

interface SyncBadgeProps {
  compact?: boolean;
}

export function SyncBadge({ compact = false }: SyncBadgeProps) {
  const isOnline = useAppStore((s) => s.isOnline);
  const syncError = useAppStore((s) => s.syncError);

  if (!isOnline) {
    return (
      <span
        title="Offline – changes save locally and auto-sync when back online"
        className="inline-flex items-center gap-1 rounded-full border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-2 py-1 text-[11px] font-medium"
      >
        <WifiOff className="w-3 h-3" />
        {!compact && <span>Offline</span>}
      </span>
    );
  }

  if (syncError) {
    return (
      <span
        title={syncError}
        className="inline-flex items-center gap-1 rounded-full border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 px-2 py-1 text-[11px] font-medium"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        {!compact && <span>Error</span>}
      </span>
    );
  }

  return (
    <span
      title="Connected live to secure cloud sync"
      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-1 text-[11px] font-medium"
    >
      <Wifi className="w-3 h-3" />
      {!compact && <span>Live</span>}
    </span>
  );
}
