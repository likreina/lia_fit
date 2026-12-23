import {test, expect} from './fixtures.js';

// картинка 40×60 PNG
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAA8CAIAAACb22+3AAAAOklEQVR4nO3NIQEAMAgAsPOEaBITiw4YzFZg0ZXvwj9ZxWKxWCwWi8VisVgsFovFYrFYLBaLxWLx0gC/OQHqHLmMwQAAAABJRU5ErkJggg==', 'base64');

test('фото прогресса сохраняются на устройстве и сравниваются ползунком', async ({page, repo, errors}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/app/#body');
  await expect(page.locator('#phh')).toHaveText('Фото прогресса');
  for (const d of ['2026-09-01', '2026-11-20']) {
    await page.locator('#ph_d').fill(d);
    await page.locator('#ph_f').setInputFiles({name: 'p.png', mimeType: 'image/png', buffer: png});
    await page.locator('#phform button[type=submit]').click();
    await expect(page.locator('.msg', {hasText: 'Фото сохранено'}).last()).toBeVisible();
  }
  await expect(page.locator('#ph_list .phc')).toHaveCount(2);
  await page.locator('#ph_list [data-phs]').nth(0).click();
  await page.locator('#ph_list [data-phs]').nth(1).click();
  await expect(page.locator('#ph_cmp')).toBeVisible();
  await expect(page.locator('#ph_cmp h4')).toContainText('1 сентября → 20 ноября · 80 дней');
  await expect(page.locator('#ph_cmp .phtiles')).toContainText('вес');
  await page.locator('#ph_rng').fill('20');
  await expect(page.locator('#ph_cmp .phslide')).toHaveAttribute('style', /--x:\s*20%/);
  // после перезагрузки фото на месте, в GitHub ничего не ушло
  await page.reload();
  await expect(page.locator('#ph_list .phc')).toHaveCount(2);
  expect(JSON.stringify(repo.puts)).not.toContain('image');
  await page.locator('#ph_list [data-phdel]').first().click();
  await expect(page.locator('#ph_list .phc')).toHaveCount(1);
});
