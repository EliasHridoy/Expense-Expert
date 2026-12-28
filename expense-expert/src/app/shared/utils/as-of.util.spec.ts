import { goalsAsOf, loansGivenAsOf, loansTakenAsOf } from './as-of.util';
import { defaultDateForMonth, toDateInput } from './month.util';

describe('as-of views', () => {
  const loans = [
    { id: 'nov', month: '2026-11', amount: 500, repaid: 200 },
    { id: 'dec', month: '2026-12', amount: 300, repaid: 0 },
  ];
  const repayments = [{ refId: 'nov', month: '2026-12', amount: 200 }];

  it('shows one loan in November and two in December', () => {
    expect(loansTakenAsOf(loans, repayments, '2026-11', '2026-12').length).toBe(1);
    expect(loansTakenAsOf(loans, repayments, '2026-12', '2026-12').length).toBe(2);
  });

  it('uses repayments recorded on a given loan', () => {
    const given = [
      { id: 'g', month: '2026-10', amount: 100, loanRepaid: 40, loanRepayments: [{ month: '2026-11', amount: 40 }] },
    ];
    expect(loansGivenAsOf(given, [], '2026-10', '2026-12')[0].repaid).toBe(0);
    expect(loansGivenAsOf(given, [], '2026-11', '2026-12')[0].repaid).toBe(40);
  });

  it('gives the saved balance at the end of each month', () => {
    const goals = [{ id: 'a', savedAmount: 300 }];
    const entries = [
      { goalId: 'a', month: '2026-11', amount: 100, type: 'deposit' },
      { goalId: 'a', month: '2026-12', amount: 200, type: 'deposit' },
    ];
    expect(goalsAsOf(goals, entries, '2026-11', '2026-12')[0].balance).toBe(100);
    expect(goalsAsOf(goals, entries, '2026-12', '2026-12')[0].balance).toBe(300);
  });

  it('dates new entries inside the selected month', () => {
    expect(toDateInput(defaultDateForMonth('2026-11', new Date(2026, 11, 31)))).toBe('2026-11-30');
  });
});
