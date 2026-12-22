// Повреждённые записи в дневнике (#123): запись «другой тренировки» с блоком без обязательных полей
// не должна ломать загрузку всего дневника. Такие блоки пропускаются при показе и расчётах,
// в файле ничего не меняется, а человек видит понятное сообщение.
import {test, expect, withToken, addBtn} from './fixtures.js';

const BAD = [
  {id: 'b1', date: '2026-11-18', type: 'run', min: 30, blocks: [{kind: 'intervals'}]},
  {id: 'b2', date: '2026-11-19', type: 'swim', min: 20, blocks: [{kind: 'intervals', items: 'x'}, null]},
  {id: 'b3', date: '2026-11-20', type: 'crossfit', min: 15, blocks: [{kind: 'rounds'}, {kind: 'holds', items: [null, {s: 30}]}]},
  {id: 'b4', date: '2026-11-21', type: 'mixed', min: 40, blocks: [{kind: 'sets'}, {kind: 'nope'}, {kind: 'intervals', items: [{m: 1000, s: 300}]}]},
  {id: 'b5', date: '2026-11-22', type: 'yoga', min: 25, blocks: 'не список'},
];

test('повреждённые блоки «другой тренировки» не ломают загрузку и видны как предупреждение', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, acts: structuredClone(BAD)};
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await expect(page.locator('.msg').filter({hasText: 'повреждён'})).toBeVisible();
  await page.goto('/app/#journal');
  await page.locator('#jall').click();
  await expect(page.locator('#wk')).toContainText('1 км'); // уцелевший отрезок смешанной тренировки
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toContainText('Сохранено');
  // в GitHub не уходит «исправленная» версия: повреждённые записи остаются как были
  expect(repo.data.profile.acts).toEqual(BAD);
});

test('при следующих синхронизациях повреждённые записи не удаляются и не перезаписываются', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, acts: structuredClone(BAD)};
  await withToken(page);
  await page.goto('/app/#body');
  await expect(page.locator('#st')).toContainText('Сохранено');
  // новая запись: дневник целиком уходит в GitHub
  await (await page.locator('#badd').isVisible() ? page.locator('#badd') : addBtn(page)).click();
  await page.locator('#b_d').fill('2030-02-01');
  await page.locator('#b_w').fill('61,4');
  await page.locator('#bform button[type=submit]').click();
  await expect.poll(() => repo.puts.length).toBeGreaterThan(0);
  await expect.poll(() => repo.data.body.some(m => m.date === '2030-02-01')).toBe(true);
  expect(repo.data.profile.acts).toEqual(BAD);
  // смена цели — операция над анкетой: список других тренировок она не трогает
  const n = repo.puts.length;
  await page.goto('/app/#profile');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(repo.puts.length).toBeGreaterThanOrEqual(n);
  for (const p of repo.puts) {
    const d = JSON.parse(Buffer.from(p.content, 'base64').toString('utf8'));
    expect(d.profile.acts).toEqual(BAD);
  }
});
