// Общая рамка окон и два блока советов: «В твоей программе» (Здоровье) и «Вес снижается, хотя цель — набор».
import {test, expect} from '../fixtures.js';

const pinned = async (page, id) => page.evaluate(sel => {
  const box = document.querySelector(sel + ' > .dlg'), head = box.querySelector('.dlghead'), foot = box.querySelector('.dfoot');
  box.scrollTop = box.scrollHeight;
  const b = box.getBoundingClientRect(), h = head.getBoundingClientRect(), f = foot.getBoundingClientRect();
  return {inside: b.top >= 0 && b.bottom <= innerHeight + 1, scrolls: box.scrollHeight > box.clientHeight + 40,
    head: Math.abs(h.top - b.top) <= 2, foot: Math.abs(f.bottom - b.bottom) <= 2};
}, id);

for (const [width, height] of [[320, 568], [810, 700], [1280, 640]])
  test(`окно выше экрана: заголовок и кнопки закреплены, ${width}`, async ({page}) => {
    await page.setViewportSize({width, height});
    await page.goto('/app/?demo#food');
    await page.locator('#tab-food').getByRole('button', {name: /Добавить еду/}).filter({visible: true}).first().click();
    await expect(page.locator('#fdv')).toBeVisible();
    await expect.poll(() => pinned(page, '#fdv')).toEqual({inside: true, scrolls: true, head: true, foot: true});
  });

test('«Здоровье»: у упражнений программы видны замены, нажатие открывает технику', async ({page}) => {
  await page.goto('/app/?demo#health');
  await page.locator('#hl_c input[value=hernia_lumbar]').check();
  const block = page.locator('#hl_res .hlprog');
  await expect(block).toContainText('Замену согласуй с врачом или тренером');
  await expect(block).toContainText('Замены без ограничений в справочнике нет');
  const swap = block.locator('button', {hasText: 'Ягодичный мост'}).first();
  await swap.click();
  await expect(page.locator('#tqvt')).toHaveText('Ягодичный мост');
});

test('«Вес и замеры»: предупреждение только при цели «набор», ссылка ведёт к норме', async ({page}) => {
  await page.goto('/app/?demo#body');
  await expect(page.locator('#bwnow')).toContainText('кг');
  await expect(page.locator('#bwarn')).toBeHidden();
  await page.goto('/app/?demo#food');
  await page.locator('#fgoal > summary').click();
  await page.locator('[data-goal=gain]').click();
  await page.locator('#pform [type=submit]').click();
  await page.evaluate(() => { location.hash = 'body'; });
  await expect(page.locator('#bwarn')).toContainText('Вес снижается, хотя цель — набор');
  await page.locator('#bwarn button').click();
  await expect(page).toHaveURL(/#food/);
  await expect(page.locator('#fgoal')).toHaveAttribute('open', '');
});
