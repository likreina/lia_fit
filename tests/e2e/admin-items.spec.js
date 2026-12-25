import {test, expect} from '@playwright/test';
import {test as app, withToken} from './fixtures.js';

// Разделы админки и то, что их записи доходят до приложения. База подменена, в сеть не ходим.
const RECIPE = {kind: 'recipe', id: 'own-test', hidden: false,
  data: {n: 'Тестовая каша из админки', m: 'blds', t: 10, tags: [], i: [['Овсянка, сухая', 50]], s: ['Свари.']}};

async function signIn(page) {
  const saved = [];
  await page.addInitScript(() => localStorage.setItem('lia_account', JSON.stringify({access: 'a', refresh: 'r', until: Date.now() + 36e5, user: {id: '1', email: 'o@example.com'}})));
  await page.route('https://challenges.cloudflare.com/**', r => r.fulfill({contentType: 'text/javascript', body: ''}));
  await page.route('**/rest/v1/**', r => {
    const u = r.request().url();
    if (u.includes('/rpc/is_admin')) return r.fulfill({json: true});
    if (u.includes('page_hits')) return r.fulfill({json: [{day: '2026-12-25', site: 'main', page: 'app', views: 7, visitors: 2}]});
    if (r.request().method() === 'POST') { saved.push(r.request().postDataJSON()); return r.fulfill({status: 201, body: ''}); }
    return r.fulfill({json: []});
  });
  await page.goto('/admin/');
  await expect(page.locator('#tabs')).toBeVisible();
  return saved;
}
const noOverflow = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('новое упражнение: доли проверяются, в базу уходит запись', async ({page}) => {
  const saved = await signIn(page);
  await page.click('[data-tab=exercise]');
  await page.click('#itemAdd');
  await page.getByLabel('Название', {exact: true}).fill('Мой тестовый присед');
  await page.locator('.pair select').selectOption('quads');
  await page.locator('.pair input').fill('80');
  await page.click('#itemForm [type=submit]');
  await expect(page.locator('#itemForm .msg')).toContainText('нужно 100');
  await page.locator('.pair input').fill('100');
  await noOverflow(page);
  await page.click('#itemForm [type=submit]');
  await expect(page.locator('#itemForm .msg')).toContainText('Сохранено');
  expect(saved).toEqual([{kind: 'exercise', id: 'Мой тестовый присед', hidden: false, data: {eq: 'db', m: {quads: 100}, a: [], uni: false}}]);
});

test('рецепт с неизвестным продуктом не сохраняется; посещения показаны таблицей', async ({page}) => {
  const saved = await signIn(page);
  await page.click('[data-tab=recipe]');
  await page.locator('#itemList button').first().click();
  await page.locator('.pair input[list]').first().fill('Нет такого');
  await page.click('#itemForm [type=submit]');
  await expect(page.locator('#itemForm .msg')).toContainText('нет в списке');
  await noOverflow(page);
  expect(saved).toEqual([]);
  if (await page.locator('#itemBack').isVisible()) await page.click('#itemBack');
  await page.click('[data-tab=stats]');
  await expect(page.locator('#statsBody td').nth(3)).toHaveText('7');
  await noOverflow(page);
  // самый узкий телефон (iPhone SE): пять колонок помещаются
  await page.setViewportSize({width: 320, height: 568});
  await noOverflow(page);
});

app('рецепт из админки виден в подборке приложения', async ({page}) => {
  await page.addInitScript(r => localStorage.setItem('lia_items', JSON.stringify([r])), RECIPE);
  await withToken(page);
  await page.goto('/app/#recipes');
  await page.fill('#rq', 'из админки');
  await expect(page.locator('#rpick .rcard')).toContainText('Тестовая каша из админки');
});
