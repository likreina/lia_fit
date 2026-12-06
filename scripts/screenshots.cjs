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
    await p.route('https://fonts.gstatic.com/**', r => r.continue());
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
  // превью для соцсетей 1200×630
  const og = await (await b.newContext({viewport: {width: 1200, height: 630}, locale: 'ru-RU'})).newPage();
  await og.setContent(`<!doctype html><html><head>
    <link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500&family=Onest:wght@500&display=swap" rel="stylesheet">
    <style>body{margin:0;width:1200px;height:630px;overflow:hidden;color:#0b0b0b;font-family:Onest,sans-serif;
      background:radial-gradient(900px 420px at 95% -20%,rgb(255 95 31/.16),transparent 62%),#f4f3f0}
      .t{position:absolute;left:72px;top:96px;width:560px}.b{display:flex;gap:14px;align-items:center;font:500 24px Unbounded;letter-spacing:-.03em}
      h1{font:500 54px/1.02 Unbounded;letter-spacing:-.045em;margin:36px 0 22px}p{font-size:26px;color:#5c5c5a;margin:0}
      img.s{position:absolute;left:660px;top:90px;width:760px;border-radius:18px;box-shadow:0 30px 60px -24px rgb(0 0 0/.25)}</style></head>
    <body><div class="t"><div class="b"><img src="http://localhost:${port}/assets/icons/icon.svg" width="52">Дневник силы</div>
    <h1>Видно, как ты становишься сильнее</h1><p>Тренировки, прогресс, вес и замеры</p></div>
    <img class="s" src="http://localhost:${port}/assets/img/app-desktop-light.webp">
    <img src="http://localhost:${port}/assets/img/fox.svg" style="position:absolute;left:470px;top:400px;width:210px"></body></html>`);
  await og.waitForTimeout(1200);
  await og.screenshot({path: 'assets/img/og.jpg', type: 'jpeg', quality: 85});
  console.log('assets/img/og.jpg');
  await b.close();
  srv.kill();
  fs.rmSync(TMP, {recursive: true, force: true});
})();
