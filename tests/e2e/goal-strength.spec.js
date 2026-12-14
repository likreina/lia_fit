import {test, expect, withToken} from './fixtures.js';

for (const colorScheme of ['light', 'dark']) {
  test('Цели без ложных достижений — ' + colorScheme, async ({page, repo, errors}) => {
    const exercises = ['Болгарские выпады', 'Подтягивания в гравитроне', 'Жим лёжа'];
    repo.data.profile.goals = exercises.map((ex, i) => ({id: 'g' + i, ex, w: 10, r: 8}));
    repo.data.workouts = [{id: 'w', date: '2026-11-01', gym: 'A',
      items: exercises.map((ex, i) => ({ex, s: 1, r: 8, w: 30, wt: i ? 'total' : 'arm'}))}];
    await page.emulateMedia({colorScheme});
    await withToken(page);
    await page.goto('/app/#sports');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const goals = page.locator('#overview-analytics .ovgoals li');
    for (const [i, ex] of exercises.entries()) {
      await expect(goals.filter({hasText: ex}).locator('.gp')).toHaveText(i === 2 ? '✓' : '—');
    }
  });
}

test('B-01: оценка не заменяет факт', async ({page, repo, errors}) => {
  const goals = ['Жим лёжа', 'Присед со штангой', 'Ягодичный мост'].map((ex, i) => ({id: 'g' + i, ex, w: 50, r: i ? 12 : 8}));
  repo.data.profile.goals = goals;
  repo.data.workouts = [{id: 'w', date: '2026-12-01', gym: 'A',
    items: goals.map(({ex}, i) => ({ex, s: 1, w: [75, 45, 55][i], r: i ? 12 : 5}))}];
  await withToken(page);
  await page.goto('/app/#sports');
  await expect(page.locator('#overview-analytics .ovgoals .gp')).toHaveText(['≈100%', '90%', '✓']);
  await expect(page.locator('#overview-analytics .ovgoals .done')).toHaveCount(1);
});
