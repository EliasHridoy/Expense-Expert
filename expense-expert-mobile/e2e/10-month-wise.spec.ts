import { expect, Page, test } from '@playwright/test';
import { goToTab, registerAndSkipOnboarding, resetEmulators } from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

const visible = (page: Page, text: string | RegExp, exact = true) =>
  page.getByText(text, { exact }).locator('visible=true');

// Inactive tabs stay mounted underneath, so click the arrow that is actually on top.
async function shift(page: Page, label: 'Previous month' | 'Next month') {
  await expect(async () => {
    for (const arrow of await page.getByLabel(label).all()) {
      try {
        await arrow.click({ trial: true, timeout: 500 });
      } catch {
        continue;
      }
      await arrow.click();
      return;
    }
    throw new Error(`No clickable "${label}" button`);
  }).toPass({ timeout: 10_000 });
}

async function addLoan(page: Page, amount: string, person: string, isNewPerson: boolean) {
  await page.getByTestId('loans-add-btn').click();
  await page.getByTestId('loan-amount-input').fill(amount);
  await page.getByTestId('loan-amount-input').blur();
  await page.getByText('Continue').click();
  if (isNewPerson) {
    await page.getByPlaceholder('Add new person...').fill(person);
    await page.getByText('Add', { exact: true }).click();
    await expect(page.getByText(`Added "${person}"`)).toBeVisible();
  } else {
    await visible(page, person).last().click();
  }
  await page.getByTestId('loan-save-btn').click();
  await expect(page.getByTestId('loan-save-btn')).toHaveCount(0);
}

async function quickSave(page: Page, amount: string) {
  await visible(page, '+ Save').click();
  await page.getByTestId('quick-save-amount').fill(amount);
  await page.getByTestId('quick-save-amount').blur();
  await page.getByText('Save Deposit').click();
  await expect(page.getByTestId('quick-save-amount')).toHaveCount(0);
}

test('the selected month is shared and loans, savings and expenses follow it', async ({ page }) => {
  await registerAndSkipOnboarding(page, { email: 'months@example.com' });

  // Choose last month on the Dashboard; Loans opens on the same month.
  await shift(page, 'Previous month');
  await goToTab(page, 'Loans');
  await addLoan(page, '500', 'Karim', true);
  await expect(visible(page, '1 loan')).toBeVisible();

  await shift(page, 'Next month');
  await addLoan(page, '300', 'Karim', false);
  await expect(visible(page, '2 loans')).toBeVisible();

  // Repay this month: last month must not show the repayment.
  await visible(page, 'Karim').first().click();
  await page.getByPlaceholder('Pay amount').fill('200');
  await page.getByPlaceholder('Pay amount').blur();
  await visible(page, 'Pay').click();
  await expect(visible(page, 'Repaid: 200')).toBeVisible();
  await shift(page, 'Previous month');
  await expect(visible(page, '1 loan')).toBeVisible();
  await expect(visible(page, 'Repaid: 200')).toHaveCount(0);

  // Savings: one deposit last month, another this month.
  await goToTab(page, 'Savings');
  await visible(page, '+ Bank').click();
  await page.getByPlaceholder('e.g., Savings Account').fill('Main Savings');
  await page.getByPlaceholder('e.g., City Bank').fill('City Bank');
  await page.getByText('Continue').click();
  await page.getByPlaceholder('••••').fill('1234');
  await page.getByText('Add Account').click();
  await visible(page, '+ Goal').click();
  await page.getByPlaceholder('e.g., Travel, Emergency Fund').fill('Trip');
  const target = page.locator('input[placeholder="0"]').last();
  await target.fill('1000');
  await target.blur();
  await page.getByText('Continue').click();
  await page.getByText('6 Months').click();
  await page.getByText('Create Goal').click();

  await quickSave(page, '100');
  await expect(visible(page, '10%')).toBeVisible();
  await shift(page, 'Next month');
  await quickSave(page, '200');
  await expect(visible(page, '30%')).toBeVisible();
  await shift(page, 'Previous month');
  await expect(visible(page, '10%')).toBeVisible();

  // Each month lists only its own saving expense; this month also has the repayment.
  await goToTab(page, 'Expenses');
  await expect(visible(page, 'Saving: Trip')).toHaveCount(1);
  await expect(page.getByTestId('expenses-spent').locator('visible=true')).toContainText('100');
  await expect(visible(page, 'Loan Repayment (Karim)')).toHaveCount(0);
  await shift(page, 'Next month');
  await expect(visible(page, 'Saving: Trip')).toHaveCount(1);
  await expect(page.getByTestId('expenses-spent').locator('visible=true')).toContainText('400');
});
