// SEO-04: проверки на собранном сайте (dist): что видит робот и что SEO-изменения не сломали PWA.
// Основная версия — корень, тестовая с контрольной формой — /test/ (как в playwright.config webServer).
import {readFileSync} from 'node:fs';
import {test, expect} from './fixtures.js';

// путь сайта из seo.json: «/lia_fit/» на GitHub Pages, «/» на своём домене
const base = new URL(JSON.parse(readFileSync('seo.json', 'utf8')).site).pathname;

test.describe('SEO на собранном сайте', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'проверка сборки, не вёрстки — один браузер'));

  test('основная версия: sitemap — только три страницы лендинга, robots ссылается на него', async ({request}) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
    expect(locs).toEqual([base, base + '1rm/', base + 'de/', base + 'de/1rm/', base + 'de/vs/hevy/', base + 'de/vs/onlyfits/', base + 'de/vs/strong/', base + 'en/', base + 'en/1rm/', base + 'en/vs/hevy/', base + 'en/vs/onlyfits/', base + 'en/vs/strong/', base + 'vs/hevy/', base + 'vs/onlyfits/', base + 'vs/strong/']);
    expect(xml).not.toMatch(/app\/|test\/|404|ui\//);
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/^Sitemap: https:\/\/\S+\/sitemap\.xml$/m);
    expect(robots).not.toMatch(/^Disallow/m);
  });

  test('тестовая версия: нет sitemap, robots без ссылки на основную, noindex у всех страниц и формы', async ({request}) => {
    expect((await request.get('/test/sitemap.xml')).status()).toBe(404);
    expect(await (await request.get('/test/robots.txt')).text()).not.toMatch(/^Sitemap/m);
    for (const p of ['/test/', '/test/en/', '/test/de/', '/test/app/', '/test/ui/', '/test/404.html']) {
      const html = await (await request.get(p)).text();
      expect(html, p).toMatch(/<meta name="robots" content="noindex">/);
    }
  });

  test('основная версия: дневник и 404 — noindex, лендинг — индексируется', async ({request}) => {
    for (const p of ['/app/', '/404.html']) expect(await (await request.get(p)).text(), p).toMatch(/<meta name="robots" content="noindex">/);
    for (const p of ['/', '/en/', '/de/']) expect(await (await request.get(p)).text(), p).not.toMatch(/name="robots"/);
  });
});

test.describe('PWA после SEO-изменений', () => {
  test.use({serviceWorkers: 'allow'});

  test('лендинг и дневник открываются без сети; манифест на месте; noindex не мешает установке', async ({page, context, errors}, info) => {
    test.skip(info.project.name !== 'desktop', 'достаточно одного браузера');
    await page.goto('/app/');
    await expect(page.locator('link[rel=manifest]')).toHaveCount(1);
    const m = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    expect(m.start_url).toBeTruthy();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // файлы для роботов не попадают в кэш оболочки: их всегда отдаёт сервер
    const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname)))).flat());
    expect(cached.filter(p => /robots\.txt|sitemap\.xml|404\.html/.test(p))).toEqual([]);
    await context.setOffline(true);
    await page.reload();
    await expect(page).toHaveURL(/\/app\//);
    await expect(page.locator('#sectionTitle')).toHaveText('Сегодня');
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex');
    await page.goto('/?home');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('h1')).not.toHaveText('Сегодня');
    await expect(page.locator('h1')).toBeVisible();
    await context.setOffline(false);
  });
});
