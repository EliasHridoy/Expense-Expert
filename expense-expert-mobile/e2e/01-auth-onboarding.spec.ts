import { expect, test } from '@playwright/test';
import { goToTab, registerUser, resetEmulators } from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

test('auth guards, invalid login, register validation, onboarding with previous loans, and returning login', async ({
  page,
}) => {
  // 1. Unauthenticated root redirects to Login
  await page.goto('/');
  await expect(page.getByText('Sign in').first()).toBeVisible();

  // 2. Invalid login shows error toast
  await page.getByPlaceholder('you@example.com').fill('nobody@example.com');
  await page.getByPlaceholder('••••••••').fill('WrongPass123');
  await page.getByText('Sign in', { exact: true }).last().click();
  await expect(page.getByText('Invalid email or password.')).toBeVisible();

  // 3. Register password mismatch validation
  await page.getByText('Sign up').click();
  await expect(page.getByText('Create Account', { exact: true })).toBeVisible();
  await page.getByPlaceholder('John Doe').fill('Alice');
  await page.getByPlaceholder('you@example.com').locator('visible=true').fill('alice@example.com');
  const pwInputs = page.getByPlaceholder('••••••••').locator('visible=true');
  await pwInputs.nth(0).fill('Password123!');
  await pwInputs.nth(1).fill('Mismatch123!');
  await expect(page.getByText('Passwords do not match')).toBeVisible();

  // 4. Register valid user -> lands on /onboarding
  await pwInputs.nth(1).fill('Password123!');
  await page.getByText('Create account', { exact: true }).click();
  await expect(page.getByText('Welcome to Expense Expert')).toBeVisible();

  // 5. Select currency symbol ৳
  await page.getByText('৳ BDT').click();

  // 6. Add Previous Loan Taken (1000 from Old Lender)
  await page.getByTestId('prev-loans-add-btn').click();
  await page.getByTestId('prev-loan-amount-input').fill('1000');
  await page.getByPlaceholder('Add new person...').fill('Old Lender');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Old Lender"')).toBeVisible();
  await page.getByPlaceholder('e.g. Old loan before app').fill('Pre-app debt');
  await page.getByTestId('prev-loan-save-btn').click();
  await expect(page.getByText('Old Lender').first()).toBeVisible();

  // 7. Add Previous Loan Given (500 to Old Borrower)
  await page.getByText('Loan Given (Owed to Me)').click();
  await page.getByTestId('prev-loans-add-btn').click();
  await page.getByTestId('prev-loan-amount-input').fill('500');
  await page.getByPlaceholder('Add new person...').fill('Old Borrower');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Old Borrower"')).toBeVisible();
  await page.getByTestId('prev-loan-save-btn').click();
  await expect(page.getByText('Old Borrower').first()).toBeVisible();

  // 8. Complete onboarding -> Dashboard shows 0 balance (previous loans did not affect balance)
  await page.getByText('Continue to Dashboard').click();
  await expect(page.getByTestId('kpi-remaining')).toBeVisible();
  await expect(page.getByTestId('kpi-income')).toContainText('৳0');
  await expect(page.getByTestId('kpi-expenses')).toContainText('৳0');
  await expect(page.getByTestId('kpi-remaining')).toContainText('৳0');

  // 9. Sign out and sign back in -> skips onboarding
  await goToTab(page, 'Profile');
  await page.getByText('Sign out').click();
  await page.getByText('Sign Out', { exact: true }).last().click();
  await expect(page.getByText('Sign in').first()).toBeVisible();

  await page.getByPlaceholder('you@example.com').locator('visible=true').fill('alice@example.com');
  await page.getByPlaceholder('••••••••').locator('visible=true').fill('Password123!');
  await page.getByText('Sign in', { exact: true }).last().click();

  await expect(page.getByTestId('kpi-remaining')).toBeVisible();
  await expect(page.getByText('Welcome to Expense Expert')).toHaveCount(0);
});

test('skip onboarding routes directly to dashboard', async ({ page }) => {
  await registerUser(page, { email: 'skip@example.com' });
  await page.getByText('Skip', { exact: true }).click();
  await expect(page.getByTestId('kpi-remaining')).toBeVisible();
});
