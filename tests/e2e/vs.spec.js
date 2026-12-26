import {test, expect} from './fixtures.js';
import {AxeBuilder} from '@axe-core/playwright';

const PAGES = ['hevy', 'strong', 'onlyfits'].flatMap(n => [[`/vs/${n}/`, 'ru', 'или'], [`/en/vs/${n}/`, 'en', 'or'], [`/de/vs/${n}/`, 'de', 'oder']].map(x => [...x, n]));
const NAMES = {hevy: 'Hevy', strong: 'Strong', onlyfits: 'Onlyfits'};

for (const colorScheme of ['light', 'dark']) test(`страницы сравнения: 320 px, ${colorScheme} тема, три языка`, async ({page}, info) => {
  test.skip(info.project.name !== 'desktop', 'ширина задаётся вручную, хватает одного прогона');
  await page.setViewportSize({width: 320, height: 740});
  await page.emulateMedia({colorScheme});
  for (const [path, lang, or, n] of PAGES) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('h1')).toHaveText(`STREBIVO ${or} ${NAMES[n]}`);
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    if (lang !== 'ru') expect(await page.locator('main').innerText(), path).not.toMatch(/[А-Яа-яЁё]/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({page}).analyze()).violations, path).toEqual([]);
  }
});

test('страницы сравнения: меню на телефоне открывается, с главной на них не ссылаются', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/vs/hevy/');
  await page.locator('#menuBtn').click();
  await expect(page.locator('#menu')).toBeVisible();
  await page.goto('/?home');
  await expect(page.locator('a[href*="vs/"]')).toHaveCount(0);
});

test('страницы сравнения: в дневник ведут только пример и «Войти»', async ({ page }) => {
  for (const url of ['/vs/hevy/', '/en/vs/strong/', '/de/vs/onlyfits/']) {
    await page.goto(url);
    const hrefs = await page.locator('a[href*="app/"]').evaluateAll(a => a.map(x => x.getAttribute('href')));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const h of hrefs) expect(h).toMatch(/app\/\?(demo|login)$/);
  }
});
