import { expect, test } from '@playwright/test';
import {
  goToTab,
  registerAndSkipOnboarding,
  resetEmulators,
} from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

test('expense drafts CRUD, apply to month, multi-installment payment, edit, and delete', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { email: 'drafts@example.com' });

  await goToTab(page, 'Expenses');
  await page.getByText('📋 Drafts').click();
  await expect(page.getByText('📋 Expense Drafts')).toBeVisible();

  // 1. Create Draft
  await page.getByLabel('New draft').click();
  await expect(page.getByText('New Draft')).toBeVisible();
  await page.getByTestId('draft-target-amount').fill('1000');
  await page.getByTestId('draft-target-amount').blur();
  await page.getByText('2x', { exact: true }).click();
  await page.getByText('Continue').click();

  await page.getByText('Utilities', { exact: true }).click();
  await page.getByText('Continue').click();

  await page.getByPlaceholder('e.g., Monthly Rent, WiFi').fill('Internet & Power');
  await page.getByText('Continue').click();

  await page.getByText('Save Draft').click();
  await expect(page.getByText('Internet & Power')).toBeVisible();

  // 2. Apply Draft to current month
  await page.getByText(/Apply to /).click();
  await expect(page.getByText('0/2 installments')).toBeVisible();

  // 3. Record 2 installment payments
  await page.getByText('Record Payment').click();
  await expect(page.getByText('Internet & Power').first()).toBeVisible();

  await page.getByText(/Use /).click();
  await page.getByText('Record Payment', { exact: true }).last().click();
  await expect(page.getByText('1/2 installments').locator('visible=true')).toBeVisible();
  await expect(page.getByText('Installment 1', { exact: true })).toBeVisible();

  await page.getByText(/Use /).click();
  await page.getByText('Record Payment', { exact: true }).last().click();
  await expect(page.getByText('2/2 installments').locator('visible=true')).toBeVisible();

  // 4. Edit & Delete Draft
  await page.goBack();
  await page.getByLabel('Edit Internet & Power').click();
  await expect(page.getByText('Edit Draft')).toBeVisible();
  await page.getByText('Continue').click();
  await page.getByText('Continue').click();
  await page.getByPlaceholder('e.g., Monthly Rent, WiFi').fill('Home Utilities');
  await page.getByText('Continue').click();
  await page.getByText('Update Draft').click();
  await expect(page.getByText('Home Utilities').locator('visible=true').first()).toBeVisible();

  await page.getByLabel('Delete Home Utilities').click();
  await page.getByText('Delete', { exact: true }).last().click();
  await expect(page.getByText('No expense drafts yet.')).toBeVisible();
});
