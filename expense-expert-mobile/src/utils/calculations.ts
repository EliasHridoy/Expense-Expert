import { Expense, ExpenseCategory } from '../models/expense.model';
import { SavingEntry } from '../models/saving.model';
import { IncomeEntry, UserProfile } from '../models/income.model';
import { LoanTaken } from '../models/loan.model';
import { ShoppingItem, ShoppingList } from '../models/shopping-list.model';
import { CategoryBreakdown, MonthSummary, SubcategoryBreakdown } from '../models/dashboard.model';
import { DraftApplication } from '../models/expense-draft.model';
import { getMonthsBetween } from './dateUtils';

function toSafeAmount(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function getSalaryForMonth(profile: UserProfile | null, month: string): number {
  if (!profile) return 0;
  if (profile.salaries && profile.salaries[month] !== undefined) {
    return toSafeAmount(profile.salaries[month]);
  }
  if (profile.salaries) {
    const pastMonths = Object.keys(profile.salaries).sort();
    if (pastMonths.length > 0) {
      const monthsBefore = pastMonths.filter((m) => m < month);
      if (monthsBefore.length > 0) {
        const closestMonth = monthsBefore[monthsBefore.length - 1];
        return toSafeAmount(profile.salaries[closestMonth]);
      }
      return toSafeAmount(profile.salaries[pastMonths[0]]);
    }
  }
  return toSafeAmount(profile.monthlySalary);
}

export function isBalanceAffectingExpense(
  expense: Pick<Expense, 'isPreviousLoan'>
): boolean {
  return !expense.isPreviousLoan;
}

export function isBalanceAffectingLoanTaken(
  loan: Pick<LoanTaken, 'isPreviousLoan'>
): boolean {
  return !loan.isPreviousLoan;
}

export interface ComputeMonthSummaryInput {
  month: string;
  allExpenses: Expense[];
  allSavingEntries: SavingEntry[];
  allIncomeEntries: IncomeEntry[];
  allLoansTaken: LoanTaken[];
  profile: UserProfile | null;
}

export function computeMonthSummary({
  month,
  allExpenses,
  allSavingEntries,
  allIncomeEntries,
  allLoansTaken,
  profile,
}: ComputeMonthSummaryInput): MonthSummary {
  const expenses = allExpenses.filter(
    (e) => e.month === month && isBalanceAffectingExpense(e)
  );
  const savingEntries = allSavingEntries.filter((e) => e.month === month);
  const incomeEntries = allIncomeEntries.filter((e) => e.month === month);
  const loansTakenThisMonth = allLoansTaken.filter(
    (l) => l.month === month && isBalanceAffectingLoanTaken(l)
  );

  const totalExpenses = expenses.reduce((sum, e) => sum + toSafeAmount(e.amount), 0);
  const totalSavings = savingEntries.reduce(
    (sum, e) => sum + (e.type === 'deposit' ? toSafeAmount(e.amount) : -toSafeAmount(e.amount)),
    0
  );
  const savingsInExpenses = expenses
    .filter((e) => e.category === ExpenseCategory.Savings)
    .reduce((sum, e) => sum + toSafeAmount(e.amount), 0);

  const salary = getSalaryForMonth(profile, month);
  const additionalIncome = incomeEntries.reduce((sum, e) => sum + toSafeAmount(e.amount), 0);
  const loansTakenIncome = loansTakenThisMonth.reduce((sum, l) => sum + toSafeAmount(l.amount), 0);
  const currentMonthIncome = salary + additionalIncome + loansTakenIncome;

  let previousMonthRemaining = 0;
  const createdAt = profile?.createdAt;
  if (createdAt) {
    const pastMonths = getMonthsBetween(createdAt, month);
    for (const pastMonth of pastMonths) {
      const pastExpenses = allExpenses.filter(
        (e) => e.month === pastMonth && isBalanceAffectingExpense(e)
      );
      const pastSavings = allSavingEntries.filter((e) => e.month === pastMonth);
      const pastIncome = allIncomeEntries.filter((e) => e.month === pastMonth);
      const pastLoansTaken = allLoansTaken.filter(
        (l) => l.month === pastMonth && isBalanceAffectingLoanTaken(l)
      );

      const pastTotalExpenses = pastExpenses.reduce((sum, e) => sum + toSafeAmount(e.amount), 0);
      const pastTotalSavings = pastSavings.reduce(
        (sum, e) => sum + (e.type === 'deposit' ? toSafeAmount(e.amount) : -toSafeAmount(e.amount)),
        0
      );
      const pastSavingsInExpenses = pastExpenses
        .filter((e) => e.category === ExpenseCategory.Savings)
        .reduce((sum, e) => sum + toSafeAmount(e.amount), 0);
      const pastAdditionalIncome = pastIncome.reduce((sum, e) => sum + toSafeAmount(e.amount), 0);
      const pastSalary = getSalaryForMonth(profile, pastMonth);
      const pastLoansTakenIncome = pastLoansTaken.reduce((sum, l) => sum + toSafeAmount(l.amount), 0);
      const pastTotalIncome = pastSalary + pastAdditionalIncome + pastLoansTakenIncome;

      previousMonthRemaining +=
        pastTotalIncome - pastTotalExpenses - (pastTotalSavings - pastSavingsInExpenses);
    }
  }

  const totalIncome = currentMonthIncome + previousMonthRemaining;

  return {
    previousMonthRemaining,
    currentMonthIncome,
    totalIncome,
    totalExpenses,
    totalSavings,
    remaining: totalIncome - totalExpenses - (totalSavings - savingsInExpenses),
    expenseCount: expenses.length,
    loansTakenIncome,
  };
}

export function computeCategoryBreakdown(
  expenses: Expense[],
  shoppingLists: ShoppingList[]
): CategoryBreakdown[] {
  const shoppingMap = new Map<string, ShoppingList>();
  for (const list of shoppingLists) {
    shoppingMap.set(list.id, list);
  }

  const categoryMap = new Map<
    string,
    {
      total: number;
      count: number;
      subMap: Map<string, { total: number; count: number }>;
    }
  >();
  let grandTotal = 0;

  for (const expense of expenses) {
    if (!isBalanceAffectingExpense(expense)) continue;
    if (!categoryMap.has(expense.category)) {
      categoryMap.set(expense.category, { total: 0, count: 0, subMap: new Map() });
    }
    const catData = categoryMap.get(expense.category)!;
    catData.total += expense.amount;
    catData.count += 1;
    grandTotal += expense.amount;

    const linkedList = expense.shoppingListId ? shoppingMap.get(expense.shoppingListId) : null;
    if (linkedList && linkedList.items && linkedList.items.length > 0) {
      for (const item of linkedList.items) {
        const itemPrice = Number(item.price) || 0;
        if (itemPrice > 0) {
          const subName = item.subcategory?.trim() || expense.subcategory?.trim() || 'General';
          const subData = catData.subMap.get(subName) || { total: 0, count: 0 };
          subData.total += itemPrice;
          subData.count += 1;
          catData.subMap.set(subName, subData);
        }
      }
    } else {
      const subName = expense.subcategory?.trim() || 'General';
      const subData = catData.subMap.get(subName) || { total: 0, count: 0 };
      subData.total += expense.amount;
      subData.count += 1;
      catData.subMap.set(subName, subData);
    }
  }

  return Array.from(categoryMap.entries())
    .map(([category, data]) => {
      const subcategories: SubcategoryBreakdown[] = Array.from(data.subMap.entries())
        .map(([subcategory, subData]) => ({
          subcategory,
          total: Math.round(subData.total * 100) / 100,
          count: subData.count,
          percentage: data.total > 0 ? (subData.total / data.total) * 100 : 0,
        }))
        .sort((a, b) => b.total - a.total);

      return {
        category,
        total: Math.round(data.total * 100) / 100,
        count: data.count,
        percentage: grandTotal > 0 ? (data.total / grandTotal) * 100 : 0,
        subcategories,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function calculateShoppingTotal(items: ShoppingItem[]): number {
  const sum = items.reduce((acc, item) => acc + (Number(item.price) || 0), 0);
  return Math.round(sum * 100) / 100;
}

export function computeSuggestedInstallment(
  app: Pick<DraftApplication, 'targetAmount' | 'paidAmount' | 'totalInstallments' | 'installmentsPaid'>
): number {
  if (!app || app.totalInstallments === 0) return 0;
  return Math.ceil(
    (app.targetAmount - app.paidAmount) / Math.max(app.totalInstallments - app.installmentsPaid, 1)
  );
}

export interface FifoLoanLike {
  amount: number;
  repaid?: number;
}

export function allocateFifoRepayment<T extends FifoLoanLike>(
  loans: T[],
  totalPayment: number
): Array<{ loan: T; paymentAmount: number }> {
  let remaining = totalPayment;
  const allocations: Array<{ loan: T; paymentAmount: number }> = [];

  for (const loan of loans) {
    if (remaining <= 0) break;
    const outstanding = loan.amount - (loan.repaid ?? 0);
    if (outstanding <= 0) continue;
    const paymentAmount = Math.min(remaining, outstanding);
    allocations.push({ loan, paymentAmount });
    remaining -= paymentAmount;
  }

  return allocations;
}
