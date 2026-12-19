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

test('TR-08: явный пакет распознаёт контрольное фото без сети и удаляется отдельно', async ({page, context, repo, errors}, info) => {
  test.skip(!['desktop', 'mobile'].includes(info.project.name), 'контроль реального OCR в двух Chromium-профилях');
  test.setTimeout(90000);
  page.setDefaultTimeout(12000);
  await page.goto('/app/#program');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const panel = page.locator('#pg_ocr_offline');
  const remove = page.locator('#pg_ocr_remove');
  const download = page.locator('#pg_ocr_download');
  const caches = () => page.evaluate(() => window.caches.keys());
  await page.evaluate(() => window.caches.open('unrelated-test-cache'));
  expect((await caches()).filter(n => n.startsWith('strebivo-ocr:'))).toEqual([]);
  await panel.locator('summary').click();
  await expect(page.locator('#pg_ocr_size')).toContainText('Русский и английский');
  await download.click();
  await expect(remove).toBeVisible({timeout: 20000});
  await expect(page.locator('#pg_ocr_status')).toHaveText('Фото можно распознавать без интернета.');

  await context.setOffline(true);
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
  const upload = () => page.locator('#pg_file').setInputFiles('tests/fixtures/ocr-text.png');
  await upload();
  await expect(page.locator('#pgv')).toBeVisible({timeout: 25000});
  await expect(page.locator('#pgform .pg_ex').first()).toHaveAccessibleName(/Присед в Смите/);
  await expect(page.locator('#pgform .pg_c[data-w="0"]').first()).toHaveValue(/^3\D+10$/);
  await page.locator('#pg_cancel').click();
  await panel.locator('summary').click();
  await remove.click();
  await expect(download).toBeDisabled();
  expect(await caches()).toContain('unrelated-test-cache');
  expect((await caches()).some(n => n.startsWith('strebivo-ocr:'))).toBe(false);

  await upload();
  await expect(page.locator('#pg_st')).toContainText('Офлайн-пакет не скачан.');
  await expect(page.locator('#pgv')).toBeHidden();
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
