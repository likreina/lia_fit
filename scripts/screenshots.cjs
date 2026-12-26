// Снимки дневника для лендинга на ДЕМО-данных (реальные данные не публикуем).
// Запуск: node scripts/screenshots.cjs  (локальный сервер поднимается сам)
const {chromium, devices} = require('@playwright/test');
const {spawn, execFileSync} = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lia-shots-'));

// Демо-данные — те же, что в «Посмотреть на примере» (assets/js/demo.js), с фиксированной датой: снимки не меняются
(async () => {
  const {demoData} = await import('../assets/js/demo.js');
  const demo = l => ({v: 2, ...demoData(l, new Date(2026, 10, 28))});
  const port = 4199;
  const srv = spawn(process.execPath, ['scripts/serve.js'], {env: {...process.env, PORT: String(port)}, stdio: 'ignore'});
  await new Promise(r => setTimeout(r, 600));
  const data = l => Buffer.from(JSON.stringify(demo(l))).toString('base64');
  const b = await chromium.launch({executablePath: process.env.PW_CHROMIUM_EXECUTABLE || undefined});
  const shoot = async (name, opts, scheme, hash, act, lang = 'ru') => {
    const c = await b.newContext({...opts, colorScheme: scheme, locale: {ru: 'ru-RU', en: 'en-GB', de: 'de-DE'}[lang], reducedMotion: 'reduce'});
    await c.addInitScript(l => { localStorage.setItem('lia_lang', l); localStorage.setItem('lia_tok', 'demo'); localStorage.setItem('lia_onb', 'later'); localStorage.setItem('lia_disc', '1'); }, lang);
    const p = await c.newPage();
    await p.route('https://api.github.com/**', r => r.request().method() === 'GET'
      ? r.fulfill({json: {content: data(lang), sha: 'demo'}}) : r.fulfill({json: {}}));
    await p.goto(`http://localhost:${port}/app/${hash}`);
    await p.waitForTimeout(1200);
    if (act) await act(p);
    await p.waitForTimeout(500);
    const file = name + (lang === 'ru' ? '' : '.' + lang);
    await p.screenshot({path: path.join(TMP, file + '.png')});
    // WebP легче JPEG в 2–3 раза; JPEG оставляем только для превью в соцсетях
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],"WEBP",quality=80,method=6)',
      path.join(TMP, file + '.png'), `assets/img/${file}.webp`]);
    await c.close();
    console.log(`assets/img/${file}.webp`);
  };
  const desk = {viewport: {width: 1280, height: 800}, deviceScaleFactor: 1.5};
  const pick = p => p.locator('#list .ex').filter({hasText: /Присед со штангой|squat|Kniebeuge/i}).first().click();
  const phone = {...devices['iPhone 13'], deviceScaleFactor: 2};
  // Первый экран лендинга по макету 23:39: тренировка по программе из примера, два подхода отмечены, идёт отдых 01:12.
  const live = async (sc, lang) => {
    const c = await b.newContext({...phone, viewport: {width: 390, height: 812}, colorScheme: sc, locale: {ru: 'ru-RU', en: 'en-GB', de: 'de-DE'}[lang], reducedMotion: 'reduce'});
    await c.addInitScript(l => { localStorage.setItem('lia_lang', l); localStorage.setItem('lia_disc', '1'); }, lang);
    const p = await c.newPage();
    await p.clock.install({time: new Date('2026-12-21T18:00:00+03:00')});
    await p.goto(`http://localhost:${port}/app/?demo#progress`);
    await p.locator('#ovtoday .ovpgo').click();
    await p.locator('#lv .lv-ref-apply, #lv [data-back]').first().click();
    await p.clock.fastForward(18 * 60000);
    for (let i = 0; i < 2; i++) { await p.locator('#lv [data-live-action=mark]').click(); await p.clock.runFor(500); }
    await p.locator('#lv .lvrbtn').click();
    await p.locator('#lv [data-rs="90"]').click();
    await p.clock.runFor(14000);
    await p.locator('#lv').evaluate(e => { for (const x of [e, ...e.querySelectorAll('*')]) x.scrollTop = 0; });
    // Как в макете 23:39: таблица подходов, отдых и «Готово: подход N» помещаются в один экран,
    // второстепенные ссылки и пометка «Демо» на снимке не нужны (подпись есть на самой странице).
    await p.addStyleTag({content: `.lv-channel,#lv .lvquick,#lv .lv-guides>:is(.lvhow,.lv-how),#lv .lvband,#lv_next,#lv_rpause,#lv [data-rskip]{display:none!important} #lv .lv-ref-apply{visibility:hidden} #lv *{transition:none!important}`});
    await p.locator('#lv').evaluate(e => { for (const x of [e, ...e.querySelectorAll('*')]) x.scrollTop = 0; });
    // разделитель перед скрытой пометкой «Демо»
    await p.locator('#lv .lv-channel').evaluateAll(l => l.forEach(e => e.previousSibling?.remove()));
    // На карточке рядом с телефоном «01:12»: снимок ждёт ту же секунду
    await p.locator('#lv .lvrest b').first().filter({hasText: '01:12'}).waitFor();
    const file = `app-phone-${sc}` + (lang === 'ru' ? '' : '.' + lang);
    await p.screenshot({path: path.join(TMP, file + '.png')});
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],"WEBP",quality=80,method=6)',
      path.join(TMP, file + '.png'), `assets/img/${file}.webp`]);
    await c.close();
    console.log(`assets/img/${file}.webp`);
  };
  // node scripts/screenshots.cjs phone — только снимок телефона
  const only = process.argv[2];
  for (const lang of ['ru', 'en', 'de']) {
    for (const sc of ['light', 'dark']) {
      if (only !== 'phone') await shoot(`app-desktop-${sc}`, desk, sc, '#growth', pick, lang);
      await live(sc, lang);
    }
  }
  await b.close();
  srv.kill();
  if (only !== 'phone') execFileSync(process.execPath,['scripts/og-cards.cjs'],{stdio:'inherit'});
  fs.rmSync(TMP, {recursive: true, force: true});
})();
