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
  ['program-report', D + '#program', async p => { await p.locator('[data-pgtab=res]').click(); await p.locator('.pgrx details').first().click(); }, '.pgres'],
  ['food', D + '#food'],
  ['profile', D + '#profile'],
  ['library', D + '#library', null, '#llist'],
  ['wellness', D, null, '.wmood'],
  ['menu', D, async p => p.locator('#mnb, [aria-controls=mnp]').first().click()],
  ['live', D, async p => { await p.locator('[data-qa=live]').first().click(); if (await p.locator('#spk_start').isVisible()) await p.locator('#spk_start').click(); }, '#lv'],
  ['empty', '/app/', null],
  ['first-run', '/app/', null],
];

// контраст текста: не ниже 3:1 (крупные надписи) — грубая автоматическая проверка поверх снимков
async function lowContrast(page) {
  return page.evaluate(() => {
    const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b] = m.slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = el => { while (el) { const c = getComputedStyle(el).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; el = el.parentElement; } return getComputedStyle(document.body).backgroundColor; };
    const out = [];
    for (const el of document.querySelectorAll('h1,h2,h3,h4,p,a,li,dt,dd,th,td,b,button,label')) {
      if (!el.offsetParent || !el.textContent.trim() || el.closest('[aria-hidden=true],.sr')) continue;
      const s = getComputedStyle(el); if (+s.opacity < 0.5) continue;
      const L1 = lum(s.color), L2 = lum(bgOf(el)); if (L1 == null || L2 == null) continue;
      const r = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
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
      const opts = {animations: 'disabled', maxDiffPixelRatio: 0.01, mask: [page.locator('.appver')]};
      await expect(page).toHaveScreenshot(`${name}-${scheme}.png`, {...opts, fullPage: true});
      if (area) await expect(page.locator(area).first()).toHaveScreenshot(`${name}-${scheme}-area.png`, opts);
      expect(await lowContrast(page), 'низкий контраст текста').toEqual([]);
    });
  }
}
