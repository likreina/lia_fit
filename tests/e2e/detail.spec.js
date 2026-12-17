import {test, expect, withToken} from './fixtures.js';

test.describe('карточка упражнения', () => {
  test('«Изменить» в таблице правит только эту запись, не всю тренировку', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    // R-01: в карточке семейства — вся история (и «Ягодичный мост (тренажёр)»); правим именно «Ягодичный мост»
    const btn = page.locator('#detail [data-ie][data-iex="Ягодичный мост"]').first();
    const wid = await btn.getAttribute('data-ie');
    const before = structuredClone(repo.data.workouts.find(w => w.id === wid));
    await btn.click();
    await expect(page.locator('#iev')).toBeVisible();
    await expect(page.locator('#ievt')).toHaveText('Ягодичный мост');
    await page.locator('#ie_w').fill('77,5');
    await page.locator('#ie_r').fill('9');
    await page.locator('#ieform button[type=submit]').click();
    await expect(page.locator('#iev')).toBeHidden();
    await expect.poll(() => repo.data.workouts.find(w => w.id === wid)?.items.find(i => i.ex === 'Ягодичный мост')?.w).toBe(77.5);
    const after = repo.data.workouts.find(w => w.id === wid);
    expect(after.items.length).toBe(before.items.length);
    for (const [k, it] of after.items.entries()) if (it.ex !== 'Ягодичный мост') expect(it).toEqual(before.items[k]);
  });

  test('запись можно удалить из тренировки с отменой', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#growth');
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    const n = await page.locator('#detail tbody tr').count();
    await page.locator('#detail [data-ie]').first().click();
    await page.locator('#ie_del').click();
    await expect(page.locator('#detail tbody tr')).toHaveCount(n - 1);
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect(page.locator('#detail tbody tr')).toHaveCount(n);
  });

  test('график: точки — сила за тренировку, линия — тренд, без ложных нулей', async ({page, repo, errors}) => {
    await page.goto('/app/#growth');
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    await expect(page.locator('#detail .legend')).toContainText('тренд');
    await expect(page.locator('#ch path[stroke="var(--acc)"]')).toHaveCount(1);
    expect(await page.locator('#ch circle').count()).toBeGreaterThan(3);
    const labels = await page.locator('#ch text[font-weight="700"]').allTextContents();
    expect(labels).not.toContain('0');
  });

  test('новое упражнение из справочника с гантелями — вес «на руку» по умолчанию', async ({page, repo, errors}) => {
    await page.goto('/app/#journal');
    const past = page.locator('#tab-journal #jpast');
    if (!(await past.isVisible())) await page.locator('#tab-journal .jhead .xmore summary').click();
    await expect(past).toBeVisible();
    await past.click();
    await expect(page.locator('#ov')).toBeVisible();
    await page.locator('#rows .row select.exs').first().selectOption('Жим Арнольда');
    const one = page.locator('#rows .row [data-wt=one]').first();
    await expect(one).toHaveAttribute('aria-pressed', 'true');
    await expect(one).toHaveText('на 1 руку');
  });
});
