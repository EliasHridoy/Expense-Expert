/**
 * "As of month" views: what loans and savings looked like at the end of a month.
 *
 * Documents store all-time running totals (repaid, savedAmount). Dated records say
 * when each part happened. Any part with no dated record counts from the current
 * month onward, because we cannot know it happened earlier.
 */
export interface DatedAmount {
  refId: string;
  month: string; // "YYYY-MM"
  amount: number;
}

export interface AsOfLoan<T> {
  loan: T;
  repaid: number; // repaid by the end of the month
  outstanding: number; // owed at the end of the month
  payable: number; // owed today, the most that can still be repaid
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function totalAsOf(
  storedTotal: number,
  records: DatedAmount[],
  month: string,
  currentMonth: string
): number {
  let all = 0;
  let upTo = 0;
  for (const r of records) {
    all += num(r.amount);
    if (r.month <= month) upTo += num(r.amount);
  }
  return month >= currentMonth ? upTo + (storedTotal - all) : upTo;
}

function groupByRef(records: DatedAmount[]): Map<string, DatedAmount[]> {
  const map = new Map<string, DatedAmount[]>();
  for (const r of records) {
    const list = map.get(r.refId);
    if (list) list.push(r);
    else map.set(r.refId, [r]);
  }
  return map;
}

function loanAsOf<T extends { amount: number }>(
  loan: T,
  storedRepaid: number,
  records: DatedAmount[],
  month: string,
  currentMonth: string
): AsOfLoan<T> {
  const amount = num(loan.amount);
  const stored = Math.min(amount, num(storedRepaid));
  const repaid = Math.max(0, Math.min(stored, totalAsOf(stored, records, month, currentMonth)));
  return {
    loan,
    repaid,
    outstanding: Math.max(0, amount - repaid),
    payable: Math.max(0, amount - stored),
  };
}

export function loansTakenAsOf<
  T extends { id: string; month: string; amount: number; repaid?: number; status?: string }
>(loans: T[], repayments: DatedAmount[], month: string, currentMonth: string): AsOfLoan<T>[] {
  const byLoan = groupByRef(repayments);
  return loans
    .filter((l) => l.month <= month)
    .map((l) =>
      loanAsOf(
        l,
        l.status === 'cleared' ? l.amount : l.repaid ?? 0,
        byLoan.get(l.id) ?? [],
        month,
        currentMonth
      )
    );
}

export function loansGivenAsOf<
  T extends {
    id: string;
    month: string;
    amount: number;
    loanRepaid?: number;
    loanCleared?: boolean;
    loanRepayments?: Array<{ month: string; amount: number }>;
  }
>(loans: T[], returns: DatedAmount[], month: string, currentMonth: string): AsOfLoan<T>[] {
  const byLoan = groupByRef(returns);
  return loans
    .filter((l) => l.month <= month)
    .map((l) =>
      loanAsOf(
        l,
        l.loanCleared ? l.amount : l.loanRepaid ?? 0,
        [
          ...(byLoan.get(l.id) ?? []),
          // Repayments made in the web app are kept on the loan itself.
          ...(l.loanRepayments ?? []).map((r) => ({ ...r, refId: l.id })),
        ],
        month,
        currentMonth
      )
    );
}

/** Each goal with `balance`: the amount it held at the end of the month. */
export function goalsAsOf<T extends { id: string; savedAmount: number }>(
  goals: T[],
  entries: Array<{ goalId: string; month: string; amount: number; type: string }>,
  month: string,
  currentMonth: string
): Array<T & { balance: number }> {
  const byGoal = groupByRef(
    entries.map((e) => ({
      refId: e.goalId,
      month: e.month,
      amount: e.type === 'withdrawal' ? -num(e.amount) : num(e.amount),
    }))
  );
  return goals.map((g) => ({
    ...g,
    balance: Math.max(
      0,
      totalAsOf(num(g.savedAmount), byGoal.get(g.id) ?? [], month, currentMonth)
    ),
  }));
}

/** A goal is listed while it runs, and afterwards for as long as it holds money. */
export function isGoalVisible(
  goal: { startMonth: string; endMonth: string; balance: number },
  month: string
): boolean {
  return (goal.startMonth <= month && goal.endMonth >= month) || goal.balance > 0;
}

export function savingSummaryAsOf(
  goals: Array<{ purpose: string; startMonth: string; balance: number }>,
  month: string
): Array<{ purpose: string; totalSaved: number; months: number }> {
  const map = new Map<string, { totalSaved: number; months: Set<string> }>();
  for (const g of goals) {
    if (g.startMonth > month && g.balance <= 0) continue;
    const row = map.get(g.purpose) ?? { totalSaved: 0, months: new Set<string>() };
    row.totalSaved += g.balance;
    row.months.add(g.startMonth);
    map.set(g.purpose, row);
  }
  return Array.from(map, ([purpose, row]) => ({
    purpose,
    totalSaved: row.totalSaved,
    months: row.months.size,
  }));
}
