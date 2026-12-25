import {test, expect, withToken, DATA, addBtn, openProfile, openProfileSwitcher, startJournalWorkout, workoutAction} from './fixtures.js';
import {chooseWorkoutExercise,showWorkoutTable,openWorkoutExerciseMenu,confirmLiveWorkout} from './v2/ux04-test-tools.js';
import {wellnessDays} from '../fixtures/wellness.js';
const lastDate = DATA.workouts.map(w => w.date).sort().pop();
// день после последней тренировки в дневнике — сегодня ещё не тренировалась
const dayAfter = new Date(new Date(lastDate + 'T10:00:00').getTime() + 864e5);
// выдуманная программа тренера на тренировках тестового дневника: 2 недели × 2 дня,
// сделано 3 из 4, в одной тренировке разведения на ягодицы — на рычажном тренажёре (это смена варианта, не замена)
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
    await page.locator('.jfilt summary').click();
    await page.locator('#jpick [data-jpm="custom"]').click();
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
    await expect(page.locator('.pgres', {hasText: 'Итоги программы'})).toContainText('3 / 4');
    await expect(page.locator('.pgres', {hasText: 'Итоги программы'})).toContainText('Разведения на ягодицы, тренажёрПо программе · 2 варианта');
    await page.goto('/app/#journal');
    await expect(page.locator('#jres .pgres, #jres .gprog, #jres details, #jres section').first()).toBeVisible();
    await expect(page.locator('#jres')).toContainText('Программа тренера');
  });

  test('цикл: день и рекомендации к тренировкам — только у женщин', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-12-04'}]})));
    await page.goto('/app/');
    await expect(page.locator('.today-cycle-note .cyline')).toContainText('День 2 цикла');
    await expect(page.locator('.today-cycle-note .cyline')).toContainText('Лёгкий режим');
    await page.goto('/app/#cycle');
    await expect(page.locator('.cytrain')).toContainText('Не поднимай максимальные веса');
  });

  test('цикл: самочувствие с «Сегодня», отметка «Сохранено», в «Прогрессе» цикла нет, «Скрыть»', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
    repo.data.workouts = [{date: '2026-12-01', items: [{ex: 'Жим лёжа', sets: [{w: 40, r: 8}, {w: 40, r: 8}]}]}];
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => { if (!localStorage.getItem('lia_cycle')) localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-11-20'}]})); });
    await page.goto('/app/');
    const ln = page.locator('.today-cycle-note .cyline');
    // самочувствие — отдельная карточка на «Сегодня», отметка сохраняется и переживает перезагрузку
    await page.locator('.wmood [data-wmood="1"]').click();
    await expect(page.locator('[data-today-mood]')).toHaveText('плохо');
    await page.reload();
    await expect(page.locator('[data-today-mood]')).toHaveText('плохо');
    await expect(ln).toContainText('Самочувствие: плохо');
    await expect(ln).toContainText('лёгкая тренировка или отдых');
    await page.goto('/app/#cycle');
    await page.locator('[data-cymood="3"]').first().click();
    await expect(page.locator('#cy_saved')).toContainText('Сохранено');
    await page.goto('/app/#growth');
    // блок цикла в «Прогрессе» убран по просьбе: там он не нужен
    await expect(page.locator('.gcyc')).toHaveCount(0);
    await page.goto('/app/');
    await page.locator('.today-cycle-note summary').click();
    await page.locator('.today-cycle-note [data-cyhide]').click();
    await expect(page.locator('.today-cycle-note .cyline')).toHaveCount(0);
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect(page.locator('.today-cycle-note .cyline')).toHaveCount(1);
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
  await page.addInitScript(days => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-11-19'}]}));
    localStorage.setItem('lia_well', JSON.stringify({v: 1, days}));
    localStorage.setItem('lia_name', 'Тестовая');
  }, wellnessDays);
  await page.goto('/app/');
  await expect.poll(() => repo.data.profile.vault?.c || '').not.toBe('');
  const raw = JSON.stringify(repo.data);
  expect(raw).not.toContain('Тест самочувствия');
  expect(raw).not.toContain('lia_well');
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
  await expect.poll(() => p2.evaluate(() => JSON.parse(localStorage.lia_well || '{}').days)).toEqual(wellnessDays);
  await openProfile(p2);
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
  await page.locator('#bento .today-quick a[href="#steps"]').click();
  await expect(page.locator('#s_today')).toContainText('8 500');
});

test('другие тренировки: запись со справочником, правка и удаление', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#library');
  await page.locator('[data-lsp=sp]').click();
  await expect(page.locator('#a_ref .aref').first()).toBeVisible();
  await page.locator('#a_ref [data-aref="swim"]').click();
  await expect(page.locator('#a_type')).toHaveValue('swim');
  await page.locator('#a_min').fill('40');
  await page.locator('#a_blk .a_sm, .aseg .a_sm').first().fill('1500');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts?.length).toBe(1);
  expect(repo.data.profile.acts[0]).toMatchObject({type: 'swim', min: 40});
  expect(JSON.stringify(repo.data.profile.acts[0])).toContain('1500');
  await expect(page.locator('#a_list')).toContainText('Плавание');
  await page.goto('/app/#journal');
  await page.locator('#wk [data-aid] [data-card]').click();
  await (await workoutAction(page,'[data-aed]')).click();
  await page.locator('#a_min').fill('50');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts[0].min).toBe(50);
  await page.goto('/app/#journal');
  await page.locator('#wk [data-aid] [data-card]').click();
  const remove=await workoutAction(page,'[data-adel]');
  if(await remove.getAttribute('role')==='menuitem'){
    const puts=repo.puts.length;
    page.once('dialog',d=>d.dismiss());
    await remove.click();
    await expect(page.locator('#routeMenu')).toBeHidden();
    expect(repo.data.profile.acts).toHaveLength(1);
    expect(repo.puts).toHaveLength(puts);
    await workoutAction(page,'[data-adel]');
    page.once('dialog',d=>d.accept());
  }
  await remove.click();
  await expect.poll(() => repo.data.profile.acts.length).toBe(0);
});

test('программа: название и тренер меняются, план на сегодня скрыт после тренировки', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.clock.setFixedTime(new Date(lastDate + 'T20:00:00+03:00'));
  await page.goto('/app/#program');
  await page.locator('.pgmenu > summary').click();
  await page.locator('[data-pname="pg-test"]').click();
  await page.locator('#pn_name').fill('Осень с тренером');
  await page.locator('#pn_coach').fill('Анна');
  await page.locator('#pnform button[type=submit]').click();
  await expect.poll(() => repo.data.profile.programs.find(p => p.id === 'pg-test')).toMatchObject({name: 'Осень с тренером', coach: 'Анна'});
  await expect(page.locator('.pghead .pgcoach')).toContainText('Тренер: Анна');
  // в этот день тренировка уже есть — «на сегодня» её не предлагаем
  await page.goto('/app/');
  const recorded=repo.data.workouts.find(w=>w.date===lastDate);
  expect(recorded).toBeTruthy();
  await expect(page.locator('#ovtoday .today-done')).toContainText('Сегодня тренировка записана');
  await expect(page.locator('#ovtoday .today-done a').first()).toHaveAttribute('href','#journal?workout='+encodeURIComponent(recorded.id));
  // Макет: под записанной тренировкой показан уже следующий день программы.
  await expect(page.locator('#ovtoday [data-pgstart]')).toHaveCount(1);
});

test('поиск зала по стране и городу (OpenStreetMap)', async ({page, repo, errors}) => {
  await withToken(page);
  await page.route('https://nominatim.openstreetmap.org/**', r => r.fulfill({json: [{display_name: 'Казань, Татарстан, Россия', boundingbox: ['55.6', '55.9', '48.8', '49.3']}]}));
  await page.route('https://overpass-api.de/**', r => r.fulfill({json: {elements: [{tags: {name: 'Фитнес Лайт', 'addr:street': 'улица Баумана', 'addr:housenumber': '1'}}, {tags: {name: 'Атлет'}}]}}));
  await page.goto('/app/');
  await addBtn(page).click();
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
  await addBtn(page).click();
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
  await page.locator('[data-pgtab=res]').click();
  const pf = page.locator('.pgfact');
  await expect(pf.locator('.note').first()).toContainText(/Подходов по плану: \d+ из \d+.*упражнений: \d+ из \d+/);
  await expect(pf.locator('.pfs')).toHaveCount(3);
  await expect(pf.locator('.pfs .pfst').first()).toHaveText(/Выполнена|Частично/);
  await expect(pf.locator('.pftot').first()).toContainText('Всего подходов');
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
  const ex=await showWorkoutTable(page);
  await expect(ex.locator('.lvs thead')).toBeVisible();
  await expect(ex.locator('.lvs thead th')).toHaveText(['№ · совет','Совет','План',/^(кг|Вес, кг на (руку|ногу))$/,/^(повт\.|Повторы на (руку|ногу))$/,'готово']);
  // «Как это считается» под советом открывает «Совет по весу» поверх тренировки
  await ex.locator('.lvhow').click();
  await expect(page.locator('#gdv h1')).toHaveText('Совет по весу');
  await page.locator('#gdv .gd-close').click();
  await expect(page.locator('#gdv')).toBeHidden();
  // план тренера и прошлые подходы — под отдельным раскрытием
  await ex.locator('.lv-how summary').click();
  await expect(ex.locator('.lv-ref-coach')).toBeVisible();
  await expect(ex.locator('.lv-ref-coach [data-live-reference-value]').first()).toHaveText(/[1-9]/);
  if (process.env.SHOT) { await page.locator('#lv .lvhow').first().scrollIntoViewIfNeeded(); await page.screenshot({path: `${process.env.SHOT}-${test.info().project.name}.png`}); }
  // Решение 21.12 (аудит D05): «Подставить» есть только у строки совета, в таблице подходов его нет.
  await expect(ex.locator('.lvs')).not.toContainText('Подставить');
  // первый подход — разминочный: тип выбирается явно в меню «⋯», номер подхода тип не переключает
  await ex.locator('[data-st="0"]').click();
  await expect(ex.locator('[data-st="0"]')).toHaveText('1');
  await ex.locator('[data-more]').click();
  await ex.locator('[data-set-kind="w"][data-k="0"]').click();
  await expect(ex.locator('[data-st="0"]')).toHaveText('Р');
  await expect(ex.locator('[data-st="1"]')).toHaveText('1');
  await ex.locator('[data-f=w][data-k="0"]').fill('10');
  await ex.locator('[data-ok="0"]').click();
  await ex.locator('[data-f=w][data-k="1"]').fill('25');
  await ex.locator('[data-ok="1"]').click();
  await expect(ex.locator('[data-ok="1"]')).toHaveAttribute('aria-pressed','true');
  // техника открывается поверх, подходы на месте
  const tech = ex.locator('[data-tech]');
  if (await tech.count()) {
    await openWorkoutExerciseMenu(ex);
    await tech.click();
    await expect(page.locator('#tqv')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#tqv')).toBeHidden();
    await expect(ex.locator('[data-ok="1"]')).toHaveAttribute('aria-pressed', 'true');
  }
  // новая тренировка во время текущей — выбор, а не удаление
  await page.locator('#lv_min').click();
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
  await expect(page.locator('#lv')).toBeVisible();
  await confirmLiveWorkout(page);
  await expect(page.locator('#lv')).toBeHidden();
  await expect.poll(() => repo.data.workouts.find(x => x.date === dayAfter.toISOString().slice(0, 10))).toBeTruthy();
  const saved = repo.data.workouts.find(x => x.date === dayAfter.toISOString().slice(0, 10));
  expect(saved.items[0].wu).toBe(true);
  expect(saved.items[1].wu).toBeUndefined();
  await expect.poll(() => repo.data.profile.programs[0].done.length).toBe(4);
});

test('активная тренировка: замена видна, ввод строкой, «Отметить все», завершение без отметок и отмена с возвратом', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.clock.setFixedTime(dayAfter);
  await page.goto('/app/#program');
  await page.locator('[data-pgo]').first().click();
  const ex = page.locator('#lv_list .lvx').first();
  // кнопки ↑ ↓ ✕ спрятаны в «⋯», название упражнения — во всю ширину
  await expect(ex.locator('[data-up]')).toBeHidden();
  await openWorkoutExerciseMenu(ex);
  await ex.locator('[data-rep]').click();
  // поле «Чем заменить» — в карточке заменяемого упражнения, сразу под названием, а не в конце списка
  await expect(ex.locator('#lv_q')).toBeFocused();
  expect(await ex.locator('.lvh + #lv_entry').count()).toBe(1);
  await page.locator('#lv_q').fill('Тяга гантели в наклоне');
  await page.locator('#lv_q').press('Enter');
  await expect(ex.locator('h3')).toHaveText('Тяга гантели в наклоне');
  await expect(ex.locator('.lvwas')).toHaveText(/^В плане было «.+»/);
  expect(await page.locator('#lv_next + #lv_entry').count()).toBe(1);
  await showWorkoutTable(page);
  await expect(ex.locator('.lvs thead .lvwc')).toHaveText('Вес на руку, кг');
  // шаг веса — явная кнопка с выбором
  await openWorkoutExerciseMenu(ex);
  await ex.locator('[data-stp]').click();
  await ex.locator('[data-stv="2.5"]').click();
  await expect(ex.locator('[data-stp]')).toHaveText('Шаг 2,5 кг');
  await openWorkoutExerciseMenu(ex);
  await ex.locator('[data-stp]').click();
  await ex.locator('[data-stother]').click();
  await ex.locator('.lvstf input').fill('4,5');
  await ex.locator('.lvstf input').press('Enter');
  await expect(ex.locator('[data-stp]')).toHaveText('Шаг 4,5 кг');
  // все подходы одной строкой
  await openWorkoutExerciseMenu(ex);
  await ex.locator('[data-line]').click();
  await ex.locator('.lvline input').fill('3 × 10 по 14');
  await ex.locator('.lvline input').press('Enter');
  await expect(ex.locator('.lvok[aria-pressed=true]')).toHaveCount(3);
  await expect(ex.locator('[data-f=w][data-k="2"]')).toHaveValue('14');
  // второе упражнение: «Отметить все подходы»
  const ex2=await chooseWorkoutExercise(page,1);
  for (const inp of await ex2.locator('[data-f=r]').all()) if (!(await inp.inputValue()) && !(await inp.getAttribute('placeholder'))) await inp.fill('8');
  for(const weight of await ex2.locator('[data-f=w][data-weight-required]').all()) if(!await weight.inputValue())await weight.fill('8');
  await openWorkoutExerciseMenu(ex2);
  await ex2.locator('[data-all]').click();
  await expect(ex2.locator('.lvok[aria-pressed=false]')).toHaveCount(0);
  await confirmLiveWorkout(page);
  await expect(page.locator('#lv')).toBeHidden();
  await expect.poll(() => repo.data.workouts.find(x => x.date === dayAfter.toISOString().slice(0, 10))?.items.find(i => i.ex === 'Тяга гантели в наклоне')?.was).toBe('Румынская тяга');
  // в журнале видно, что было вместо чего
  await page.goto('/app/#journal');
  const workout=repo.data.workouts.find(x=>x.date===dayAfter.toISOString().slice(0,10)&&x.items.some(i=>i.ex==='Тяга гантели в наклоне'));
  await page.locator('#wk [data-card='+JSON.stringify(workout.id)+']').click();
  const replaced=page.locator('#workoutDetailBody .journal-training-exercise').filter({
    has:page.getByRole('heading',{name:'Тяга гантели в наклоне',exact:true}),
  });
  const replacement=replaced.locator('.journal-training-callout').filter({hasText:/^В плане было/});
  await expect(replacement).toBeVisible();
  await expect(replacement).toHaveText('В плане было «Румынская тяга»');
  // Карточка — вложенный экран: возвращаемся настоящим действием шапки, не нажимаем скрытое меню.
  const back=page.locator('#routeBack');
  if(await back.isVisible())await back.click();
  else await (await workoutAction(page,'#routeCloseWorkout')).click();
  await expect(page.locator('#workoutCard')).toBeHidden();
  await expect(page.locator('#tab-journal .jhead .xmore summary')).toBeVisible();
  const savedIds=()=>repo.data.workouts.filter(w=>w.date===workout.date).map(w=>w.id);
  expect(savedIds()).toEqual([workout.id]);
  // ничего не отмечено: «Завершить» всё равно нажимается и предлагает выбор
  await startJournalWorkout(page);
  await page.locator('#lv_q').fill('Ягодичный мост');
  await page.locator('#lv_q').press('Enter');
  await page.locator('#lv_done').click();
  await expect(page.locator('#lvend')).toBeVisible();
  await page.locator('#lvend [data-lve="back"]').click();
  await expect(page.locator('#lv')).toBeVisible();
  // отмена тренировки — с подтверждением и возвратом; выход лежит в меню тренировки (аудит D08)
  await page.locator('#lv_title').click();
  await page.locator('#lv_cancel').click();
  await expect(page.locator('#lve_h')).toHaveText('Выйти без сохранения?');
  await page.locator('#lvend [data-lve="drop"]').click();
  await expect(page.locator('#lv')).toBeHidden();
  await page.locator('.msg button', {hasText: 'Вернуть'}).click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_list h3').first()).toHaveText('Ягодичный мост');
  expect(savedIds()).toEqual([workout.id]);
});

test('активная тренировка: вторая тренировка откладывает первую в черновики', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, mode: 'program', programs: [testProgram('active')]};
  await withToken(page);
  await page.clock.setFixedTime(dayAfter);
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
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

test('черновики и идущая тренировка — у каждого профиля свои', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
  await page.locator('#lv_q').fill('Ягодичный мост');
  await page.locator('#lv_q').press('Enter');
  await page.locator('#lv_min').click();
  await expect(page.locator('#lvmini')).toBeVisible();
  // в тестовом профиле чужой тренировки нет
  await openProfileSwitcher(page);
  await Promise.all([page.waitForEvent('load'), page.locator('#pfp .pfi', {hasText: 'Тестовый профиль'}).click()]);
  await expect(page.locator('#pfbtn')).toContainText('Тестовый');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#onbv')).toBeVisible();
  await page.locator('#onb_later1').click();
  await expect(page.locator('#tab-progress')).toBeVisible();
  await expect(page.locator('#lvmini')).toBeHidden();
  await expect(page.locator('#ovtoday[data-today-state=live]')).toHaveCount(0);
  await expect(page.locator('.tdraft li')).toHaveCount(0);
  // вернулись — тренировка на месте
  await openProfileSwitcher(page);
  await Promise.all([page.waitForEvent('load'), page.locator('#pfp .pfi', {hasText: 'Мой дневник'}).click()]);
  await expect(page.locator('#splash')).toHaveCount(0);
  const resume = page.locator('#ovtoday[data-today-state=live] [data-qa=live]');
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(page.locator('#lv_list h3').first()).toHaveText('Ягодичный мост');
});

test('тренировка: отдельный шаг веса, точный ручной вес, ккал с часов и дата начала', async ({page, repo, errors}) => {
  await withToken(page);
  await page.clock.install({time: new Date('2026-09-16T23:40:00+03:00')});
  // Эти проверки — про вид «Один подход»; по умолчанию теперь открыта таблица.
  await page.addInitScript(()=>{for(const k of ['lia_live_view','t:lia_live_view'])localStorage.setItem(k,'focus')});
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
  await page.locator('#lv_q').fill('Присед со штангой');
  await page.locator('#lv_q').press('Enter');
  const ex = page.locator('#lv_list .lvx').first();
  await expect(ex.locator('[data-stp]')).toHaveText('Шаг 2,5 кг');
  const w = ex.locator('[data-f=w][data-k="0"]');
  await w.fill('31');
  await w.press('Tab');
  await expect(w).toHaveValue('31');
  await expect(ex.locator('[data-snap],.lvsnap')).toHaveCount(0);
  await ex.locator('[data-wd="1"][data-k="0"]').click();
  await expect(w).toHaveValue('32,5');
  await w.fill('33');
  await w.press('Tab');
  await expect(w).toHaveValue('33');
  await ex.locator('[data-f=r][data-k="0"]').fill('8');
  await page.locator('#lv_set_action').click();
  await expect(page.locator('#lv').getByRole('button',{name:/^Завершить(?: тренировку)?$/})).toHaveCount(1);
  await expect(page.locator('#lv_done')).toBeHidden();
  await expect(page.locator('#lv_set_action')).toHaveAttribute('data-live-action','finish');
  await page.locator('#lv_title').click();
  await page.locator('.lvwatch summary').click();
  await page.locator('#lv_kc').fill('320');
  // на телефоне настройки — шторка поверх экрана: закрываем перед «Завершить»
  await page.keyboard.press('Escape');
  // тренировка началась 16-го и закончилась после полуночи — записывается 16-м
  await page.clock.fastForward('40:00');
  await confirmLiveWorkout(page);
  await expect(page.locator('#lv')).toBeHidden();
  await expect.poll(() => (repo.data.workouts || []).find(w => w.kcal === 320)?.date).toBe('2026-09-16');
  const w0 = repo.data.workouts.find(x => x.kcal === 320);
  expect(w0.items[0]).toMatchObject({ex: 'Присед со штангой', w: 33, r: 8});
  expect(w0.dur).toBeGreaterThanOrEqual(39);
});
