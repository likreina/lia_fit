// Дневник хранится в приватном репозитории lia_fit-data. Пока у ключа нет к нему доступа —
// показываем дневник из старого публичного места только для просмотра и ничего туда не пишем.
import {test, expect, withToken} from './fixtures.js';

const wk = {v: 2, workouts: [{id: 'w-old', date: '2026-01-10', gym: 'Зал', items: [{ex: 'Присед', s: 3, r: 8, w: 40}]}], body: [], muscles: {}, machines: [], profile: {}, food: [], water: {}};

test('нет доступа к lia_fit-data: дневник из старого места, без записи, подсказка про ключ', async ({page}) => {
  let puts = 0, oldGets = 0;
  await withToken(page);
  await page.route('https://api.github.com/repos/likreina/lia_fit-data/contents/**', r => r.request().method() === 'GET' ? r.fulfill({status: 404, json: {}}) : (puts++, r.fulfill({status: 404, json: {}})));
  await page.route('https://api.github.com/repos/likreina/lia_fit/contents/data.json**', r => { oldGets++; if (r.request().method() !== 'GET') puts++; return r.fulfill({json: {content: Buffer.from(JSON.stringify(wk)).toString('base64'), sha: 'o'}}); });
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('lia_fit-data');
  expect(oldGets).toBeGreaterThan(0);
  await expect(page.locator('#wk')).toContainText('Присед');
  expect(puts).toBe(0);
});

test('запись идёт в приватный репозиторий lia_fit-data', async ({page, repo}) => {
  await withToken(page);
  const urls = [];
  page.on('request', q => { if (q.url().includes('/contents/')) urls.push(q.url()); });
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(urls.some(u => u.includes('/repos/likreina/lia_fit-data/contents/data.json'))).toBe(true);
});
