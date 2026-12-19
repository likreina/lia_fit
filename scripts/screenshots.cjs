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
  const b = await chromium.launch();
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
  const toKpi = p => p.evaluate(() => scrollTo(0, document.querySelector('#tab-body h2').getBoundingClientRect().top + scrollY - 16));
  const phone = {...devices['iPhone 13'], deviceScaleFactor: 2};
  for (const lang of ['ru', 'en', 'de']) {
    for (const sc of ['light', 'dark']) {
      await shoot(`app-desktop-${sc}`, desk, sc, '#growth', pick, lang);
      await shoot(`app-phone-${sc}`, phone, sc, '#body', toKpi, lang);
    }
  }
  await b.close();
  srv.kill();
  execFileSync(process.execPath,['scripts/og-cards.cjs'],{stdio:'inherit'});
  fs.rmSync(TMP, {recursive: true, force: true});
})();
