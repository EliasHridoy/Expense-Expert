import { goalsAsOf, isGoalVisible, loansGivenAsOf, loansTakenAsOf, savingSummaryAsOf } from '../asOf';
import { defaultDateForMonth } from '../dateUtils';

const NOW = '2026-12';

describe('as-of views', () => {
  const loans = [
    { id: 'nov', month: '2026-11', amount: 500, repaid: 200, status: 'partially_repaid' },
    { id: 'dec', month: '2026-12', amount: 300, repaid: 0, status: 'active' },
  ];
  const repayments = [{ refId: 'nov', month: '2026-12', amount: 200 }];

  it('shows one loan in November and two in December', () => {
    expect(loansTakenAsOf(loans, repayments, '2026-11', NOW)).toHaveLength(1);
    expect(loansTakenAsOf(loans, repayments, '2026-12', NOW)).toHaveLength(2);
    expect(loansTakenAsOf(loans, repayments, '2026-10', NOW)).toHaveLength(0);
  });

  it('counts a repayment only from the month it was made', () => {
    const [nov] = loansTakenAsOf(loans, repayments, '2026-11', NOW);
    expect(nov).toMatchObject({ repaid: 0, outstanding: 500, payable: 300 });
    const [dec] = loansTakenAsOf(loans, repayments, '2026-12', NOW);
    expect(dec).toMatchObject({ repaid: 200, outstanding: 300, payable: 300 });
  });

  it('counts an undated repayment from the current month onward', () => {
    const given = [{ id: 'g', month: '2026-10', amount: 100, loanRepaid: 0, loanCleared: true }];
    expect(loansGivenAsOf(given, [], '2026-11', NOW)[0].outstanding).toBe(100);
    expect(loansGivenAsOf(given, [], '2026-12', NOW)[0].outstanding).toBe(0);
  });

  it('uses repayments recorded on the loan by the web app', () => {
    const given = [
      {
        id: 'g',
        month: '2026-10',
        amount: 100,
        loanRepaid: 40,
        loanRepayments: [{ month: '2026-11', amount: 40 }],
      },
    ];
    expect(loansGivenAsOf(given, [], '2026-10', NOW)[0].repaid).toBe(0);
    expect(loansGivenAsOf(given, [], '2026-11', NOW)[0].repaid).toBe(40);
  });

  const goals = [
    { id: 'a', purpose: 'Trip', startMonth: '2026-11', endMonth: '2026-11', savedAmount: 150 },
  ];
  const entries = [
    { goalId: 'a', month: '2026-11', amount: 100, type: 'deposit' },
    { goalId: 'a', month: '2026-12', amount: 80, type: 'deposit' },
    { goalId: 'a', month: '2026-12', amount: 30, type: 'withdrawal' },
  ];

  it('gives the saved balance at the end of each month', () => {
    expect(goalsAsOf(goals, entries, '2026-10', NOW)[0].balance).toBe(0);
    expect(goalsAsOf(goals, entries, '2026-11', NOW)[0].balance).toBe(100);
    expect(goalsAsOf(goals, entries, '2026-12', NOW)[0].balance).toBe(150);
  });

  it('keeps an ended goal listed while it holds money', () => {
    const [dec] = goalsAsOf(goals, entries, '2026-12', NOW);
    expect(isGoalVisible(dec, '2026-12')).toBe(true);
    expect(isGoalVisible({ ...dec, balance: 0 }, '2026-12')).toBe(false);
  });

  it('summarises history as of the month', () => {
    expect(savingSummaryAsOf(goalsAsOf(goals, entries, '2026-11', NOW), '2026-11')).toEqual([
      { purpose: 'Trip', totalSaved: 100, months: 1 },
    ]);
    expect(savingSummaryAsOf(goalsAsOf(goals, entries, '2026-10', NOW), '2026-10')).toEqual([]);
  });

  it('dates new entries inside the selected month', () => {
    const now = new Date(2026, 11, 31, 9);
    expect(defaultDateForMonth('2026-12', now)).toBe(now);
    expect(defaultDateForMonth('2026-11', now)).toEqual(new Date(2026, 10, 30, 12));
  });
});
