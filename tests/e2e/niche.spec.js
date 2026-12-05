import {test, expect, DATA, withToken} from './fixtures.js';

test('шаблон: сохранить тренировку из журнала и начать по нему', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#wk article [data-tpl]').first().click();
  await expect(page.locator('#tpls [data-tgo]')).toHaveCount(1);
  await expect.poll(() => repo.data.profile?.templates?.length).toBe(1);
  await page.locator('#tpls [data-tgo]').click();
  await expect(page.locator('#dt')).toHaveText('По шаблону');
  expect(await page.locator('#rows .row').count()).toBe(repo.data.profile.templates[0].items.length);
  await page.keyboard.press('Escape');
  await page.locator('#tpls [data-tdel]').click();
  await expect(page.locator('#tpls [data-tgo]')).toHaveCount(0);
});

test('цикл: по желанию, только на устройстве, фаза видна в «Обзоре»', async ({page, repo, errors}) => {
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-11-12T10:00:00'));
  await page.goto('/app/#food');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#fgoal summary').click();
  await page.locator('#cy_start').fill('2026-11-01');
  await page.locator('#cy_len').fill('28');
  await page.locator('#cy_on').check();
  await page.goto('/app/');
  await expect(page.locator('#ovtoday .cyline')).toContainText('День 12 цикла');
  expect(JSON.stringify(repo.data)).not.toContain('cycle');
  expect(JSON.stringify(repo.puts)).not.toContain('2026-11-01');
});

test('реальный расход по весу и еде показывается, когда хватает данных', async ({page, repo, errors}) => {
  await withToken(page);
  const days = [...Array(21)].map((_, i) => { const d = new Date('2026-11-10T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  repo.data = {...structuredClone(DATA), profile: {sex: 'f', by: 1995, h: 165, goal: 'lose', rate: .5, act: 1.375},
    food: days.map((d, i) => ({id: 'f' + i, date: d, meal: 'lunch', kcal: 1700, name: 'x'})),
    body: [...DATA.body, {id: 'mA', date: '2026-11-15', w: 58, waist: null, hips: null, thigh: null, n: ''}, {id: 'mB', date: '2026-11-29', w: 57.4, waist: null, hips: null, thigh: null, n: ''}]};
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00'));
  await page.goto('/app/#food');
  await page.locator('#fgoal summary').click();
  await expect(page.locator('#presult .adapt h4')).toHaveText('Реальный расход по твоим данным');
  await expect(page.locator('#presult .adapt')).toContainText('ккал в день');
});
