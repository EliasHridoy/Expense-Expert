import { expect, test } from '@playwright/test';
import { goToTab, registerAndSkipOnboarding, resetEmulators } from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

test('income templates, monthly income entries, theme/currency preferences, and previous loans from profile', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { name: 'Bob', email: 'bob@example.com' });

  await goToTab(page, 'Profile');
  await expect(page.getByText('Income Templates')).toBeVisible();

  // 1. Add Income Template
  await page.getByText('+ Template').click();
  await page.getByPlaceholder('e.g. Monthly Salary').fill('Monthly Salary');
  await page.getByTestId('draft-amount-input').fill('5000');
  await page.getByPlaceholder('e.g. Full-time').fill('Full-time');
  await page.getByText('Save Template').click();
  await expect(page.getByText('Monthly Salary')).toBeVisible();

  // 2. Apply Income Template
  await page.getByText('Apply', { exact: true }).click();
  await expect(page.getByText('Apply Template')).toBeVisible();
  await page.getByText('Apply', { exact: true }).last().click();
  await expect(page.getByText('+5,000').first()).toBeVisible();

  // 3. Add ad-hoc Monthly Income entry
  await page.getByText('+ Add', { exact: true }).click();
  await page.getByPlaceholder('e.g. Freelance, Bonus').fill('Freelance');
  await page.getByTestId('income-entry-amount-input').fill('1000');
  await page.getByText('Add Income', { exact: true }).last().click();
  await expect(page.getByText('Freelance')).toBeVisible();
  await expect(page.getByText('+6,000').first()).toBeVisible();

  // 4. Switch currency symbol to BDT (৳) & theme to Dark then Light
  await page.getByText('Dark', { exact: true }).click();
  await page.getByText('Light', { exact: true }).click();
  await page.getByText('৳ BDT').click();

  // Verify Dashboard reflects ৳6,000
  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-income')).toContainText('৳6,000');
  await expect(page.getByTestId('kpi-remaining')).toContainText('৳6,000');

  // 5. Open Previous Loans from Profile -> Add and Delete
  await goToTab(page, 'Profile');
  await page.getByTestId('profile-previous-loans-manage').click();
  await expect(
    page.getByText('Previous Loans', { exact: true }).locator('visible=true')
  ).toBeVisible();

  await page.getByTestId('prev-loans-add-btn').click();
  await page.getByTestId('prev-loan-amount-input').fill('750');
  await page.getByPlaceholder('Add new person...').fill('Uncle');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Uncle"')).toBeVisible();
  await page.getByTestId('prev-loan-save-btn').click();
  await expect(page.getByText('Uncle').first()).toBeVisible();

  // Delete Previous Loan
  await page.getByLabel('Delete previous loan').first().click();
  await expect(page.getByText('Delete Previous Loan')).toBeVisible();
  await page.getByText('Delete', { exact: true }).last().click();
  await expect(page.getByText('No previous loans taken recorded.')).toBeVisible();

  // Go back to Profile
  await page.goBack();
  await expect(page.getByText('Monthly Income')).toBeVisible();
});
