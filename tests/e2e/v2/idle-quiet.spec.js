import {test, expect} from '@playwright/test';

// В покое страница не должна менять сама себя: однажды длинная таблица переписывала свою кнопку каждый кадр.
for (const lang of ['ru', 'en', 'de']) test(`открытый дневник в покое не перерисовывается (${lang})`, async ({page}) => {
  await page.addInitScript(value => localStorage.setItem('lia_lang', value), lang);
  await page.goto('/app/?demo');
  await expect(page.locator('.tmore2').first()).toBeAttached();
  await page.waitForTimeout(3000);
  const changes = await page.evaluate(() => new Promise(resolve => {
    let count = 0;
    const observer = new MutationObserver(list => { count += list.length; });
    observer.observe(document.body, {childList: true, characterData: true, subtree: true});
    setTimeout(() => { observer.disconnect(); resolve(count); }, 1000);
  }));
  expect(changes).toBeLessThan(5);
});
