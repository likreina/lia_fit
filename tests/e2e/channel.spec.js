// Тестовая версия (/test/, ветка develop) не трогает настоящий дневник:
// читает и пишет data.json в репозитории lia_fit-qa-data, хранит свои ключи на устройстве и помечена плашкой.
import {test, expect, withToken} from './fixtures.js';

// D-01: тестовая версия изолирована — свой ключ GitHub (t:lia_tok), свой репозиторий lia_fit-qa-data
test('тестовая версия: свой ключ и свой репозиторий, настоящий дневник недоступен', async ({page, repo, errors}) => {
  const urls = [], auth = [];
  page.on('request', q => { if (q.url().startsWith('https://api.github.com/')) { urls.push(q.url()); auth.push(q.headers().authorization || ''); } });
  // ключ от настоящего дневника на устройстве есть, но тестовая версия его не берёт
  await page.addInitScript(() => { localStorage.setItem('lia_tok', 'MAIN-token'); localStorage.setItem('t:lia_tok', 'TEST-token'); localStorage.setItem('t:lia_onb', 'later'); });
  await page.goto('/test/app/');
  await expect(page.locator('.testbar')).toHaveCount(1);
  await expect(page.locator('.testbar')).toContainText('Тестовая версия');
  await expect(page.locator('.testbar')).toContainText('Записи хранятся отдельно от основного дневника');
  await expect(page.locator('.ptag')).toHaveCount(0);
  await expect(page.locator('#pfbtn .hn')).toHaveText('Тестовый');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.every(u => u.includes('/likreina/lia_fit-qa-data/contents/data.json'))).toBe(true);
  expect(urls.some(u => u.includes('/lia_fit-data/'))).toBe(false);
  expect(auth.every(a => a === 'Bearer TEST-token')).toBe(true);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.some(k => k.startsWith('t:lia_'))).toBe(true);
  expect(keys).not.toContain('lia_fit_v1');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
});

test('тестовая версия: без своего ключа не отправляет ключ настоящего дневника', async ({page, repo, errors}) => {
  const auth = [];
  page.on('request', q => { if (q.url().startsWith('https://api.github.com/')) auth.push(q.headers().authorization || ''); });
  await withToken(page, 'MAIN-token');
  await page.goto('/test/app/');
  await expect(page.locator('.testbar')).toBeVisible();
  await page.waitForTimeout(500);
  expect(auth.some(a => a.includes('MAIN-token'))).toBe(false);
});

test('тестовая версия: запись идёт в тестовый репозиторий, ошибка доступа не трогает настоящие данные', async ({page, repo, errors}) => {
  const puts = [];
  page.on('request', q => { if (q.method() === 'PUT') puts.push(q.url()); });
  await page.addInitScript(() => localStorage.setItem('t:lia_tok', 'TEST-token'));
  await page.goto('/test/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  // ошибка 404 (нет доступа к тестовому репозиторию) — понятное сообщение с его именем
  repo.status = 404;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.reload();
  await expect(page.locator('#st')).toContainText('lia_fit-qa-data');
  expect(puts.every(u => u.includes('/lia_fit-qa-data/'))).toBe(true);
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

test('TD-09: TEST на общем адресе не читает и не меняет локальный тестовый профиль STABLE', async ({page, repo, errors}) => {
  // Маркер содержит только резервная сборка TEST на одном origin со STABLE.
  await page.route('**/test/app/', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('data-channel="test"', 'data-channel="test" data-test-storage="isolated"');
    await route.fulfill({response, body});
  });
  const requests=[];
  page.on('request', q => {
    if(q.url().startsWith('https://api.github.com/')) requests.push([q.url(),q.headers().authorization || '']);
  });
  const stable={'t:lia_tok':'stable-test-token','t:lia_pend':'stable-test-pending','t:lia_well':'stable-test-well'};
  await page.addInitScript(({stable}) => {
    for(const [key,value] of Object.entries(stable)) localStorage.setItem(key,value);
    localStorage.setItem('tb:lia_tok','fallback-test-token');
    localStorage.setItem('tb:lia_onb','later');
  },{stable});
  await page.goto('/test/app/');
  await expect(page.locator('html')).toHaveAttribute('data-test-storage','isolated');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every(([url,auth])=>url.includes('/lia_fit-qa-data/') && auth==='Bearer fallback-test-token')).toBe(true);
  const data=await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(stable));
  expect(data).toEqual(stable);
  expect(await page.evaluate(()=>localStorage.getItem('tb:lia_fit_v1'))).not.toBeNull();
  expect(repo.puts).toEqual([]);
  expect(errors).toEqual([]);
});
