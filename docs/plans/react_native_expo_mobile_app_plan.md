# React Native + Expo Mobile App Conversion Plan

## Overview & Key Decisions
- **Project Location**: Sibling Expo project at `expense-expert-mobile/` (keeping `expense-expert/` untouched).
- **Framework**: Latest Expo SDK (`create-expo-app@latest`), Expo Router (file-based navigation), TypeScript, and Firebase JS SDK (`expense-expert-d155a` Firestore & Auth).
- **Styling**: Custom Semantic Theme System (`src/theme/colors.ts`, `src/theme/ThemeContext.tsx`) with `StyleSheet.create`, Light/Dark/System mode persisted in `AsyncStorage`, and adaptive `StatusBar`.
- **Charts**: Native SVG charts using `react-native-svg` (6-month grouped bar chart with tap-to-inspect tooltip + progress bars).
- **Mobile UX Improvements**:
  1. Hero Remaining Balance card on Dashboard with carryover breakdown (`Previous Carryover + Monthly Income`), tappable KPI tiles, expandable Category/Subcategory accordion, and interactive 6-month SVG bar chart.
  2. `CalculatorInput` with live math expression preview (`= 150`) and touch-friendly operator pill bar (`+`, `-`, `×`, `÷`, `(`, `)`) for mobile decimal keyboards.
  3. Bottom-sheet style modals for Quick Save, Withdraw, Record Loan, Add Income, Add Category, and Confirmations, with `KeyboardAvoidingView` and backdrop dismiss.
  4. Haptic feedback (`expo-haptics`, guarded for web), Pull-to-Refresh, and safe-area-aware Toast notifications.
  5. Configurable currency display symbol in Profile Settings (`None`, `৳`, `$`, `€`, `£`, `₹`) persisted in `AsyncStorage`.
  6. Bug fixes vs Angular web app:
     - Pre-populate Bank Account & Saving Goal edit forms when editing existing records.
     - Fix "Add New Person" in Loan Given form to assign `newGiven.personId`.
     - Expose `MonthPicker` on the Expense Drafts screen so users can view/apply drafts for any month.

## Architecture
- `src/models/`: TypeScript interfaces & DTOs matching Firestore schema.
- `src/utils/`: Pure functions (`mathEvaluator.ts`, `dateUtils.ts`, `formatters.ts`, `haptics.ts`, `calculations.ts`).
- `src/config/firebase.ts`: Firebase App, Auth (with `AsyncStorage` persistence on native), and Firestore.
- `src/services/`: Real-time `onSnapshot` & CRUD services for Expenses, Shopping Lists, Expense Drafts, Savings, Loans, Persons, Profile/Income, Categories, and Dashboard.
- `src/theme/` & `src/context/`: Theme, Auth, Settings, Category, and Toast providers.
- `src/components/`: Mobile UI kit (`CalculatorInput`, `MonthPicker`, `CategoryCardPicker`, `SubcategoryPicker`, `PersonPicker`, `DateField`, `MonthField`, `BottomSheetModal`, `ConfirmModal`, `MonthlyBarChart`, etc.).
- `app/`: Expo Router screens (`(auth)`, `(tabs)`, `expense/*`, `shopping/*`, `drafts/*`, `savings/*`).
