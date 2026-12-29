export interface CategoryUse {
  category: string;
  isLoan?: boolean;
  loanTakenId?: string | null;
}

/**
 * Times each category was used. Loans given and loan repayments are skipped:
 * the app sets their category, the user does not pick it.
 */
export function countCategoryUsage(expenses: CategoryUse[]): Map<string, number> {
  const usage = new Map<string, number>();
  for (const e of expenses) {
    if (e.isLoan || e.loanTakenId) continue;
    usage.set(e.category, (usage.get(e.category) ?? 0) + 1);
  }
  return usage;
}

/** Most used first. Equally used categories keep their given order. */
export function sortByUsage<T extends { value: string }>(
  categories: T[],
  usage: Map<string, number>
): T[] {
  return [...categories].sort((a, b) => (usage.get(b.value) ?? 0) - (usage.get(a.value) ?? 0));
}
