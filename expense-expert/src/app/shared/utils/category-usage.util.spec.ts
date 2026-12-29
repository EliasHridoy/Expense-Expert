import { CategoryUse, countCategoryUsage, sortByUsage } from './category-usage.util';

describe('category usage', () => {
  const categories = ['food', 'transport', 'other', 'gym'].map((value) => ({ value }));
  const order = (expenses: CategoryUse[]) =>
    sortByUsage(categories, countCategoryUsage(expenses)).map((c) => c.value);

  it('puts the most used first and keeps the given order for ties', () => {
    expect(order([{ category: 'gym' }, { category: 'other' }, { category: 'gym' }])).toEqual([
      'gym',
      'other',
      'food',
      'transport',
    ]);
  });

  it('keeps the given order when nothing has been used', () => {
    expect(order([])).toEqual(['food', 'transport', 'other', 'gym']);
  });

  it('ignores loans given and loan repayments', () => {
    expect(
      order([
        { category: 'other', isLoan: true },
        { category: 'gym', loanTakenId: 'loan-1' },
        { category: 'transport', isLoan: false, loanTakenId: null },
      ])
    ).toEqual(['transport', 'food', 'other', 'gym']);
  });
});
