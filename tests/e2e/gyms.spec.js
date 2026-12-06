import {test, expect, DATA, withToken} from './fixtures.js';

const newest = [...DATA.workouts].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
const gymOf = g => (g === 'Зал 1' ? 'HM' : g);

test.describe('залы', () => {
  test('«Зал 1» показывается как HM и пересохраняется в GitHub', async ({page, repo, errors}) => {
    // свои данные со старым названием: рабочий data.json сайт уже перенёс на HM
    const legacy = structuredClone(DATA);
    for (const w of legacy.workouts) if (w.gym === 'HM' || w.gym === 'Зал 1') w.gym = 'Зал 1';
    const n = legacy.workouts.filter(w => w.gym === 'Зал 1').length;
    expect(n).toBeGreaterThan(0);
    repo.data = legacy;
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#gyms option', {hasText: 'HM'})).toHaveCount(1);
    await expect(page.locator('#gyms option', {hasText: 'Зал 1'})).toHaveCount(0);
    await expect.poll(() => repo.puts.length).toBeGreaterThan(0);
    expect(repo.data.workouts.some(w => w.gym === 'Зал 1')).toBe(false);
    expect(repo.data.workouts.filter(w => w.gym === 'HM').length).toBe(n);
  });

  test('в форме — кнопки с залами, по умолчанию выбран последний', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await page.locator('#add').click();
    const chips = page.locator('#fgp button');
    const names = (await chips.allTextContents()).slice(0, -1);
    expect(new Set(names)).toEqual(new Set(DATA.workouts.map(w => gymOf(w.gym))));
    expect(names[0]).toBe(gymOf(newest.gym));
    await expect(chips.filter({hasText: gymOf(newest.gym)})).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#fg')).toBeHidden();
  });

  test('можно выбрать другой зал из прежних', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await page.locator('#add').click();
    const other = (await page.locator('#fgp button[aria-pressed=false]:not(.add)').first().textContent()).trim();
    await page.locator('#fgp button', {hasText: other}).click();
    await expect(page.locator('#fgp button', {hasText: other})).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#fgp button[aria-pressed=true]')).toHaveCount(1);
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption({index: 3});
    await page.locator('#form button[type=submit]').click();
    const ids = new Set(DATA.workouts.map(w => w.id));
    await expect.poll(() => repo.data.workouts.find(w => !ids.has(w.id))?.gym).toBe(other);
  });

  test('новый зал: поле появляется, пустое название не сохраняется', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await page.locator('#add').click();
    await page.locator('#fgp button', {hasText: 'Новый зал'}).click();
    await expect(page.locator('#fg')).toBeFocused();
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption({index: 3});
    await page.locator('#form button[type=submit]').click();
    await expect(page.locator('#ferr')).toHaveText('Впиши название нового зала');
    await page.locator('#fg').fill('Зал у дома');
    await page.locator('#form button[type=submit]').click();
    await expect.poll(() => repo.data.workouts.some(w => w.gym === 'Зал у дома')).toBe(true);
    await page.locator('#add').click();
    await expect(page.locator('#fgp button', {hasText: 'Зал у дома'})).toHaveAttribute('aria-pressed', 'true');
  });
});
