import {test, expect, withToken} from './fixtures.js';
import {chooseWorkoutExercise,confirmLiveWorkout} from './v2/ux04-test-tools.js';

test('F-04: обычная амплитуда после последнего подхода не меняет выполненный присед', async ({page, repo, errors}) => {
  repo.data.workouts = [];
  await page.addInitScript(() => {
    const cur = {t0: Date.now(), title: 'Тест', gym: 'A', list: [
      {ex: 'Присед в Смите глубокий', sets: [{w: 40, r: 8, done: true, k: 'n'}]},
    ]};
    localStorage.setItem('lia_live', JSON.stringify({ts: Date.now(), cur, drafts: []}));
  });
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  const rows = page.locator('#lv_list .lvx');
  const first = rows.first();
  await first.locator('[data-var]').click();
  await first.locator('[data-cond="rom"][data-cs=""]').click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1).locator('.lvok')).toHaveAttribute('aria-pressed', 'false');
  await expect(rows.nth(1).locator('[data-cond="rom"][data-cs=""]')).toHaveAttribute('aria-pressed', 'true');
  const completed=await chooseWorkoutExercise(page,0);
  await completed.locator('[data-var]').click();
  await expect(completed.locator('[data-cond="rom"][data-cs="deep"]')).toHaveAttribute('aria-pressed','true');
  await confirmLiveWorkout(page);
  await expect(page.locator('#lv')).toBeHidden();
  await expect.poll(() => repo.data.workouts.find(w => w.items.some(i => i.ex === 'Присед в Смите глубокий'))?.items)
    .toMatchObject([{ex: 'Присед в Смите глубокий', w: 40, r: 8}]);
});
