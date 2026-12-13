import {test, expect} from '@playwright/test';

test.use({serviceWorkers:'allow'});
test('D5 · стенд не попадает в Cache Storage, демо открывается офлайн', async ({page,context}) => {
  await page.goto('/test/app/?demo');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.goto('/test/ui/');
  await expect(page.locator('#weight')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const paths = await page.evaluate(async () => {
    const entries = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) entries.push(new URL(request.url).pathname);
    }
    return entries;
  });
  expect(paths).toContain('/test/app/');
  expect(paths.filter(path => path.startsWith('/test/ui/'))).toEqual([]);
  await context.setOffline(true);
  try {
    await page.goto('/test/app/?demo');
    await expect(page.locator('#ovtoday')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
