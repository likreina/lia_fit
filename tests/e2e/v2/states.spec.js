import {test, expect} from '../fixtures.js';

test('first launch offers three ways to start', async ({page}) => {
  await page.goto('/app/');
  const first = page.locator('.firstrun');
  await expect(first).toContainText('Дневник пока пуст');
  await expect(first.locator('li button')).toHaveCount(3);
  await page.evaluate(() => document.querySelector('.ov.on [data-close]')?.click());
  await first.locator('[data-qa="first-import"]').click();
  await expect(page.locator('#djv')).toHaveClass(/on/);
});

test('a broken module shows the load error screen with a data copy', async ({page}) => {
  await page.route(/\/assets\/js\/app\.js/, route => route.abort());
  await page.goto('/app/');
  await expect(page.locator('#bootfail h1')).toHaveText('Не удалось открыть дневник');
  await expect(page.locator('#bootfail header img')).toHaveJSProperty('complete', true);
  expect(await page.locator('#bootfail header img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Скачать копию данных'}).click();
  expect((await download).suggestedFilename()).toMatch(/^strebivo-copy-.*\.json$/);
});

test('offline shows the banner and going online hides it', async ({page, context}) => {
  await page.goto('/app/');
  await expect(page.locator('#offbar')).toBeHidden();
  await context.setOffline(true);
  await expect(page.locator('#offbar')).toHaveText('Нет сети. Записи сохранятся на устройстве.');
  await context.setOffline(false);
  await expect(page.locator('#offbar')).toBeHidden();
});
