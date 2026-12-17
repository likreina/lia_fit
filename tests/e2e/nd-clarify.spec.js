// П-10 · Групповое уточнение числа гантелей: предпросмотр с конкретными записями, одна операция, безопасная отмена.
// Данные выдуманные.
import {test, expect, withToken} from './fixtures.js';

const ex = 'Болгарские выпады';
const rows = [
  {id: 'n1', date: '2026-10-01', gym: 'A', items: [{ex, wt: 'arm', w: 5, r: 8, s: 3}]},
  {id: 'n2', date: '2026-10-08', gym: 'A', items: [{ex, wt: 'arm', w: 6, r: 8, s: 3}]},
  {id: 'n3', date: '2026-10-15', gym: 'A', items: [{ex, wt: 'arm', w: 6, r: 8, s: 3, nd: 1}]},
];

test('П-10 · «Все — две гантели»: предпросмотр называет записи, «Отмена» ничего не пишет, «Применить» — одна запись в облако, «Вернуть» откатывает', async ({page, repo, errors}) => {
  repo.data.workouts = structuredClone(rows);
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#list .ex', {hasText: ex}).first().click();
  const puts = repo.puts.length;
  await page.locator('#detail [data-ndall="2"]').click();
  const dlg = page.locator('#fixv');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('#fixl tbody tr')).toHaveCount(2);
  await page.locator('#fixno').click();
  await expect(dlg).toBeHidden();
  expect(repo.puts.length).toBe(puts);
  await page.locator('#detail [data-ndall="2"]').click();
  await page.locator('#fixok').click();
  await expect.poll(() => repo.data.workouts.map(w => w.items[0].nd ?? null)).toEqual([2, 2, 1]);
  expect(repo.puts.length).toBe(puts + 1);
  await page.locator('.msg button', {hasText: 'Вернуть'}).click();
  await expect.poll(() => repo.data.workouts.map(w => w.items[0].nd ?? null)).toEqual([null, null, 1]);
});
