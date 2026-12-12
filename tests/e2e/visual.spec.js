// Визуальная регрессия (D-07): ключевые экраны демо в светлой и тёмной теме, телефон и компьютер.
// Дата зафиксирована, поэтому числа и даты демо одинаковые в каждом прогоне — масок почти нет.
// Эталоны хранятся в tests/e2e/visual.spec.js-snapshots/ (выдуманные демо-данные, без личных сведений).
// Новые эталоны создаёт только workflow «Браузеры» (--update-snapshots=missing): существующие не
// перезаписываются, любое расхождение — падение теста. Обновить эталон — осознанно, отдельным коммитом.
// Локально и в обычном CI тест пропускается: включается переменной PW_VISUAL=1.
import {test, expect} from './fixtures.js';

test.skip(!process.env.PW_VISUAL, 'визуальные снимки — только в прогоне «Браузеры»');
test.use({reducedMotion: 'reduce'});

const DAY = new Date('2026-12-10T10:00:00');
const D = '/app/?demo';
// [имя, адрес, действия перед снимком, область (селектор) — если нужна отдельно от страницы]
const SCREENS = [
  ['landing', '/'],
  ['today', D],
  ['journal', D + '#journal'],
  ['progress', D + '#progress'],
  ['program', D + '#program'],
  ['plan-fact', D + '#program', async p => p.locator('[data-pgtab=res]').click(), '.pgfact'],
  ['program-report', D + '#program', async p => { await p.locator('[data-pgtab=res]').click(); await p.locator('.pgres .pgrx details > summary').filter({visible: true}).first().click(); }, '.pgres'],
  ['food', D + '#food'],
  ['profile', D + '#profile'],
  ['library', D + '#library', null, '#llist'],
  ['wellness', D, null, '.wmood'],
  // меню «Ещё» есть только на телефоне; на компьютере снимок — обычная страница с боковым меню
  ['menu', D, async p => { if (await p.locator('#mnb').isVisible()) await p.locator('#mnb').click(); }],
  ['live', D, async p => { await p.locator('[data-qa=live]').first().click(); if (await p.locator('#spk_start').isVisible()) await p.locator('#spk_start').click(); }, '#lv'],
  ['empty', '/app/', null],
  ['first-run', '/app/', null],
];

// контраст текста: не ниже 3:1 (крупные надписи) — грубая автоматическая проверка поверх снимков.
// Цвета могут быть в любом формате (oklab, color-mix, rgba): браузер сам переводит их в sRGB через canvas,
// полупрозрачные фоны накладываются на фон под ними, полупрозрачный текст — на получившийся фон.
async function lowContrast(page) {
  return page.evaluate(() => {
    const cx = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
    const rgba = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const over = (top, base) => [0, 1, 2].map(k => top[k] * top[3] + base[k] * (1 - top[3])).concat(1);
    const bgOf = el => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const c = rgba(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) { layers.push(c); if (c[3] >= 0.99) break; }
      }
      let base = [255, 255, 255, 1];
      for (let k = layers.length - 1; k >= 0; k--) base = over(layers[k], base);
      return base;
    };
    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const out = [];
    for (const el of document.querySelectorAll('h1,h2,h3,h4,p,a,li,dt,dd,th,td,b,button,label')) {
      if (!el.offsetParent || !el.textContent.trim() || el.closest('[aria-hidden=true],.sr')) continue;
      const s = getComputedStyle(el); if (+s.opacity < 0.5 || s.visibility === 'hidden') continue;
      // текст поверх картинки или градиента так не проверить — пропускаем
      let img = false; for (let e = el; e && !img; e = e.parentElement) img = getComputedStyle(e).backgroundImage !== 'none';
      if (img) continue;
      const bg = bgOf(el), fg = over(rgba(s.color), bg);
      const L1 = lum(fg), L2 = lum(bg), r = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      if (r < 3) out.push(`${el.tagName}.${el.className} ${r.toFixed(1)} «${el.textContent.trim().slice(0, 30)}»`);
    }
    return out.slice(0, 10);
  });
}

for (const scheme of ['light', 'dark']) {
  for (const [name, url, act, area] of SCREENS) {
    test(`${name} · ${scheme}`, async ({page, repo}, info) => {
      test.skip(!['desktop', 'mobile'].includes(info.project.name), 'эталоны — для двух основных размеров');
      await page.clock.setFixedTime(DAY);
      await page.emulateMedia({colorScheme: scheme, reducedMotion: 'reduce'});
      await page.addInitScript(() => localStorage.setItem('lia_disc', '1'));
      if (name === 'empty') repo.data = null;
      if (name === 'first-run') await page.addInitScript(() => { sessionStorage.setItem('onb_test', '1'); localStorage.removeItem('lia_onb'); });
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      if (act) { await act(page); await page.waitForTimeout(300); }
      // номер сборки меняется с каждым коммитом — единственная маска
      // ссылка «Перейти к содержимому» видна только при фокусе с клавиатуры, но в длинный снимок области
      // попадает как фиксированный элемент — в снимках её не показываем
      const opts = {animations: 'disabled', maxDiffPixelRatio: 0.01, mask: [page.locator('.appver')], style: '.skip{display:none!important}'};
      await expect(page).toHaveScreenshot(`${name}-${scheme}.png`, {...opts, fullPage: true});
      if (area) await expect(page.locator(area).first()).toHaveScreenshot(`${name}-${scheme}-area.png`, opts);
      expect(await lowContrast(page), 'низкий контраст текста').toEqual([]);
    });
  }
}
