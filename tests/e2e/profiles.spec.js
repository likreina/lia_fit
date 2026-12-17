import {test, expect, openProfile, openProfileSwitcher} from './fixtures.js';

// «Профиль» → переключатель: список, создание нового профиля и возврат в свой дневник
test('навигация профиля и переключатель: открыть профиль, создать новый и вернуться', async ({page, repo, errors}) => {
  await page.addInitScript(() => { localStorage.setItem('lia_onb', 'later'); });
  await page.goto('/app/');
  await expect(page.locator('#splash')).toHaveCount(0);
  await openProfile(page);
  const btn = page.locator('#pfbtn');
  await expect(btn).toBeVisible();
  await expect(btn).toContainText('Мой дневник');
  await openProfileSwitcher(page);
  const menu = page.locator('#pfp');
  await expect(menu).toBeVisible();
  await expect(menu.locator('.pfi')).toHaveText([/Мой дневник/, /Тестовый профиль/]);
  await expect(menu.locator('.pfi[aria-current=true]')).toContainText('Мой дневник');
  await menu.locator('[data-pfgo]').click();
  await expect(page).toHaveURL(/#profile$/);
  await expect(menu).toBeHidden();

  page.once('dialog', d => d.accept('Аня'));
  await openProfileSwitcher(page);
  await Promise.all([page.waitForEvent('load'), menu.locator('[data-pfnew]').click()]);
  await expect(page.locator('#splash')).toHaveCount(0);
  // у нового профиля свой пустой дневник — сначала анкета
  await expect(page.locator('#onbv')).toBeVisible();
  await page.locator('#onb_later1').click();
  expect(await page.evaluate(() => localStorage.getItem('lia_profile'))).toMatch(/^p-/);
  await openProfile(page);
  await expect(btn).toBeVisible();
  await expect(btn).toContainText('Аня');

  await openProfileSwitcher(page);
  await expect(page.locator('#pfp .pfi')).toHaveText([/Мой дневник/, /Тестовый профиль/, /Аня/]);
  await Promise.all([page.waitForEvent('load'), page.locator('#pfp .pfi', {hasText: 'Мой дневник'}).click()]);
  await openProfile(page);
  await expect(btn).toBeVisible();
  await expect(page.locator('#pfbtn')).toContainText('Мой дневник');
});
