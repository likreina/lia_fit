import {test, expect, withToken} from './fixtures.js';

test.describe('профиль, сводка, программы', () => {
  test('профиль без входа: данные анкеты, цель на неделю, правка анкеты', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#profile');
    await expect(page.locator('#tab-profile')).toBeVisible();
    await expect(page.locator('#pf_edit')).toHaveText('Заполнить анкету');
    await page.locator('[data-pfwg="4"]').click();
    await expect(page.locator('[data-pfwg="4"]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => repo.data.profile.wgoal).toBe(4);
    await page.locator('#pf_edit').click();
    await expect(page.locator('#onbv')).toBeVisible();
  });

  test('сводка за выбранный период в журнале и PDF; на главной сводки нет', async ({page, repo, errors}) => {
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => { window.open = () => null; window.print = () => {}; HTMLIFrameElement.prototype.print = () => {}; });
    await page.goto('/app/');
    await expect(page.locator('#ovtoday')).toBeVisible();
    await expect(page.locator('#ovsum')).toHaveCount(0);
    await page.goto('/app/#journal');
    await page.locator('#jf').fill('2026-10-01');
    await page.locator('#jt').fill('2026-10-31');
    await page.locator('#jsum').click();
    await expect(page.locator('#jsumout h3')).toContainText('01.10');
    await expect(page.locator('#jsumout .jresk')).toContainText('Тренировок');
    await page.locator('#jsumout [data-jsumpdf]').click();
    await page.locator('#jsumout [data-jsumx]').click();
    await expect(page.locator('#jsumout')).toBeEmpty();
  });

  test('две программы из дневника появляются сами, с итогами и заменами', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3};
    await withToken(page);
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.goto('/app/#program');
    await expect.poll(() => (repo.data.profile.programs || []).map(p => p.id).sort().join()).toBe('pg-gym4,pg-plan8');
    const A = repo.data.profile.programs.find(p => p.id === 'pg-gym4');
    expect(A.status).toBe('done');
    expect(A.done.filter(s => !s.skip).length).toBe(31);
    await expect(page.locator('.pgres', {hasText: 'Итоги программы «Тренировка в зале'})).toContainText('31 из 32');
    await expect(page.locator('.pgres', {hasText: 'Итоги программы «Тренировка в зале'})).toContainText('замены:');
    // итоги — и в журнале, а на главной первым идёт план на сегодня со всеми упражнениями
    await page.goto('/app/#journal');
    await expect(page.locator('#jres .jres')).toHaveCount(1);
    await expect(page.locator('#jres')).toContainText('Тренировка в зале 1–4');
    await page.goto('/app/');
    await expect(page.locator('#ovtoday .ovplan .ovpt')).toContainText('Сегодня по плану');
    await expect(page.locator('#ovtoday')).not.toContainText('и ещё');
  });

  test('цикл: день и рекомендации к тренировкам — только у женщин', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 1, sex: 'f'};
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-12-04'}]})));
    await page.goto('/app/');
    await expect(page.locator('#ovtoday .cyline')).toContainText('День 2 цикла');
    await expect(page.locator('#ovtoday .cyline')).toContainText('Лёгкий режим');
    await page.goto('/app/#cycle');
    await expect(page.locator('.cytrain')).toContainText('Не поднимай максимальные веса');
  });

  test('у мужчин нет подраздела «Цикл»', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 1, sex: 'm'};
    await page.goto('/app/#body');
    await expect(page.locator('#subw')).toContainText('Вес и замеры');
    await expect(page.locator('#subw a[href="#cycle"]')).toHaveCount(0);
  });
});

test('личные данные: зашифрованы в data.json и появляются на втором устройстве с тем же ключом', async ({page, repo, browser, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 1, sex: 'f'};
  await withToken(page, 'tok-123');
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-11-19'}]}));
    localStorage.setItem('lia_name', 'Тестовая');
  });
  await page.goto('/app/');
  await expect.poll(() => repo.data.profile.vault?.c || '').not.toBe('');
  const raw = JSON.stringify(repo.data);
  expect(raw).not.toContain('2026-11-19');
  expect(raw).not.toContain('Тестовая');
  // второе устройство: пустой браузер, тот же ключ
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await p2.route('https://fonts.googleapis.com/**', r => r.abort());
  await p2.route('https://fonts.gstatic.com/**', r => r.abort());
  await p2.route('https://api.github.com/**', r => r.request().method() === 'GET'
    ? r.fulfill({json: {content: Buffer.from(JSON.stringify(repo.data)).toString('base64'), sha: repo.sha}})
    : r.fulfill({status: 200, json: {content: {sha: 'x'}}}));
  await p2.addInitScript(() => { localStorage.setItem('lia_tok', 'tok-123'); localStorage.setItem('lia_onb', 'later'); });
  await p2.goto('/app/');
  await expect.poll(() => p2.evaluate(() => localStorage.getItem('lia_cycle') || '')).toContain('2026-11-19');
  await expect(p2.locator('#sub')).toContainText('Тестовая');
  await ctx2.close();
});
