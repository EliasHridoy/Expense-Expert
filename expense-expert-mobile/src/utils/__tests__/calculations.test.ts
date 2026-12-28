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

  test('new loan given deducts remaining and received repayment adds back', () => {
    const profile: UserProfile = {
      monthlySalary: 1000,
      salaries: { '2026-02': 1000 },
      createdAt: new Date(2026, 1, 1),
      updatedAt: baseDate,
    };

    const loanGiven: Expense = {
      id: 'lg1',
      title: 'Loan Given to Alex',
      description: '',
      amount: 300,
      category: ExpenseCategory.Other,
      date: baseDate,
      month: '2026-02',
      isLoan: true,
      isPreviousLoan: false,
      loanPersonId: 'p1',
      loanCleared: false,
      loanRepaid: 0,
      loanTakenId: null,
      draftId: null,
      installmentIndex: null,
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const afterGiven = computeMonthSummary({
      month: '2026-02',
      allExpenses: [loanGiven],
      allSavingEntries: [],
      allIncomeEntries: [],
      allLoansTaken: [],
      profile,
    });
    expect(afterGiven.totalExpenses).toBe(300);
    expect(afterGiven.remaining).toBe(700);

    const repaymentIncome: IncomeEntry = {
      id: 'inc1',
      source: 'Loan Returned (Alex)',
      amount: 120,
      month: '2026-02',
      note: 'Repayment for Loan Given to Alex',
      date: baseDate,
      loanGivenId: 'lg1',
      loanPersonId: 'p1',
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const afterRepay = computeMonthSummary({
      month: '2026-02',
      allExpenses: [loanGiven],
      allSavingEntries: [],
      allIncomeEntries: [repaymentIncome],
      allLoansTaken: [],
      profile,
    });
    expect(afterRepay.currentMonthIncome).toBe(1120);
    expect(afterRepay.remaining).toBe(820);
  });

  test('new loan taken adds to remaining and repayment expense deducts from remaining', () => {
    const profile: UserProfile = {
      monthlySalary: 1000,
      salaries: { '2026-02': 1000 },
      createdAt: new Date(2026, 1, 1),
      updatedAt: baseDate,
    };

    const loanTaken: LoanTaken = {
      id: 'lt1',
      personId: 'p1',
      amount: 400,
      note: 'Emergency',
      month: '2026-02',
      date: baseDate,
      repaid: 0,
      status: 'active',
      isPreviousLoan: false,
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const repaymentExpense: Expense = {
      id: 're1',
      title: 'Loan Repayment (Sam)',
      description: 'Repayment for loan taken',
      amount: 150,
      category: ExpenseCategory.LoanRepayment,
      date: baseDate,
      month: '2026-02',
      isLoan: false,
      isPreviousLoan: false,
      loanPersonId: 'p1',
      loanCleared: false,
      loanRepaid: 0,
      loanTakenId: 'lt1',
      draftId: null,
      installmentIndex: null,
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const summary = computeMonthSummary({
      month: '2026-02',
      allExpenses: [repaymentExpense],
      allSavingEntries: [],
      allIncomeEntries: [],
      allLoansTaken: [loanTaken],
      profile,
    });
    expect(summary.loansTakenIncome).toBe(400);
    expect(summary.currentMonthIncome).toBe(1400);
    expect(summary.totalExpenses).toBe(150);
    expect(summary.remaining).toBe(1250);
  });

  test('previous loans are excluded from balance, carryover, and category breakdown, while their repayments affect balance', () => {
    const profile: UserProfile = {
      monthlySalary: 1000,
      salaries: { '2026-01': 1000, '2026-02': 1000 },
      createdAt: new Date(2026, 0, 1),
      updatedAt: baseDate,
    };

    const prevGivenJan: Expense = {
      id: 'pg1',
      title: 'Previous Loan to Bob',
      description: '',
      amount: 500,
      category: ExpenseCategory.Other,
      date: new Date(2026, 0, 10),
      month: '2026-01',
      isLoan: true,
      isPreviousLoan: true,
      loanPersonId: 'p1',
      loanCleared: false,
      loanRepaid: 0,
      loanTakenId: null,
      draftId: null,
      installmentIndex: null,
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const prevGivenFeb: Expense = {
      ...prevGivenJan,
      id: 'pg2',
      date: baseDate,
      month: '2026-02',
    };

    const prevTakenJan: LoanTaken = {
      id: 'pt1',
      personId: 'p2',
      amount: 600,
      note: 'Old debt',
      month: '2026-01',
      date: new Date(2026, 0, 12),
      repaid: 0,
      status: 'active',
      isPreviousLoan: true,
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const prevTakenFeb: LoanTaken = {
      ...prevTakenJan,
      id: 'pt2',
      month: '2026-02',
      date: baseDate,
    };

    // Without any repayments, previous loans in Jan and Feb must not affect anything
    const beforeRepay = computeMonthSummary({
      month: '2026-02',
      allExpenses: [prevGivenJan, prevGivenFeb],
      allSavingEntries: [],
      allIncomeEntries: [],
      allLoansTaken: [prevTakenJan, prevTakenFeb],
      profile,
    });
    expect(beforeRepay.previousMonthRemaining).toBe(1000);
    expect(beforeRepay.loansTakenIncome).toBe(0);
    expect(beforeRepay.currentMonthIncome).toBe(1000);
    expect(beforeRepay.totalExpenses).toBe(0);
    expect(beforeRepay.expenseCount).toBe(0);
    expect(beforeRepay.remaining).toBe(2000);
    expect(computeCategoryBreakdown([prevGivenFeb], [])).toEqual([]);

    // Repayments for previous loans DO affect balance
    const prevTakenRepayment: Expense = {
      id: 'ptr1',
      title: 'Loan Repayment',
      description: 'Repayment for loan taken',
      amount: 200,
      category: ExpenseCategory.LoanRepayment,
      date: baseDate,
      month: '2026-02',
      isLoan: false,
      isPreviousLoan: false,
      loanPersonId: 'p2',
      loanCleared: false,
      loanRepaid: 0,
      loanTakenId: 'pt2',
      draftId: null,
      installmentIndex: null,
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const prevGivenReturn: IncomeEntry = {
      id: 'pgr1',
      source: 'Loan Returned (Bob)',
      amount: 150,
      month: '2026-02',
      note: '',
      date: baseDate,
      loanGivenId: 'pg2',
      loanPersonId: 'p1',
      createdAt: baseDate,
      updatedAt: baseDate,
    };

    const afterRepay = computeMonthSummary({
      month: '2026-02',
      allExpenses: [prevGivenJan, prevGivenFeb, prevTakenRepayment],
      allSavingEntries: [],
      allIncomeEntries: [prevGivenReturn],
      allLoansTaken: [prevTakenJan, prevTakenFeb],
      profile,
    });
    // Jan carryover = 1000, Feb income = 1000 + 150 = 1150, Feb expenses = 200 -> remaining = 1950
    expect(afterRepay.previousMonthRemaining).toBe(1000);
    expect(afterRepay.currentMonthIncome).toBe(1150);
    expect(afterRepay.totalExpenses).toBe(200);
    expect(afterRepay.remaining).toBe(1950);
  });

  it('coerces string amounts to numbers so carryover never concatenates strings', () => {
    const profile: UserProfile = {
      monthlySalary: 1000,
      createdAt: new Date('2026-11-01T00:00:00Z'),
      updatedAt: new Date('2026-11-01T00:00:00Z'),
    };

    const stringLoan: LoanTaken = {
      id: 'l-str',
      personId: 'p1',
      amount: '1500' as unknown as number,
      note: '',
      date: new Date('2026-11-28T00:00:00Z'),
      month: '2026-11',
      repaid: 1500,
      status: 'cleared',
      createdAt: new Date('2026-11-28T00:00:00Z'),
      updatedAt: new Date('2026-11-28T00:00:00Z'),
    };

    const summary = computeMonthSummary({
      month: '2026-12',
      allExpenses: [],
      allSavingEntries: [],
      allIncomeEntries: [],
      allLoansTaken: [stringLoan],
      profile,
    });

    expect(summary.previousMonthRemaining).toBe(2500);
    expect(summary.totalIncome).toBe(3500);
    expect(summary.remaining).toBe(3500);
  });
});
