import AxeBuilder from '@axe-core/playwright';
import {test, expect, DATA, withToken, addBtn, startJournalWorkout, openProfile, workoutAction,choosePeriod, revealRecord} from './fixtures.js';
import {showWorkoutTable} from './v2/ux04-test-tools.js';

const lastOf = ex => {
  for (const w of [...DATA.workouts].sort((a, b) => (a.date < b.date ? 1 : -1)))
    for (const it of w.items) if (it.ex === ex) return it;
};

// Нижнее меню закреплено поверх страницы: всё, что сейчас под ним, axe считает перекрытым (target-size),
// хотя прокруткой это доступно целиком. На время проверки меню ставится в поток, как .dfoot в sections.spec.js.
const audit = async page => {
  await page.addStyleTag({content: '#dock{position:static!important}'});
  return new AxeBuilder({page});
};

test.describe('доступность', () => {
  for (const tab of ['progress', 'muscles', 'library', 'food', 'journal', 'body', 'other', 'steps', 'profile', 'program']) {
    test(`axe: нет нарушений WCAG 2.2 AA на вкладке ${tab}`, async ({page, repo, errors}) => {
      await page.goto('/app/#' + tab);
      await expect(page.locator('#st')).not.toBeEmpty();
      await page.waitForTimeout(600); // анимации появления
      const r = await (await audit(page)).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
    });
  }

  test('axe: нет нарушений в окне «Тренировка идёт»', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/app/#journal');
    await startJournalWorkout(page);
    await page.locator('#lv_q').fill('Ягодичный мост');
    await page.locator('#lv_q').press('Enter');
    await page.locator('#lv_set_action').click();
    const r = await (await audit(page)).include('#lv').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  for (const tab of ['progress', 'growth', 'journal', 'food', 'body']) {
    test(`axe: тёмная тема без нарушений контраста на вкладке ${tab}`, async ({page, repo, errors}) => {
      await page.emulateMedia({colorScheme: 'dark', reducedMotion: 'reduce'});
      await page.goto('/app/#' + tab);
      await expect(page.locator('#st')).not.toBeEmpty();
      const r = await (await audit(page)).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
    });
  }

  test('axe: нет нарушений в окне рецепта', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/app/#recipes');
    await page.locator('[data-rnew]').click();
    await expect(page.locator('#rcv')).toBeVisible();
    const r = await (await audit(page)).include('#rcv').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('axe: нет нарушений в карточке рецепта из подборки и на панели подборки', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/app/#recipes');
    await page.locator('#rpick .rfilt > summary').click();
    let r = await (await audit(page)).include('#rpick').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
    await page.locator('#rpick .rcard').first().click();
    await expect(page.locator('#rdv')).toBeVisible();
    r = await (await audit(page)).include('#rdv').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('axe: окно «Тренировка уже идёт» и таблица подходов с планом', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/app/#journal');
    await startJournalWorkout(page);
    await page.locator('#lv_q').fill('Ягодичный мост');
    await page.locator('#lv_q').press('Enter');
    const table=await showWorkoutTable(page);
    await table.locator('[data-more]').click();
    await table.locator('[data-set-kind="w"][data-k="0"]').click();
    const r = await (await audit(page)).include('#lv').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('axe: нет нарушений в окне новой тренировки', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/app/');
    await addBtn(page).click();
    await expect(page.locator('#fgp button[aria-pressed=true]')).toBeVisible();
    // axe не считает контраст под полупрозрачным фоном окна — проверяем выбранный зал явно
    const {color, bg} = await page.locator('#fgp button[aria-pressed=true]').evaluate(b => {
      const c = getComputedStyle(b); return {color: c.color, bg: c.backgroundColor};
    });
    expect(color).not.toBe(bg);
    const r = await (await audit(page)).include('#ov').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('ссылка «Перейти к содержимому» ведёт в main', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });

});

test.describe('форма тренировки', () => {
  test('поля пустые, а при выборе упражнения подставляется прошлый раз', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await addBtn(page).click();
    const row = page.locator('#rows .row').first();
    for (const c of ['.fw', '.fs', '.fr']) {
      await expect(row.locator(c)).toHaveValue('');
      await expect(row.locator(c)).not.toHaveAttribute('placeholder', /\d/);
    }
    await row.locator('select.exs').selectOption('Ягодичный мост');
    const last = lastOf('Ягодичный мост');
    await expect(row.locator('.fs')).toHaveValue(String(last.s));
    await expect(row.locator('.fr')).toHaveValue(String(last.r));
    if (last.w != null) await expect(row.locator('.fw')).toHaveValue(String(last.w).replace('.', ','));
  });

  test('незаполненное поле подсвечивается и получает фокус', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await addBtn(page).click();
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption('__new');
    await row.locator('.exn').fill('Новое');
    await row.locator('.fs').fill('3');
    await page.locator('#form button[type=submit]').click();
    await expect(page.locator('#ferr')).toHaveText('Укажи повторы у «Новое»');
    await expect(row.locator('.fr')).toBeFocused();
    await expect(row.locator('.fr').locator('..')).toHaveAttribute('aria-invalid', 'true');
    await row.locator('.fr').fill('8');
    await expect(row.locator('.fr').locator('..')).not.toHaveAttribute('aria-invalid');
  });
});

test.describe('удаление с отменой', () => {
  test('тренировку можно вернуть кнопкой «Вернуть»', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#journal');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const first = page.locator('#wk [data-card]').first();
    const id = await first.getAttribute('data-card');
    const entry = page.locator(`#wk [data-card="${id}"]`);
    await entry.click();
    const detail = page.locator('#workoutDetailBody');
    await expect(detail).toBeVisible();
    const remove=await workoutAction(page,`[data-del="${id}"]`);
    if(await remove.getAttribute('role')==='menuitem')page.once('dialog',d=>d.accept());
    await remove.click();
    await expect(entry).toHaveCount(0);
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect(entry).toHaveCount(1);
    await expect.poll(() => repo.data.workouts.some(w => w.id === id)).toBe(true);
    await expect.poll(() => repo.data.workouts.length).toBe(DATA.workouts.length);
  });

  test('замер можно вернуть кнопкой «Вернуть»', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#body');
    await revealRecord(page, page.locator('#btb [data-bd]').first());
    await page.locator('#btb [data-bd]').first().click();
    await expect(page.locator('#btb tr:not(.yr)')).toHaveCount(DATA.body.length - 1);
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect(page.locator('#btb tr:not(.yr)')).toHaveCount(DATA.body.length);
  });
});

test('сайт можно установить на экран «Домой»: манифест и иконки на месте', async ({page, request, repo, errors}) => {
  await page.goto('/app/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(new URL(href, page.url()).href)).json();
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const icon of manifest.icons) {
    const r = await request.get(new URL(icon.src, new URL(href, page.url())).href);
    expect(r.ok(), icon.src).toBe(true);
  }
  const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  expect((await request.get(new URL(apple, page.url()).href)).ok()).toBe(true);
});

test.describe('окна удерживают фокус', () => {
  for (const [name, open, dlg] of [
    ['новая тренировка', p => addBtn(p).click(), '#ov'],
    ['синхронизация', p => p.locator('#syncSettings').click(), '#sv'],
  ]) {
    test(`Tab и Shift+Tab не выходят из окна «${name}», после закрытия фокус возвращается`, async ({page, repo, errors}) => {
      await page.goto('/app/');
      await expect(page.locator('#st')).not.toBeEmpty();
      // кнопка, которой открыли окно: на телефоне на «Сегодня» это «Записать прошлую тренировку» (V-02)
      if (name === 'синхронизация') await openProfile(page);
      const opener = name === 'синхронизация' ? page.locator('#syncSettings') : page.locator(await addBtn(page).evaluate(e => e.id ? '#' + e.id : '#bento [data-qa="w"]'));
      await open(page);
      await expect(page.locator(dlg)).toBeVisible();
      for (const key of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i < 30; i++) {
          await page.keyboard.press(key);
          expect(await page.evaluate(d => !!document.activeElement.closest(d), dlg), `${key} №${i + 1}`).toBe(true);
        }
      }
      await expect(page.locator('#sectionHead')).toHaveJSProperty('inert', true);
      await page.keyboard.press('Escape');
      await expect(page.locator(dlg)).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(page.locator('#sectionHead')).toHaveJSProperty('inert', false);
    });
  }

  test('замер: окно на вкладке «Тело» тоже удерживает фокус', async ({page, repo, errors}) => {
    await page.goto('/app/#body');
    await (await page.locator('#badd').isVisible() ? page.locator('#badd') : addBtn(page)).click();
    await expect(page.locator('#bv')).toBeVisible();
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement.closest('#bv'))).toBe(true);
    }
  });
});

test('кнопка записи всегда с одной подписью', async ({page, repo, errors}) => {
  await page.goto('/app/#body');
  const button = page.locator('#badd:visible, #add:visible').first();
  await expect(button).toHaveAccessibleName(/^Записать (тренировку|замер)$/);
});

test('обзор: показатели с изменением, цель недели, календарь регулярности, рекорды', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-11-30T20:00:00+03:00'));
  await page.goto('/app/#sports');
  // еда не ведётся — карточки калорий нет, колец белка и воды тоже
  // The weekly target and training count share one tile.
  await expect(page.locator('#overview-analytics .pvo-scoreboard')).toHaveCount(1);
  await expect(page.locator('#overview-analytics .pvo-goal')).toHaveText('Цель на неделю');
  // Текущая неделя ещё идёт: вместо процентов — итог прошлой недели.
  await expect(page.locator('#overview-analytics .pvo-scoreboard .kd')).toHaveCount(0);
  await expect(page.locator('#overview-analytics .pvo-active-days')).toContainText('прошлая неделя');
  await expect(page.locator('#overview-analytics .pvo-scoreboard > div').first().locator('dd').first()).toHaveText(/^\d+ \/ \d+$/);
  await choosePeriod(page, 30);
  await expect(page.locator('#overview-analytics .pvo-scoreboard .kd').first()).toBeVisible();
  await expect(page.locator('#overview-analytics .pvo-load .spark')).toBeVisible();
  expect(await page.locator('#jheat .hm rect.on').count()).toBeGreaterThan(10);
  expect(await page.locator('#overview-analytics .recl li').count()).toBeGreaterThan(0);
  await openProfile(page);
  await expect(page.locator('#sub')).toBeVisible();
  await expect(page.locator('#sub')).toContainText(' · с ');
});

test('цифры в тексте пропорциональные (без «дыр» вокруг 1), в таблицах — моноширинные', async ({page, repo, errors}) => {
  await page.goto('/app/');
  expect(await page.locator('body').evaluate(b => getComputedStyle(b).fontVariantNumeric)).toBe('proportional-nums');
  await openProfile(page);
  await expect(page.locator('#sub')).toBeVisible();
  expect(await page.locator('#sub').evaluate(b => getComputedStyle(b).fontVariantNumeric)).toBe('proportional-nums');
  await page.goto('/app/#growth');
  if(await page.locator('#detail').isHidden())await page.locator('#list .ex').first().click(); // на телефоне упражнение открывается отдельным экраном
  await expect(page.locator('#detail td.n').first()).toBeVisible();
  expect(await page.locator('#detail td.n').first().evaluate(b => getComputedStyle(b).fontVariantNumeric)).toBe('tabular-nums');
});
