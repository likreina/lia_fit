import {test, expect, withToken} from './fixtures.js';

test('рецепт: собрать блюдо, увидеть порцию и добавить её в дневник', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#food');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('[data-rnew]').click();
  await page.locator('#rc_name').fill('Овсянка с бананом');
  await page.locator('#rc_serv').fill('2');
  const rows = page.locator('#rc_rows .rcrow');
  await rows.nth(0).locator('.rcn').fill('Овсянка');
  await rows.nth(0).locator('.rck').fill('350');
  await rows.nth(0).locator('.rcg').fill('100');
  await rows.nth(1).locator('.rcn').fill('Банан');
  await rows.nth(1).locator('.rck').fill('90');
  await rows.nth(1).locator('.rcg').fill('200');
  await expect(page.locator('#rc_tot')).toContainText('Всего 530 ккал · 300 г');
  await expect(page.locator('#rc_tot')).toContainText('Порция 150 г — 265 ккал');
  await page.locator('#rcform button[type=submit]').click();
  await expect.poll(() => (repo.data.profile.recipes || []).map(r => r.name)).toEqual(['Овсянка с бананом']);
  await expect(page.locator('#frec .rcl li')).toContainText('177 ккал на 100 г');
  await page.locator('[data-radd]').click();
  await expect(page.locator('#fdv')).toBeVisible();
  await expect(page.locator('#fd_g')).toHaveValue('150');
  await expect(page.locator('#fd_tot')).toContainText('265 ккал');
  // рецепт есть в поиске продуктов
  await page.locator('#fd_q').fill('овсянка с');
  await expect(page.locator('#fd_sug .fdo').first()).toContainText('Овсянка с бананом');
});

test('системная кнопка «Назад» закрывает окно, а не уводит со страницы', async ({page, repo, errors}) => {
  await page.goto('/app/#journal');
  await page.locator('#jpast').click();
  await expect(page.locator('#ov')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#ov')).toBeHidden();
  await expect(page).toHaveURL(/#journal$/);
});

test('поделиться тренировкой: текст с упражнениями копируется', async ({page, repo, errors, context}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => { delete Navigator.prototype.share; });
  await page.goto('/app/#journal');
  await page.locator('#wk [data-share]').first().click();
  await expect(page.locator('.msg').first()).toContainText('скопирован');
  const txt = await page.evaluate(() => navigator.clipboard.readText());
  expect(txt).toMatch(/^Тренировка /);
  expect(txt).toContain('•');
});

test('вес и замеры: блок «До и после» с силой за тот же период', async ({page, repo, errors}) => {
  repo.data.body.push({id: 'm1', date: '2026-10-01', w: 60, waist: 70}, {id: 'm2', date: '2026-11-25', w: 58, waist: 67});
  await page.goto('/app/#body');
  const ba = page.locator('#bba');
  await expect(ba).toBeVisible();
  await expect(ba).toContainText('Талия');
  await expect(ba).toContainText('Сила в среднем');
});
