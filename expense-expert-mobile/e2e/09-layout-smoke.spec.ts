import { expect, test } from '@playwright/test';
import {
  goToTab,
  registerAndSkipOnboarding,
  resetEmulators,
} from './helpers';

test.beforeEach(async () => {
  await resetEmulators();
});

for (const vp of [
  { name: '390x844', width: 390, height: 844 },
  { name: '360x800', width: 360, height: 800 },
]) {
  test(`no console pageerrors or horizontal overflow at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await registerAndSkipOnboarding(page, { email: `smoke-${vp.name}@example.com` });

    const assertNoOverflow = async (routeName: string) => {
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Horizontal overflow on ${routeName} at ${vp.name}`
      ).toBeLessThanOrEqual(overflow.innerWidth + 1);
    };

    await assertNoOverflow('Dashboard');

    await goToTab(page, 'Expenses');
    await assertNoOverflow('Expenses');

    await page.getByText('🛒 Shopping').click();
    await expect(page.getByText('🛒 Shopping Lists')).toBeVisible();
    await assertNoOverflow('Shopping');
    await page.goBack();

    await page.getByText('📋 Drafts').click();
    await expect(page.getByText('📋 Expense Drafts')).toBeVisible();
    await assertNoOverflow('Drafts');
    await page.goBack();

    await goToTab(page, 'Loans');
    await assertNoOverflow('Loans');

    await page.getByTestId('loans-previous-btn').click();
    await expect(
      page.getByText('Previous Loans', { exact: true }).locator('visible=true')
    ).toBeVisible();
    await assertNoOverflow('Previous Loans');
    await page.goBack();

    await goToTab(page, 'Savings');
    await assertNoOverflow('Savings');

    await goToTab(page, 'Profile');
    await assertNoOverflow('Profile');

    expect(pageErrors).toEqual([]);
  });
}
