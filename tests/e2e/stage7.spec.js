import {test, expect, withToken, workoutAction} from './fixtures.js';

test('рецепт: собрать блюдо, увидеть порцию и добавить её в дневник', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#recipes');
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
  await page.locator('#tab-journal .jhead .xmore summary').click();
  await page.locator('#jpast').click();
  await expect(page.locator('#ov')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#ov')).toBeHidden();
  await expect(page).toHaveURL(/#journal$/);
});

test('поделиться тренировкой: текст с упражнениями копируется', async ({page, repo, errors, context, browserName}) => {
  // разрешения буфера обмена есть только в Chromium; в Firefox и WebKit буфер подменяется,
  // проверяется то, что приложение туда записало
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  else await page.addInitScript(() => {
    let buf = '';
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
      writeText: async t => { buf = String(t); }, readText: async () => buf,
    }});
  });
  await page.addInitScript(() => { delete Navigator.prototype.share; });
  await page.goto('/app/#journal');
  await page.locator('#wk [data-card]').first().click();
  await (await workoutAction(page,'[data-share]')).click();
  await page.locator('#shareSheet [data-format="text"]').click();
  await page.locator('#shareSheet [data-act="share"]').click();
  await expect(page.locator('.msg').first()).toContainText('скопирован');
  const txt = await page.evaluate(() => navigator.clipboard.readText());
  expect(txt).toMatch(/^STREBIVO · Тренировка /);
  expect(txt).toMatch(/\n1\. .+ — /);
});

test('вес и замеры: блок «До и после» с силой за тот же период', async ({page, repo, errors}) => {
  repo.data.body.push({id: 'm1', date: '2026-10-01', w: 60, waist: 70}, {id: 'm2', date: '2026-11-25', w: 58, waist: 67});
  await page.goto('/app/#body');
  const ba = page.locator('#bba');
  await expect(ba).toBeVisible();
  await expect(ba).toContainText('Талия');
  await expect(ba).toContainText(/сила в среднем/i);
});

test('рецепт: ручные БЖУ, неизвестный продукт и дробные порции', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#recipes');
  await page.locator('[data-rnew]').click();
  await page.locator('#rc_name').fill('Каша');
  await page.locator('#rc_serv').fill('2,5');
  const r0 = page.locator('#rc_rows .rcrow').nth(0), r1 = page.locator('#rc_rows .rcrow').nth(1);
  await r0.locator('.rcn').fill('Банан');
  await expect(r0.locator('.rcp')).not.toHaveValue('');
  await r0.locator('.rck').fill('100');
  await r0.locator('.rcp').fill('10');
  await r0.locator('.rcg').fill('100');
  await r1.locator('.rcn').fill('Секретная добавка');
  await r1.locator('.rcg').fill('50');
  await r1.locator('.rck').fill('200');
  await expect(page.locator('#rc_tot')).toContainText('Состав не указан для: Секретная добавка');
  await page.locator('#rcform button[type=submit]').click();
  await expect.poll(() => repo.data.profile.recipes?.[0]?.serv).toBe(2.5);
  expect(repo.data.profile.recipes[0].items[0].p100).toBe(10);
});

test('подборка рецептов: под остаток калорий, карточка, порция в дневник', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#recipes');
  const pk = page.locator('#rpick');
  await expect(pk.locator('h3')).toHaveText('Подборка рецептов');
  await pk.locator('[data-pm="lunch"]').click();
  const n0 = await pk.locator('.rcard').count();
  expect(n0).toBeGreaterThan(0);
  await pk.locator('.rfilt > summary').click();
  await pk.locator('[data-ptime="20"]').click();
  expect(await pk.locator('.rcard').count()).toBeLessThanOrEqual(n0);
  await pk.locator('[data-ptime="20"]').click();
  await pk.locator('[data-pno="gluten"]').click();
  await expect(pk.locator('[data-pno="gluten"]')).toHaveAttribute('aria-pressed', 'true');
  await pk.locator('.rcard').first().click();
  await expect(page.locator('#rdv')).toBeVisible();
  await expect(page.locator('#rd_body dl.rdk dt')).toHaveText(['Ккал', 'Белки', 'Жиры', 'Углеводы']);
  await page.locator('#rd_body [data-sc="0.5"]').click();
  await expect(page.locator('#rd_body [data-sc="0.5"]')).toHaveAttribute('aria-pressed', 'true');
  const name = await page.locator('#rdt').textContent();
  const before = (repo.data.food || []).length;
  await page.locator('#rd_add').click();
  await expect(page.locator('#rdv')).toBeHidden();
  await expect.poll(() => (repo.data.food || []).length).toBe(before + 1);
  expect(repo.data.food.at(-1).name).toBe(name);
});
