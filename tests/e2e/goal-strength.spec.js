import {test, expect, withToken} from './fixtures.js';

for (const colorScheme of ['light', 'dark']) {
  test('Цели без ложных достижений — ' + colorScheme, async ({page, repo, errors}) => {
    const exercises = ['Болгарские выпады', 'Подтягивания в гравитроне', 'Жим лёжа'];
    repo.data.profile.goals = exercises.map((ex, i) => ({id: 'g' + i, ex, w: 10, r: 8}));
    repo.data.workouts = [{id: 'w', date: '2026-11-01', gym: 'A',
      items: exercises.map((ex, i) => ({ex, s: 1, r: 8, w: 30, wt: i ? 'total' : 'arm'}))}];
    await page.emulateMedia({colorScheme});
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const goals = page.locator('#bento .ovgoals li');
    for (const [i, ex] of exercises.entries()) {
      await expect(goals.filter({hasText: ex}).locator('.gp')).toHaveText(i === 2 ? '✓' : '—');
    }
  });
}
