import { expect, test } from '@playwright/test';
import {
  addIncomeViaProfile,
  goToTab,
  registerAndSkipOnboarding,
  resetEmulators,
} from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

test('bank account CRUD, saving goal CRUD, quick save deposit, withdraw, and history', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { email: 'save@example.com' });
  await addIncomeViaProfile(page, 'Salary', '2000');

  await goToTab(page, 'Savings');
  await expect(page.getByText('Bank Accounts').locator('visible=true').first()).toBeVisible();

  // 1. Add Bank Account
  await page.getByText('+ Bank').click();
  await page.getByPlaceholder('e.g., Savings Account').fill('Main Savings');
  await page.getByPlaceholder('e.g., City Bank').fill('City Bank');
  await page.getByText('Continue').click();
  await page.getByPlaceholder('••••').fill('1234');
  await page.getByText('Add Account').click();
  await expect(page.getByText('Main Savings').locator('visible=true').first()).toBeVisible();

  // 2. Edit Bank Account (verify pre-populated)
  await page.getByText('Edit', { exact: true }).first().click();
  await expect(page.getByText('Edit Account')).toBeVisible();
  await expect(page.getByPlaceholder('e.g., Savings Account')).toHaveValue('Main Savings');
  await page.getByPlaceholder('e.g., Savings Account').fill('Primary Savings');
  await page.getByText('Continue').click();
  await page.getByText('Update Account').click();
  await expect(page.getByText('Primary Savings').locator('visible=true').first()).toBeVisible();

  // 3. Create Saving Goal
  await page.getByText('+ Goal').click();
  await page.getByPlaceholder('e.g., Travel, Emergency Fund').fill('Emergency Fund');
  const targetInput = page.locator('input[placeholder="0"]').last();
  await targetInput.fill('1000');
  await targetInput.blur();
  await page.getByText('Continue').click();
  await page.getByText('6 Months').click();
  await page.getByText('Create Goal').click();
  await expect(page.getByText('Emergency Fund').locator('visible=true').first()).toBeVisible();
  await expect(page.getByText('0%')).toBeVisible();

  // 4. Quick Save 300 (Also record as expense ON)
  await page.getByText('+ Save').click();
  await page.getByTestId('quick-save-amount').fill('300');
  await page.getByTestId('quick-save-amount').blur();
  await page.getByText('Save Deposit').click();
  await expect(page.getByText('30%')).toBeVisible();

  // Verify Dashboard KPI: Savings +300, Remaining +1,700 (no double-deduction!)
  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-savings')).toContainText('+300');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+1,700');

  // 5. Withdraw 100
  await goToTab(page, 'Savings');
  await page.getByText('- Withdraw').click();
  await page.getByTestId('withdraw-amount').fill('100');
  await page.getByTestId('withdraw-amount').blur();
  await page.getByText('Withdraw', { exact: true }).last().click();
  await expect(page.getByText('20%')).toBeVisible();

  // 6. Check Saving History
  await page.getByText('History').click();
  await expect(page.getByText('Saving History')).toBeVisible();
  await expect(page.getByText('Emergency Fund').locator('visible=true').first()).toBeVisible();
  await expect(page.getByText('200', { exact: true }).locator('visible=true').first()).toBeVisible();
  await page.goBack();

  // 7. Delete Saving Goal & Bank Account
  await page.getByLabel('Delete Emergency Fund').click();
  await page.getByText('Delete', { exact: true }).last().click();
  await expect(page.getByText('No active saving goals for this month.')).toBeVisible();

  await page.getByText('Delete', { exact: true }).first().click();
  await page.getByText('Delete', { exact: true }).last().click();
  await expect(page.getByText('No bank accounts yet.')).toBeVisible();
});
