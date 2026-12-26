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
  await expect(page.locator('#r')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#r').fill('1');
  await expect(page.locator('#orm')).toHaveText('60');
  for (const bad of ['1e3', '0x10', '1001']) {
    await page.locator('#w').fill(bad);
    await expect(page.locator('#orm'), bad).toHaveText('—');
    await expect(page.locator('#w')).toHaveAttribute('aria-describedby', 'warn');
  }
  await page.locator('#w').fill('62,5');
  await expect(page.locator('#orm')).not.toHaveText('—');
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

// Узкий телефон (320 px) в светлой и тёмной теме: без горизонтальной прокрутки и без нарушений доступности (контраст).
for (const colorScheme of ['light', 'dark']) test(`калькулятор 1ПМ: 320 px, ${colorScheme} тема, три языка`, async ({page}, info) => {
  test.skip(info.project.name !== 'desktop', 'ширина задаётся вручную, хватает одного прогона');
  await page.setViewportSize({width: 320, height: 740});
  await page.emulateMedia({colorScheme});
  for (const [path, lang] of PAGES) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('#orm')).not.toHaveText('—');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({page}).analyze()).violations, path).toEqual([]);
  }
});
