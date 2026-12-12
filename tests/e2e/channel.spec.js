// Тестовая версия (/test/, ветка develop) не трогает настоящий дневник:
// читает и пишет data-test.json, хранит свои ключи на устройстве и помечена плашкой.
import {test, expect, withToken} from './fixtures.js';

test('тестовая версия работает с data-test.json и показывает плашку', async ({page, repo, errors}) => {
  const urls = [];
  page.on('request', q => { if (q.url().startsWith('https://api.github.com/')) urls.push(q.url()); });
  await withToken(page);
  await page.goto('/test/app/');
  await expect(page.locator('.testbar')).toContainText('Тестовая версия');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.every(u => u.includes('/lia_fit-data/contents/data-test.json'))).toBe(true);
  // ключи дневника на устройстве — с приставкой тестового профиля; основной кэш не тронут
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.some(k => k.startsWith('t:lia_'))).toBe(true);
  expect(keys).not.toContain('lia_fit_v1');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
});

test('стабильная версия без плашки и с основным файлом', async ({page, repo, errors}) => {
  const urls = [];
  page.on('request', q => { if (q.url().startsWith('https://api.github.com/')) urls.push(q.url()); });
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await expect(page.locator('.testbar')).toHaveCount(0);
  expect(urls.every(u => u.includes('/lia_fit-data/contents/data.json'))).toBe(true);
});
