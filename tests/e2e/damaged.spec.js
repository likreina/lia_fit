// Повреждённые записи в дневнике (#123): запись «другой тренировки» с блоком без обязательных полей
// не должна ломать загрузку всего дневника. Такие блоки пропускаются при показе и расчётах,
// в файле ничего не меняется, а человек видит понятное сообщение.
import {test, expect, withToken} from './fixtures.js';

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
  await expect(page.locator('#wk')).toContainText('1 км'); // уцелевший отрезок смешанной тренировки
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toContainText('Сохранено');
  // в GitHub не уходит «исправленная» версия: повреждённые записи остаются как были
  expect(repo.data.profile.acts).toEqual(BAD);
});
