import { format, parseISO, isValid } from 'date-fns';
import { PeriodFilter } from '../types';

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayDateString(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function getMonthKey(dateStr: string): string {
  if (/^\d{4}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  const d = parseISO(dateStr);
  if (isValid(d)) return format(d, 'yyyy-MM');
  return format(new Date(), 'yyyy-MM');
}

export function formatMonthLabel(monthKey: string): string {
  const d = parseISO(`${monthKey}-01`);
  if (!isValid(d)) return monthKey;
  return format(d, 'MMMM yyyy');
}

export function formatShortMonthLabel(monthKey: string): string {
  const d = parseISO(`${monthKey}-01`);
  if (!isValid(d)) return monthKey;
  return format(d, 'MMM yy');
}

export function formatDisplayDate(dateStr: string): string {
  const d = parseISO(dateStr);
  if (!isValid(d)) return dateStr;
  return format(d, 'dd MMM yyyy');
}

export function formatEditTimestamp(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return format(d, 'dd MMM, h:mm a');
}

export function formatRelativeTime(isoStr: string | null): string {
  if (!isoStr) return 'Never';
  const ts = new Date(isoStr).getTime();
  if (Number.isNaN(ts)) return 'Unknown';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return format(new Date(ts), 'dd MMM, HH:mm');
}

export function matchesPeriod(dateStr: string, period: PeriodFilter): boolean {
  if (period.type === 'all') return true;
  if (period.type === 'month') return getMonthKey(dateStr) === period.monthKey;
  return dateStr >= period.startDate && dateStr <= period.endDate;
}

export function currentMonthKey(): string {
  return format(new Date(), 'yyyy-MM');
}
