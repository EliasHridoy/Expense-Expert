# Mobile Loans Balance Tracking & Dashboard Remaining Balance Plan

## Overview
Implement cash-flow loan balance tracking, Previous (pre-existing) Loans support across Onboarding, Profile, and Loans, and a Remaining Balance KPI card on the Dashboard in `expense-expert-mobile/`.

## Product Decisions
1. **Cash-flow loan model**:
   - **Loan Given (new)**: Deducts from current Remaining Balance (recorded as an `Expense` with `isLoan: true, isPreviousLoan: false`). When repayment is received, it adds back to current balance (recorded as an `IncomeEntry`).
   - **Loan Taken (new)**: Adds to current Remaining Balance when borrowed (`loansTakenIncome` in `computeMonthSummary`), and deducts when repaid (recorded as a `LoanRepayment` expense).
2. **Previous (pre-existing) loans (`isPreviousLoan: true`)**:
   - Do **NOT** change current balance, carryover, monthly expense totals, monthly trend, or category breakdown when added.
   - **DO** affect current balance when repayments are made/received later (Loan Taken repayment creates a `LoanRepayment` expense; Loan Given repayment creates an `IncomeEntry`).
3. **Dashboard layout**:
   - Keep the top Hero Remaining Balance card AND turn the KPI section into a **2×2 grid**: `Income`, `Expenses`, `Savings`, and `Remaining Balance`.

## Implementation Summary
- **Models**: Add `isPreviousLoan?: boolean` to `LoanTaken`, `CreateLoanTakenDto`, `Expense`, `CreateExpenseDto`, `UpdateExpenseDto`; add `onboardingCompleted?: boolean` to `UserProfile`; add `loanGivenId?: string | null` and `loanPersonId?: string | null` to `IncomeEntry` and `CreateIncomeEntryDto`.
- **Calculations & Tests**: Add `isBalanceAffectingExpense` and `isBalanceAffectingLoanTaken` in `calculations.ts`, apply them in `computeMonthSummary` (current + carryover) and `computeCategoryBreakdown`, and add unit tests in `calculations.test.ts`.
- **Services & Auth**: Update `loanService.ts`, `expenseService.ts` (including `recordLoanGivenRepayment` creating an `IncomeEntry`), `dashboardService.ts`, `profileService.ts` (`completeOnboarding`), `authService.ts` (`onboardingCompleted: false` on new user creation), and `AuthContext.tsx` (await `ensureUserDocument` before resolving auth loading).
- **UI & Navigation**:
  - Create `src/components/loans/PreviousLoansManager.tsx`.
  - Create `src/app/onboarding.tsx` and `src/app/previous-loans.tsx`.
  - Update `src/app/_layout.tsx` to route new users (`onboardingCompleted === false`) to `/onboarding`.
  - Update `src/app/(tabs)/profile.tsx` with a Previous Loans management card.
  - Update `src/app/(tabs)/loans.tsx` with `Previous` quick link, `isPreviousLoan` toggle on Add Loan, `PREVIOUS` badge, cleared loan outstanding fix, and Loan Given repayment date + income entry integration.
  - Update `src/app/(tabs)/index.tsx` with a 2×2 KPI grid including `Remaining Balance`.

## Verification
- `npm test` in `expense-expert-mobile/`
- `npm run typecheck` in `expense-expert-mobile/`
