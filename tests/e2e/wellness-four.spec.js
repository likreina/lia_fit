import {wellnessDays} from '../fixtures/wellness.js';
import {test, expect, withToken, openProfileActions} from './fixtures.js';
import {readFileSync} from 'node:fs';

test('B-03: «Отлично» сохраняется после перезагрузки и восстановления из JSON', async ({page, repo, errors}) => {
  const date = '2026-12-10';
  await page.clock.setFixedTime(new Date(date + 'T14:00:00'));
  await page.addInitScript(days => {
    if (!localStorage.lia_well) localStorage.lia_well = JSON.stringify({v: 1, days});
  }, {...wellnessDays, [date]: {...wellnessDays[date], mood: '1'}});
  await page.goto('/app/');
  const excellent = page.locator('.wmood [data-wmood="4"]');
  const stored = () => page.evaluate(d => JSON.parse(localStorage.lia_well || '{}').days?.[d]?.mood, date);
  await page.locator('[data-qa=edit-mood]').click();
  await excellent.click();
  await expect(page.locator('[data-today-mood]')).toHaveText('отлично');
  expect(await stored()).toBe('4');
  await page.reload();
  await expect(page.locator('[data-today-mood]')).toHaveText('отлично');
  await expect(page.locator('#splash')).toBeHidden();
  await openProfileActions(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: 'Резервная копия', exact: true}).click()]);
  const buffer = readFileSync(await download.path());
  expect(JSON.parse(buffer).local.well.days).toEqual(wellnessDays);
  // Изменить значение, чтобы проверка не прошла за счёт оставшейся локальной отметки.
  const today = page.locator('#dock [data-grp="today"]:visible');
  await today.click();
  await expect(page).toHaveURL(/#progress$/);
  await expect(page.locator('[data-today-mood]')).toHaveText('отлично');
  await page.locator('[data-qa=edit-mood]').click();
  await page.locator('.wmood [data-wmood="2"]').click();
  expect(await stored()).toBe('2');
  await page.evaluate(() => localStorage.removeItem('lia_well'));
  await openProfileActions(page);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', {name: 'Загрузить копию', exact: true}).click(),
  ]);
  await chooser.setFiles({name: 'synthetic.json', mimeType: 'application/json', buffer});
  // F2: замена копией — после предпросмотра и подтверждения
  await expect(page.locator('#fixt')).toHaveText('Заменить дневник копией?');
  await page.locator('#fixok').click();
  await expect.poll(stored).toBe('4');
  await today.click();
  await expect(page).toHaveURL(/#progress$/);
  await page.reload();
  await expect(page.locator('[data-today-mood]')).toHaveText('отлично');
  expect(await page.evaluate(() => JSON.parse(localStorage.lia_well).days)).toEqual(wellnessDays);
});

for (const [date, values] of Object.entries(wellnessDays)) {
  test('B-03: без цикла, редактирование и перезагрузка, настроение ' + values.mood, async ({page, repo, errors}) => {
    await page.clock.setFixedTime(new Date(date + 'T14:00:00'));
    await page.goto('/app/');
    const card = page.locator('.wmood');
    const mood = n => card.locator('[data-wmood="' + n + '"]');
    const score = k => card.locator('[data-wsc="' + k + '"][data-v="' + values[k] + '"]');
    const keys = ['sleep', 'energy', 'sore', 'stress'];
    const read = () => page.evaluate(d => JSON.parse(localStorage.lia_well).days[d], date);
    await expect(card.locator('[data-wmood]')).toHaveCount(4);
    const previous = values.mood === '4' ? '1' : '4';
    await mood(previous).click();
    await page.locator('[data-qa=edit-mood]').click();
    await card.locator('.wmore').click();
    for (const k of keys) {
      await expect(card.locator('[data-wsc="' + k + '"]')).toHaveCount(3);
      await score(k).click();
    }
    expect(await read()).toEqual({mood: previous});
    await card.locator('[data-wsave]').click();
    const expected = Object.fromEntries(keys.map(k => [k, values[k]]));
    expect(await read()).toEqual({...expected, mood: previous});
    await page.reload();
    await page.locator('[data-qa=edit-mood]').click();
    await expect(mood(previous)).toHaveAttribute('aria-pressed', 'true');
    await mood(values.mood).click();
    expect(await read()).toEqual({...expected, mood: values.mood});
    await page.reload();
    await page.locator('[data-qa=edit-mood]').click();
    await expect(mood(values.mood)).toHaveAttribute('aria-pressed', 'true');
    await card.locator('.wmore').click();
    for (const k of keys) await expect(score(k)).toHaveAttribute('aria-pressed', 'true');
    expect(await read()).toEqual({...expected, mood: values.mood});
  });
}

test('B-03: миграция четырёх оценок из цикла, история и аналитика без фаз', async ({page, repo, errors}) => {
  const dates = Object.keys(wellnessDays);
  await page.clock.setFixedTime(new Date('2026-12-10T14:00:00'));
  const days = Object.fromEntries(dates.map(d => [d, {mood: wellnessDays[d].mood}]));
  await page.addInitScript(days => {
    if (!localStorage.lia_cycle) localStorage.lia_cycle = JSON.stringify({on: false, days});
  }, days);
  repo.data.workouts = dates.map((date, i) => ({date, id: 'w' + i, gym: 'A', items: [{ex: 'Жим лёжа', s: 1, w: 50, r: 8}]}));
  await withToken(page);
  await page.goto('/app/#recovery');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(await page.evaluate(() => JSON.parse(localStorage.lia_well).days)).toEqual(days);
  expect(await page.evaluate(() => JSON.parse(localStorage.lia_cycle).days)).toEqual(days);
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  const recovery=page.locator('#recoveryView'), backwards=recovery.getByRole('button',{name:'Предыдущий день'});
  for (const [index,label] of ['отлично','хорошо','так себе','плохо'].entries()) {
    if(index)await backwards.press('Space');
    await expect(recovery.getByRole('status')).toContainText(label);
  }
  await expect(recovery.getByText('Цикл не отслеживается')).toBeVisible();
  await expect(recovery.getByText(/Отмечено дней.*4 из 28/)).toBeVisible();
  await expect(recovery.getByText(/Мало данных.*нужно 7 дней.*сейчас 4/)).toBeVisible();
  await expect(recovery.getByRole('table')).toHaveCount(0);
});
