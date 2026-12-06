import AxeBuilder from '@axe-core/playwright';
import {test, expect} from './fixtures.js';

test.describe('лендинг', () => {
  test('первый экран: заголовок, кнопка в дневник, снимки загружены', async ({page, repo, errors}) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1')).toHaveText('Видно, как ты становишься сильнее');
    const cta = page.locator('.hero-copy a.primary');
    await expect(cta).toHaveAttribute('href', 'app/');
    for (const img of await page.locator('.shots img:not(.hfox img)').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    }
    const {sw, w} = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, w: innerWidth}));
    expect(sw).toBeLessThanOrEqual(w);
  });

  test('axe: нет нарушений WCAG 2.2 AA', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/');
    const r = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('кнопка ведёт в дневник', async ({page, repo, errors}) => {
    await page.goto('/');
    await page.locator('.hero-copy a.primary').click();
    await expect(page).toHaveURL(/\/app\/$/);
    await expect(page.locator('#bento .kpi').first()).toBeVisible();
  });

  test('вопросы раскрываются', async ({page, repo, errors}) => {
    await page.goto('/#faq');
    const d = page.locator('details', {hasText: 'Это бесплатно?'});
    await d.locator('summary').click();
    await expect(d.locator('p')).toBeVisible();
  });

  test('SEO: описание, canonical и превью для соцсетей', async ({page, request, repo, errors}) => {
    await page.goto('/');
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.{60,}/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://likreina.github.io/lia_fit/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og\.jpg$/);
    expect((await request.get('/assets/img/og.jpg')).ok()).toBe(true);
    expect((await request.get('/robots.txt')).ok()).toBe(true);
    expect((await request.get('/sitemap.xml')).ok()).toBe(true);
  });
});

test.describe('перенаправления', () => {
  test('кто уже пользовался дневником — сразу попадает в него', async ({page, repo, errors}) => {
    await page.addInitScript(() => localStorage.setItem('lia_fit_v1', '[]'));
    await page.goto('/');
    await expect(page).toHaveURL(/\/app\/$/);
  });

  test('старые ссылки вида /#journal открывают нужную вкладку дневника', async ({page, repo, errors}) => {
    await page.goto('/#journal');
    await expect(page).toHaveURL(/\/app\/#journal$/);
    await expect(page.locator('#tab-journal')).toBeVisible();
  });

  test('из дневника можно открыть лендинг через меню, и он не перенаправляет обратно', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await expect(page.locator('#bento .kpi').first()).toBeVisible();
    await page.locator('#mnb').click();
    await page.locator('#mnp a', {hasText: 'О дневнике'}).click();
    await expect(page).toHaveURL(/\/\?home$/);
    await expect(page.locator('h1')).toHaveText('Видно, как ты становишься сильнее');
  });
});
