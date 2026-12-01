import {test, expect, withToken} from './fixtures.js';

test.describe('обзор', () => {
  test('«Что сегодня»: давно не тренированные мышцы и тренировка, которую можно повторить', async ({page, repo, errors}) => {
    await page.clock.setFixedTime(new Date('2026-12-08T10:00:00'));
    await page.goto('/app/');
    await expect(page.locator('#ovtoday h3')).toHaveText('Что сегодня');
    await expect(page.locator('#ovtoday .ovstale li').first()).toContainText(/дн/);
    const rep = page.locator('#ovtoday [data-ovrep]');
    if (await rep.count()) {
      await rep.click();
      await expect(page.locator('#ov')).toBeVisible();
      expect(await page.locator('#rows .row').count()).toBeGreaterThan(0);
    }
  });

  test('итоги: цель на неделю, серия, переключение периода, цели упражнений', async ({page, repo, errors}) => {
    await withToken(page);
    await page.clock.setFixedTime(new Date('2026-11-30T20:00:00'));
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await expect(page.locator('#ovsum .fpgrid')).toContainText('Тренировок');
    await page.locator('#ovsum [data-op="30"]').click();
    await expect(page.locator('#ovsum [data-op="30"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#ovsum [data-wg="1"]').click();
    await expect(page.locator('#ovsum .ovgoal b').first()).toHaveText('4');
    await expect.poll(() => repo.data.profile?.wgoal).toBe(4);
    await page.locator('#og_ex').selectOption('Ягодичный мост');
    await page.locator('#og_w').fill('80');
    await page.locator('#og_r').fill('8');
    await page.locator('#ovgf button[type=submit]').click();
    await expect(page.locator('#ovsum .ovgoals li')).toContainText('Ягодичный мост — 80 кг × 8');
    await expect.poll(() => repo.data.profile?.goals?.length).toBe(1);
    await page.locator('#ovsum [data-gdel]').click();
    await expect(page.locator('#ovsum .ovgoals li')).toHaveCount(0);
  });

  test('в форме — совет прогрессии', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await page.locator('#add').click();
    await page.locator('#rows .row select.exs').first().selectOption('Боковые отведения');
    await expect(page.locator('#rows .row .hint').first()).toContainText('Прошлый раз');
  });
});
