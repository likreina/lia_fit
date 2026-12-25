import {test, expect, withToken, openStrengthList} from './fixtures.js';

for (const [ex, wt] of [['Болгарские выпады', 'arm'], ['Подтягивания в гравитроне', 'total']]) {
  test('F-01/F-02: запись видна в истории без ≈1ПМ — ' + ex, async ({page, repo, errors}) => {
    repo.data.workouts = [{id: 'w', date: '2026-11-01', gym: 'A', items: [{ex, wt, r: 8, s: 1, w: 30}]}];
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await openStrengthList(page);
    await page.locator('#list .ex', {hasText: ex}).first().click();
    const row = page.locator('#detail tbody tr').filter({has: page.locator('[data-ie="w"]')});
    await expect(row.locator('td').nth(3)).toContainText('30');
    await expect(row.locator('td').nth(4)).toHaveText('—');
  });
}

test('Восстановление старой копии и повторная загрузка сохраняют исходный вес и назначение', async ({page, repo, errors}) => {
  const item = {ex: 'Болгарские выпады', wt: 'arm', w: 5, r: 8, s: 3};
  const workout = {id: 'legacy', date: '2026-10-01', gym: 'A', dur: 25, items: [item]};
  const assignment = {ex: item.ex, src: 'Болгарские выпады', plan: [{s: 3, r: 8, raw: '3×8'}]};
  const program = {id: 'p1', name: 'Тест', weeks: 1, days: [{name: 'A', items: [assignment]}], done: [], status: 'done'};
  const backup = {v: 2, workouts: [workout], body: [], profile: {programs: [program], pseed: 2, wgoal: 3}};
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  // F2: замена дневника копией идёт только после предпросмотра и подтверждения
  await page.locator('#imp').setInputFiles({name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup))});
  await expect(page.locator('#fixt')).toHaveText('Заменить дневник копией?');
  await page.locator('#fixok').click();
  await expect.poll(() => repo.data.workouts.map(w => w.id)).toEqual(['legacy']);
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(repo.data.workouts).toEqual([workout]);
  expect(repo.data.profile.programs[0].days[0].items[0]).toMatchObject(assignment);
  await page.goto('/app/#growth');
  await openStrengthList(page);
  await page.locator('#list .ex', {hasText: item.ex}).first().click();
  await expect(page.locator('#detail')).toContainText('неуточнённым числом гантелей');
});
