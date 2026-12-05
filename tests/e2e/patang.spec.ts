// Playwright E2E Spec for Patang (/games/patang — Levels 1, 2, 3 wins + zero console errors)
import { expect, test } from '@playwright/test';

test.describe('Patang Kite Fighting E2E', () => {
  test('completes Levels 1, 2, and 3 by steering across strings and pressing KHEENCH on green with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/games/patang');
    await page.getByTestId('pt-play-menu').click();

    for (const levelId of [1, 2, 3]) {
      await expect(page.getByTestId('pt-intro')).toBeVisible();
      await page.getByTestId('pt-start-duel').click();

      const canvas = page.getByTestId('pt-canvas');
      await expect(canvas).toBeVisible();
      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      if (!box) return;

      const xTargets = levelId === 1 ? [0.76] : levelId === 2 ? [0.75] : [0.56, 0.74, 0.88];
      let targetIdx = 0;

      for (let guard = 0; guard < 180; guard++) {
        const resultVisible = await page.getByTestId('pt-result').isVisible().catch(() => false);
        if (resultVisible) break;

        const normX = xTargets[targetIdx % xTargets.length];
        await page.mouse.move(box.x + box.width * normX, box.y + box.height * 0.56);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * normX, box.y + box.height * 0.62);
        await page.mouse.up();

        const status = await page.evaluate(() => document.body.innerText);
        if (status.includes('NOW! Tap KHEENCH in green zone!')) {
          await page.getByTestId('pt-kheench').click();
        } else if (!status.includes('Strings crossed!')) {
          targetIdx++;
        }
        await page.waitForTimeout(45);
      }

      const result = page.getByTestId('pt-result');
      await expect(result).toBeVisible({ timeout: 10000 });
      await expect(result).toHaveAttribute('data-outcome', 'win');

      if (levelId < 3) {
        await page.getByTestId('pt-next-level').click();
      }
    }

    expect(errors).toEqual([]);
  });
});
