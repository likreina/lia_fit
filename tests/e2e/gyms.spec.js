import {test, expect, DATA, withToken, addBtn} from './fixtures.js';
import {legacyFixes} from '../../assets/js/core.js';

const newest = [...DATA.workouts].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
// R-05: залы больше не переименовываются сами — только кнопкой исправления в профиле
const gymOf = g => g;

test.describe('залы', () => {
  test('R-05: «Зал 1» не переименовывается сам — исправление в профиле после подтверждения', async ({page, repo, errors}) => {
    const legacy = structuredClone(DATA);
    for (const w of legacy.workouts) if (w.gym === 'HM' || w.gym === 'Зал 1') w.gym = 'Зал 1';
    const n = legacy.workouts.filter(w => w.gym === 'Зал 1').length;
    expect(n).toBeGreaterThan(0);
    repo.data = legacy;
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#st')).toContainText('Сохранено');
    // автоматически ничего не меняется
    await expect(page.locator('#gyms option', {hasText: 'Зал 1'})).toHaveCount(1);
    expect(repo.data.workouts.filter(w => w.gym === 'Зал 1').length).toBe(n);
    // явное действие: профиль → «Старые записи можно уточнить» → предпросмотр со списком записей (П-10)
    await page.goto('/app/#profile');
    await page.locator('#pf_fix').click();
    const prev = page.locator('#fixv');
    await expect(prev).toBeVisible();
    await expect(prev.locator('#fixl tbody tr')).toHaveCount(legacyFixes(legacy.workouts)[1]);
    // «Отмена» ничего не меняет
    await page.locator('#fixno').click();
    await expect(prev).toBeHidden();
    expect(repo.data.workouts.filter(w => w.gym === 'Зал 1').length).toBe(n);
    await page.locator('#pf_fix').click();
    await page.locator('#fixok').click();
    await expect.poll(() => repo.data.workouts.filter(w => w.gym === 'HM').length).toBe(n);
    expect(repo.data.workouts.some(w => w.gym === 'Зал 1')).toBe(false);
    // исходное значение сохранено; подходы, повторы и вес не тронуты
    expect(repo.data.workouts.find(w => w.gym === 'HM').gym0).toBe('Зал 1');
    const sets = L => Object.fromEntries(L.map(w => [w.id, [w.date, ...(w.items || []).map(i => [i.s, i.r, i.w])]]));
    expect(sets(repo.data.workouts)).toEqual(sets(legacy.workouts));
    // «Вернуть» возвращает прежние залы
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect.poll(() => repo.data.workouts.filter(w => w.gym === 'Зал 1').length).toBe(n);
    expect(repo.data.workouts.some(w => 'gym0' in w)).toBe(false);
  });

  test('в форме — кнопки с залами, по умолчанию выбран последний', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await addBtn(page).click();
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
    await addBtn(page).click();
    const other = (await page.locator('#fgp button[aria-pressed=false]:not(.add)').first().textContent()).trim();
    await page.locator('#fgp button', {hasText: other}).click();
    await expect(page.locator('#fgp button', {hasText: other})).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#fgp button[aria-pressed=true]')).toHaveCount(1);
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption('Боковые отведения');
    // These cases test gym persistence, not carrying a prescription across gyms.
    await row.locator('.fw').fill('5');
    await row.locator('.fs').fill('2');
    await row.locator('.fr').fill('10');
    await page.locator('#form button[type=submit]').click();
    const ids = new Set(DATA.workouts.map(w => w.id));
    await expect.poll(() => repo.data.workouts.find(w => !ids.has(w.id))?.gym).toBe(other);
  });

  test('новый зал: поле появляется, пустое название не сохраняется', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await addBtn(page).click();
    await page.locator('#fgp button', {hasText: 'Новый зал'}).click();
    await expect(page.locator('#fg')).toBeFocused();
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption('Боковые отведения');
    // These cases test gym persistence, not carrying a prescription across gyms.
    await row.locator('.fw').fill('5');
    await row.locator('.fs').fill('2');
    await row.locator('.fr').fill('10');
    await page.locator('#form button[type=submit]').click();
    await expect(page.locator('#ferr')).toHaveText('Впиши название нового зала');
    await page.locator('#fg').fill('Зал у дома');
    await page.locator('#form button[type=submit]').click();
    await expect.poll(() => repo.data.workouts.some(w => w.gym === 'Зал у дома')).toBe(true);
    await addBtn(page).click();
    await expect(page.locator('#fgp button', {hasText: 'Зал у дома'})).toHaveAttribute('aria-pressed', 'true');
  });
});


test('ручная форма: автоподстановка остаётся только в сопоставимом зале',async({page,repo,errors})=>{
  const ex='Присед в Смите', item={ex,wt:'total',w:15,s:2,r:8};
  repo.data.workouts=[
    {id:'qa-old-bf',date:'2026-12-11',gym:'BF',items:[item]},
    {id:'qa-other-gym',date:'2026-12-12',gym:'HM',items:[{ex:'Ягодичный мост',s:2,r:8,w:95}]},
  ];
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-18T09:00:00Z'));
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await addBtn(page).click();
  const row=page.locator('#rows .row').first(),pick=()=>row.locator('.exs').selectOption(ex);
  await expect(page.locator('#fgp [data-pg=HM]')).toHaveAttribute('aria-pressed','true');
  await pick();
  for(const f of ['.fw','.fs','.fr'])await expect(row.locator(f)).toHaveValue('');
  await page.locator('#fgp [data-pg=BF]').click();
  await row.locator('.exs').selectOption('');
  await pick();
  await expect(row.locator('.fw')).toHaveValue('15');
  await expect(row.locator('.fs')).toHaveValue('2');
  await expect(row.locator('.fr')).toHaveValue('8');
  await row.locator('.fw').fill('17');
  await page.locator('#fgp [data-pg=HM]').click();
  await expect(row.locator('.fw')).toHaveValue('17');
  await expect(row.locator('.fs')).toHaveValue('');
  await expect(row.locator('.fr')).toHaveValue('');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});
