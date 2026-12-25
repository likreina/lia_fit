import {test, expect, withToken} from './fixtures.js';

// Вход и перенос дневника в аккаунт: Supabase и Turnstile подменены, адреса и пароль выдуманные.
async function supabase(page) {
  const db = {row: null, down: false};
  await page.route('https://challenges.cloudflare.com/**', r => r.abort());
  await page.route('https://*.supabase.co/**', async route => {
    const req = route.request(), url = new URL(req.url());
    if (db.down) return route.fulfill({status: 503, json: {}});
    if (url.pathname === '/auth/v1/token') return route.fulfill({json: {access_token: 'a', refresh_token: 'r', expires_in: 3600, user: {id: 'u1', email: 'owner@example.com'}}});
    if (url.pathname === '/auth/v1/logout') return route.fulfill({status: 204});
    if (url.pathname !== '/rest/v1/diaries') return route.fulfill({json: []});
    if (req.method() === 'GET') return route.fulfill({json: db.row ? [db.row] : []});
    const body = req.postDataJSON();
    if (req.method() === 'POST') {
      db.row = {...body, ver: 1};
      return route.fulfill({status: 201, json: [{ver: 1}]});
    }
    if (url.searchParams.get('ver') !== 'eq.' + db.row.ver) return route.fulfill({json: []});
    db.row = {...db.row, ...body, ver: db.row.ver + 1};
    return route.fulfill({json: [{ver: db.row.ver}]});
  });
  return db;
}

// «Синхронизация»: статус в шапке после успешного сохранения скрыт, вход — из «Профиля»
const openSync = page => page.evaluate(() => { location.hash = 'profile?sync'; });
async function signIn(page) {
  await openSync(page);
  await page.locator('#accopen').click();
  await page.locator('#acmail').fill('owner@example.com');
  await page.locator('#acpass').fill('not-a-real-password');
  await page.locator('#acshow').check();
  await expect(page.locator('#acpass')).toHaveAttribute('type', 'text');
  await page.locator('#acgo').click();
}

test('перенос: код восстановления, дневник в базе, GitHub больше не нужен; новое устройство открывает кодом', async ({page, repo, errors, browser}) => {
  const db = await supabase(page);
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const workouts = repo.data.workouts.length;
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.locator('#acgo').click();
  const code = await page.locator('#accodev').innerText();
  expect(code).toMatch(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
  await expect(page.locator('#acgo')).toBeDisabled();
  expect(db.row).toBeNull();
  // перезагрузка после переноса не должна спрашивать «Покинуть сайт?»: отказ оставил бы старый режим
  const dialogs = [];
  page.on('dialog', d => { dialogs.push(d.type()); d.dismiss(); });
  await page.locator('#acsaved').check();
  await page.locator('#acgo').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('lia_acc')).catch(() => null)).toBe('u1');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(db.row.data.workouts).toHaveLength(workouts);
  expect(db.row.data.profile.vault).toBeUndefined();
  expect(dialogs).toEqual([]);
  const puts = repo.puts.length;

  // изменение уходит в аккаунт, а не в GitHub
  await openSync(page);
  await expect(page.locator('#acon')).toBeVisible();
  await page.locator('#acv [data-close]').click();
  expect(repo.puts.length).toBe(puts);

  // новое устройство: почта, пароль и код, без ключа GitHub
  const other = await browser.newContext({...test.info().project.use});
  const second = await other.newPage();
  const db2 = await supabase(second);
  db2.row = db.row;
  await second.addInitScript(() => localStorage.setItem('lia_onb', 'later'));
  await second.goto('/app/');
  await signIn(second);
  await second.locator('#ackey').fill('0000-0000-0000-0000-0000-0000-0000-0000');
  await second.locator('#acgo').click();
  await expect(second.locator('#acmsg')).toContainText('Код не подошёл');
  await second.locator('#ackey').fill(code.toLowerCase());
  await second.locator('#acgo').click();
  await expect.poll(() => second.evaluate(() => JSON.parse(localStorage.getItem('lia_fit_v1') || '[]').length).catch(() => -1)).toBe(workouts);
  await other.close();
});

test('без переноса приложение синхронизируется через GitHub как раньше', async ({page, repo, errors}) => {
  await supabase(page);
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await openSync(page);
  await expect(page.locator('#tk')).toBeVisible();
  await expect(page.locator('#accopen')).toBeVisible();
});

test('новое устройство без ключа GitHub: на главной вход в аккаунт, про GitHub ни слова', async ({page, repo, errors}) => {
  await supabase(page);
  repo.status = 404; // закрытый репозиторий для человека без ключа
  await page.addInitScript(() => localStorage.setItem('lia_onb', 'later'));
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Только на этом устройстве');
  await expect(page.locator('body')).not.toContainText('дай ключу доступ');
  await page.locator('[data-qa="sign-in"]').click();
  await expect(page.locator('#acvt')).toHaveText('Вход в дневник');
  await page.locator('#acgo').click();
  await expect(page.locator('#acmsg')).toHaveText('Введи почту и пароль.');
  await page.goto('/app/?login');
  await expect(page.locator('#acmail')).toBeVisible();
});
