// Новые разделы: программа тренера, загрузка дневника, цикл, БАДы, ограничения по здоровью
import AxeBuilder from '@axe-core/playwright';
import {test, expect, withToken, DATA} from './fixtures.js';
import {confirmLiveWorkout} from './v2/ux04-test-tools.js';

// контраст меряем после переходов цвета (иначе под нагрузкой axe ловит кнопку посреди анимации)
const axe = async page => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
  // На низком экране (iPhone SE, 568px) содержимое окна прокручивается под закреплённой панелью
  // «Позже / Продолжить», и axe (target-size) считает нижние кнопки «частично перекрытыми».
  // Прокруткой они доступны целиком, поэтому на время проверки панель ставится в поток.
  // То же с нижним меню вкладок (#dock).
  const st = await page.addStyleTag({content: '.dfoot,#dock{position:static!important}'});
  try { return await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze(); }
  finally { await st.evaluate(e => e.remove()); }
};
const ok = async page => { await page.locator('#discok').click(); };

test('программа из текста: вопросы → создать → следующая тренировка → сохранение отмечает её', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#program');
  await ok(page);
  await page.locator('#pg_text').fill('День 1\nПрисед в Смите 3*12\nЯгодичный мост 4*10\n\nДень 2\nВерхний блок 3*12\nТяга гантели к поясу 3*10');
  await page.locator('#pg_textgo').click();
  await expect(page.locator('#pgv')).toBeVisible();
  await expect(page.locator('#pg_q > li').first()).toBeVisible();
  expect(await page.locator('#pg_q > li').count()).toBeGreaterThanOrEqual(2);
  await page.locator('#pg_name').fill('Тестовая программа');
  if (await page.locator('#pg_link').isVisible()) await page.locator('#pg_link').uncheck();
  await page.locator('#pgform button[type=submit]').click();
  await expect(page.locator('#pgv')).toBeHidden();
  await expect(page.locator('.pgnext .ovpk')).toContainText('Неделя 1');
  await expect(page.locator('.pgnext h3')).toHaveText('День 1');
  await expect.poll(() => repo.data.profile?.programs?.length).toBe(1);
  await page.locator('[data-pgo]').click();
  // тренировка по программе сразу открывается в режиме «Тренировка идёт»
  await expect(page.locator('#lv')).toBeVisible();
  await page.locator('#lv_set_action').click();
  await confirmLiveWorkout(page);
  await page.goto('/app/#program');
  await expect(page.locator('.pgnext h3')).toHaveText('День 2');
  await expect.poll(() => repo.data.profile.programs[0].done.length).toBe(1);
});

test('дневник из текста: список вопросов и загрузка в журнал', async ({page, repo, errors}) => {
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await page.goto('/app/#journal');
  await ok(page);
  await page.locator('#tab-journal .jhead .xmore summary').click();
  await page.locator('#djopen2').click();
  await page.locator('#dj_text').fill('01.06 HM\nПрисед в Смите 3х15 20\nНовое упражнение Х 3*10 12\n\n03.06\nЯгодичный мост 3*12 60');
  await page.locator('#dj_go').click();
  await expect(page.locator('#dj_list > li').first()).toContainText('Найдено: 2 тренировки');
  await expect(page.locator('#dj_year')).toHaveValue('2026');
  await expect(page.locator('#dj_list')).toContainText('не указан зал');
  await expect(page.locator('[data-djmap]')).toHaveCount(1);
  expect((await axe(page)).violations).toEqual([]);
  await page.locator('#dj_ok').click();
  await expect(page.locator('#djv')).toBeHidden();
  await expect.poll(() => repo.data.workouts.length).toBe(DATA.workouts.length + 2);
  const ids=repo.data.workouts.filter(w=>!DATA.workouts.some(x=>x.id===w.id)).flatMap(w=>w.items.map(i=>i.iid));
  expect(ids).toHaveLength(3);
  expect(ids.every(Boolean)).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
  expect(repo.data.workouts.some(w => w.date === '2026-06-01' && w.gym === 'HM')).toBe(true);
});

test('цикл: только на устройстве, прогноз и день цикла в «Обзоре»', async ({page, repo, errors}) => {
  repo.data.profile = {...repo.data.profile, sex: 'f'};
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-11-12T10:00:00'));
  await page.goto('/app/#cycle');
  await ok(page);
  await expect(page.locator('#subw a[aria-current=page]')).toHaveText('Цикл');
  await page.locator('#cy_other').fill('2026-11-01');
  await page.locator('[data-cystart-other]').click();
  await expect(page.locator('#cy_now')).toContainText('День 12');
  await expect(page.locator('#cy_now')).toContainText('Следующие месячные');
  expect((await axe(page)).violations).toEqual([]);
  await page.goto('/app/');
  await expect(page.locator('.today-cycle-note .cyline')).toContainText('День 12 цикла');
  expect(JSON.stringify(repo.puts)).not.toContain('2026-11-01');
});

test('БАДы: предупреждение, добавление и отметка приёма — только на устройстве', async ({page, repo, errors}) => {
  await page.goto('/app/#supps');
  await ok(page);
  await expect(page.locator('#tab-supps .warnbox')).toContainText('врач');
  await page.locator('#sp_list [data-supp-add]').click();
  await page.locator('#sp_n').fill('Витамин D');
  await page.locator('#sp_d').fill('2000 МЕ');
  await page.locator('#sp_form button[type=submit]').click();
  await expect(page.locator('#sp_list')).toContainText('Витамин D');
  await expect(page.locator('#sp_today')).toContainText('Витамин D');
  // Проверяем доступность сверху страницы: кнопка, уехавшая под липкую шапку, видна axe лишь полоской.
  await page.evaluate(() => { scrollTo(0, 0); document.querySelector('#appView').scrollTop = 0; });
  expect((await axe(page)).violations).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('lia_supps'))).toContain('Витамин D');
});

test('ограничения по здоровью: опасные упражнения и значки в справочнике', async ({page, repo, errors}) => {
  await page.goto('/app/#health');
  await ok(page);
  await expect(page.locator('#tab-health .warnbox')).toContainText('врач');
  await page.locator('#hl_c input[value=hernia_lumbar]').check();
  await expect(page.locator('#hl_res .hlmine')).toBeVisible();
  await expect(page.locator('#hl_res')).toContainText('Присед в Смите');
  expect((await axe(page)).violations).toEqual([]);
  await page.goto('/app/#library');
  await expect(page.locator('#tab-library .risk').first()).toBeVisible();
});

test('анкета при первом входе: исходные данные, имя только на устройстве, мужчине раздел «Цикл» не показывается', async ({page, repo, errors}) => {
  await withToken(page);
  await page.addInitScript(() => { sessionStorage.setItem('onb_test', '1'); localStorage.removeItem('lia_onb'); });
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await page.goto('/app/#health');
  await expect(page.locator('#onbv')).toBeVisible();
  await expect(page.locator('#onb_start')).toContainText('первый замер');
  await page.locator('#onbv').evaluate(e => Promise.all(e.getAnimations({subtree: true}).filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished)));
  expect((await axe(page)).violations).toEqual([]);
  // шаг 1 — вид спорта (силовые выбраны по умолчанию), шаг 2 — анкета
  await expect(page.locator('#onb_next')).toHaveText('Продолжить');
  await expect(page.locator('#onb_count')).toHaveText('Выбрано: 1');
  await page.locator('#onb_next').click();
  await expect(page.locator('#onb_s2')).toBeVisible();
  await page.locator('#onbform button[type=submit]').click();
  await expect(page.locator('#onb_err')).toContainText('сайт информационный');
  await expect(page.locator('#onb_ok')).toBeFocused();
  expect(repo.puts).toHaveLength(0);
  await page.locator('#onb_name').fill('Алекс');
  await page.locator('[data-osex=m]').click();
  await page.locator('#onb_by').fill('1990');
  await page.locator('#onb_h').fill('180');
  await page.locator('#onb_w').fill('82,5');
  await page.locator('[data-ogoal=gain]').click();
  await expect(page.locator('[data-ogoal=gain]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#onb_ok').check();
  await page.locator('#onbform button[type=submit]').click();
  await expect(page.locator('#onbv')).toBeHidden();
  await expect(page.locator('#discb')).toBeHidden();
  await expect.poll(() => repo.data.profile?.onb).toBe('2026-12-05');
  expect(repo.data.profile).toMatchObject({sex: 'm', by: 1990, h: 180, goal: 'gain'});
  expect(repo.data.body.some(m => m.date === '2026-12-05' && m.w === 82.5)).toBe(true);
  expect(JSON.stringify(repo.data)).not.toContain('Алекс');
  await expect(page.locator('#sub')).toContainText('Алекс');
  await expect(page.locator('#subw a')).toHaveText(['Профиль', 'Здоровье', 'Добавки и витамины']); // без «Цикла»
  // повторно не всплывает, правится из меню
  await page.reload();
  await expect(page.locator('#onbv')).toBeHidden();
  await page.goto('/app/#profile');
  await page.locator('#pf_edit').click();
  await expect(page.locator('#onbvt')).toHaveText('Анкета');
  await expect(page.locator('[data-osex=m]')).toHaveAttribute('aria-pressed', 'true');
});

test('вес тренера виден в окне проверки и исправляется до сохранения', async ({page, repo}) => {
  // фикстура repo отключает анкету первого входа: иначе она открывается поверх раздела
  await withToken(page);
  await page.goto('/app/#program');
  const box = page.locator('#pg_text');
  if (!await box.isVisible()) await page.locator('#tab-program summary').filter({hasText: /текст/i}).first().click();
  await box.fill('День 1\nПрисед 3×10 40 кг\nМост 4×12');
  await page.locator('#pg_textgo').click();
  const weights = page.locator('#pgform .pg_w');
  await expect(weights).toHaveCount(2);
  await expect(weights.first()).toHaveValue('40');
  await expect(weights.nth(1)).toHaveValue('');
  await weights.first().fill('42,5');
  await weights.nth(1).fill('20');
  await expect(weights.first()).toHaveValue('42,5');
});

test('три недели программы с весом видны в окне проверки без прокрутки вбок', async ({page, repo}) => {
  // фикстура repo отключает анкету первого входа: иначе она открывается поверх раздела
  await withToken(page);
  for (const [width, height] of [[1440, 900], [810, 1080]]) {
    await page.setViewportSize({width, height});
    await page.goto('/app/#program');
    const box = page.locator('#pg_text');
    if (!await box.isVisible()) await page.locator('#tab-program summary').filter({hasText: /текст/i}).first().click();
    await box.fill('День 1\nПриседания со штангой на спине 3×10-12 102,5 кг\nМост 4×12');
    await page.locator('#pg_textgo').click();
    await page.locator('#pg_weeks').fill('3');
    await page.locator('#pg_weeks').press('Tab');
    await expect(page.locator('#pgform .pg_c')).toHaveCount(6);
    const m = await page.locator('#pgform .tscroll').first().evaluate(e => ({
      over: e.scrollWidth - e.clientWidth,
      cut: [...e.querySelectorAll('.pg_c, .pg_w')].filter(i => i.scrollWidth > i.clientWidth + 1).map(i => i.value)
    }));
    expect(m, `ширина ${width}`).toEqual({over: 0, cut: []});
    await page.reload();
  }
});

test('три и четыре недели с повторами «15 / 12 / 10» помещаются в окно проверки на компьютере', async ({page, repo}) => {
  await withToken(page);
  await page.setViewportSize({width: 1440, height: 900});
  await page.goto('/app/#program');
  const box = page.locator('#pg_text');
  if (!await box.isVisible()) await page.locator('#tab-program summary').filter({hasText: /текст/i}).first().click();
  await box.fill('№\tУпражнение\tПодход (сет)\t1\t2\t3\n1\tПрисед\tКоличество повторов\t15\t12\t10');
  await page.locator('#pg_textgo').click();
  for (const weeks of [3, 4]) {
    await page.locator('#pg_weeks').fill(String(weeks));
    await page.locator('#pg_weeks').press('Tab');
    await expect(page.locator('#pgform .pg_c')).toHaveCount(weeks);
    await expect(page.locator('#pgform .pg_c').first()).toHaveValue('15 / 12 / 10');
    const m = await page.locator('#pgform .tscroll').first().evaluate(e => ({
      over: e.scrollWidth - e.clientWidth,
      cut: [...e.querySelectorAll('.pg_c')].filter(i => i.scrollWidth > i.clientWidth + 1).length
    }));
    expect(m, `недель ${weeks}`).toEqual({over: 0, cut: 0});
  }
});

test('после тренировки по программе тренеру уходит отчёт: план и факт', async ({page, repo, errors}) => {
  await withToken(page);
  await page.addInitScript(() => { delete Navigator.prototype.share; delete Navigator.prototype.canShare;
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async t => { window.copied = String(t); }}}); });
  await page.goto('/app/#program');
  await ok(page);
  await page.locator('#pg_text').fill('День 1\nПрисед в Смите 3×10 40 кг\nЯгодичный мост 4×12 20 кг');
  await page.locator('#pg_textgo').click();
  await page.locator('#pgform button[type=submit]').click();
  await page.locator('[data-pgo]').click();
  await page.locator('#lv_set_action').click();
  await confirmLiveWorkout(page);
  await page.locator('#msg .msg button', {hasText: 'Отчёт тренеру'}).click();
  const sheet = page.locator('#shareSheet');
  await expect(sheet.locator('.share-reasons button[aria-pressed="true"]')).toHaveText('Тренеру');
  await expect(sheet.locator('.share-slide img[data-kind="coach"]')).toBeVisible();
  await sheet.locator('[data-format="sticker"]').click();
  await expect(sheet.locator('.share-slide img[data-kind="sticker"]')).toBeVisible();
  await sheet.locator('[data-format="text"]').click();
  await expect(sheet.locator('.share-text')).toContainText('Отчёт тренеру');
  await expect(sheet.locator('.share-text')).toContainText(/план 3×10 · 40 кг · факт /);
  await sheet.locator('[data-act="share"]').click();
  await expect.poll(() => page.evaluate(() => window.copied || '')).toContain('Подходы');
});

test('загрузка программы: срок 4 недели с вопросом, непонятное не угадывается', async ({page, repo}) => {
  await withToken(page);
  await page.goto('/app/#program');
  const box = page.locator('#pg_text');
  if (!await box.isVisible()) await page.locator('#tab-program summary').filter({hasText: /текст/i}).first().click();
  await box.fill('День 1\nПрисед 3×10 40 кг\nЯгодичный мост');
  await page.locator('#pg_textgo').click();
  await expect(page.locator('#pg_weeks')).toHaveValue('4');
  await expect(page.locator('#pg_q')).toContainText('Срок в файле не указан');
  await page.locator('#pgform button[type=submit]').click();
  await expect(page.locator('#pg_err')).toContainText('Ягодичный мост');
  await expect(page.locator('#pgv')).toBeVisible();
  await page.locator('#pg_q .pg_planq').fill('4×12');
  await page.locator('#pgform button[type=submit]').click();
  await expect(page.locator('#pgv')).toBeHidden();
});

test('загрузка программы: названный в файле срок берётся из файла', async ({page, repo}) => {
  await withToken(page);
  await page.goto('/app/#program');
  const box = page.locator('#pg_text');
  if (!await box.isVisible()) await page.locator('#tab-program summary').filter({hasText: /текст/i}).first().click();
  await box.fill('Программа на 8 недель\nДень 1\nПрисед 3×10');
  await page.locator('#pg_textgo').click();
  await expect(page.locator('#pg_weeks')).toHaveValue('8');
  await expect(page.locator('#pg_q')).not.toContainText('Срок в файле не указан');
});
