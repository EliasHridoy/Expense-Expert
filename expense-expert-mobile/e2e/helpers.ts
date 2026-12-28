import { expect, Page } from '@playwright/test';

const PROJECT_ID = 'expense-expert-d155a';
const AUTH_EMULATOR = 'http://127.0.0.1:9099';
const FIRESTORE_EMULATOR = 'http://127.0.0.1:8080';

export type TabName = 'Dashboard' | 'Expenses' | 'Loans' | 'Savings' | 'Profile';

export async function resetEmulators(): Promise<void> {
  const [authRes, fsRes] = await Promise.all([
    fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
      method: 'DELETE',
    }),
    fetch(
      `${FIRESTORE_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
      { method: 'DELETE' }
    ),
  ]);

  if (!authRes.ok) {
    throw new Error(`Failed to clear Auth emulator: ${authRes.status}`);
  }
  if (!fsRes.ok) {
    throw new Error(`Failed to clear Firestore emulator: ${fsRes.status}`);
  }
}

export async function registerUser(
  page: Page,
  {
    name = 'E2E User',
    email = `user-${Date.now()}@example.com`,
    password = 'Password123!',
  }: { name?: string; email?: string; password?: string } = {}
): Promise<{ name: string; email: string; password: string }> {
  await page.goto('/');
  await expect(page.getByText('Sign in').first()).toBeVisible();
  await page.getByText('Sign up').click();

  await expect(page.getByText('Create Account', { exact: true })).toBeVisible();
  await page.getByPlaceholder('John Doe').fill(name);
  await page.getByPlaceholder('you@example.com').locator('visible=true').fill(email);
  const passwordInputs = page.getByPlaceholder('••••••••').locator('visible=true');
  await passwordInputs.nth(0).fill(password);
  await passwordInputs.nth(1).fill(password);
  await page.getByText('Create account', { exact: true }).click();

  await expect(page.getByText('Welcome to Expense Expert')).toBeVisible();
  return { name, email, password };
}

export async function registerAndSkipOnboarding(
  page: Page,
  opts?: { name?: string; email?: string; password?: string }
): Promise<{ name: string; email: string; password: string }> {
  const creds = await registerUser(page, opts);
  await page.getByText('Skip', { exact: true }).click();
  await expect(page.getByTestId('kpi-remaining')).toBeVisible();
  return creds;
}

export async function goToTab(page: Page, tabName: TabName): Promise<void> {
  const tab = page.getByRole('tab', { name: new RegExp(tabName, 'i') }).locator('visible=true');
  await expect(tab.first()).toBeVisible();
  await tab.first().click();
}

export async function addIncomeViaProfile(
  page: Page,
  source: string,
  amount: string
): Promise<void> {
  await goToTab(page, 'Profile');
  await expect(page.getByText('Monthly Income')).toBeVisible();
  await page.getByText('+ Add', { exact: true }).click();
  await page.getByPlaceholder('e.g. Freelance, Bonus').fill(source);
  await page.getByTestId('income-entry-amount-input').fill(amount);
  await page.getByText('Add Income', { exact: true }).last().click();
  await expect(page.getByText(source).first()).toBeVisible();
}
