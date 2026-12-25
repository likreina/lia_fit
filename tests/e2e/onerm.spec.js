import {test, expect} from './fixtures.js';
import {AxeBuilder} from '@axe-core/playwright';

const PAGES = [['/1rm/', 'ru', 'Калькулятор разового максимума (1ПМ)', '74,5'], ['/en/1rm/', 'en', 'One-rep max (1RM) calculator', '74.5'], ['/de/1rm/', 'de', '1RM-Rechner (Einer-Maximum)', '74,5']];

for (const [path, lang, h1, orm] of PAGES) test(`калькулятор 1ПМ ${lang}: считает по Бжицки, без нарушений доступности`, async ({page}) => {
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('h1')).toHaveText(h1);
  await expect(page.locator('#orm')).toHaveText(orm); // 60 × 36 / 29
  await expect(page.locator('#tbl tr')).toHaveCount(10);
  await expect(page.locator('#tbl tr').nth(7).locator('td')).toHaveText('60');
  await page.locator('#r').fill('15');
  await expect(page.locator('#orm')).toHaveText('—');
  await expect(page.locator('#warn')).toBeVisible();
  await page.locator('#r').fill('1');
  await expect(page.locator('#orm')).toHaveText('60');
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
