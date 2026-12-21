import {test, expect, withToken} from '../fixtures.js';

// Анкету закрыли крестиком — после перезагрузки (например, при смене языка) она не открывается снова
test('closing the questionnaire with ✕ works like «Позже» after a reload', async ({page, errors}) => {
  await withToken(page);
  await page.addInitScript(() => { if (!sessionStorage.getItem('onb_test')) { sessionStorage.setItem('onb_test', '1'); localStorage.removeItem('lia_onb'); } });
  await page.goto('/app/');
  const onb = page.locator('#onbv');
  await expect(onb).toBeVisible();
  await onb.locator('[data-close]').first().click();
  await expect(onb).toBeHidden();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(onb).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('lia_onb'))).toBe('later');
  expect(errors).toHaveLength(0);
});
