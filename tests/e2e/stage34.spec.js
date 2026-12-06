import {test, expect, withToken, DATA} from './fixtures.js';
const lastDate = DATA.workouts.map(w => w.date).sort().pop();
// день после последней тренировки в дневнике — сегодня ещё не тренировалась
const dayAfter = new Date(new Date(lastDate + 'T10:00:00').getTime() + 864e5);
// выдуманная программа тренера на тренировках тестового дневника: 2 недели × 2 дня,
// сделано 3 из 4, в одной тренировке разведения на ягодицы заменены на рычажный тренажёр
const I = (src, ex, plan, alt) => ({src, ex, plan: plan.split(' ').map(x => { const [a, b] = x.split('*').map(Number); return {s: a, r: b, raw: `${a}×${b}`}; }), ...(alt ? {alt} : {})});
const testProgram = status => ({
  id: 'pg-test', name: 'Программа тренера', src: 'pdf', start: '2026-11-23', weeks: 2, status, created: '2026-11-22',
  days: [
    {name: 'День 1', items: [I('Присед', 'Присед в Смите глубокий', '3*12'), I('Тяга верхнего блока', 'Верхний блок, обратный хват', '3*12'),
      I('Махи в стороны', 'Боковые отведения', '3*12'), I('Разведения', 'Разведения на ягодицы, тренажёр', '3*15', ['Разведения на ягодицы, рычажный тренажёр'])]},
    {name: 'День 2', items: [I('Румынская тяга', 'Румынская с гантелями', '3*12'), I('Жим под углом', 'Жим гантелей 45°', '3*8'),
      I('Ягодичный мост', 'Ягодичный мост (тренажёр)', '3*8')]},
  ],
  done: [{w: 1, d: 0, wid: 'w-2026-11-24', date: '2026-11-24'}, {w: 1, d: 1, wid: 'w-2026-11-29', date: '2026-11-29'},
    {w: 2, d: 0, wid: 'w-2026-11-30', date: '2026-11-30'}],
  ...(status === 'done' ? {finished: '2026-11-30'} : {}),
});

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

  test('завершённая программа: итоги с заменами — в программе и в журнале', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, programs: [testProgram('done')]};
    await withToken(page);
    await page.clock.setFixedTime(dayAfter);
    await page.goto('/app/#program');
    await expect(page.locator('.pgres', {hasText: 'Итоги программы'})).toContainText('3 из 4');
    await expect(page.locator('.pgres', {hasText: 'Итоги программы'})).toContainText('замены:');
    await page.goto('/app/#journal');
    await expect(page.locator('#jres .jres')).toHaveCount(1);
    await expect(page.locator('#jres')).toContainText('Программа тренера');
  });

  test('цикл: день и рекомендации к тренировкам — только у женщин', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-12-04'}]})));
    await page.goto('/app/');
    await expect(page.locator('#ovtoday .cyline')).toContainText('День 2 цикла');
    await expect(page.locator('#ovtoday .cyline')).toContainText('Лёгкий режим');
    await page.goto('/app/#cycle');
    await expect(page.locator('.cytrain')).toContainText('Не поднимай максимальные веса');
  });

  test('у мужчин нет подраздела «Цикл»', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, sex: 'm'};
    await page.goto('/app/#body');
    await expect(page.locator('#subw')).toContainText('Вес и замеры');
    await expect(page.locator('#subw a[href="#cycle"]')).toHaveCount(0);
  });
});

test('личные данные: зашифрованы в data.json и появляются на втором устройстве с тем же ключом', async ({page, repo, browser, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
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

test('шаги: запись за день, цель и плитка на главной', async ({page, repo, errors}) => {
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await page.goto('/app/#steps');
  await page.locator('#s_n').fill('7500');
  await page.locator('[data-sadd="1000"]').click();
  await page.locator('#sform2 button[type=submit]').click();
  await expect.poll(() => repo.data.profile.steps?.['2026-12-05']).toBe(8500);
  await expect(page.locator('#s_today')).toContainText('Цель на сегодня выполнена');
  await page.locator('[data-sgoal="10000"]').click();
  await expect.poll(() => repo.data.profile.stepGoal).toBe(10000);
  await page.goto('/app/');
  await expect(page.locator('#bento .kpi[aria-label="Шаги"]')).toContainText('8');
});

test('другие тренировки: запись со справочником, правка и удаление', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#other');
  await expect(page.locator('#a_ref .aref').first()).toBeVisible();
  await page.locator('#a_ref [data-aref="swim"]').click();
  await expect(page.locator('#a_type')).toHaveValue('swim');
  await page.locator('#a_min').fill('40');
  await page.locator('#a_km').fill('1,5');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts?.length).toBe(1);
  expect(repo.data.profile.acts[0]).toMatchObject({type: 'swim', min: 40, km: 1.5});
  await expect(page.locator('#a_list')).toContainText('Плавание');
  await page.locator('#a_list [data-aed]').click();
  await page.locator('#a_min').fill('50');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts[0].min).toBe(50);
  await page.locator('#a_list [data-adel]').click();
  await expect.poll(() => repo.data.profile.acts.length).toBe(0);
});

test('программа: название и тренер меняются, план на сегодня скрыт после тренировки', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.clock.setFixedTime(new Date(lastDate + 'T20:00:00'));
  await page.goto('/app/#program');
  await page.locator('[data-pname="pg-test"]').click();
  await page.locator('#pn_name').fill('Осень с тренером');
  await page.locator('#pn_coach').fill('Анна');
  await page.locator('#pnform button[type=submit]').click();
  await expect.poll(() => repo.data.profile.programs.find(p => p.id === 'pg-test')).toMatchObject({name: 'Осень с тренером', coach: 'Анна'});
  await expect(page.locator('.pgres .pgcoach').first()).toContainText('Тренер: Анна');
  // в этот день тренировка уже есть — «на сегодня» её не предлагаем
  await page.goto('/app/');
  await expect(page.locator('#ovtoday .ovplan')).toContainText('Сегодняшняя тренировка сделана');
  await expect(page.locator('#ovtoday [data-pgstart]')).toHaveCount(0);
});

test('поиск зала по стране и городу (OpenStreetMap)', async ({page, repo, errors}) => {
  await withToken(page);
  await page.route('https://nominatim.openstreetmap.org/**', r => r.fulfill({json: [{display_name: 'Казань, Татарстан, Россия', boundingbox: ['55.6', '55.9', '48.8', '49.3']}]}));
  await page.route('https://overpass-api.de/**', r => r.fulfill({json: {elements: [{tags: {name: 'Фитнес Лайт', 'addr:street': 'улица Баумана', 'addr:housenumber': '1'}}, {tags: {name: 'Атлет'}}]}}));
  await page.goto('/app/');
  await page.locator('#add').click();
  await page.locator('#fgp [data-pg=""]').click();
  await page.locator('#fgf summary').click();
  await page.locator('#gf_cc').selectOption('ru');
  await page.locator('#gf_city').fill('Казань');
  await page.locator('#gf_go').click();
  await expect(page.locator('#gf_msg')).toContainText('найдено 2');
  // с адресом — в списке, без адреса — в свёрнутой группе внизу
  await expect(page.locator('#gf_list > .gfitem')).toHaveCount(1);
  await expect(page.locator('.gfnoaddr summary')).toHaveText('Без адреса (1)');
  await page.locator('[data-gfp="Фитнес Лайт"]').click();
  await expect(page.locator('#fg')).toHaveValue('Фитнес Лайт');
  await page.locator('#gf_flt').fill('баум');
  await expect(page.locator('#gf_list .gfitem')).toHaveCount(1);
});

test('поиск зала: подсказки городов по мере ввода', async ({page, repo, errors}) => {
  await withToken(page);
  await page.route('https://nominatim.openstreetmap.org/**', r => r.fulfill({json: [
    {name: 'Минск', display_name: 'Минск, Беларусь', address: {state: 'Минск'}, boundingbox: ['53.8', '54.0', '27.4', '27.7']},
    {name: 'Минск', display_name: 'Минск, Гомельская область', address: {state: 'Гомельская область'}, boundingbox: ['52.1', '52.2', '30.1', '30.2']}]}));
  await page.route('https://overpass-api.de/**', r => r.fulfill({json: {elements: [{tags: {name: 'Адреналин', 'addr:street': 'улица Алешко', 'addr:housenumber': '1'}}, {tags: {name: 'Адреналин', 'addr:street': 'проспект Победителей', 'addr:housenumber': '9'}}]}}));
  await page.goto('/app/');
  await page.locator('#add').click();
  await page.locator('#fgp [data-pg=""]').click();
  await page.locator('#fgf summary').click();
  await page.locator('#gf_cc').selectOption('by');
  await page.locator('#gf_city').fill('мин');
  await expect(page.locator('#gf_sug li')).toHaveCount(2);
  await page.locator('#gf_sug li').first().click();
  await expect(page.locator('#gf_city')).toHaveValue('Минск');
  await expect(page.locator('#gf_msg')).toContainText('найдено 2');
  // у сети с несколькими адресами в название зала добавляется адрес
  await page.locator('#gf_list .gfitem').first().click();
  await expect(page.locator('#fg')).toHaveValue(/^Адреналин \(/);
});

test('программа: план и факт по каждой сделанной тренировке', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.goto('/app/#program');
  const pf = page.locator('details.pgfact');
  await expect(pf.locator('summary')).toContainText(/по плану \d+ из \d+ упражнений/);
  await pf.locator('summary').click();
  await expect(pf.locator('.pfs')).toHaveCount(3);
  await expect(pf.locator('.pft tbody tr').first()).toBeVisible();
});

test('программа → активная тренировка: план и прошлый раз напротив подходов, типы подходов, отметка в программе', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.clock.setFixedTime(dayAfter);
  await page.goto('/app/#program');
  await page.locator('[data-pgo]').first().click();
  // сразу активная тренировка, без промежуточной формы
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#ov')).toBeHidden();
  await expect(page.locator('#lv_h')).toContainText('Неделя 2');
  const ex = page.locator('#lv_list .lvx').first();
  await expect(ex.locator('.lvs thead th')).toHaveText(['Подход', 'Прошлый', 'План', 'Кг', 'Повт.', 'Сделано']);
  await expect(ex.locator('.lvplan')).toContainText('План тренера');
  await expect(ex.locator('tbody tr').first().locator('.lvp').first()).toHaveText(/\d+×\d+|—/);
  // первый подход — разминочный
  await ex.locator('[data-st="0"]').click();
  await expect(ex.locator('[data-st="0"]')).toHaveText('Р');
  await expect(ex.locator('[data-st="1"]')).toHaveText('1');
  await ex.locator('[data-ok="0"]').click();
  await ex.locator('[data-ok="1"]').click();
  // техника открывается поверх, подходы на месте
  const tech = ex.locator('[data-tech]');
  if (await tech.count()) {
    await tech.click();
    await expect(page.locator('#tqv')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#tqv')).toBeHidden();
    await expect(ex.locator('[data-ok="1"]')).toHaveAttribute('aria-pressed', 'true');
  }
  // новая тренировка во время текущей — выбор, а не удаление
  await page.locator('#lv_min').click();
  await page.goto('/app/#journal');
  await page.locator('#jlive').click();
  await expect(page.locator('#lv')).toBeVisible();
  await page.locator('#lv_done').click();
  await expect(page.locator('#lv')).toBeHidden();
  await expect.poll(() => repo.data.workouts.find(x => x.date === dayAfter.toISOString().slice(0, 10))).toBeTruthy();
  const saved = repo.data.workouts.find(x => x.date === dayAfter.toISOString().slice(0, 10));
  expect(saved.items[0].wu).toBe(true);
  expect(saved.items[1].wu).toBeUndefined();
  await expect.poll(() => repo.data.profile.programs[0].done.length).toBe(4);
});

test('активная тренировка: вторая тренировка откладывает первую в черновики', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.clock.setFixedTime(dayAfter);
  await page.goto('/app/#journal');
  await page.locator('#jlive').click();
  await page.locator('#lv_q').fill('Ягодичный мост');
  await page.locator('#lv_q').press('Enter');
  await page.locator('#lv_min').click();
  await page.goto('/app/#program');
  await page.locator('[data-pgo]').first().click();
  await expect(page.locator('#lvbusy')).toBeVisible();
  await page.locator('[data-lvb="draft"]').click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_h')).toContainText('Неделя 2');
  await page.locator('#lv_min').click();
  await page.goto('/app/');
  await expect(page.locator('.tdraft li')).toHaveCount(1);
  await page.locator('[data-drs="0"]').click();
  await expect(page.locator('#lv_list h3').first()).toHaveText('Ягодичный мост');
  // текущая (по программе) ушла в черновики вместо удаления
  await page.locator('#lv_min').click();
  await expect(page.locator('.tdraft li')).toContainText('Неделя 2');
});
