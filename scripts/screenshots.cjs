// Снимки дневника для лендинга на ДЕМО-данных (реальные данные не публикуем).
// Запуск: node scripts/screenshots.cjs  (локальный сервер поднимается сам)
const {chromium, devices} = require('@playwright/test');
const {spawn} = require('node:child_process');

// Детерминированный генератор, чтобы снимки не менялись от запуска к запуску
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function demo() {
  const plan = [
    ['Присед со штангой', 30, 2.5, 8, 'total'], ['Румынская тяга', 35, 2.5, 10, 'total'],
    ['Жим гантелей лёжа', 8, 1, 10, 'arm'], ['Тяга верхнего блока', 30, 2.5, 12, 'total'],
    ['Ягодичный мост', 40, 5, 10, 'total'], ['Выпады с гантелями', 6, 1, 10, 'arm'],
    ['Тяга гантели в наклоне', 8, 1, 10, 'arm'], ['Планка', null, 0, 45, 'total'],
  ];
  const workouts = [], body = [];
  const start = new Date('2026-08-24');
  for (let k = 0; k < 30; k++) {
    const d = new Date(start); d.setDate(d.getDate() + Math.round(k * 3.3));
    const date = d.toISOString().slice(0, 10);
    const half = k % 2 ? plan.slice(4) : plan.slice(0, 4);
    const items = half.map(([ex, w0, dw, r0, wt]) => {
      const lvl = Math.floor(k / 4);
      const w = w0 == null ? null : Math.max(5, w0 + dw * lvl + (rnd() < .2 ? -dw : 0));
      return {ex, m: /блока/.test(ex), s: 3, r: w == null ? r0 + lvl * 5 : r0 + (rnd() < .3 ? 2 : 0), w, wt, l: '', v: '', n: ''};
    });
    workouts.push({id: 'w-' + date, date, gym: k % 5 === 4 ? 'Дом' : 'Фитнес-клуб', items});
  }
  for (let k = 0; k < 14; k++) {
    const d = new Date(start); d.setDate(d.getDate() + k * 7);
    const date = d.toISOString().slice(0, 10), t = k / 13;
    body.push({id: 'm-' + date, date, w: Math.round((64.5 - 3.6 * t + (rnd() - .5) * .6) * 10) / 10,
      waist: k % 2 ? null : Math.round((72 - 5 * t) * 2) / 2, hips: k % 2 ? null : Math.round((98 - 3 * t) * 2) / 2,
      thigh: k % 2 ? null : Math.round((56 - 2.5 * t) * 2) / 2, n: ''});
  }
  return {v: 2, workouts, body};
}

(async () => {
  const port = 4199;
  const srv = spawn(process.execPath, ['scripts/serve.js'], {env: {...process.env, PORT: String(port)}, stdio: 'ignore'});
  await new Promise(r => setTimeout(r, 600));
  const data = Buffer.from(JSON.stringify(demo())).toString('base64');
  const b = await chromium.launch();
  const shoot = async (name, opts, scheme, hash, act) => {
    const c = await b.newContext({...opts, colorScheme: scheme, locale: 'ru-RU', reducedMotion: 'reduce'});
    await c.addInitScript(() => { localStorage.setItem('lia_tok', 'demo'); localStorage.setItem('lia_onb', 'later'); localStorage.setItem('lia_disc', '1'); });
    const p = await c.newPage();
    await p.route('https://fonts.gstatic.com/**', r => r.continue());
    await p.route('https://api.github.com/**', r => r.request().method() === 'GET'
      ? r.fulfill({json: {content: data, sha: 'demo'}}) : r.fulfill({json: {}}));
    await p.goto(`http://localhost:${port}/app/${hash}`);
    await p.waitForTimeout(1200);
    if (act) await act(p);
    await p.waitForTimeout(500);
    await p.screenshot({path: `assets/img/${name}`, type: name.endsWith('.png') ? 'png' : 'jpeg', quality: name.endsWith('.png') ? undefined : 82});
    await c.close();
    console.log('assets/img/' + name);
  };
  const desk = {viewport: {width: 1280, height: 800}, deviceScaleFactor: 1.5};
  const pick = ex => async p => { await p.locator('#list .ex', {hasText: ex}).first().click(); };
  await shoot('app-desktop-light.jpg', desk, 'light', '#progress', pick('Присед со штангой'));
  await shoot('app-desktop-dark.jpg', desk, 'dark', '#progress', pick('Присед со штангой'));
  const toKpi = p => p.evaluate(() => scrollTo(0, document.querySelector('#tab-body h2').getBoundingClientRect().top + scrollY - 16));
  const phone = {...devices['iPhone 13'], deviceScaleFactor: 2};
  await shoot('app-phone-light.jpg', phone, 'light', '#body', toKpi);
  await shoot('app-phone-dark.jpg', phone, 'dark', '#body', toKpi);
  // превью для соцсетей 1200×630
  const og = await (await b.newContext({viewport: {width: 1200, height: 630}, locale: 'ru-RU'})).newPage();
  await og.setContent(`<!doctype html><html><head>
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@800&family=Onest:wght@500&display=swap" rel="stylesheet">
    <style>body{margin:0;width:1200px;height:630px;overflow:hidden;color:#f6eefa;font-family:Onest,sans-serif;
      background:radial-gradient(900px 420px at 95% -20%,rgb(198 255 61/.18),transparent 62%),radial-gradient(700px 380px at -10% 120%,rgb(139 92 246/.25),transparent 60%),#0e100e}
      .t{position:absolute;left:72px;top:96px;width:560px}.b{display:flex;gap:14px;align-items:center;font:800 26px Manrope}
      h1{font:800 58px/1.08 Manrope;letter-spacing:-.02em;margin:36px 0 22px}p{font-size:26px;color:#e2d3ea;margin:0}
      img.s{position:absolute;left:660px;top:90px;width:760px;border-radius:18px;box-shadow:0 40px 80px -30px rgb(0 0 0/.6)}</style></head>
    <body><div class="t"><div class="b"><img src="http://localhost:${port}/assets/icons/icon.svg" width="52">Дневник силы</div>
    <h1>Видно, как ты становишься сильнее</h1><p>Тренировки, прогресс, вес и замеры</p></div>
    <img class="s" src="http://localhost:${port}/assets/img/app-desktop-light.jpg">
    <img src="http://localhost:${port}/assets/img/fox.svg" style="position:absolute;left:470px;top:400px;width:210px"></body></html>`);
  await og.waitForTimeout(1200);
  await og.screenshot({path: 'assets/img/og.jpg', type: 'jpeg', quality: 85});
  console.log('assets/img/og.jpg');
  await b.close();
  srv.kill();
})();
