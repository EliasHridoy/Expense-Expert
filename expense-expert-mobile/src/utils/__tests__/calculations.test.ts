import { ExpenseCategory, Expense } from '../../models/expense.model';
import { UserProfile, IncomeEntry } from '../../models/income.model';
import { SavingEntry } from '../../models/saving.model';
import { LoanTaken } from '../../models/loan.model';
import { ShoppingList, ShoppingListStatus } from '../../models/shopping-list.model';
import {
  allocateFifoRepayment,
  calculateShoppingTotal,
  computeCategoryBreakdown,
  computeMonthSummary,
  computeSuggestedInstallment,
  getSalaryForMonth,
} from '../calculations';

const baseDate = new Date(2026, 1, 10);

describe('calculations', () => {
  test('getSalaryForMonth resolves explicit, inherited, and fallback salary', () => {
    const profile: UserProfile = {
      monthlySalary: 1000,
      salaries: { '2026-01': 2000, '2026-03': 2500 },
      updatedAt: baseDate,
    };
    expect(getSalaryForMonth(profile, '2026-01')).toBe(2000);
    expect(getSalaryForMonth(profile, '2026-02')).toBe(2000);
    expect(getSalaryForMonth(profile, '2026-04')).toBe(2500);
    expect(getSalaryForMonth(null, '2026-02')).toBe(0);
  });

  test('computeMonthSummary handles carryover, loans taken, and savings dedup', () => {
    const profile: UserProfile = {
      monthlySalary: 0,
      salaries: { '2026-01': 1000, '2026-02': 1000 },
      createdAt: new Date(2026, 0, 1),
      updatedAt: baseDate,
    };

    const allExpenses: Expense[] = [
      {
        id: 'e1',
        title: 'Jan Rent',
        description: '',
        amount: 400,
        category: ExpenseCategory.Utilities,
        date: new Date(2026, 0, 5),
        month: '2026-01',
        isLoan: false,
        loanPersonId: null,
        loanCleared: false,
        loanRepaid: 0,
        loanTakenId: null,
        draftId: null,
        installmentIndex: null,
        createdAt: baseDate,
        updatedAt: baseDate,
      },
      {
        id: 'e2',
        title: 'Feb Saving Expense',
        description: '',
        amount: 200,
        category: ExpenseCategory.Savings,
        date: new Date(2026, 1, 5),
        month: '2026-02',
        isLoan: false,
        loanPersonId: null,
        loanCleared: false,
        loanRepaid: 0,
        loanTakenId: null,
        draftId: null,
        installmentIndex: null,
        createdAt: baseDate,
        updatedAt: baseDate,
      },
    ];

    const allSavingEntries: SavingEntry[] = [
      {
        id: 's1',
        goalId: 'g1',
        amount: 200,
        type: 'deposit',
        date: new Date(2026, 1, 5),
        month: '2026-02',
        note: '',
        createdAt: baseDate,
      },
    ];

    const allIncomeEntries: IncomeEntry[] = [
      {
        id: 'i1',
        source: 'Freelance',
        amount: 300,
        month: '2026-02',
        note: '',
        date: new Date(2026, 1, 8),
        createdAt: baseDate,
        updatedAt: baseDate,
      },
    ];

    const allLoansTaken: LoanTaken[] = [
      {
        id: 'l1',
        personId: 'p1',
        amount: 150,
        note: '',
        month: '2026-02',
        date: new Date(2026, 1, 9),
        repaid: 0,
        status: 'active',
        createdAt: baseDate,
        updatedAt: baseDate,
      },
    ];

    const summary = computeMonthSummary({
      month: '2026-02',
      allExpenses,
      allSavingEntries,
      allIncomeEntries,
      allLoansTaken,
      profile,
    });

    // Jan carryover = 1000 - 400 = 600
    expect(summary.previousMonthRemaining).toBe(600);
    // Feb income = 1000 + 300 + 150 = 1450
    expect(summary.currentMonthIncome).toBe(1450);
    expect(summary.totalIncome).toBe(2050);
    expect(summary.totalExpenses).toBe(200);
    expect(summary.totalSavings).toBe(200);
    // Remaining = 2050 - 200 - (200 - 200) = 1850
    expect(summary.remaining).toBe(1850);
  });

  test('computeCategoryBreakdown attributes shopping list item subcategories', () => {
    const expenses: Expense[] = [
      {
        id: 'e1',
        title: 'Supermarket',
        description: '',
        amount: 100,
        category: ExpenseCategory.Food,
        date: baseDate,
        month: '2026-02',
        isLoan: false,
        loanPersonId: null,
        loanCleared: false,
        loanRepaid: 0,
        loanTakenId: null,
        draftId: null,
        installmentIndex: null,
        shoppingListId: 'sl1',
        createdAt: baseDate,
        updatedAt: baseDate,
      },
    ];

    const shoppingLists: ShoppingList[] = [
      {
        id: 'sl1',
        name: 'Supermarket',
        category: ExpenseCategory.Food,
        date: baseDate,
        status: ShoppingListStatus.Completed,
        totalAmount: 100,
        expenseId: 'e1',
        items: [
          { id: '1', name: 'Apples', price: 60, checked: true, subcategory: 'Groceries' },
          { id: '2', name: 'Soap', price: 40, checked: true, subcategory: 'Cleaning' },
        ],
        createdAt: baseDate,
        updatedAt: baseDate,
      },
    ];

    const breakdown = computeCategoryBreakdown(expenses, shoppingLists);
    expect(breakdown).toHaveLength(1);
    expect(breakdown[0].total).toBe(100);
    expect(breakdown[0].subcategories).toEqual([
      { subcategory: 'Groceries', total: 60, count: 1, percentage: 60 },
      { subcategory: 'Cleaning', total: 40, count: 1, percentage: 40 },
    ]);
  });

  test('allocateFifoRepayment distributes payment oldest-first', () => {
    const loans = [
      { id: '1', amount: 100, repaid: 40 },
      { id: '2', amount: 200, repaid: 0 },
    ];
    const alloc = allocateFifoRepayment(loans, 120);
    expect(alloc).toEqual([
      { loan: loans[0], paymentAmount: 60 },
      { loan: loans[1], paymentAmount: 60 },
    ]);
  });

  test('calculateShoppingTotal and computeSuggestedInstallment', () => {
    expect(
      calculateShoppingTotal([
        { id: '1', name: 'A', price: 10.1, checked: true },
        { id: '2', name: 'B', price: 20.2, checked: true },
      ])
    ).toBe(30.3);

    expect(
      computeSuggestedInstallment({
        targetAmount: 1000,
        paidAmount: 250,
        totalInstallments: 4,
        installmentsPaid: 1,
      })
    ).toBe(250);
  });
});
