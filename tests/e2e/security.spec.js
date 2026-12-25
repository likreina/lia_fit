// Регрессия безопасности (CodeQL js/xss-through-dom): данные дневника, резервной копии и сохранённой тренировки
// попадают в разметку только экранированными. В каждое место, найденное CodeQL, подставляется HTML,
// который выполнил бы код, если бы его вставили как разметку.
import {test, expect} from './fixtures.js';
import {withToken} from './fixtures.js';

const XSS = '"><img src=x data-xss="1" onerror="window.__xss=1">';
const injected = page => page.evaluate(() => ({run: !!window.__xss, el: document.querySelectorAll('[data-xss]').length}));

test('цель по упражнению и замер с HTML в данных показываются текстом', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, goals: [{id: 'g1', ex: 'Ягодичный мост', w: 80, r: XSS}]};
  repo.data.body = [{id: 'm1', date: XSS, w: 60}, {id: 'm2', date: '2026-11-01', w: 61, n: XSS}];
  await withToken(page);
  await page.goto('/app/#sports');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await expect(page.locator('#overview-analytics .ovgoals li')).toContainText('<img');
  await page.goto('/app/#body');
  await expect(page.locator('#btb')).toContainText('img');
  expect(await injected(page)).toEqual({run: false, el: 0});
});

test('сохранённая тренировка с HTML в типе подхода не внедряет разметку', async ({page, repo, errors}) => {
  await page.addInitScript(x => {
    const cur = {t0: Date.now(), title: 'Тренировка', gym: 'Зал 1', list: [{ex: 'Ягодичный мост', sets: [{w: 40, r: 10, k: x, done: x}]}]};
    localStorage.setItem('lia_live', JSON.stringify({ts: Date.now(), cur, drafts: []}));
  }, XSS);
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  await expect(page.locator('#lv')).toBeVisible();
  const row = page.locator('#lv_list .lvx tbody tr').first();
  await expect(row).toHaveClass(/st-n/); // неизвестный тип подхода считается рабочим
  await expect(row.locator('.lvok')).toHaveAttribute('aria-pressed', 'true');
  expect(await injected(page)).toEqual({run: false, el: 0});
});

test('другая тренировка с HTML в названии блока, задании и RPE показывается текстом', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, acts: [
    {id: 'a1', date: '2026-11-20', type: 'crossfit', min: 20, rpe: XSS, blocks: [{kind: 'rounds', mode: 'amrap', n: 3, work: 600, rest: 0, task: XSS}]},
    {id: 'a2', date: '2026-11-21', type: 'run', min: 30, blocks: [{kind: 'intervals', label: XSS, dur: 600, items: [{m: 1000, s: 300}]}, {kind: 'holds', label: XSS, dur: 60, items: [{name: XSS, s: 60}]}]},
  ]};
  await withToken(page);
  await page.goto('/app/#journal');
  await page.locator('#jall').click(); // записи старше двух последних недель
  for(const id of ['a1','a2']){
    const opener=page.locator('#wk [data-aid='+JSON.stringify(id)+'] [data-card]');
    await opener.click();
    await expect(page.locator('#workoutDetailBody')).toContainText('<img');
    expect(await injected(page)).toEqual({run: false, el: 0});
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  }
});

test('переключатель языка на лендинге ведёт только на языки из списка', async ({page}) => {
  await page.goto('/');
  const sel = page.locator('#langsel');
  await expect(sel.locator('option')).toHaveCount(3);
  // подменённое значение (не из списка) игнорируется: адрес не меняется
  await sel.evaluate(s => { const o = new Option('x', 'javascript:window.__xss=1//'); s.add(o); s.value = o.value; s.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(300);
  expect(new URL(page.url()).pathname).toBe('/');
  expect(await page.evaluate(() => !!window.__xss)).toBe(false);
});
