import {
  computeEndMonth,
  formatMonth,
  formatRelativeDate,
  getMonthsBetween,
  shiftMonth,
  toDate,
} from '../dateUtils';

describe('dateUtils', () => {
  test('toDate handles Date, Firestore-like objects, and strings', () => {
    const d = new Date('2026-05-15T00:00:00Z');
    expect(toDate(d)).toBe(d);
    expect(toDate({ toDate: () => d })).toBe(d);
    expect(toDate({ seconds: 1700000000 }).getTime()).toBe(1700000000 * 1000);
  });

  test('formatMonth and shiftMonth work across year boundaries', () => {
    expect(formatMonth(new Date(2026, 0, 15))).toBe('2026-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  test('computeEndMonth matches Angular SavingService logic', () => {
    expect(computeEndMonth('2026-01', 1, 'months')).toBe('2026-01');
    expect(computeEndMonth('2026-01', 6, 'months')).toBe('2026-06');
    expect(computeEndMonth('2026-11', 3, 'months')).toBe('2027-01');
    expect(computeEndMonth('2026-01', 1, 'years')).toBe('2026-12');
  });

  test('getMonthsBetween returns exclusive end months', () => {
    expect(getMonthsBetween(new Date(2026, 0, 10), '2026-04')).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
    expect(getMonthsBetween(new Date(2026, 3, 10), '2026-04')).toEqual([]);
  });

  test('formatRelativeDate returns Today, Yesterday, N days ago', () => {
    const now = new Date(2026, 5, 10, 12, 0, 0);
    expect(formatRelativeDate(new Date(2026, 5, 10, 8, 0, 0), now)).toBe('Today');
    expect(formatRelativeDate(new Date(2026, 5, 9, 8, 0, 0), now)).toBe('Yesterday');
    expect(formatRelativeDate(new Date(2026, 5, 7, 8, 0, 0), now)).toBe('3 days ago');
  });
});
