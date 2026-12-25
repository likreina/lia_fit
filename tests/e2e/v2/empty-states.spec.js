// Пустой дневник: карточки не растягиваются под соседнюю колонку и не показывают строки «не указано».
import {test, expect} from '../fixtures.js';

const TABS = ['progress', 'journal', 'program', 'growth', 'sports', 'muscles', 'recovery', 'body', 'steps', 'food', 'profile', 'health', 'supps'];

for (const width of [320, 1440])
  test(`пустой дневник без пустот и прокрутки вбок, ${width}`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await page.goto('/app/');
    await expect(page.locator('#ovtoday .ovempty')).toBeVisible();
    for (const tab of TABS) {
      await page.evaluate(t => { location.hash = t; }, tab);
      await expect(page.locator('html')).toHaveAttribute('data-tab', tab);
      await expect(page.locator('#tab-' + tab)).toBeVisible();
      const found = await page.evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth) bad.push('прокрутка вбок');
        for (const card of document.querySelectorAll('#main .panel')) {
          if (!card.checkVisibility()) continue;
          const box = card.getBoundingClientRect(), name = (card.querySelector('h2,h3')?.textContent || card.className).trim();
          let end = box.top;
          for (const el of card.querySelectorAll('*')) if (el.checkVisibility() && ![...el.children].some(c => c.checkVisibility())) end = Math.max(end, el.getBoundingClientRect().bottom);
          if (box.bottom - end > 72) bad.push(`${name}: пусто внизу ${Math.round(box.bottom - end)}`);
          for (const chip of card.querySelectorAll('.chip')) if (chip.checkVisibility() && chip.getBoundingClientRect().height > 56) { bad.push(`${name}: чипс выше 56`); break; }
          if (card.textContent.includes('не указано')) bad.push(`${name}: «не указано»`);
        }
        return bad;
      });
      expect(found, tab).toEqual([]);
    }
  });

test('пустая анкета открывается кнопкой из своей карточки', async ({page}) => {
  await page.goto('/app/#profile');
  await page.locator('[data-pf-onb]').click();
  await expect(page.locator('#onbv')).toBeVisible();
});
