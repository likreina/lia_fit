import {test, expect, openProfile, openProfileActions, withToken} from './fixtures.js';

test('тема, язык и выбранный вид спорта сохраняются после перезагрузки', async ({page}) => {
  await page.addInitScript(() => { localStorage.setItem('lia_onb', 'later'); });
  await page.goto('/app/');
  await openProfile(page);
  const sport = page.locator('#tab-profile [data-spt=run]');
  const before = await sport.getAttribute('aria-pressed');
  await page.locator('.pfadd > summary').click();
  await sport.click();
  await expect(sport).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
  if (await page.locator('#thm').isVisible()) await page.locator('#thm').click();
  else { await openProfileActions(page); await page.locator('#thm2').click(); }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await openProfileActions(page);
  await page.locator('#langsel').selectOption('de');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(sport).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
});

test('правка порции заменяет одну запись и не удваивает итог', async ({page, repo}) => {
  await page.route(/^https:\/\/(search|world)\.openfoodfacts\.org\//, route => route.fulfill({json:{hits:[]}}));
  await withToken(page);
  await page.goto('/app/#food');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('[data-fadd=breakfast]').click();
  await page.locator('#fd_q').fill('гречка, вар');
  await page.locator('#fd_sug .fdo').first().click();
  await page.locator('#fd_g').fill('100');
  await page.locator('#fdform button[type=submit]').click();
  await expect(page.locator('#fsum .fkc b')).toHaveText('110');
  const rows = page.locator('#fmeals [data-fe]');
  await rows.first().click();
  await page.locator('#fd_g').fill('150');
  await expect(page.locator('#fd_tot')).toContainText('165 ккал');
  await page.locator('#fdform button[type=submit]').click();
  await expect(rows).toHaveCount(1);
  await expect(page.locator('#fsum .fkc b')).toHaveText('165');
  await expect.poll(() => repo.data.food?.map(item => item.g)).toEqual([150]);
  await page.reload();
  await expect(page.locator('#fsum .fkc b')).toHaveText('165');
});
