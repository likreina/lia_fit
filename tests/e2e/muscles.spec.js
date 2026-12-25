import {test, expect, withToken, chooseMuscles, openStrengthList} from './fixtures.js';

test.describe('вкладка «Мышцы»', () => {
  test('показывает рабочие подходы по мышцам за период (килограммы второй цифрой) и график по неделям', async ({page, repo, errors}) => {
    await page.goto('/app/#muscles');
    await expect(page.locator('#tab-muscles')).toBeVisible();
    await expect(page.locator('#mlist .mrow')).toHaveCount(17);
    await chooseMuscles(page, 'all');
    await expect(page.locator('#mper [data-per=all]')).toHaveAttribute('aria-pressed', 'true'); // на телефоне вместо кнопок список
    await expect(page.locator('#msum')).toContainText('рабочих подходов за всё время');
    const first = page.locator('#mlist .mrow').first();
    await expect(first.locator('.mv')).toHaveText(/подход/);
    await page.locator('#mlist .mrow', {hasText: 'Большая ягодичная'}).click();
    await expect(page.locator('#mdetail h3').first()).toHaveText('Большая ягодичная');
    await expect(page.locator('#mch rect').first()).toBeVisible();
    await expect(page.locator('#mdetail .mext tbody tr').first()).toBeVisible();
    await expect(page.locator('#mlist .mun')).toHaveCount(0);
  });

  test('из списка упражнений мышцы можно перейти к упражнению', async ({page, repo, errors}) => {
    await page.goto('/app/#muscles');
    await chooseMuscles(page, 'all');
    const link = page.locator('#mdetail [data-goex]').first();
    const name = await link.textContent();
    await link.click();
    await expect(page).toHaveURL(/#growth$/);
    await expect(page.locator('#detail h2')).toContainText(name);
  });

  test('доли мышц можно поправить в карточке упражнения — сохраняются в GitHub', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await openStrengthList(page);
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    await expect(page.locator('#detail .mus .mchip').first()).toContainText('Большая ягодичная');
    await page.locator('#detail [data-mued]').click();
    await expect(page.locator('#mv')).toBeVisible();
    await expect(page.locator('#msumv')).toContainText('100%');
    await page.locator('#mrows [data-mk=glutes]').fill('50');
    await expect(page.locator('#msumv')).toContainText('не хватает 20%');
    await page.locator('#mform button[type=submit]').click();
    await expect(page.locator('#merr')).toContainText('В сумме должно быть 100');
    await page.locator('#mrows .mv-all').click(); // по макету мышцы без доли свёрнуты
    await page.locator('#mrows [data-mk=gmed]').fill('20');
    await page.locator('#mform button[type=submit]').click();
    await expect(page.locator('#mv')).toBeHidden();
    await expect(page.locator('#detail .mus')).toContainText('своя разметка');
    await expect.poll(() => repo.data.muscles?.['Ягодичный мост']?.m?.gmed).toBe(20);
    await page.locator('#detail [data-mued]').click();
    await page.locator('#mreset').click();
    await expect.poll(() => repo.data.muscles?.['Ягодичный мост']).toBeUndefined();
  });
});

test('схема: режим «Давность» показывает, когда мышцу нагружали', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-12-01T10:00:00'));
  await page.goto('/app/#muscles');
  await page.locator('#mmode [data-mm=rest]').click();
  await expect(page.locator('#mmode [data-mm=rest]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mbleg')).toContainText('меньше дней прошло');
  expect(await page.locator('#mbody .bm.hot').count()).toBeGreaterThan(0);
});

for (const [lang, phrase] of [['ru','остальным — по 0,5'],['en','0.5 for each other muscle involved'],['de','jeden weiteren beteiligten Muskel als 0,5']]) {
  test('A1 · подсказка о рабочих подходах · '+lang,async({page,errors})=>{
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/#muscles');
    const note=page.locator('#tab-muscles .mnote');
    await expect(note).toBeVisible();
    await expect(note).toContainText(phrase);
    expect(errors).toEqual([]);
  });
}

for (const [lang, phrase] of [['en','the more working sets'],['de','desto mehr Arbeitssätze']]) {
  test('UX-14 · подпись схемы в режиме нагрузки переведена · '+lang,async({page,errors})=>{
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/#muscles');
    const legend=page.locator('#mbleg');
    await expect(page.locator('#mmode [data-mm=load]')).toHaveAttribute('aria-pressed','true');
    await expect(legend).toContainText(phrase);
    await expect(legend).not.toContainText(/[А-Яа-яЁё]/);
    expect(errors).toEqual([]);
  });
}
