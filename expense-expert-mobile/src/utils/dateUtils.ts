import { DurationUnit } from '../models/saving.model';

export type DateInput = Date | string | number | { toDate: () => Date } | { seconds: number } | null | undefined;

export function toDate(value: DateInput): Date {
  if (!value) return new Date(NaN);
  if (value instanceof Date) return value;
  if (typeof value === 'object') {
    if ('toDate' in value && typeof value.toDate === 'function') {
      return value.toDate();
    }
    if ('seconds' in value && typeof value.seconds === 'number') {
      return new Date(value.seconds * 1000);
    }
  }
  return new Date(value as string | number);
}

export function formatMonth(date: DateInput): string {
  const d = toDate(date);
  if (isNaN(d.getTime())) return getCurrentMonth();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getCurrentMonth(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Today for the current month, otherwise the same day within `month`. */
export function defaultDateForMonth(month: string, now: Date = new Date()): Date {
  if (month === getCurrentMonth(now)) return now;
  const [year, monthNum] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNum, 0).getDate();
  return new Date(year, monthNum - 1, Math.min(now.getDate(), lastDay), 12);
}

export function shiftMonth(monthStr: string, delta: number): string {
  const [yearStr, monthNumStr] = monthStr.split('-');
  const d = new Date(parseInt(yearStr, 10), parseInt(monthNumStr, 10) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthStr: string, short = false): string {
  if (!monthStr) return '';
  const [yearStr, monthNumStr] = monthStr.split('-');
  const d = new Date(parseInt(yearStr, 10), parseInt(monthNumStr, 10) - 1, 1);
  if (isNaN(d.getTime())) return monthStr;
  return d.toLocaleDateString('en-US', {
    month: short ? 'short' : 'long',
    year: 'numeric',
  });
}

export function toDateInputString(date: DateInput): string {
  const d = toDate(date);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatRelativeDate(value: DateInput, now: Date = new Date()): string {
  if (!value) return '';
  const date = toDate(value);
  if (isNaN(date.getTime())) return '';

  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`;
  if (diffDays >= 7 && diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getMonthsBetween(startDate: DateInput, endMonthStr: string): string[] {
  const start = toDate(startDate);
  if (isNaN(start.getTime())) return [];

  const startYear = start.getFullYear();
  const startMonth = start.getMonth();

  const [endYearStr, endMonthNumStr] = endMonthStr.split('-');
  const endYear = parseInt(endYearStr, 10);
  const endMonth = parseInt(endMonthNumStr, 10) - 1;

  const months: string[] = [];
  let currentYear = startYear;
  let currentMonth = startMonth;

  while (currentYear < endYear || (currentYear === endYear && currentMonth < endMonth)) {
    months.push(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`);
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
  }

  return months;
}

export function getPastMonths(count: number, endDate: Date = new Date()): string[] {
  const months: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months.reverse();
}

export function computeEndMonth(
  startMonth: string,
  durationValue: number,
  durationUnit: DurationUnit
): string {
  const [year, month] = startMonth.split('-').map(Number);
  const totalMonths = durationUnit === 'years' ? durationValue * 12 : durationValue;
  const endDate = new Date(year, month - 1 + totalMonths - 1, 1);
  return `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}`;
}
