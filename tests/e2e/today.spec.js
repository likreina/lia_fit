import {test, expect, withToken, startJournalWorkout,choosePeriod, openStrengthList} from './fixtures.js';
import {confirmLiveWorkout} from './v2/ux04-test-tools.js';

test('сегодня: главная карточка сверху, быстрые действия, отчёт периода', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-11-30T20:00:00+03:00'));
  await page.goto('/app/');
  const first = page.locator('#bento .today-main > *').first();
  await expect(first).toHaveAttribute('id','ovtoday');
  await expect(page.locator('.today-quick a, .today-quick button')).toHaveCount(4);
  await expect(page.locator('.today-quick .primary')).toHaveCount(0);
  await expect(page.locator('#ovtoday[data-today-state=done]')).toBeVisible();
  await expect(page.locator('.today-quick')).not.toContainText(/[\u{1F300}-\u{1FAFF}▶＋]/u);
  await expect(page.locator('#bento .today-week h3')).toHaveText('Эта неделя');
  await page.locator('#bento .today-week-link').click();
  await expect(page.locator('#workoutCard article')).toHaveAttribute('data-id','w-2026-11-30');
  await page.goto('/app/#sports');
  await expect(page).toHaveURL(/#sports$/);
  await expect(page.locator('.trep h3')).toHaveText('Итоги периода');
  await expect(page.locator('.trep dt')).toHaveText(['Тренировки', 'Тоннаж', 'Время', 'рекордов']);
  await choosePeriod(page,'30');
  await expect(page.locator('.pvo-goal')).toHaveText('Цель на месяц');
  await page.getByRole('link',{name:'Сегодня',exact:true}).click();
  await expect(page.locator('#bento .today-week h3')).toHaveText('Эта неделя');
  await page.locator('#ovtoday button[data-qa="w"]').click();
  await expect(page.locator('#dt')).toBeVisible();
});

test('силовые показатели: вывод о прогрессе по упражнению', async ({page, repo, errors}) => {
  await page.goto('/app/#growth');
  await page.locator('#list .ex').first().click();
  await expect(page.locator('#detail .insight')).toBeVisible();
});

test('тренировка идёт: подходы с галочками, отдых, свернуть, автосохранение, завершить', async ({page, repo, errors}) => {
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
  await expect(page.locator('#lv')).toBeVisible();
  await page.locator('#lv_q').fill('Ягодичный мост');
  await page.locator('#lv_q').press('Enter');
  const ex = page.locator('#lv_list .lvx').first();
  await expect(ex.locator('h3')).toHaveText('Ягодичный мост');
  // Прошлые значения видны серым и становятся фактом только по кнопке.
  await expect(ex.locator('[data-f=r]').first()).toHaveValue('');
  await expect(ex.locator('[data-f=r]').first()).toHaveAttribute('placeholder', /[1-9]/);
  // Решение 21.12 (аудит D05): совет стоит строкой с «Подставить», поле веса пустое.
  // Нажатие без веса не отмечает подход и переводит в поле веса; «Подставить» заполняет вес и не отмечает.
  const weight = ex.locator('[data-f=w]').first();
  await expect(weight).toHaveValue('');
  await page.locator('#lv_set_action').click();
  await expect(ex.locator('[data-ok="0"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(weight).toBeFocused();
  await ex.locator('.lv-ref-rec').click();
  await expect(weight).not.toHaveValue('');
  await expect(ex.locator('[data-ok="0"]')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#lv_set_action').click();
  await expect(ex.locator('[data-ok="0"]')).toHaveAttribute('aria-pressed', 'true');
  // таймер отдыха по умолчанию выключен: сам не запускается, есть ручная кнопка
  await expect(page.locator('#lv_rest')).toBeHidden();
  await page.locator('#lv_rbtn').click();
  await page.locator('#lv_rsel [data-rs="60"]').click();
  await expect(page.locator('#lv_rest')).toBeVisible();
  await expect(page.locator('#lv_rv')).toHaveText(/^(01:00|00:59)$/);
  // Пауза останавливает отсчёт, два +15 с добавляют 30, «Дальше» заканчивает отдых.
  await page.locator('#lv_rpause').click();
  await expect(page.locator('#lv_rpause')).toHaveText('Продолжить');
  await page.locator('#lv_rest [data-rd="15"]').click();
  await page.locator('#lv_rest [data-rd="15"]').click();
  await expect(page.locator('#lv_rv')).toHaveText(/^01:(29|30)$/);
  await page.locator('#lv_rest [data-rskip]').click();
  await expect(page.locator('#lv_rest')).toBeHidden();
  await expect(page.locator('#lv_rbtn')).toBeVisible();
  await page.locator('#lv_min').click();
  await expect(page.locator('#lvmini')).toBeVisible();
  await page.reload();
  await expect(page.locator('#lvmini')).toBeVisible();
  await page.locator('#lvmini').click();
  await expect(page.locator('#lv_list [data-ok="0"]').first()).toHaveAttribute('aria-pressed', 'true');
  await confirmLiveWorkout(page);
  await expect(page.locator('#lv')).toBeHidden();
  await expect(page.locator('#lvmini')).toBeHidden();
  await expect(page.locator('.msg').first()).toContainText('Тренировка сохранена');
  await expect(page).toHaveURL(/#journal$/);
});

test('форма тренировки: упражнения можно менять местами', async ({page, repo, errors}) => {
  await page.goto('/app/#journal');
  await page.locator('#tab-journal .jhead .xmore summary').click();
  await page.locator('#jpast').click();
  await page.locator('#qin').fill('присед 3х10 40; мост 3 по 12 60');
  await page.locator('#qadd').click();
  const first = () => page.locator('#rows .row').first().locator('.exs');
  const a = await first().inputValue();
  await page.locator('#rows .row').nth(1).locator('[data-mv="-1"]').click();
  expect(await first().inputValue()).not.toBe(a);
});

test('точка графика открывает эту тренировку в журнале', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  await page.goto('/app/#growth');
  await openStrengthList(page);
  await page.locator('#list .ex[data-k="australian_row"]').click();
  const svg=page.locator('#ch');
  // Hover markers belong to the tooltip and are not workout points.
  const point=svg.locator('g:not(.hov) > circle').last();
  await expect(point).toBeVisible();
  if(await page.locator('#discb').isVisible()) await page.locator('#discok').click();
  const target='w-2026-11-24';
  await point.scrollIntoViewIfNeeded();
  const chartBox=await svg.boundingBox(), pointBox=await point.boundingBox();
  // The SVG handles the click; hovering may draw a second circle over the point.
  await svg.click({position:{x:pointBox.x+pointBox.width/2-chartBox.x,y:pointBox.y+pointBox.height/2-chartBox.y}});
  await expect(page).toHaveURL(new RegExp('#journal[?]workout='+target+'$'));
  const selected=page.locator('#wk [data-card="'+target+'"]');
  await expect(page.locator('#wk [data-card][aria-expanded=true]')).toHaveCount(1);
  await expect(selected).toHaveAttribute('aria-expanded','true');
  const detail=page.locator('#workoutCard');
  await expect(detail).toBeVisible();
  await expect(detail).toHaveAttribute('data-workout',target);
  // The fixture session contains this exact exercise and set, not a calculated chart result.
  const actual=detail.locator('.journal-sets > li',{hasText:'Австралийские подтягивания'});
  await expect(actual).toBeVisible();
  await expect(actual).toContainText(/3\s*×\s*12\s*·\s*6\s*ур/);
});

test('подтягивания с резинкой: цвет резинки выбирается в тренировке и сохраняется', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
  await page.locator('#lv_q').fill('Подтягивания с резинкой');
  await page.locator('#lv_q').press('Enter');
  const ex = page.locator('#lv_list .lvx').first();
  await ex.locator('[data-band="red"]').click();
  await expect(ex.locator('[data-band="red"]')).toHaveAttribute('aria-pressed', 'true');
  await ex.locator('[data-f=r]').first().fill('8');
  await page.locator('#lv_set_action').click();
  await confirmLiveWorkout(page);
  await expect.poll(() => repo.data.workouts.flatMap(w => w.items).find(i => i.ex === 'Подтягивания с резинкой')?.l || '').toContain('Красная');
});

test('после тренировки «Сегодня» показывает единственную запись и её фактический объём', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-09-16T20:00:00+03:00'));
  await page.goto('/app/');
  const today=page.locator('#ovtoday');
  await expect(today).toHaveAttribute('data-today-state','done');
  const rows=today.locator('.today-done-row');
  await expect(rows).toHaveCount(1);
  await expect(rows.locator('p')).toContainText('3,4 т');
  await expect(rows.getByRole('link')).toHaveAttribute('href','#journal?workout=w-2026-09-16');
  await expect(today.locator('.primary, img')).toHaveCount(0);
});

test('V-05: пустой дневник — следующий шаг без нулевых сводок, графиков и формы целей', async ({page, repo, errors}) => {
  repo.data = null;
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#ovtoday .ovempty')).toBeVisible();
  await expect(page.locator('#bento .trep, #bento .kpi, #bento .spark, #ovgf, #bento .brecs')).toHaveCount(0);
});

test('V-02: на «Сегодня» плавающая «+» не закрывает оценки самочувствия', async ({page, repo, errors}, info) => {
  test.skip(info.project.name !== 'mobile', 'нижняя панель и «+» — только на телефоне');
  await withToken(page);
  for (const width of [320, 360, 390, 412, 430]) {
    await page.setViewportSize({width, height: 740});
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await expect(page.locator('#splash')).toBeHidden();
    await expect(page.locator('#add')).toBeHidden();
    const moods = page.locator('.wmood [data-wmood]');
    const n = await moods.count();
    expect(n).toBeGreaterThanOrEqual(4);
    for (let k = 0; k < n; k++) {
      const b = moods.nth(k);
      // как пользователь: прокрутить к кнопке; панель снизу, «+» и плашка не должны её закрывать
      // Координаты и hit-test одной и той же кнопки за один кадр.
      const hit = await b.evaluate(e => {
        e.scrollIntoView({block: 'center', behavior: 'instant'});
        const r = e.getBoundingClientRect();
        const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return e.contains(target) ? 'ok' : target?.outerHTML.slice(0, 160);
      });
      expect(hit, `ширина ${width}, кнопка ${k + 1}`).toBe('ok');
    }
  }
  // открытая клавиатура: пока поле в фокусе, нижняя панель не закрывает ввод
  await page.goto('/app/#sports');
  await page.evaluate(() => { document.getElementById('ovgadd').open = true; });
  await page.locator('#og_w').focus();
  await expect(page.locator('nav.tabs')).toBeHidden();
  await page.locator('body').click({position: {x: 5, y: 5}});
});
