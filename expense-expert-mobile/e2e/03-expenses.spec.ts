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

test('expense CRUD with math expression, custom category, search, sort, group, and delete', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { email: 'exp@example.com' });
  await addIncomeViaProfile(page, 'Salary', '2000');

  // 1. Add Expense via Dashboard FAB with math expression 120+80
  await goToTab(page, 'Dashboard');
  await page.getByLabel('Add expense').click();
  await expect(page.getByText('What did you spend on?')).toBeVisible();

  await page.getByPlaceholder('e.g., Grocery shopping').fill('Weekly Market');
  const amountInput = page.getByTestId('expense-amount-input');
  await amountInput.fill('120+80');
  await expect(page.getByText('= 200')).toBeVisible();
  await amountInput.blur();
  await page.getByText('Continue').click();

  await expect(page.getByText('Pick a category')).toBeVisible();
  await page.getByText('Food', { exact: true }).locator('visible=true').first().click();
  await page.getByPlaceholder('e.g. Groceries, Fuel, Coffee...').fill('Groceries');
  await page.getByText('Continue').click();

  await expect(page.getByText('Almost done!')).toBeVisible();
  await page.getByPlaceholder('Add extra details...').fill('Fresh produce');
  await page.getByText('Save Expense').click();

  // 2. Verify on Dashboard & Expenses tab
  await expect(page.getByTestId('kpi-expenses')).toContainText('-200');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+1,800');

  await goToTab(page, 'Expenses');
  await expect(page.getByText('Weekly Market')).toBeVisible();

  // 3. Open detail & Edit expense
  await page.getByText('Weekly Market').click();
  await expect(page.getByText('Expense Details')).toBeVisible();
  await expect(page.getByText('Fresh produce')).toBeVisible();
  await page.getByText('Edit', { exact: true }).click();

  await expect(page.getByText('Edit Expense')).toBeVisible();
  await page.getByPlaceholder('e.g., Grocery shopping').fill('Supermarket Run');
  const editAmt = page.getByTestId('expense-amount-input');
  await editAmt.fill('250');
  await editAmt.blur();
  await page.getByText('Continue').click();
  await page.getByText('Continue').click();
  await page.getByText('Update Expense').click();

  await expect(page.getByText('Supermarket Run').locator('visible=true').first()).toBeVisible();
  await expect(page.getByText('-250').locator('visible=true').first()).toBeVisible();

  // Back to Expenses list
  await page.goBack();
  await expect(page.getByTestId('expenses-spent')).toContainText('-250');
  await expect(page.getByTestId('expenses-left')).toContainText('+1,750');

  // 4. Create second expense with Custom Category "Gym"
  await page.getByLabel('Add expense').last().click();
  await page.getByPlaceholder('e.g., Grocery shopping').fill('Gym Membership');
  const amt2 = page.getByTestId('expense-amount-input');
  await amt2.fill('50');
  await amt2.blur();
  await page.getByText('Continue').click();
  await page.getByText('Add New', { exact: true }).click();
  await expect(page.getByText('New Category')).toBeVisible();
  await page.getByPlaceholder('e.g. Subscriptions, Gym').fill('Gym');
  await page.getByText('Save Category').click();
  await expect(page.getByText('Gym', { exact: true }).first()).toBeVisible();
  await page.getByText('Continue').click();
  await page.getByText('Save Expense').click();

  await expect(page.getByText('Gym Membership')).toBeVisible();

  // 5. Test Search, Sort, and Group
  const searchBox = page.getByPlaceholder('Search title, category, subcategory...');
  await searchBox.fill('Supermarket');
  await expect(page.getByText('Supermarket Run')).toBeVisible();
  await expect(page.getByText('Gym Membership')).toHaveCount(0);
  await searchBox.fill('');

  await page.getByText('Amount', { exact: true }).click();
  await page.getByText('Name', { exact: true }).click();
  await page.getByText('Group', { exact: true }).click();
  await expect(page.getByText('Grouped')).toBeVisible();

  // 6. Delete Gym Membership from detail screen
  await page.getByText('Gym Membership').locator('visible=true').first().click();
  await expect(page.getByText('Expense Details')).toBeVisible();
  await page.getByText('Delete', { exact: true }).click();
  await page.getByText('Delete', { exact: true }).last().click();

  await expect(page.getByTestId('expenses-spent')).toContainText('-250');
  await expect(page.getByText('Gym Membership')).toHaveCount(0);
});

test('category picker lists the most used category first', async ({ page }) => {
  await registerAndSkipOnboarding(page, { email: 'category-order@example.com' });

  const openPicker = async (title: string) => {
    await page.getByLabel('Add expense').locator('visible=true').first().click();
    await page.getByPlaceholder('e.g., Grocery shopping').fill(title);
    const amount = page.getByTestId('expense-amount-input');
    await amount.fill('10');
    await amount.blur();
    await page.getByText('Continue').click();
    await expect(page.getByText('Pick a category')).toBeVisible();
  };
  const card = (label: string) =>
    page.getByText(label, { exact: true }).locator('visible=true').first();
  const left = async (label: string) => (await card(label).boundingBox())!.x;

  await openPicker('Bulb');
  expect(await left('Food')).toBeLessThan(await left('Utilities'));
  await card('Utilities').click();
  await page.getByText('Continue').click();
  await page.getByText('Save Expense').click();
  await expect(page.getByTestId('kpi-expenses')).toContainText('-10');

  await openPicker('Next');
  await expect.poll(() => left('Utilities')).toBeLessThan(await left('Transport'));
});
