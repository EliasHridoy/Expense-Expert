import { where } from 'firebase/firestore';
import { CategoryBreakdown, MonthSummary, MonthlyTrend } from '../models/dashboard.model';
import { Expense } from '../models/expense.model';
import { IncomeEntry, UserProfile } from '../models/income.model';
import { LoanTaken } from '../models/loan.model';
import { SavingEntry } from '../models/saving.model';
import { ShoppingList } from '../models/shopping-list.model';
import { computeCategoryBreakdown, computeMonthSummary } from '../utils/calculations';
import { getCurrentMonth, getPastMonths } from '../utils/dateUtils';
import { subscribeCollection, userPath } from './firestoreService';
import { subscribeProfile } from './profileService';

export function subscribeMonthSummary(
  uid: string,
  month: string,
  onData: (summary: MonthSummary) => void
): () => void {
  let allExpenses: Expense[] = [];
  let allSavingEntries: SavingEntry[] = [];
  let allIncomeEntries: IncomeEntry[] = [];
  let allLoansTaken: LoanTaken[] = [];
  let profile: UserProfile | null = null;
  let loadedCount = 0;
  const flags = { exp: false, sav: false, inc: false, loan: false, prof: false };

  const emit = () => {
    if (loadedCount < 5) return;
    onData(
      computeMonthSummary({
        month,
        allExpenses,
        allSavingEntries,
        allIncomeEntries,
        allLoansTaken,
        profile,
      })
    );
  };

  const mark = (key: keyof typeof flags) => {
    if (!flags[key]) {
      flags[key] = true;
      loadedCount++;
    }
    emit();
  };

  const unsubExp = subscribeCollection<Expense>(
    userPath(uid, 'expenses'),
    [where('month', '<=', month)],
    (data) => {
      allExpenses = data;
      mark('exp');
    }
  );
  const unsubSav = subscribeCollection<SavingEntry>(
    userPath(uid, 'saving-entries'),
    [where('month', '<=', month)],
    (data) => {
      allSavingEntries = data;
      mark('sav');
    }
  );
  const unsubInc = subscribeCollection<IncomeEntry>(
    userPath(uid, 'income-entries'),
    [where('month', '<=', month)],
    (data) => {
      allIncomeEntries = data;
      mark('inc');
    }
  );
  const unsubLoan = subscribeCollection<LoanTaken>(
    userPath(uid, 'loans-taken'),
    [where('month', '<=', month)],
    (data) => {
      allLoansTaken = data;
      mark('loan');
    }
  );
  const unsubProf = subscribeProfile(uid, (p) => {
    profile = p;
    mark('prof');
  });

  return () => {
    unsubExp();
    unsubSav();
    unsubInc();
    unsubLoan();
    unsubProf();
  };
}

export function subscribeMonthlyTrend(
  uid: string,
  monthsCount: number = 6,
  onData: (trend: MonthlyTrend[]) => void,
  endMonth: string = getCurrentMonth()
): () => void {
  const [endYear, endMonthNum] = endMonth.split('-').map(Number);
  const monthKeys = getPastMonths(monthsCount, new Date(endYear, endMonthNum - 1, 1));
  const expByMonth = new Map<string, number>();
  const savByMonth = new Map<string, number>();
  const loadedMonths = new Set<string>();

  const emit = () => {
    if (loadedMonths.size < monthKeys.length * 2) return;
    onData(
      monthKeys.map((m) => ({
        month: m,
        totalExpenses: expByMonth.get(m) ?? 0,
        totalSavings: savByMonth.get(m) ?? 0,
      }))
    );
  };

  const unsubs: Array<() => void> = [];

  for (const m of monthKeys) {
    unsubs.push(
      subscribeCollection<Expense>(
        userPath(uid, 'expenses'),
        [where('month', '==', m)],
        (expenses) => {
          expByMonth.set(
            m,
            expenses
              .filter((e) => !e.isPreviousLoan)
              .reduce((sum, e) => sum + e.amount, 0)
          );
          loadedMonths.add(`e:${m}`);
          emit();
        }
      )
    );

    unsubs.push(
      subscribeCollection<SavingEntry>(
        userPath(uid, 'saving-entries'),
        [where('month', '==', m)],
        (entries) => {
          savByMonth.set(
            m,
            entries.reduce((sum, e) => sum + (e.type === 'deposit' ? e.amount : -e.amount), 0)
          );
          loadedMonths.add(`s:${m}`);
          emit();
        }
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribeCategoryBreakdown(
  uid: string,
  month: string,
  onData: (breakdown: CategoryBreakdown[]) => void
): () => void {
  let expenses: Expense[] = [];
  let shoppingLists: ShoppingList[] = [];
  let hasExp = false;
  let hasShop = false;

  const emit = () => {
    if (!hasExp || !hasShop) return;
    onData(computeCategoryBreakdown(expenses, shoppingLists));
  };

  const unsubExp = subscribeCollection<Expense>(
    userPath(uid, 'expenses'),
    [where('month', '==', month)],
    (data) => {
      expenses = data;
      hasExp = true;
      emit();
    }
  );

  const unsubShop = subscribeCollection<ShoppingList>(
    userPath(uid, 'shopping_lists'),
    [],
    (data) => {
      shoppingLists = data;
      hasShop = true;
      emit();
    }
  );

  return () => {
    unsubExp();
    unsubShop();
  };
}
