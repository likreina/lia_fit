import {test, expect} from './fixtures.js';

test('сегодня: главная карточка сверху, быстрые действия, отчёт периода', async ({page, repo, errors}) => {
  await page.clock.setFixedTime(new Date('2026-11-30T20:00:00'));
  await page.goto('/app/');
  const first = page.locator('#bento > *').first();
  await expect(first).toHaveId('ovtoday');
  await expect(page.locator('.qacts a, .qacts button')).toHaveCount(4);
  await expect(page.locator('.trep h3')).toHaveText('Твоя неделя в цифрах');
  await expect(page.locator('.trep dt')).toHaveText(['Тренировки', 'Тоннаж', 'Рекорды', 'Лучший рост']);
  await page.locator('[data-op="30"]').click();
  await expect(page.locator('.trep h3')).toHaveText('Твой месяц в цифрах');
  await page.locator('.qacts button[data-qa="w"]').click();
  await expect(page.locator('#dt')).toBeVisible();
});

test('силовые показатели: вывод о прогрессе по упражнению', async ({page, repo, errors}) => {
  await page.goto('/app/#growth');
  await page.locator('#list .ex').first().click();
  await expect(page.locator('#detail .insight')).toBeVisible();
});
