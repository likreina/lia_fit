// SEO-07 (docs/seo/MIGRATION.md): на время переезда дневник работает на двух адресах (источниках) и пишет
// в один data.json. Здесь два настоящих источника — http://localhost и http://127.0.0.1 на одном порту:
// у каждого свой localStorage, как у likreina.github.io и strebivo.com. GitHub имитируется с проверкой sha.
import {test, expect, addBtn, DATA} from './fixtures.js';

async function addWorkout(page, date, name) {
  await addBtn(page).click();
  await page.locator('#fd').fill(date);
  const row = page.locator('#rows .row').first();
  await row.locator('select.exs').selectOption('__new');
  await row.locator('.exn').fill(name);
  await row.locator('.fw').fill('20');
  await row.locator('.fs').fill('3');
  await row.locator('.fr').fill('8');
  await page.locator('#form button[type=submit]').click();
  // The compact row shows date and count; verify the saved exercise in the workout detail.
  const entry=page.locator(`#wk article[data-id^="w-${date}-"]`);
  await expect(entry).toHaveCount(1);
  await entry.locator('[data-card]').click();
  const details=page.locator('#workoutDetailBody .journal-sets li').filter({hasText:name});
  await expect(details).toHaveCount(1);
  await expect(details).toBeVisible();
  await page.goBack();
  await expect(page.locator('#workoutCard')).toBeHidden();
}

test('два адреса пишут в один data.json: конфликт версий и очередь без сети не теряют записей', async ({page, browser, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'логика синхронизации, не вёрстка');
  const repo = {data: {...structuredClone(DATA), profile: {wgoal: 3, pseed: 2}, food: [], water: {}}, sha: 's1', conflicts: 0};
  const mock = async route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({json: {sha: repo.sha, content: Buffer.from(JSON.stringify(repo.data)).toString('base64')}});
    const body = req.postDataJSON();
    if (body.sha !== repo.sha) { repo.conflicts++; return route.fulfill({status: 409, json: {}}); }
    repo.data = JSON.parse(Buffer.from(body.content, 'base64').toString());
    repo.sha += 'x';
    return route.fulfill({json: {content: {sha: repo.sha}}});
  };
  const base = new URL(info.project.use.baseURL);
  const otherOrigin = `http://127.0.0.1:${base.port}`;
  const ctxB = await browser.newContext({serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'ru-RU'});
  try {
    const b = await ctxB.newPage();
    for (const p of [page, b]) {
      await p.route('https://api.github.com/**', mock);
      await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      await p.addInitScript(() => { localStorage.setItem('lia_tok', 'test-token'); localStorage.setItem('lia_onb', 'later'); });
    }
    await page.goto('/app/');
    await b.goto(otherOrigin + '/app/');
    expect(await page.evaluate(() => location.origin)).not.toBe(await b.evaluate(() => location.origin));
    for (const p of [page, b]) await expect(p.locator('#st')).toContainText('Сохранено');
    const n0 = repo.data.workouts.length;
    const has = d => repo.data.workouts.filter(w => w.date === d).length;

    // 1. Оба адреса загрузили одну версию; второй пишет поверх устаревшей — GitHub отвечает 409, запись не теряется
    await addWorkout(page, '2030-04-01', 'Старый адрес');
    await expect.poll(() => has('2030-04-01')).toBe(1);
    await addWorkout(b, '2030-04-02', 'Новый адрес');
    await expect.poll(() => has('2030-04-02')).toBe(1);
    expect(repo.conflicts).toBeGreaterThan(0);
    expect(has('2030-04-01')).toBe(1);

    // 2. Новый адрес без сети копит очередь, старый тем временем пишет; после сети — обе записи по одной
    await ctxB.setOffline(true);
    await addWorkout(b, '2030-04-03', 'Без сети');
    await addWorkout(page, '2030-04-04', 'Старый снова');
    await expect.poll(() => has('2030-04-04')).toBe(1);
    await ctxB.setOffline(false);
    await b.evaluate(() => dispatchEvent(new Event('online')));
    await expect.poll(() => has('2030-04-03')).toBe(1);

    expect(repo.data.workouts.length).toBe(n0 + 4);
    for (const d of ['2030-04-01', '2030-04-02', '2030-04-03', '2030-04-04']) expect(has(d), d).toBe(1);
    // каждый адрес после перезагрузки видит все четыре записи, без дублей
    for (const p of [page, b]) {
      await p.reload();
      await expect(p.locator('#st')).toContainText('Сохранено');
      const local = await p.evaluate(() => JSON.parse(localStorage.lia_fit_v1).map(w => w.date));
      for (const d of ['2030-04-01', '2030-04-02', '2030-04-03', '2030-04-04']) expect(local.filter(x => x === d), d).toHaveLength(1);
    }
    expect(await b.evaluate(() => JSON.parse(localStorage.getItem('lia_pend') || '[]').length)).toBe(0);
  } finally { await ctxB.close(); }
});
