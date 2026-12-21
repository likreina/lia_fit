// Экран не ездит вбок: на телефоне ширина страницы равна ширине экрана — на всех вкладках,
// в окне тренировки с длинными названиями и во всплывающих окнах.
import {test, expect, withToken, startJournalWorkout} from './fixtures.js';
import {chooseWorkoutExercise} from './v2/ux04-test-tools.js';

const TABS = ['progress', 'journal', 'program', 'library', 'other', 'steps', 'food', 'supps', 'growth', 'muscles', 'body', 'profile', 'health', 'cycle'];
const WIDTHS = [320, 360, 390, 430];

// что вылезает за правый край экрана (кроме того, что лежит внутри своей прокрутки)
const overflow = page => page.evaluate(() => {
  const W = document.documentElement.clientWidth, bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]') || el.classList.contains('sr')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= W + 1) continue;
    let a = el.parentElement, clipped = false;
    for (; a && a !== document.body; a = a.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX) && a.getBoundingClientRect().right <= W + 1) { clipped = true; break; }
    if (!clipped) bad.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + [...el.classList].join('.')) + ' → ' + Math.round(r.right));
  }
  return {W, sw: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 5)};
});

test.describe('ширина страницы равна ширине экрана', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'только телефон'));

  for (const w of WIDTHS) test(`${w} px: все вкладки`, async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
    await page.setViewportSize({width: w, height: 760});
    await page.addInitScript(() => localStorage.setItem('lia_disc', '1'));
    await withToken(page);
    for (const t of TABS) {
      await page.goto('/app/#' + t);
      await expect(page.locator(`#tab-${t}`)).toBeVisible();
      const r = await overflow(page);
      expect(r.sw, `вкладка ${t}: ${r.bad.join(', ')}`).toBeLessThanOrEqual(r.W);
      expect(r.bad, `вкладка ${t}`).toEqual([]);
    }
  });

  // Лия 21.12: «Силовые» на узком планшете (между телефоном и боковым меню) уезжали вбок.
  for (const w of [480, 500, 540]) test(`${w} px: Прогресс → Силовые`, async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
    await page.setViewportSize({width: w, height: 900});
    await page.addInitScript(() => localStorage.setItem('lia_disc', '1'));
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#tab-growth')).toBeVisible();
    const r = await overflow(page);
    expect(r.sw, `Силовые ${w} px: ${r.bad.join(', ')}`).toBeLessThanOrEqual(r.W);
    expect(r.bad, `Силовые ${w} px`).toEqual([]);
  });

  for (const w of WIDTHS) test(`${w} px: тренировка с длинными названиями`, async ({page, repo, errors}) => {
    await page.setViewportSize({width: w, height: 760});
    await page.addInitScript(() => localStorage.setItem('lia_disc', '1'));
    await withToken(page);
    await page.goto('/app/#journal');
    await startJournalWorkout(page);
    for (const n of ['Разведение гантелей лёжа на наклонной скамье', 'Жим одной ногой, тренажёр 45° с блинами', 'Присед со штангой']) {
      if(!(await page.locator('#lv_q').isVisible()))await page.locator('[data-live-search]').click();
      await page.locator('#lv_q').fill(n);
      await page.locator('#lv_q').press('Enter');
    }
    const ex=await chooseWorkoutExercise(page,0);
    await ex.locator('[data-f=w][data-k="0"]').fill('31,25');
    await ex.locator('[data-f=w][data-k="0"]').press('Tab');
    await ex.locator('[data-more]').click();
    await ex.locator('[data-stp]').click();
    await page.locator('#lv_rbtn').click();
    const r = await overflow(page);
    expect(r.bad).toEqual([]);
    const dlg = await page.locator('#lv .dlg').evaluate(d => [d.scrollWidth, d.clientWidth]);
    expect(dlg[0]).toBeLessThanOrEqual(dlg[1]);
    // название упражнения целиком: переносится, а не обрезается
    const h = await ex.locator('h3').evaluate(e => [e.scrollWidth, e.clientWidth]);
    expect(h[0]).toBeLessThanOrEqual(h[1]);
  });
});
