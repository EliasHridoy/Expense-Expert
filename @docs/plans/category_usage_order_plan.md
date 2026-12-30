# Order categories by how often they are used

## Goal
In every category picker (expense, shopping, draft forms), the most used category comes first and the least used last. Applies to web and mobile.

## Approach
- A category's weight is the number of the user's expenses saved in it, counted live from the `expenses` collection.
- No stored counter: existing history counts immediately, edits and deletes stay correct, and web and mobile always agree.
- Weight changes when an expense is saved, not when a card is tapped, so cards do not move while choosing.
- Ties (including unused categories) keep the current order: built-in first, then custom by name.
- Not counted, because the app sets their category rather than the user: loans given and loan repayments. Savings deposits recorded as expenses do count, under Savings.

## Changes
1. Shared pure helper `categoryUsage` in each app, with unit tests.
2. Mobile: `CategoryContext` subscribes to expenses and sorts `allCategories`.
3. Web: `CategoryService` does the same; one live subscription instead of a new one each time a picker opens.
4. Web shows only 9 cards before "See More": always keep the selected category among them.
5. Mobile e2e test: a saved category moves to the front.

## Trade-off
Counting reads all of the user's expenses, as the dashboard already does. If history gets very large, limit the count to recent expenses.
