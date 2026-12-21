import { expect, test } from '@playwright/test';

test.describe('Patang rooftop flight', () => {
  test('cuts a rival, pauses, and keeps the record after reloading', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto('/games/patang');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await button('Play Festival').click();
    await page.keyboard.down('d');
    await expect(page.getByText(/Pecha! Tap Kheench/)).toBeVisible();
    await expect(async () => {
      await page.keyboard.press('Space', { delay: 130 });
      await expect(page.locator('[data-cuts="1"]')).toBeVisible({ timeout: 300 });
    }).toPass({ timeout: 10000, intervals: [50] });
    await page.keyboard.up('d');
    await button('Pause').click();
    await button('Resume').click();
    await expect(button('Pause')).toBeVisible();
    await page.reload();
    await expect(page.locator('.pk-record strong')).toHaveText('1 cut');
    expect(errors).toEqual([]);
  });

  test('practices without losing a string and returns to the rooftop', async ({ page }) => {
    await page.goto('/games/patang');
    await page.getByRole('button', { name: 'Free Flight' }).click();
    await page.keyboard.down('e');
    await expect(page.locator('.pk-line')).toContainText(/6\d m/);
    await page.keyboard.up('e');
    await page.keyboard.down('Space');
    await expect(page.locator('.pk-line')).toContainText(/4\d m/);
    await page.keyboard.up('Space');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Back to rooftop' }).click();
    await expect(page.getByRole('button', { name: 'Play Festival' })).toBeVisible();
  });
});
