const pad = (n: number) => String(n).padStart(2, '0');

export function getCurrentMonth(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

/** Today for the current month, otherwise the same day within `month`. */
export function defaultDateForMonth(month: string, now: Date = new Date()): Date {
  if (month === getCurrentMonth(now)) return now;
  const [year, monthNum] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNum, 0).getDate();
  return new Date(year, monthNum - 1, Math.min(now.getDate(), lastDay), 12);
}

/** The value an `<input type="date">` expects, in local time. */
export function toDateInput(date: Date): string {
  return `${getCurrentMonth(date)}-${pad(date.getDate())}`;
}
