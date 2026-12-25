import {test, expect, withToken, workoutAction} from '../fixtures.js';

test('HIIT: поля «Работа / Отдых / Раундов», упражнения и удержание сохраняются и открываются снова', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#other');
  await page.locator('#a_type').selectOption('hiit');
  await expect(page.locator('#a_hw')).toHaveValue('30');
  await page.locator('#a_min').fill('20');
  await page.locator('#a_hn').fill('8');
  await page.getByRole('button', {name: '+ Упражнение в раунде'}).click();
  await page.locator('.a_xn').fill('Берпи');
  await page.getByRole('button', {name: '+ Удержание'}).click();
  await page.locator('#a_hh .a_hn').fill('Планка');
  await page.locator('#a_hh .a_hs').fill('60');
  await page.getByRole('button', {name: 'Сохранить'}).first().click();
  await expect.poll(() => repo.data.profile.acts?.find(a => a.type === 'hiit')?.blocks).toEqual([
    {kind: 'rounds', n: 8, work: 30, rest: 30, task: 'Берпи'},
    {kind: 'holds', items: [{name: 'Планка', s: 60}]},
  ]);
  // правка записи возвращает упражнения и удержание в те же поля
  await page.goto('/app/#journal');
  await page.getByRole('button', {name: /^HIIT — интервальная/}).click();
  await (await workoutAction(page, '[data-aed]')).click();
  await expect(page.locator('#a_hn')).toHaveValue('8');
  await expect(page.locator('.a_xn')).toHaveValue('Берпи');
  await expect(page.locator('#a_hh .a_hs')).toHaveValue('60');
  expect(errors).toEqual([]);
});

test('HIIT: режимы комплекса остаются ниже и снимаются повторным нажатием', async ({page}) => {
  await withToken(page);
  // у пустого дневника после синхронизации открывается анкета и перекрывает форму
  await page.addInitScript(() => localStorage.setItem('lia_onb', 'later'));
  await page.goto('/app/#other');
  await page.locator('#a_type').selectOption('hiit');
  const amrap = page.getByRole('button', {name: 'AMRAP', exact: true});
  await expect(amrap).toHaveAttribute('aria-pressed', 'false');
  await amrap.click();
  await expect(page.locator('#a_hw')).toBeHidden();
  await expect(page.locator('#a_wcap')).toBeVisible();
  await amrap.click();
  await expect(page.locator('#a_hw')).toBeVisible();
  await expect(page.locator('#a_wcap')).toHaveCount(0);
});
