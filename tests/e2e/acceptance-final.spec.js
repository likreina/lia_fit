import {test, expect, withToken} from './fixtures.js';

const dates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'];
const workouts = items => items.map((item, i) => ({id: 'w' + i, date: dates[i], gym: 'A',
  items: [{ex: 'Жим лёжа', s: 1, w: 50, r: 8, ...item}]}));

for (const on of [false, true]) {
  test('B-03: самочувствие в Прогрессе, цикл ' + on, async ({page, repo, errors}) => {
    await page.setViewportSize({width: 320, height: 740});
    repo.data.profile.sex = 'f';
    repo.data.workouts = workouts([{ex: 'Подтягивания в гравитроне'}, {ex: 'Болгарские выпады', wt: 'arm'}, {r: 11}, {}]);
    await page.addInitScript(({on, dates}) => {
      localStorage.lia_cycle = JSON.stringify({on, periods: [{start: dates[0]}]});
      localStorage.lia_well = JSON.stringify({days: Object.fromEntries(dates.map((d, i) => [d, {mood: String(4 - i)}]))});
    }, {on, dates});
    await withToken(page);
    await page.goto('/app/#sports');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const section = page.locator('#spt .gcyc');
    await expect(section).toBeVisible();
    await expect(section.locator('caption', {hasText: 'По фазам цикла'})).toHaveCount(on ? 1 : 0);
    const mood = section.getByRole('table', {name: /По самочувствию/});
    await expect(mood.locator('tbody tr td:nth-child(3)')).toHaveText(['—', '—', '—', '100 %']);
    await expect(section).toContainText('Недостаточно данных');
    expect(await mood.evaluate(e => e.getBoundingClientRect().right <= innerWidth)).toBe(true);
    await page.evaluate(() => { location.hash = 'growth'; });
    await expect(section).toHaveCount(0);
    await page.evaluate(() => { location.hash = 'sports'; });
    await expect(mood).toBeVisible();
  });
}

for (const [lang, label, note] of [
  ['ru', 'Тренировки 2 из 3', 'Для 11 и более'],
  ['en', 'Workouts 2 of 3', 'For 11 or more'],
  ['de', 'Trainings 2 von 3', 'Ab 11 Wiederholungen'],
]) {
  test('B-06/07: кольцо без питания и сводка для печати · ' + lang, async ({page, repo, errors}) => {
    await page.clock.setFixedTime(new Date('2026-12-10T14:00:00'));
    repo.data.workouts = workouts([{}, {w: 55}]);
    await page.addInitScript(l => { localStorage.lia_lang = l; window.open = () => null; }, lang);
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText({ru: 'Сохранено', en: 'Saved', de: 'Gespeichert'}[lang], {timeout: 15000});
    await expect(page.locator('#today-stat-train + .today-stat-value .sr')).toHaveText(label);
    await page.evaluate(() => { location.hash = 'journal'; });
    await page.locator('.jfilt summary').click();
    await page.locator('#jsum').click();
    await expect(page.locator('#jsumout')).toContainText(note);
    await page.locator('[data-jsumpdf]').click();
    await expect(page.frameLocator('iframe').locator('.notes')).toContainText(note);
  });
}
