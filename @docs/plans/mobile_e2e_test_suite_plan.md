# Mobile E2E Test Suite Plan (`expense-expert-mobile/`)

## Architecture
- **Runtime**: Expo Web SPA (`npx expo export --platform web --output-dir dist-e2e`) served locally on `http://127.0.0.1:4173` and tested at mobile viewport `390x844` (and `360x800` for layout smoke tests) using Playwright + system Google Chrome (`/usr/bin/google-chrome`).
- **Backend Isolation**: Local Firebase Auth Emulator (`127.0.0.1:9099`) and Firestore Emulator (`127.0.0.1:8080`) enabled via `EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true` in `src/config/firebase.ts`. Zero production data is touched.
- **Orchestrator**: `e2e/run-e2e.js` builds the web bundle (unless `--skip-build`), starts Firebase Emulators, serves `dist-e2e/`, runs `npx playwright test`, and cleanly tears down both servers.
- **How to run**:
  - Full run (build + emulators + Playwright): `cd expense-expert-mobile && npm run test:e2e`
  - Fast re-run (reuse existing `dist-e2e/`): `cd expense-expert-mobile && npm run test:e2e:fast`

## Feature Coverage Matrix (9 Spec Files)
1. `e2e/01-auth-onboarding.spec.ts` — Auth redirects, invalid login error, register validation, `/onboarding` currency + previous loans, sign out, returning user skips onboarding.
2. `e2e/02-profile-income.spec.ts` — Income templates (add/apply/delete), monthly income entries (add/delete), theme & currency switching, `/previous-loans` from Profile.
3. `e2e/03-expenses.spec.ts` — 3-step expense creation with `CalculatorInput` math expression, subcategories, edit expense, custom category creation, search/sort/group, delete expense.
4. `e2e/04-dashboard.spec.ts` — Hero Remaining Balance card, 2×2 KPI grid (`Income`, `Expenses`, `Savings`, `Remaining Balance`), category/subcategory accordion, KPI navigation, month picker, theme toggle.
5. `e2e/05-loans.spec.ts` — Cash-flow Loan Taken (add/repay) & Loan Given (add/receive/clear all) with Dashboard balance assertions, plus Previous Loans toggle in Add Loan modal (`PREVIOUS` badge + repayment balance impact).
6. `e2e/06-savings.spec.ts` — Bank Account CRUD, Saving Goal CRUD, Quick Save deposit (with expense dedup), Withdraw, Saving History, delete goal/account.
7. `e2e/07-shopping.spec.ts` — Shopping list plan creation, Planned/Done tabs, Convert to Expense, item-level subcategory breakdown on Dashboard, delete shopping list + linked expense.
8. `e2e/08-drafts.spec.ts` — Expense Draft CRUD, Apply to Month, multi-installment `Record Payment` with suggested amount pill, verify installment expenses.
9. `e2e/09-layout-smoke.spec.ts` — Uncaught `pageerror` & horizontal overflow audit across all main routes at `390x844` and `360x800`.
