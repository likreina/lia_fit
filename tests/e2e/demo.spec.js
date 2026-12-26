import {test, expect} from '@playwright/test';

// «Попробовать демоверсию»: выдуманный дневник без ключа и анкеты, ничего не пишет ни на устройство, ни в GitHub
// посетитель без сеанса: сеанс из общей настройки здесь не нужен
test.use({storageState: {cookies: [], origins: []}});

test('пример с лендинга: данные есть, анкеты нет, ничего не сохраняется', async ({page}) => {
  const errors = [], gh = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://fonts.googleapis.com/**', r => r.abort());
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  await page.route('https://api.github.com/**', r => { gh.push(r.request().url()); return r.abort(); });
  await page.goto('/?home');
  await page.locator('.hero-copy a', {hasText: 'Посмотреть пример'}).click();
  await expect(page).toHaveURL(/\/app\/\?demo$/);
  await expect(page.locator('.demobar')).toContainText('Демо · без сохранения');
  await expect(page.locator('#bento #ovtoday').first()).toBeVisible();
  await expect(page.locator('#sub')).toContainText('30 тренировок');
  await expect(page.locator('#st')).toHaveText('Демо · записи не сохраняются');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  // разделы открываются, но на устройство ничего не пишется
  await page.goto('/app/?demo#growth');
  await expect(page.locator('#list .ex').first()).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('lia_')))).toEqual([]);
  expect(gh).toEqual([]);
  // свой дневник — без ?demo
  await page.goto('/app/?demo');
  await page.locator('.demobar a', {hasText: 'Мой дневник'}).click();
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.locator('.demobar')).toHaveCount(0);
  expect(errors).toEqual([]);
});
