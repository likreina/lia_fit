import {test, expect, withToken} from './fixtures.js';

for (const [ex, wt] of [['Болгарские выпады', 'arm'], ['Подтягивания в гравитроне', 'total']]) {
  test('F-01/F-02: запись видна в истории без ≈1ПМ — ' + ex, async ({page, repo, errors}) => {
    repo.data.workouts = [{id: 'w', date: '2026-11-01', gym: 'A', items: [{ex, wt, r: 8, s: 1, w: 30}]}];
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await page.locator('#list .ex', {hasText: ex}).first().click();
    const row = page.locator('#detail tbody tr').filter({has: page.locator('[data-ie="w"]')});
    await expect(row.locator('td').nth(3)).toContainText('30');
    await expect(row.locator('td').nth(4)).toHaveText('—');
  });
}
