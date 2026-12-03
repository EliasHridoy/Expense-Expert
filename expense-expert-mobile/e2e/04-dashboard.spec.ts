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

test('dashboard hero card, 2x2 KPI grid, category/subcategory accordion, month picker, and theme toggle', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { email: 'dash@example.com' });
  await addIncomeViaProfile(page, 'Salary', '3000');

  // Add Expense 1: Food -> Dining (400)
  await goToTab(page, 'Dashboard');
  await page.getByLabel('Add expense').click();
  await page.getByTestId('expense-amount-input').fill('400');
  await page.getByTestId('expense-amount-input').blur();
  await page.getByText('Food', { exact: true }).locator('visible=true').first().click();
  await page.getByPlaceholder('e.g. Groceries, Fuel, Coffee...').fill('Dining');
  await page.getByText('Continue').click();
  await page.getByPlaceholder('e.g., Grocery shopping').fill('Dinner');
  await page.getByText('Continue').click();
  await page.getByText('Save Expense').click();

  // Add Expense 2: Utilities (200)
  await page.getByLabel('Add expense').click();
  await page.getByTestId('expense-amount-input').fill('200');
  await page.getByTestId('expense-amount-input').blur();
  await page.getByText('Utilities', { exact: true }).click();
  await page.getByText('Continue').click();
  await page.getByPlaceholder('e.g., Grocery shopping').fill('Electric Bill');
  await page.getByText('Continue').click();
  await page.getByText('Save Expense').click();

  // Verify Hero Card & 2x2 KPI Grid
  await expect(page.getByTestId('dashboard-hero-amount')).toContainText('2,400');
  await expect(page.getByTestId('kpi-income')).toContainText('+3,000');
  await expect(page.getByTestId('kpi-expenses')).toContainText('Expenses (2)');
  await expect(page.getByTestId('kpi-expenses')).toContainText('-600');
  await expect(page.getByTestId('kpi-savings')).toContainText('+0');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,400');

  // Expand Food category accordion to inspect Dining subcategory
  await page.getByText('Food', { exact: true }).first().click();
  await expect(page.getByText('• Dining (1)')).toBeVisible();
  await expect(page.getByText('400 (100%)')).toBeVisible();

  // Tap KPI Expenses navigates to Expenses tab
  await page.getByTestId('kpi-expenses').click();
  await expect(page.getByText('Dinner')).toBeVisible();
  await goToTab(page, 'Dashboard');

  // MonthPicker previous month shows empty state, next month restores
  await page.getByLabel('Previous month').first().click();
  await expect(page.getByText('No expenses recorded for this month.')).toBeVisible();
  await page.getByLabel('Next month').first().click();
  await expect(page.getByTestId('kpi-expenses')).toContainText('-600');

  // Theme toggle works cleanly
  await page.getByLabel('Toggle theme').click();
  await page.getByLabel('Toggle theme').click();
});
