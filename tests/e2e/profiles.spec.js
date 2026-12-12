import {test, expect} from './fixtures.js';

// Меню профиля в шапке: список профилей, создание нового и возврат в свой дневник
test('кнопка профиля в шапке: открыть профиль, создать новый и вернуться', async ({page, repo, errors}) => {
  await page.addInitScript(() => { localStorage.setItem('lia_onb', 'later'); });
  await page.goto('/app/');
  await expect(page.locator('#splash')).toHaveCount(0);
  const btn = page.locator('#pfbtn');
  await expect(btn).toContainText('Мой дневник');
  await btn.click();
  const menu = page.locator('#pfp');
  await expect(menu).toBeVisible();
  await expect(menu.locator('.pfi')).toHaveText([/Мой дневник/, /Тестовый профиль/]);
  await expect(menu.locator('.pfi[aria-current=true]')).toContainText('Мой дневник');
  await menu.locator('[data-pfgo]').click();
  await expect(page).toHaveURL(/#profile$/);
  await expect(menu).toBeHidden();

  page.once('dialog', d => d.accept('Аня'));
  await btn.click();
  await menu.locator('[data-pfnew]').click();
  await expect(page.locator('#pfbtn')).toContainText('Аня');
  await expect(page.locator('#splash')).toHaveCount(0);
  // у нового профиля свой пустой дневник — сначала анкета
  await expect(page.locator('#onbv')).toBeVisible();
  await page.locator('#onb_later1').click();
  expect(await page.evaluate(() => localStorage.getItem('lia_profile'))).toMatch(/^p-/);

  await page.locator('#pfbtn').click();
  await expect(page.locator('#pfp .pfi')).toHaveText([/Мой дневник/, /Тестовый профиль/, /Аня/]);
  await page.locator('#pfp .pfi', {hasText: 'Мой дневник'}).click();
  await expect(page.locator('#pfbtn')).toContainText('Мой дневник');
});
