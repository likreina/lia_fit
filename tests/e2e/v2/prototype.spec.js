import {test, expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

// Документы не публикуются в dist. Открываем только локальную фикстуру.
const prototype = readFileSync(new URL('../../../docs/ux-ui-v2/prototypes/03-today-workout-recovery.html', import.meta.url), 'utf8');
test('Прототип · тема из хранилища и DOM не превращается в разметку', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/docs/ux-ui-v2/prototypes/03.html', route =>
    route.fulfill({contentType: 'text/html; charset=utf-8', body: prototype}));
  await page.route('**/tests/preview/fonts.css', route => route.fulfill({
    contentType: 'text/css', path: new URL('../../preview/fonts.css', import.meta.url).pathname,
  }));
  await page.route('**/tests/e2e/visual.spec.js-snapshots/*.png', route => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    if (!/^(today|live)-(light|dark)-mobile-linux\.png$/.test(name)) return route.abort();
    return route.fulfill({path: new URL('../visual.spec.js-snapshots/' + name, import.meta.url).pathname});
  });
  const invalid = 'неизвестная" data-marker="test';
  await page.addInitScript(theme => localStorage.setItem('stv-proto3', JSON.stringify({theme})), invalid);
  await page.goto('/docs/ux-ui-v2/prototypes/03.html');
  expect(await page.evaluate(async () => (await document.fonts.load('400 16px Inter', 'Сегодня')).some(face => face.status === 'loaded'))).toBe(true);
  const image = page.locator('#was img');
  await expect(image).toHaveAttribute('src', /\/today-light-mobile-linux\.png$/);
  await expect(page.locator('#was [data-marker]')).toHaveCount(0);
  const dark = page.locator('#c-theme [data-v=dark]');
  await dark.evaluate((button, value) => { button.dataset.v = value; button.click(); }, invalid);
  await expect(image).toHaveAttribute('src', /\/today-light-mobile-linux\.png$/);
  await expect(page.locator('#was [data-marker]')).toHaveCount(0);
  await page.locator('#c-screen [data-v=live]').click();
  await dark.click();
  await expect(image).toHaveAttribute('src', /\/live-dark-mobile-linux\.png$/);
  await expect.poll(() => image.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.locator('#c-screen [data-v=recov]').click();
  await expect(page.locator('#was .none')).toContainText('Отдельного экрана сейчас нет');
  expect(errors).toEqual([]);
});
