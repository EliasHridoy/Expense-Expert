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

test('cash-flow loan taken/given, repayments, clear all, and previous loans balance isolation', async ({
  page,
}) => {
  await registerAndSkipOnboarding(page, { email: 'loans@example.com' });
  await addIncomeViaProfile(page, 'Salary', '2000');

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,000');

  // 1. Loan Taken (new): +500 from Karim -> remaining becomes +2,500
  await goToTab(page, 'Loans');
  await page.getByTestId('loans-add-btn').click();
  await page.getByTestId('loan-amount-input').fill('500');
  await page.getByTestId('loan-amount-input').blur();
  await page.getByText('Continue').click();
  await page.getByPlaceholder('Add new person...').fill('Karim');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Karim"')).toBeVisible();
  await page.getByTestId('loan-save-btn').click();
  await expect(page.getByText('Karim').first()).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,500');
  await expect(page.getByTestId('dashboard-hero-card')).toContainText('Borrowed: 500');

  // 2. Repay 200 on Loan Taken -> remaining becomes +2,300
  await goToTab(page, 'Loans');
  await page.getByText('Karim').first().click();
  const payInput = page.getByPlaceholder('Pay amount');
  await payInput.fill('200');
  await payInput.blur();
  await page.getByText('Pay', { exact: true }).click();
  await expect(page.getByText('Repaid: 200')).toBeVisible();
  await page.getByText('Karim').first().click();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,300');

  // 3. Loan Given (new): -400 to Rahim -> remaining becomes +1,900
  await goToTab(page, 'Loans');
  await page.getByText('🤝 Loan Given').click();
  await page.getByTestId('loans-add-btn').click();
  await page.getByTestId('loan-amount-input').fill('400');
  await page.getByTestId('loan-amount-input').blur();
  await page.getByText('Continue').click();
  await page.getByPlaceholder('Add new person...').fill('Rahim');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Rahim"')).toBeVisible();
  await page.getByTestId('loan-save-btn').click();
  await expect(page.getByText('Rahim').first()).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+1,900');

  // 4. Receive 150 on Loan Given -> remaining becomes +2,050
  await goToTab(page, 'Loans');
  await page.getByText('Rahim').first().click();
  const recvInput = page.getByPlaceholder('Received amount');
  await recvInput.fill('150');
  await recvInput.blur();
  await page.getByText('Receive', { exact: true }).click();
  await expect(page.getByText('Received: 150')).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,050');

  // 5. Clear All Outstanding (250) on Rahim -> remaining becomes +2,300
  await goToTab(page, 'Loans');
  await page.getByText('Clear All Outstanding').click();
  await page.getByText('Clear All', { exact: true }).last().click();
  await expect(page.getByText('CLEARED').first()).toBeVisible();
  await page.getByText('Rahim').first().click();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,300');

  // 6. Previous Loan Taken (1000) via toggle -> remaining stays +2,300; repay 100 -> +2,200
  await goToTab(page, 'Loans');
  await page.getByText('💸 Loan Taken').click();
  await page.getByTestId('loans-add-btn').click();
  await page.getByTestId('loan-amount-input').fill('1000');
  await page.getByTestId('loan-amount-input').blur();
  await page.getByText('Continue').click();
  await page.getByPlaceholder('Add new person...').fill('Old Friend');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Old Friend"')).toBeVisible();
  await page.getByTestId('loan-previous-switch').click();
  await page.getByTestId('loan-save-btn').click();
  await expect(page.getByTestId('loan-save-btn')).toHaveCount(0);

  await page.getByText('Old Friend').first().click();
  await expect(page.getByText('PREVIOUS', { exact: true }).first()).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,300');

  await goToTab(page, 'Loans');
  const oldFriendPay = page.getByPlaceholder('Pay amount').first();
  await oldFriendPay.fill('100');
  await oldFriendPay.blur();
  await page.getByText('Pay', { exact: true }).first().click();
  await expect(page.getByText('Repaid: 100')).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,200');

  // 7. Previous Loan Given (600) via toggle -> remaining stays +2,200; receive 200 -> +2,400
  await goToTab(page, 'Loans');
  await page.getByText('🤝 Loan Given').click();
  await page.getByTestId('loans-add-btn').click();
  await page.getByTestId('loan-amount-input').fill('600');
  await page.getByTestId('loan-amount-input').blur();
  await page.getByText('Continue').click();
  await page.getByPlaceholder('Add new person...').fill('Old Colleague');
  await page.getByText('Add', { exact: true }).click();
  await expect(page.getByText('Added "Old Colleague"')).toBeVisible();
  await page.getByTestId('loan-previous-switch').click();
  await page.getByTestId('loan-save-btn').click();
  await expect(page.getByTestId('loan-save-btn')).toHaveCount(0);

  await page.getByText('Old Colleague').first().click();
  await expect(page.getByText('PREVIOUS', { exact: true }).first()).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,200');

  await goToTab(page, 'Loans');
  await expect(page.getByTestId('loans-add-btn').locator('visible=true')).toBeVisible();
  const oldColleagueRecv = page.getByPlaceholder('Received amount').locator('visible=true').first();
  await oldColleagueRecv.fill('200');
  await oldColleagueRecv.blur();
  await page.getByText('Receive', { exact: true }).first().click();
  await expect(page.getByText('Received: 200')).toBeVisible();

  await goToTab(page, 'Dashboard');
  await expect(page.getByTestId('kpi-remaining')).toContainText('+2,400');
});
