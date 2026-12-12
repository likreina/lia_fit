// Дневник хранится только в приватном репозитории lia_fit-data (сбои записи — в sync.spec.js).
import {test, expect, withToken} from './fixtures.js';

test('запись идёт в приватный репозиторий lia_fit-data', async ({page, repo}) => {
  await withToken(page);
  const urls = [];
  page.on('request', q => { if (q.url().includes('/contents/')) urls.push(q.url()); });
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(urls.some(u => u.includes('/repos/likreina/lia_fit-data/contents/data.json'))).toBe(true);
});
