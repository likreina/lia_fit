// Сохранение в GitHub при сбоях: локальные данные не теряются, повтор не создаёт дублей.
import {test, expect, withToken, DATA, addBtn} from './fixtures.js';
import {journalCivilWeek} from '../../assets/js/v2/journal-week-groups.js';

// Следующие n записей (PUT) отвечают ошибкой status; чтение работает как обычно
async function failPuts(page, status, n = Infinity) {
  const st = {left: n, hits: 0};
  await page.route('https://api.github.com/**', r => {
    if (r.request().method() !== 'PUT' || st.left <= 0) return r.fallback();
    st.left--; st.hits++;
    return r.fulfill({status, json: {message: 'mock ' + status}});
  });
  return st;
}

async function addWorkout(page, date) {
  await addBtn(page).click();
  await page.locator('#fd').fill(date);
  const row = page.locator('#rows .row').first();
  await row.locator('select.exs').selectOption('__new');
  await row.locator('.exn').fill('Упражнение для сбоя');
  await row.locator('.fw').fill('20');
  await row.locator('.fs').fill('3');
  await row.locator('.fr').fill('8');
  await page.locator('#form button[type=submit]').click();
  await expect(page).toHaveURL(/#journal$/);
}

// The pending sync chip is in flow above the Journal. Assert the injected
// sync outcome before opening the row, so the chip cannot move the tap target
// between Playwright's hit test and the WebKit click.
async function openWorkout(page, date) {
  const localDate = new Intl.DateTimeFormat('ru-RU', {day: 'numeric', month: 'long', timeZone: 'UTC'}).format(new Date(date));
  const entry = page.locator(`#wk [data-week-start="${journalCivilWeek(date).start}"] [data-card]`, {
    has: page.locator('.journal-meta', {hasText: new RegExp(`^${localDate} ${date.slice(0, 4)}(?: ·|$)`)}),
  });
  await expect(entry).toHaveCount(1);
  await entry.click();
  await expect(entry).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#workoutDetailBody')).toBeVisible();
  await expect(page.locator('#workoutDetailBody .journal-sets li')).toContainText('Упражнение для сбоя');
}

const pending = page => page.evaluate(() => JSON.parse(localStorage.getItem('lia_pend') || '[]').length);
const count = (repo, date) => repo.data.workouts.filter(w => w.date === date).length;

for (const [status, text] of [[500, 'GitHub не отвечает'], [429, 'GitHub не отвечает'], [401, 'Ключ доступа не подошёл'], [403, 'Ключ доступа не подошёл']]) {
  test(`ошибка ${status} при записи: тренировка остаётся на устройстве, после повтора — одна запись`, async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const st = await failPuts(page, status);
    await addWorkout(page, '2030-02-01');
    await expect(page.locator('#st')).toContainText(text);
    expect(st.hits).toBeGreaterThan(0);
    expect(await pending(page)).toBeGreaterThan(0);
    expect(count(repo, '2030-02-01')).toBe(0);
    await openWorkout(page, '2030-02-01');
    // после перезагрузки запись не пропала
    const openedWorkout = page.url();
    await page.reload();
    await expect(page).toHaveURL(openedWorkout);
    await expect(page.locator('#workoutDetailBody')).toBeVisible();
    await expect(page.locator('#workoutDetailBody .journal-sets li')).toContainText('Упражнение для сбоя');
    // сбой прошёл — сеть «вернулась»
    st.left = 0;
    await page.evaluate(() => dispatchEvent(new Event('online')));
    await expect.poll(() => count(repo, '2030-02-01')).toBe(1);
    await expect(page.locator('#st')).toContainText('Сохранено');
    expect(await pending(page)).toBe(0);
    expect(repo.data.workouts).toHaveLength(DATA.workouts.length + 1);
  });
}

test('конфликт 409: дневник скачивается заново, запись одна', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const st = await failPuts(page, 409, 1);
  await addWorkout(page, '2030-02-02');
  await expect.poll(() => count(repo, '2030-02-02')).toBe(1);
  expect(st.hits).toBe(1);
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(repo.data.workouts).toHaveLength(DATA.workouts.length + 1);
  await openWorkout(page, '2030-02-02');
});

test('нет доступа к lia_fit-data: старое публичное место не читается, данные на устройстве', async ({page, repo, errors}) => {
  const urls = [];
  page.on('request', q => { if (q.url().startsWith('https://api.github.com/')) urls.push(q.url()); });
  await withToken(page);
  repo.status = 404;
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('lia_fit-data');
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.every(u => u.includes('/repos/likreina/lia_fit-data/'))).toBe(true);
});

test('без сети: запись ждёт, при появлении сети уходит один раз', async ({page, context, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const before = repo.puts.length;
  // подменённые запросы Playwright отдаёт и без сети — обрываем их сами, пока сети «нет»
  let offline = true;
  await page.route('https://api.github.com/**', r => offline ? r.abort('internetdisconnected') : r.fallback());
  await context.setOffline(true);
  await addWorkout(page, '2030-02-03');
  await expect(page.locator('#st')).toContainText('Нет интернета');
  expect(repo.puts.length).toBe(before);
  await openWorkout(page, '2030-02-03');
  offline = false;
  await context.setOffline(false);
  await expect.poll(() => count(repo, '2030-02-03')).toBe(1);
  expect(repo.data.workouts).toHaveLength(DATA.workouts.length + 1);
});

test('R-13: два устройства, очередь, конфликт версий и повторная авторизация', async ({page, repo, browser, errors}) => {
  const other = await browser.newContext({serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'ru-RU'});
  try {
    const b = await other.newPage();
    let conflicts = 0, expired = false;
    const mock = async route => {
      const req = route.request();
      if (expired && req.headers().authorization !== 'Bearer renewed-test') return route.fulfill({status: 401, json: {}});
      if (req.method() === 'GET') return route.fulfill({json: {sha: repo.sha, content: Buffer.from(JSON.stringify(repo.data)).toString('base64')}});
      const body = req.postDataJSON();
      if (body.sha !== repo.sha) { conflicts++; return route.fulfill({status: 409, json: {}}); }
      repo.data = JSON.parse(Buffer.from(body.content, 'base64').toString());
      repo.sha += 'x';
      await route.fulfill({json: {content: {sha: repo.sha}}});
    };
    await b.addInitScript(() => localStorage.setItem('lia_onb', 'later'));
    for (const p of [page, b]) {
      await p.route('https://api.github.com/**', mock);
      await withToken(p);
      await p.goto('/app/');
      await expect(p.locator('#st')).toContainText('Сохранено');
    }
    // Обе вкладки получили одну версию. Вторая пишет до получения изменений первой.
    await addWorkout(page, '2030-03-01');
    await expect.poll(() => count(repo, '2030-03-01')).toBe(1);
    await expect(page.locator('#st')).toHaveAttribute('data-sync', 'synced');
    await openWorkout(page, '2030-03-01');
    await page.goBack();
    await expect(page).toHaveURL(/#journal$/);
    await expect(page.locator('#workoutCard')).toBeHidden();
    await addWorkout(b, '2030-03-02');
    await expect.poll(() => count(repo, '2030-03-02')).toBe(1);
    expect(conflicts).toBeGreaterThan(0);
    await expect(b.locator('#st')).toHaveAttribute('data-sync', 'synced');
    await openWorkout(b, '2030-03-02');
    expired = true;
    await addWorkout(page, '2030-03-03');
    await expect(page.locator('#st')).toContainText('Ключ доступа не подошёл');
    expect(await pending(page)).toBeGreaterThan(0);
    await openWorkout(page, '2030-03-03');
    await expect(page.locator('#st')).toBeVisible();
    await page.locator('#st').click();
    await page.locator('#tk').fill('renewed-test');
    await expect(page.locator('#sv')).toBeVisible();
    await page.locator('#sform button[type=submit]').click();
    await expect(page.locator('#sv')).toBeHidden();
    await expect(page.locator('#st')).toContainText('Сохранено');
    expect(await pending(page)).toBe(0);
    expired = false;
    await b.reload();
    await expect(b.locator('#st')).toContainText('Сохранено');
    const dates = ['2030-03-01', '2030-03-02', '2030-03-03'];
    expect(dates.map(date => count(repo, date))).toEqual([1, 1, 1]);
    // Check each device's cached diary in a single browser round trip.
    await Promise.all([page, b].map(p => expect.poll(() => p.evaluate(expectedDates => {
      const workouts = JSON.parse(localStorage.lia_fit_v1);
      return expectedDates.map(date => workouts.filter(w => w.date === date).length);
    }, dates)).toEqual([1, 1, 1])));
  } finally { await other.close(); }
});
