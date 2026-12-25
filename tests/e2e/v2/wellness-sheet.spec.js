import {test, expect} from '../fixtures.js';

test('UX-03: шкалы открываются без записи, сохраняются вместе, Esc и отмена возвращают фокус', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-12-10T14:00:00'));
  await page.goto('/app/');
  const more = page.locator('.wmood .wmore');
  const sheet = page.getByRole('dialog', {name: 'Подробнее о самочувствии'});
  const stored = () => page.evaluate(() => JSON.parse(localStorage.lia_well || '{}').days?.['2026-12-10'] || {});
  const moods = page.locator('.wmood [data-wmood]');
  await expect(moods).toHaveText(['отлично', 'хорошо', 'так себе', 'плохо']);
  await expect(more).toHaveText('Сон, энергия, мышцы и стресс');
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-wsc]')).toHaveCount(16); // с настроением по макету
  const good = sheet.locator('[data-wsc="sleep"][data-v="3"]');
  await good.click();
  await page.keyboard.press('Escape');
  await expect(sheet).not.toBeVisible();
  await expect(more).toBeFocused();
  expect(await stored()).toEqual({});
  await more.click();
  await expect(good).toHaveAttribute('aria-pressed', 'false');
  await good.click();
  await sheet.getByRole('button', {name:'Отмена'}).click();
  await expect(more).toBeFocused();
  expect(await stored()).toEqual({});
  await more.click();
  await good.click();
  await sheet.locator('[data-wsc="energy"][data-v="2"]').click();
  expect(await stored()).toEqual({});
  await sheet.getByRole('button', {name:'Сохранить'}).click();
  await expect(more).toBeFocused();
  expect(await stored()).toEqual({sleep:'3', energy:'2'});
  await moods.first().click();
  await expect(page.locator('[data-today-mood]')).toHaveText('отлично');
  await page.reload();
  await page.locator('[data-qa=edit-mood]').click();
  await more.click();
  await expect(good).toHaveAttribute('aria-pressed','true');
  await good.click();
  await sheet.getByRole('button', {name:'Сохранить'}).click();
  expect(await stored()).toEqual({mood:'4', energy:'2'});
});

test('UX-03: ошибка записи не закрывает лист и позволяет повторить сохранение', async ({page, repo, errors}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'lia_well' && !sessionStorage.failed) {
        sessionStorage.failed = '1';
        throw new DOMException('No space', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
  });
  await page.goto('/app/');
  await page.locator('.wmood .wmore').click();
  const sheet = page.locator('#well-scales');
  const button = sheet.locator('[data-wsc="stress"][data-v="1"]');
  await button.click();
  await sheet.locator('[data-wsave]').click();
  await expect(sheet.getByRole('alert')).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed','true');
  await sheet.locator('[data-wsave]').click();
  await expect(sheet).not.toBeVisible();
  await page.reload();
  await page.locator('.wmood .wmore').click();
  await expect(button).toHaveAttribute('aria-pressed','true');
});

for (const width of [320,390,768,1280,1920]) {
  test('UX-03: размеры и расположение шкал ' + width, async ({page, repo, errors}) => {
    const height = width === 320 ? 568 : 844;
    await page.setViewportSize({width,height});
    await page.goto('/app/');
    await page.locator('.wmood .wmore').click();
    const sheet = page.locator('#well-scales');
    await expect(sheet).toBeVisible();
    const bounds = await sheet.boundingBox();
    if (width < 768) expect(Math.abs(bounds.y + bounds.height - height)).toBeLessThan(1);
    // На компьютере у страницы зарезервирована полоса прокрутки: окно стоит по центру видимой области.
    else expect(Math.abs(bounds.x * 2 + bounds.width - await page.evaluate(() => document.body.getBoundingClientRect().right))).toBeLessThan(1);
    const bad = await page.locator('.wmood button').evaluateAll(buttons => buttons.filter(b => {
      const r = b.getBoundingClientRect();
      return r.width < 44 || r.height < 44 || b.scrollWidth > b.clientWidth + 1;
    }).map(b => b.textContent));
    expect(bad).toEqual([]);
    expect(await sheet.evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
  });
}
