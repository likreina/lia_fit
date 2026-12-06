import {test, expect, withToken} from './fixtures.js';

// Свои периоды: «Рост силы» показывает только упражнения из выбранных дат, «Мышцы» и «Обзор» считают за них
test('рост силы за свои даты — в списке только упражнения из этого периода', async ({page, repo, errors}) => {
  await page.goto('/app/#growth');
  await expect(page.locator('h2.tabh', {hasText: 'Рост силы'})).toBeVisible();
  await expect(page.locator('#list .ex', {hasText: 'Скорпион'})).toHaveCount(1);
  await page.locator('#gper [data-gp=custom]').click();
  await expect(page.locator('#gpd')).toBeVisible();
  await page.locator('#gp_f').fill('2026-09-15');
  await page.locator('#gp_t').fill('2026-09-17');
  await page.locator('#gp_t').dispatchEvent('change');
  await expect(page.locator('#list .ex', {hasText: 'Скорпион'})).toHaveCount(0);
  await expect(page.locator('#list .ex', {hasText: 'Верхний блок, параллельный хват'})).toHaveCount(1);
  await expect(page.locator('#list .ex')).toHaveCount(5);
  // выбор запоминается
  await page.reload();
  await expect(page.locator('#gper [data-gp=custom]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#list .ex')).toHaveCount(5);
});

test('мышцы и обзор: свои даты', async ({page, repo, errors}) => {
  await page.goto('/app/#muscles');
  await page.locator('#mper [data-per=custom]').click();
  await page.locator('#mp_f').fill('2026-10-01');
  await page.locator('#mp_t').fill('2026-10-31');
  await page.locator('#mp_t').dispatchEvent('change');
  await expect(page.locator('#msum')).toContainText('период 01.10 — 31.10');
  await page.goto('/app/');
  await page.locator('#bento [data-op=custom]').click();
  await page.locator('#op_f').fill('2026-10-01');
  await page.locator('#op_t').fill('2026-10-31');
  await page.locator('#op_t').dispatchEvent('change');
  await expect(page.locator('#bento .kl').first()).toContainText('01.10 — 31.10');
});

test('сохранение: правки подряд уходят одной записью, повторная — без скачивания дневника', async ({page, repo, errors}) => {
  await withToken(page);
  const gets = [];
  page.on('request', r => { if (r.url().includes('api.github.com') && r.method() === 'GET') gets.push(r.url()); });
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const g0 = gets.length, p0 = repo.puts.length;
  await page.locator('#bento [data-wg="1"]').click();
  await page.locator('#bento [data-wg="1"]').click();
  await expect(page.locator('#st')).toContainText('Сохранено');
  await expect.poll(() => repo.data.profile.wgoal).toBe(5);
  expect(repo.puts.length - p0).toBe(1);
  await page.locator('#bento [data-wg="-1"]').click();
  await expect.poll(() => repo.data.profile.wgoal).toBe(4);
  expect(repo.puts.length - p0).toBe(2);
  expect(gets.length).toBe(g0);
});
