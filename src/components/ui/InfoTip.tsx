import { useEffect, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';

interface InfoTipProps {
  title?: string;
  text: string;
  light?: boolean;
  align?: 'left' | 'right' | 'center';
  className?: string;
}

export function InfoTip({
  title,
  text,
  light = false,
  align = 'left',
  className = '',
}: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const alignClass =
    align === 'right'
      ? 'right-0'
      : align === 'center'
        ? 'left-1/2 -translate-x-1/2'
        : 'left-0';

  return (
    <span ref={wrapperRef} className={`relative inline-flex items-center align-middle ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={title ? `Info: ${title}` : 'More info'}
        className={`p-0.5 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500/50 ${
          light
            ? 'text-teal-200/80 hover:text-white hover:bg-white/15'
            : 'text-slate-400 hover:text-teal-700 hover:bg-slate-100 dark:hover:text-teal-300 dark:hover:bg-slate-800'
        }`}
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full mt-1.5 ${alignClass} z-50 w-64 max-w-[82vw] p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl text-left animate-fade-in`}
        >
          <div className="flex items-start justify-between gap-2">
            {title ? (
              <span className="text-xs font-bold text-slate-900 dark:text-white">{title}</span>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 -mt-0.5 -mr-0.5 p-0.5"
              aria-label="Close info"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 mt-1">
            {text}
          </p>
        </div>
      )}
    </span>
  );
}
