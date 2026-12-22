import {test, expect, DATA, withToken} from './fixtures.js';

test.describe('справочник', () => {
  test('показывает все упражнения, сделанные выделены', async ({page, repo, errors}) => {
    await page.goto('/app/#library');
    await expect(page.locator('#tab-library')).toBeVisible();
    await expect(page.locator('#lcount')).toContainText(/^\d+ семейств\S* · 1[4-9]\d вариант/);
    await expect(page.locator('#llist .lcard')).toHaveCount(12);
    while (await page.locator('#llist [data-lmore]').count()) await page.locator('#llist [data-lmore]').click();
    // карточки — семейства упражнений (варианты внутри карточки)
    expect(await page.locator('#llist .lcard').count()).toBeGreaterThan(70);
    const done = await page.locator('#llist .lcard.done').count();
    const names = new Set(DATA.workouts.flatMap(w => w.items.map(i => i.ex)));
    expect(done).toBeGreaterThan(20);
    expect(done).toBeLessThanOrEqual(names.size);
  });

  test('выбор мышц: упражнения на них, самые подходящие сверху', async ({page, repo, errors}) => {
    await page.goto('/app/#library');
    // на телефоне выбор мышц свёрнут
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
    if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
    await page.locator('#lmus [data-lm=gmed]').click();
    await expect(page.locator('#lpsum')).toHaveText('Средняя ягодичная');
    await expect(page.locator('#lmus [data-lm=gmed]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#lcount')).toContainText('средняя ягодичная');
    const first = page.locator('#llist .lcard').first();
    await expect(first.locator('.lroles div').first()).toContainText('Основные')
    await expect(first.locator('.mchip.on')).toContainText('Средняя ягодичная');
    for (const card of (await page.locator('#llist .lcard').all()).slice(0, 10)) await expect(card.locator('.mchip.on')).toHaveCount(1);
    // на телефоне выбор списка — чипами, на широком экране — списком
    if (await page.locator('#ldchips').isVisible()) await page.locator('#ldchips [data-v=done]').click();
    else await page.locator('#ldone').selectOption('done');
    for (const card of await page.locator('#llist .lcard').all()) await expect(card).toHaveClass(/done/);
    await page.locator('#lreset').click();
    await expect(page.locator('#lmus [aria-pressed=true]')).toHaveCount(0);
  });

  test('упражнение из справочника можно сразу добавить в тренировку', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#library');
    await expect(page.locator('#st')).toContainText('Сохранено');
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
    if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
    await page.locator('#lq').fill('фронтальный');
    await page.locator('#llist .lcard [data-ladd]').first().click();
    await expect(page.locator('#ov')).toBeVisible();
    const row = page.locator('#rows .row').first();
    await expect(row.locator('select.exs')).toHaveValue('Фронтальный присед');
    await row.locator('.fw').fill('30');
    await row.locator('.fs').fill('3');
    await row.locator('.fr').fill('8');
    await page.locator('#form button[type=submit]').click();
    await expect.poll(() => repo.data.workouts.some(w => w.items.some(i => i.ex === 'Фронтальный присед' && i.w === 30))).toBe(true);
    await page.goto('/app/#library');
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
    if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
    await page.locator('#lq').fill('фронтальный');
    await expect(page.locator('#llist .lcard').first()).toHaveClass(/done/);
  });
});

test('схема тела: нажатие на мышцу выбирает её, на «Мышцах» — тепловая карта', async ({page, repo, errors}) => {
  await page.goto('/app/#library');
  if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
  if (!(await page.locator('#lpick').evaluate(d => d.open))) await page.locator('#lpick summary').click();
  await page.locator('#lbody [data-bm=glutes]').first().click();
  await expect(page.locator('#lmus [data-lm=glutes]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#lbody [data-bm=glutes].on')).toHaveCount(2);
  await page.locator('#lbody [data-bm=glutes]').first().click();
  await expect(page.locator('#lmus [data-lm=glutes]')).toHaveAttribute('aria-pressed', 'false');
  await page.goto('/app/#muscles');
  await page.locator('#mper [data-per=all]').click();
  expect(await page.locator('#mbody .bm.hot').count()).toBeGreaterThan(20);
  await page.locator('#mbody [data-bm=hams]').first().click();
  await expect(page.locator('#mdetail h3').first()).toHaveText('Бицепс бедра');
  await expect(page.locator('#mlist [data-mu=hams]')).toHaveAttribute('aria-current', 'true');
});
