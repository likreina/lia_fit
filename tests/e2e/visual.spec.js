// Визуальная регрессия: снимки ключевых экранов демо в светлой и тёмной теме.
// Эталоны снимаются в CI (workflow «Браузеры», шаг «Визуальные эталоны») — шрифты там те же, что при проверке.
// Локально и в обычном CI тест пропускается: включается переменной PW_VISUAL=1.
import {test, expect} from './fixtures.js';

test.skip(!process.env.PW_VISUAL, 'визуальные снимки — только в прогоне «Браузеры»');
test.use({reducedMotion: 'reduce'});

const SCREENS = [['today', '/app/?demo'], ['journal', '/app/?demo#journal'], ['progress', '/app/?demo#progress'], ['landing', '/']];

for (const scheme of ['light', 'dark']) {
  for (const [name, url] of SCREENS) {
    test(`${name} · ${scheme}`, async ({page, repo}, info) => {
      test.skip(!['desktop', 'mobile'].includes(info.project.name), 'эталоны — для двух основных размеров');
      await page.emulateMedia({colorScheme: scheme, reducedMotion: 'reduce'});
      await page.addInitScript(() => localStorage.setItem('lia_disc', '1'));
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveScreenshot(`${name}-${scheme}.png`, {
        fullPage: false, animations: 'disabled', maxDiffPixelRatio: 0.02,
        // даты и числа демо зависят от сегодняшнего дня — их закрываем
        mask: [page.locator('time, .kpi b, .ovday, .appver, canvas, svg text')],
      });
    });
  }
}
