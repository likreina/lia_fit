import {test, expect, withToken} from './fixtures.js';

// Вход и перенос дневника в аккаунт: Supabase и Turnstile подменены, адреса и пароль выдуманные.
// здесь сеанса нет: проверяется сам вход
test.use({storageState: {cookies: [], origins: []}});

async function supabase(page) {
  const db = {row: null, down: false, roles: ['athlete'], signup: null};
  await page.route('https://challenges.cloudflare.com/**', r => r.abort());
  await page.route('https://*.supabase.co/**', async route => {
    const req = route.request(), url = new URL(req.url());
    if (db.down) return route.fulfill({status: 503, json: {}});
    if (url.pathname === '/auth/v1/token') return route.fulfill({json: {access_token: 'a', refresh_token: 'r', expires_in: 3600, user: {id: 'u1', email: 'owner@example.com'}}});
    if (url.pathname === '/auth/v1/signup') {
      db.signup = req.postDataJSON();
      if (db.signup.email !== 'owner@example.com') return route.fulfill({status: 500, json: {error_code: 'unexpected_failure'}});
      return route.fulfill({json: {access_token: 'a', refresh_token: 'r', expires_in: 3600, user: {id: 'u1', email: 'owner@example.com'}}});
    }
    if (url.pathname === '/rest/v1/account_roles') {
      if (req.method() === 'GET') return route.fulfill({json: db.roles ? [{roles: db.roles}] : []});
      db.roles = req.postDataJSON().roles;
      return route.fulfill({status: 201});
    }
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
  await expect(page.locator('#acvt')).toHaveText('Вход в дневник');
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
  // до входа виден только экран входа: ни дневника, ни меню
  await expect(page.locator('html')).toHaveClass(/locked/);
  await expect(page.locator('#st')).toBeHidden();
  await expect(page.locator('#acv .x')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#acmail')).toBeVisible();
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
  const other = await browser.newContext({...test.info().project.use, storageState: {cookies: [], origins: []}});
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

test('с ключом GitHub до входа тоже экран входа; после выхода дневник снова закрыт', async ({page, repo, errors}) => {
  await supabase(page);
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/locked/);
  await expect(page.locator('#st')).toContainText('Сохранено');
  await openSync(page);
  await expect(page.locator('#tk')).toBeVisible();
  await page.locator('#accopen').click();
  await page.locator('#acout').click();
  await expect(page.locator('html')).toHaveClass(/locked/);
  await expect(page.locator('#acmail')).toBeVisible();
});

test('новое устройство без ключа и без сети к GitHub: пустые поля и пример дневника', async ({page, repo, errors}) => {
  await supabase(page);
  repo.status = 404;
  await page.goto('/app/');
  await page.locator('#acgo').click();
  await expect(page.locator('#acmsg')).toHaveText('Введи почту и пароль.');
  await expect(page.locator('body')).not.toContainText('дай ключу доступ');
  await page.locator('#acv .acdemo a').click();
  await expect(page).toHaveURL(/demo/);
  await expect(page.locator('html')).not.toHaveClass(/locked/);
});

test('регистрация по приглашению: чужой адрес получает отказ, потом выбор ролей и смена их в «Профиле»', async ({page, repo, errors}) => {
  const db = await supabase(page);
  db.roles = null;
  repo.status = 404;
  await page.goto('/app/?signup');
  await expect(page.locator('#acvt')).toHaveText('Регистрация');
  await page.locator('#acmail').fill('stranger@example.com');
  await page.locator('#acpass').fill('not-a-real-password');
  await page.locator('#acgo').click();
  await expect(page.locator('#acmsg')).toHaveText('Для этого адреса регистрация закрыта.');
  await page.locator('#acmail').fill('owner@example.com');
  await page.locator('#acpass').fill('not-a-real-password');
  await page.locator('#acgo').click();
  await expect(page.locator('#acvt')).toHaveText('Мои роли');
  await page.locator('#acgo').click();
  await expect(page.locator('#acmsg')).toHaveText('Отметь хотя бы одну роль.');
  expect(db.roles).toBeNull();
  await page.locator('#acroles').getByText('Тренер', {exact: true}).click();
  await page.locator('#acroles').getByText('Клиент зала').click();
  await page.locator('#acgo').click();
  await expect(page.locator('#acmove')).toBeVisible();
  expect(db.roles).toEqual(['coach', 'client']);
});

test('роли меняются из «Профиля»', async ({page, repo, errors}) => {
  const db = await supabase(page);
  db.roles = ['coach'];
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.reload();
  await page.evaluate(() => { location.hash = 'profile'; });
  await page.locator('#profroles').click();
  await expect(page.locator('#acroles input[value=coach]')).toBeChecked();
  await expect(page.locator('#acout')).toBeHidden();
  await page.locator('#acroles').getByText('Спортсмен').click();
  await page.locator('#acgo').click();
  await expect(page.locator('#acv')).toBeHidden();
  expect(db.roles).toEqual(['athlete', 'coach']);
});

test('пока таблицы ролей в базе нет, вход идёт без них и «Мои роли» не видно', async ({page, repo, errors}) => {
  await supabase(page);
  await page.route('https://*.supabase.co/rest/v1/account_roles**', r => r.fulfill({status: 404, json: {code: 'PGRST205'}}));
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.locator('#acgo').click();
  await page.locator('#acsaved').check();
  await page.locator('#acgo').click();
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.evaluate(() => { location.hash = 'profile'; });
  await expect(page.locator('#syncSettings')).toBeVisible();
  await expect(page.locator('#profroles')).toBeHidden();
});

test('профиль сообщества: по умолчанию скрыт, сохраняется и показывает, как его видят', async ({page, repo, errors}) => {
  await supabase(page);
  let saved = null;
  await page.route('https://*.supabase.co/rest/v1/community_profiles**', r => {
    if (r.request().method() === 'GET') return r.fulfill({json: saved ? [saved] : []});
    saved = r.request().postDataJSON();
    return r.fulfill({status: 201});
  });
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.reload();
  await page.evaluate(() => { location.hash = 'profile'; });
  await page.locator('#profcom').click();
  await expect(page.locator('#cpvisible')).not.toBeChecked();
  await page.locator('#cpsave').click();
  await expect(page.locator('#cpnickhint')).toHaveText('Имя — от 3 знаков.');
  await expect(page.locator('#cpnickhint')).toBeInViewport();
  await expect(page.locator('#cpnick')).toBeFocused();
  await expect(page.locator('#cpnick')).toBeInViewport();
  await page.locator('#cplook').click();
  await page.locator('#cplook').click();
  await expect(page.locator('#cpnickhint')).toHaveText('От 3 до 24 знаков');
  await page.locator('#cpnick').fill('Sam');
  await page.locator('#cpcity').fill('Testville');
  await page.locator('#cpsports').getByText('Бег').click();
  await page.locator('#cpfile').setInputFiles('tests/fixtures/ocr-camera.jpg');
  await expect(page.locator('#cpphoto')).toBeVisible();
  await page.locator('#cplook').click();
  await expect(page.locator('#cpvnick')).toHaveText('Sam');
  await expect(page.locator('#cpvmeta')).toHaveText('Testville · Спортсмен');
  await expect(page.locator('#cpvhidden')).toBeVisible();
  await page.locator('#cplook').click();
  await page.locator('#cpsave').click();
  await expect(page.locator('#cpv')).toBeHidden();
  expect(saved).toMatchObject({nick: 'Sam', sports: ['run'], visible: false});
  expect(saved.photo).toMatch(/^data:image\/jpeg;base64,/);
  await page.locator('#profcom').click();
  await expect(page.locator('#cpcity')).toHaveValue('Testville');
});

test('лента и люди: подписка, публикация тренировки без весов и удаление', async ({page, repo, errors}) => {
  await supabase(page);
  const posts = [], follows = [];
  await page.route('https://*.supabase.co/rest/v1/community_profiles**', r => {
    const mine = /user_id=eq\./.test(r.request().url());
    return r.fulfill({json: [mine ? {nick: 'Me', visible: true} : {user_id: 'u2', nick: 'Sam', city: 'Testville', sports: ['run'], exp: '', visible: true}]});
  });
  await page.route('https://*.supabase.co/rest/v1/community_follows**', r => {
    const m = r.request().method();
    if (m === 'GET') return r.fulfill({json: follows.map(followee => ({followee}))});
    if (m === 'POST') follows.push(r.request().postDataJSON().followee); else follows.length = 0;
    return r.fulfill({status: m === 'POST' ? 201 : 204});
  });
  await page.route('https://*.supabase.co/rest/v1/community_posts**', r => {
    const m = r.request().method();
    if (m === 'GET') return r.fulfill({json: posts});
    if (m === 'POST') posts.push({...r.request().postDataJSON(), id: 'p1', created_at: '2026-12-26T10:00:00Z'}); else posts.length = 0;
    return r.fulfill({status: m === 'POST' ? 201 : 204});
  });
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.reload();
  await page.evaluate(() => { location.hash = 'profile'; });
  await page.locator('#profsoc').click();
  await expect(page.locator('#sfempty')).toBeVisible();
  // ничего не начато — окно закрывается без вопроса
  await page.locator('#sfv [data-close]').click();
  await expect(page.locator('#sfv')).toBeHidden();
  await expect(page.locator('#leave')).toBeHidden();
  await page.locator('#profsoc').click();
  await page.locator('[data-sftab=people]').click();
  const follow = page.locator('#sfpeople button');
  await follow.click();
  await expect(follow).toHaveText('Отписаться');
  expect(follows).toEqual(['u2']);
  await page.locator('[data-sftab=feed]').click();
  await page.locator('#sfnew').click();
  await expect(page.locator('#sfaudience')).toHaveValue('me');
  // без тренировки — ни списка упражнений, ни весов
  await expect(page.locator('#sfitems input')).toHaveCount(0);
  await expect(page.locator('#sfweightsrow')).toBeHidden();
  await page.locator('#sfpost').click();
  await expect(page.locator('#sfposterr')).toHaveText('Напиши что-нибудь или добавь тренировку.');
  await expect(page.locator('#sfposterr')).toBeInViewport();
  await page.locator('#sfbody').fill('Первая');
  await page.locator('#sfv [data-close]').click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leaveClose').click();
  await expect(page.locator('#sfbody')).toHaveValue('Первая');
  await page.locator('#sfworkout').selectOption('0');
  await page.locator('#sfpost').click();
  await expect(page.locator('#sflist .sfcard')).toHaveCount(1);
  await expect(page.locator('#sflist')).toContainText('Только я');
  await expect(page.locator('#sflist .sfsets li').first()).toContainText(posts[0].items[0].ex);
  expect(posts[0].items.length).toBeGreaterThan(0);
  expect(posts[0].items.every(i => i.w === undefined)).toBe(true);
  page.once('dialog', d => d.accept());
  await page.locator('#sflist button').click();
  await expect(page.locator('#sfempty')).toBeVisible();
  await page.locator('#sfv [data-close]').click();
  await expect(page.locator('#sfv')).toBeHidden();
  await expect(page.locator('#leave')).toBeHidden();
});

test('бадди: анкета скрыта по умолчанию, подбор с причиной, заявка и ответ', async ({page, repo, errors}) => {
  await supabase(page);
  let saved = null;
  const requests = [{id: 'r0', from_user: 'u3', to_user: 'u1', from_nick: 'Kim', to_nick: 'Me', sport: 'run', when_text: '', hello: 'Hi', status: 'sent'}];
  await page.route('https://*.supabase.co/rest/v1/community_profiles**', r => r.fulfill({json: [{nick: 'Me', city: 'Testville', sports: ['run'], visible: false}]}));
  await page.route('https://*.supabase.co/rest/v1/buddy_cards**', r => {
    if (r.request().method() === 'POST') { saved = r.request().postDataJSON(); return r.fulfill({status: 201}); }
    if (/status=eq\.seek/.test(r.request().url())) return r.fulfill({json: [{user_id: 'u2', nick: 'Sam', status: 'seek', city: 'Testville', sports: ['run'], days: [4], time_from: 19, time_to: 20}]});
    return r.fulfill({json: saved ? [saved] : []});
  });
  await page.route('https://*.supabase.co/rest/v1/buddy_requests**', r => {
    const m = r.request().method(), body = m === 'GET' ? null : r.request().postDataJSON();
    if (m === 'GET') return r.fulfill({json: requests});
    if (m === 'POST') requests.push({id: 'r1', ...body, status: 'sent'}); else requests[0].status = body.status;
    return r.fulfill({status: m === 'POST' ? 201 : 204});
  });
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.reload();
  await page.evaluate(() => { location.hash = 'profile'; });
  await page.locator('#profbud').click();
  await expect(page.locator('#bdcity')).toHaveValue('Testville');
  await expect(page.locator('#bdstatus')).toHaveValue('hidden');
  await page.locator('#bdstatus').selectOption('seek');
  await page.locator('#bddays').getByText('Чт').click();
  await page.locator('#bdv [data-close]').click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leaveClose').click();
  await page.locator('#bdsave').click();
  await expect(page.locator('#bdsavemsg')).toHaveText('Анкета сохранена.');
  await expect(page.locator('#bdsavemsg')).toBeInViewport();
  expect(saved).toMatchObject({nick: 'Me', status: 'seek', days: [4], sports: ['run']});
  await page.locator('[data-bdtab=people]').click();
  await expect(page.locator('#bdpeople')).toContainText('Совпадает: Бег · Чт 19:00–20:00');
  await page.locator('#bdpeople').getByText('Предложить тренировку').click();
  // начатое предложение переживает смену вкладки и не теряется при закрытии
  await page.locator('#bdpeople textarea').fill('Привет');
  await page.locator('[data-bdtab=requests]').click();
  await page.locator('[data-bdtab=people]').click();
  await expect(page.locator('#bdpeople textarea')).toHaveValue('Привет');
  await page.locator('#bdv [data-close]').click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leaveClose').click();
  await page.locator('#bdpeople').getByText('Отправить').click();
  await expect(page.locator('#bdpeople')).toContainText('Ждёт ответа');
  await page.locator('[data-bdtab=requests]').click();
  await page.locator('#bdlist').getByText('Принять').click();
  await expect(page.locator('#bdlist')).toContainText('Вы бадди');
  await page.locator('#bdv [data-close]').click();
  await expect(page.locator('#bdv')).toBeHidden();
});

test('бадди: если анкета не загрузилась, сохранить пустую нельзя', async ({page, repo, errors}) => {
  await supabase(page);
  let down = false;
  await page.route('https://*.supabase.co/rest/v1/community_profiles**', r => r.fulfill({json: [{nick: 'Me'}]}));
  await page.route('https://*.supabase.co/rest/v1/buddy_cards**', r => (down ? r.fulfill({status: 503, json: {}}) : r.fulfill({json: []})));
  await withToken(page);
  await page.goto('/app/');
  await signIn(page);
  await expect(page.locator('#acgo')).toHaveText('Перенести дневник');
  await page.reload();
  await page.evaluate(() => { location.hash = 'profile'; });
  await expect(page.locator('#profbud')).toBeVisible();
  down = true;
  await page.locator('#profbud').click();
  await expect(page.locator('#bdmsg')).not.toBeEmpty();
  await expect(page.locator('#bdsave')).toBeHidden();
  down = false;
  await page.locator('[data-bdtab=card]').click();
  await expect(page.locator('#bdsave')).toBeVisible();
});
