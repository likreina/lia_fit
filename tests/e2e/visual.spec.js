// Визуальная регрессия (D-07): ключевые экраны демо в светлой и тёмной теме, телефон и компьютер.
// Дата зафиксирована, поэтому числа и даты демо одинаковые в каждом прогоне — масок почти нет.
// Эталоны хранятся в tests/e2e/visual.spec.js-snapshots/ (выдуманные демо-данные, без личных сведений).
// Workflow «Браузеры» только сравнивает снимки. Проверенные изменения эталонов идут отдельным коммитом.
// Локально и в обычном CI тест пропускается: включается переменной PW_VISUAL=1.
import {test, expect, withToken, openProfileActions} from './fixtures.js';

test.skip(!process.env.PW_VISUAL, 'визуальные снимки — только в прогоне «Браузеры»');
test.use({reducedMotion: 'reduce'});

const DAY = new Date('2026-12-10T10:00:00');
const D = '/app/?demo';
// активный раздел и его видимый заголовок
const tab = async (p, t) => {
  await expect(p.locator('html'), `открыт раздел ${t}`).toHaveAttribute('data-tab', t);
  await expect(p.locator(`#tab-${t} :is(h1,h2,h3)`).filter({visible: true}).first(), 'видимый заголовок раздела').toBeVisible();
};
// V-01: каждый снимок сначала доказывает, что на экране именно этот раздел и нужное состояние
// (активная вкладка, заголовок, открытое меню или форма) — неверный маршрут роняет тест, а не
// записывается эталоном чужого экрана.
// {имя, адрес, действия, проверка экрана, область для отдельного снимка, только телефон}
// «План и факт» на компьютере свёрнут в строку: раскрываем, как человек.
const planFact = async p => { const more = p.locator('#pgmore'); await more.waitFor(); await expect(async () => { if (!await more.evaluate(d => d.open)) await more.locator('summary').first().click({timeout: 2000}); await expect(p.locator('[data-pgtab=res]')).toBeVisible({timeout: 1000}); }).toPass(); };
const SCREENS = [
  {name: 'landing', url: '/', check: p => expect(p.locator('h1').first()).toBeVisible()},
  {name: 'today', url: D, check: async p => { await tab(p, 'progress'); await expect(p.locator('#ovtoday')).toBeVisible(); }},
  {name: 'journal', url: D + '#journal', check: async p => { await tab(p, 'journal'); await expect(p.locator('#wk article').first()).toBeVisible(); }},
  // «Прогресс» в нижнем меню — раздел sports (#progress — это «Сегодня»): идём по кнопке, как человек
  {name: 'progress', url: D, act: p => p.locator('.tabs a[data-grp=progress]').click(),
    check: async p => { await tab(p, 'sports'); await expect(p.locator('.tabs a[data-grp=progress]')).toHaveAttribute('aria-current', 'page'); await expect(p.locator('#tab-sports')).toBeVisible(); await expect(p.locator('#ovtoday')).toBeHidden(); }},
  {name: 'program', url: D + '#program', check: p => tab(p, 'program')},
  {name: 'plan-fact', url: D + '#program', act: async p => { await planFact(p); await p.locator('[data-pgtab=res]').click(); }, check: async p => { await tab(p, 'program'); await expect(p.locator('.pgfact').first()).toBeVisible(); }, area: '.pgfact'},
  {name: 'program-report', url: D + '#program', act: async p => { await planFact(p); await p.locator('[data-pgtab=res]').click(); await p.locator('.pgres .pgrx details > summary').filter({visible: true}).first().click(); },
    check: async p => { await tab(p, 'program'); await expect(p.locator('.pgres .pgrx details[open]').first()).toBeVisible(); }, area: '.pgres'},
  {name: 'food', url: D + '#food', check: async p => { await tab(p, 'food'); await expect(p.locator('#fday')).toHaveValue('2026-12-10'); await expect(p.locator('#fday').locator('xpath=..').locator('.dtxt')).toHaveText(/10 дек/); }},
  {name: 'profile', url: D + '#profile', check: p => tab(p, 'profile')},
  {name: 'library', url: D + '#library', check: async p => { await tab(p, 'library'); await expect(p.locator('#llist .lcard').first()).toBeVisible(); }, area: '#llist'},
  {name: 'cycle', url: D + '#cycle', check: async p => { await tab(p, 'cycle'); await expect(p.locator('#tab-cycle')).toBeVisible(); }},
  // самочувствие: раскрытые шкалы с введёнными значениями — и они же после перезагрузки
  // (в демо записи не сохраняются, поэтому — свой дневник с ключом записи)
  {name: 'wellness', url: '/app/', token: true, act: async p => {
    const w = p.locator('.wmood');
    await w.locator('[data-wmood]').nth(1).click();
    await p.locator('[data-qa=edit-mood]').click();
    await w.locator('.wmore').click();
    // настроение в окне уже выбрано: повторное нажатие его сняло бы
    for (const k of await w.locator('.wsc:not(.wsmood) .chips').all()) await k.locator('[data-wsc]').nth(1).click();
    await w.locator('[data-wsave]').click();
    await p.reload(); await p.waitForLoadState('networkidle');
  }, check: async p => {
    const w = p.locator('.wmood');
    await tab(p, 'progress');
    await p.locator('[data-qa=edit-mood]').click();
    await expect(w.locator('[data-wmood]').nth(1)).toHaveAttribute('aria-pressed', 'true');
    await w.locator('.wmore').click();
    await expect(w.locator('#well-scales')).toBeVisible();
    expect(await w.locator('.wsc [data-wsc][aria-pressed=true]').count()).toBe(await w.locator('.wsc').count());
    // Нажатие «Изменить» прокручивает страницу к карточке, и шапка сжимается или нет в зависимости от того,
    // насколько далеко ушла прокрутка: высота страницы на снимке менялась от прогона к прогону (1158 ↔ 1182).
    // Снимок делаем от начала страницы, с обычной шапкой.
    await p.evaluate(() => { window.scrollTo({top: 0, behavior: 'instant'}); document.querySelector('#appView')?.scrollTo({top: 0, behavior: 'instant'}); });
    await expect(p.locator('#sectionHead')).not.toHaveClass(/\bcompact\b/);
    await expect(w.locator('#well-scales')).toBeVisible();
  // Окно закреплено в экране. На снимке всей страницы Chromium рисует его то вверху, то на высоте прежней прокрутки
  // (1126 ↔ 1406 px), поэтому на компьютере снимаем видимый экран: ровно то, что видит человек.
  }, modal: true, area: '.wmood'},
  // тренировка с заполненными подходами: «Повторить» открывает форму с подходами прошлой тренировки
  {name: 'workout-form', url: D + '#journal', act: async p => { await p.locator('#wk article:not(.wact) [data-card]').first().click(); await p.locator('#workoutDetailBody [data-cp]').click(); },
    check: async p => { await expect(p.locator('#ov')).toBeVisible(); await expect(p.locator('#rows input').filter({visible: true}).first()).not.toHaveValue(''); }, area: '#ov .dlg'},
  // меню «Ещё» есть только на телефоне
  // всплывающее меню закрывается при изменении размера окна — снимаем видимую часть экрана, не всю страницу
  {name: 'menu', url: D, mobile: true, viewport: true, act: openProfileActions,
    check: async p => { await expect(p.locator('#mnb')).toHaveAttribute('aria-expanded', 'true'); await expect(p.locator('#mnp')).toBeVisible(); await expect(p.locator('#mnp .mi').first()).toBeVisible(); }},
  {name: 'live', url: D, act: async p => { await p.locator('[data-qa=live], [data-pgstart]').first().click(); if (await p.locator('#spk_start').isVisible()) await p.locator('#spk_start').click(); }, check: p => expect(p.locator('#lv')).toBeVisible(), area: '#lv'},
  {name: 'empty', url: '/app/', check: p => expect(p.locator('#ovtoday .ovempty')).toBeVisible()},
  // Разделы нового пользователя: без записей колонки не растягиваются и не остаются полупустыми.
  ...['journal', 'program', 'growth', 'muscles', 'body', 'food', 'profile'].map(t => ({name: 'empty-' + t, url: '/app/#' + t, check: p => tab(p, t)})),
  {name: 'first-run', url: '/app/', check: p => expect(p.locator('#onbv')).toBeVisible()},
];
// узкие экраны и языки (V-07): самые плотные разделы на 320 px и в en/de
const EXTRA = [
  {name: 'narrow-today', url: D, width: 320, check: p => tab(p, 'progress')},
  {name: 'narrow-journal', url: D + '#journal', width: 320, check: async p => {
    await tab(p, 'journal');
    const title = p.locator('#sectionTitle');
    await expect(title).toHaveText('Журнал');
    expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth &&
      el.scrollHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))).toBe(true);
  }},
  {name: 'narrow-library', url: D + '#library', width: 320, check: p => tab(p, 'library')},
  ...['en', 'de'].flatMap(l => [
    {name: `${l}-today`, url: D, lang: l, check: async p => { await tab(p, 'progress'); await expect(p.locator('html')).toHaveAttribute('lang', l); }},
    {name: `${l}-journal`, url: D + '#journal', lang: l, check: async p => { await tab(p, 'journal'); await expect(p.locator('html')).toHaveAttribute('lang', l); }},
    {name: `${l}-food`, url: D + '#food', lang: l, check: async p => { await tab(p, 'food'); await expect(p.locator('#fday').locator('xpath=..').locator('.dtxt')).toHaveText(l === 'en' ? /10 Dec/ : /10\. Dez/); }},
  ]),
];

// контраст текста по WCAG 1.4.3: обычный текст — не ниже 4,5:1, крупный (от 24 px или от 18,66 px жирным) — 3:1.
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
      const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700), need = big ? 3 : 4.5;
      if (r < need) out.push(`${el.tagName}.${el.className} ${r.toFixed(2)} < ${need} «${el.textContent.trim().slice(0, 30)}»`);
    }
    return out.slice(0, 10);
  });
}

async function shoot(page, repo, info, scheme, sc) {
  await page.clock.setFixedTime(DAY);
  await page.emulateMedia({colorScheme: scheme, reducedMotion: 'reduce'});
  await page.addInitScript(l => { localStorage.setItem('lia_disc', '1'); if (l) localStorage.setItem('lia_lang', l); }, sc.lang || null);
  if (sc.width) await page.setViewportSize({width: sc.width, height: 740});
  if (sc.name.startsWith('empty')) repo.data = null;
  if (sc.token) await withToken(page);
  if (sc.name === 'first-run') await page.addInitScript(() => { sessionStorage.setItem('onb_test', '1'); localStorage.removeItem('lia_onb'); });
  await page.goto(sc.url);
  await page.waitForLoadState('networkidle');
  if (sc.act) { await sc.act(page); await page.waitForTimeout(300); }
  await sc.check(page);
  // номер сборки меняется с каждым коммитом — единственная маска
  // ссылка «Перейти к содержимому» видна только при фокусе с клавиатуры, но в длинный снимок области
  // попадает как фиксированный элемент — в снимках её не показываем
  const opts = {animations: 'disabled', maxDiffPixelRatio: 0.01, mask: [page.locator('.appver')], style: '.skip{display:none!important}'};
  if (sc.area === '.pgres' || sc.area === '.pgfact') {
    // После раскрытия истории браузер прокручивает страницу к summary.
    // Снимаем всю страницу от начала, чтобы фиксированная навигация оставалась на своём месте.
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await expect(page.locator('.skip')).not.toBeFocused();
    await page.addStyleTag({content: opts.style});
  }
  const report = sc.name === 'program-report' && info.project.name === 'mobile';
  const nav = page.locator('nav.tabs');
  if (report) {
    await expect(nav).toBeVisible();
    const tile = page.locator('.pgres .pgtiles > div').filter({hasText: 'По условиям тренера'});
    await tile.evaluate(e => e.scrollIntoView({block: 'center', behavior: 'instant'}));
    await expect.poll(() => tile.evaluate(e => {
      const r = e.getBoundingClientRect(), bar = document.querySelector('nav.tabs').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= bar.top && bar.bottom <= innerHeight + 1 &&
        e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) &&
        document.querySelector('nav.tabs').contains(document.elementFromPoint(bar.x + bar.width / 2, bar.y + bar.height / 2));
    })).toBe(true);
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
  }
  const pane = info.project.name === 'mobile' && sc.name !== 'landing';
  if (pane && !sc.viewport) {
    await page.locator('#appView').evaluate(el => el.scrollTo({top:0, behavior:'instant'}));
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  }
  await expect.soft(page).toHaveScreenshot(`${sc.name}-${scheme}.png`, {...opts, fullPage: !sc.viewport && !(sc.modal && info.project.name === 'desktop')});
  if (report) await expect(nav).toBeVisible();
  if (sc.viewport) await sc.check(page);
  // The mobile shell scrolls inside #appView. Keep the original capture above
  // for the real dock and viewport, then also compare the complete content.
  // Пустой раздел без прокрутки уже целиком на первом снимке.
  const whole = sc.name.startsWith('empty-') && await page.locator('#appView').evaluate(el => el.scrollHeight <= el.clientHeight);
  if (pane && !whole && !sc.viewport && !['live','first-run','workout-form'].includes(sc.name)) {
    const view = page.locator('#appView');
    const original = await view.evaluate(el => ({top: el.scrollTop, height: el.scrollHeight}));
    const expand = await page.addStyleTag({content: 'body{height:auto!important} #appView{flex:none!important;overflow:visible!important}'});
    try {
      await expect.poll(() => view.evaluate(el => el.clientHeight)).toBeGreaterThanOrEqual(original.height - 1);
      await expect.soft(page).toHaveScreenshot(`${sc.name}-${scheme}-content.png`, {...opts, fullPage: true});
    } finally {
      await expand.evaluate(el => el.remove());
      await view.evaluate((el, top) => el.scrollTo({top, behavior:'instant'}), original.top);
    }
  }
  // The sticky header shrinks on scroll. Resolve the list bounds only after
  // that transition, otherwise a locator screenshot can be displaced by 12px.
  if (sc.area === '#llist' && info.project.name === 'desktop') {
    await page.locator(sc.area).evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
    await expect(page.locator('#sectionHead')).toHaveClass(/\bcompact\b/);
  }
  if (sc.area) {
    // The full-page shot above still tests the real sticky shell. For the
    // desktop report component, don't let an unrelated sticky header slide
    // over a working set when Playwright positions the locator for capture.
    const isolate = sc.area === '.pgres' && info.project.name === 'desktop'
      ? await page.addStyleTag({content: '#sectionHead{position:static}'}) : null;
    try {
      await expect.soft(page.locator(sc.area).first()).toHaveScreenshot(`${sc.name}-${scheme}-area.png`, opts);
    } finally { if (isolate) await isolate.evaluate(el => el.remove()); }
  }
  expect(await lowContrast(page), 'низкий контраст текста').toEqual([]);
}

for (const scheme of ['light', 'dark']) {
  for (const sc of SCREENS) {
    test(`${sc.name} · ${scheme}`, async ({page, repo}, info) => {
      test.skip(!['desktop', 'mobile'].includes(info.project.name), 'эталоны — для двух основных размеров');
      test.skip(!!sc.mobile && info.project.name !== 'mobile', 'экран есть только на телефоне');
      await shoot(page, repo, info, scheme, sc);
    });
  }
  for (const sc of EXTRA) {
    test(`${sc.name} · ${scheme}`, async ({page, repo}, info) => {
      test.skip(info.project.name !== 'mobile', 'узкие экраны и языки — на телефоне');
      await shoot(page, repo, info, scheme, sc);
    });
  }
}
