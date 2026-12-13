import {test, expect, withToken, addBtn} from './fixtures.js';

test('тренажёр: выбор фирмы подставляет сопротивление, потом подставляется сам', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await addBtn(page).click();
  await page.locator('#fgp button', {hasText: 'Зал 1'}).click();
  const row = page.locator('#rows .row').first();
  await row.locator('select.exs').selectOption('Нижний блок');
  await expect(row.locator('.mcf')).toBeVisible();
  await row.locator('.mcs').selectOption('__add');
  await expect(page.locator('#mcv')).toBeVisible();
  await page.locator('#mcb').selectOption('Matrix');
  await page.locator('#mct').selectOption('cable');
  await expect(page.locator('#mck')).toHaveValue('0.5');
  await expect(page.locator('#mcsrc')).toContainText('табличку');
  await page.locator('#mcform button[type=submit]').click();
  await expect(page.locator('#mcv')).toBeHidden();
  await expect(row.locator('.mcs option:checked')).toContainText('Matrix');
  await row.locator('.fw').fill('40');
  await expect(row.locator('.mcr')).toContainText('Реальная нагрузка: 20 кг');
  await row.locator('.fs').fill('3');
  await row.locator('.fr').fill('10');
  await page.locator('#form button[type=submit]').click();
  await expect.poll(() => repo.data.machines?.length).toBe(1);
  const mc = repo.data.machines[0];
  expect(mc).toMatchObject({gym: 'Зал 1', brand: 'Matrix', mt: 'cable', k: .5});
  await expect.poll(() => repo.data.workouts.some(w => w.items.some(i => i.mc === mc.id))).toBe(true);

  // в следующий раз тренажёр подставляется сам
  await addBtn(page).click();
  await page.locator('#fgp button', {hasText: 'Зал 1'}).click();
  const row2 = page.locator('#rows .row').first();
  await row2.locator('select.exs').selectOption('Нижний блок');
  await expect(row2.locator('.mcs')).toHaveValue(mc.id);
  // в другом зале — нет
  await page.locator('#fgp button', {hasText: 'DDX'}).click();
  await expect(row2.locator('.mcs')).toHaveValue('');
  await page.keyboard.press('Escape');
});
