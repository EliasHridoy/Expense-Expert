import { expect, test } from '@playwright/test';
import {
  goToTab,
  registerAndSkipOnboarding,
  resetEmulators,
} from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

test('shopping list plan, convert to expense, subcategory breakdown, and linked delete', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { email: 'shop@example.com' });

  // 1. Open Shopping Lists from Expenses tab
  await goToTab(page, 'Expenses');
  await page.getByText('🛒 Shopping').click();
  await expect(page.getByText('🛒 Shopping Lists')).toBeVisible();

  await page.getByLabel('New shopping list').click();
  await expect(page.getByText('New Shopping List')).toBeVisible();
  await page.getByPlaceholder('e.g. Weekly Groceries').fill('Weekend Groceries');

  const itemNames = page.getByPlaceholder('Item name (e.g. Milk)');
  const itemSubs = page.getByPlaceholder('Subcategory');
  const itemQtys = page.getByPlaceholder('Qty');
  const itemPrices = page.getByPlaceholder('Price');

  await itemNames.nth(0).fill('Apples');
  await itemPrices.nth(0).fill('120');
  await itemPrices.nth(0).blur();
  await page.getByLabel('Toggle details for item 1').click();
  await itemSubs.nth(0).fill('Produce');
  await itemQtys.nth(0).fill('2kg');

  await itemNames.nth(1).fill('Milk');
  await itemPrices.nth(1).fill('80');
  await itemPrices.nth(1).blur();
  await page.getByLabel('Toggle details for item 2').click();
  await itemSubs.nth(1).fill('Dairy');
  await itemQtys.nth(1).fill('1L');

  await expect(page.getByText('200.00')).toBeVisible();

  // 2. Save as Plan
  await page.getByText('Save Plan').click();
  await expect(page.getByText('Planned (1)')).toBeVisible();
  await expect(page.getByText('Weekend Groceries')).toBeVisible();

  // 3. Convert Plan to Expense
  await page.getByText('Weekend Groceries').click();
  await expect(page.getByText('Edit Shopping List')).toBeVisible();
  await page.getByText('Save as Expense').click();
  await expect(page.getByText('Done (1)')).toBeVisible();
  await expect(page.getByText('In Expenses')).toBeVisible();

  // 4. Verify linked expense in Expenses tab & item subcategories in Dashboard
  await page.goBack();
  await expect(page.getByText('Weekend Groceries').first()).toBeVisible();
  await expect(page.getByText('-200').first()).toBeVisible();

  await goToTab(page, 'Dashboard');
  await page.getByText('Food', { exact: true }).first().click();
  await expect(page.getByText('• Produce (1)')).toBeVisible();
  await expect(page.getByText('• Dairy (1)')).toBeVisible();

  // 5. Delete Shopping List -> removes linked expense
  await goToTab(page, 'Expenses');
  await page.getByText('🛒 Shopping').click();
  await expect(page.getByText('Weekend Groceries').locator('visible=true').first()).toBeVisible();
  await page.getByText('-200.00').locator('..').locator('[tabindex="0"]').click();
  await expect(page.getByText('Delete Shopping List')).toBeVisible();
  await page.getByText('Delete', { exact: true }).last().click();
  await expect(page.getByText('No shopping lists here yet.')).toBeVisible();
});
