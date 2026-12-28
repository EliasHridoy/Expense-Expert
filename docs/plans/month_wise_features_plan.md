# One selected month across Dashboard, Expenses, Loans and Savings

## What I understand you want
- One month selection, shared by all four pages: pick December on Expenses and Loans and Savings show December too.
- **Expenses:** only that month's entries and totals.
- **Loans and Savings:** the position at the end of that month. With one entry in November and one in December, November shows one and December shows both.
- **Dashboard:** that month's figures, with carryover from earlier months as now.

## What the code does now (web and mobile)
- Each page keeps its own month, so the selection is lost when you switch pages.
- Expenses and the dashboard summary already filter by month. The 6-month trend chart always ends today.
- Loans has no month picker and shows all-time totals.
- Savings filters the goal list by month, but saved amounts, bank totals and History are all-time.
- **Bug:** saving while viewing November files the saving in November but its matching expense in today's month.

## Plan (both `expense-expert` and `expense-expert-mobile`)
1. Add a shared selected month (mobile context, web signal service).
2. Add pure "as of month" calculations for loans and savings, with unit tests for your November/December case.
3. Loans: add the picker; hide later loans; count only repayments made by that month.
4. Savings: derive goal, bank and History totals from entries up to that month. Keep ended goals visible while they hold money.
5. Withdrawals cannot exceed the balance at that month or the balance today.
6. Dashboard: end the trend chart at the selected month.
7. Viewing a past or future month, new entries default to a date in that month (still editable).
8. Web: cancel the previous month's data subscriptions on month change, so stale results cannot overwrite the page.
9. Verify with unit tests, type checks, builds and a November/December browser run.

## Limits and choices to check
- Lent money repaid on **web**, or closed with "Clear All" on web, has no repayment date saved. I would count it from the current month onward, and start saving dates for new ones.
- Web blocks future months and mobile allows them; I would leave that as is.
- No existing data gets rewritten. Your uncommitted changes stay as they are.
- When you say start, I will first save this plan to `docs/plans/`, as `AGENTS.md` asks.
