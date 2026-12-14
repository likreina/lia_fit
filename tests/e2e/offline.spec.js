import {test, expect} from './fixtures.js';

test.use({serviceWorkers: 'allow'});

test('дневник открывается без сети после первого визита', async ({page, context, repo, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'достаточно одного браузера');
  await page.goto('/app/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // теперь страница под контролем сервис-воркера
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('STREBIVO');
  await expect(page.getByRole('heading', {name: 'Сегодня', level: 1})).toBeVisible();
  await expect(page.locator('#bento .today-summary').first()).toBeVisible();
  await expect(page.locator('#ovtoday .primary')).toBeVisible();
  await context.setOffline(false);
});
