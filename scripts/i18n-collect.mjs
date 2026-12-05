// Собирает русские строки интерфейса (текст и атрибуты) со всех разделов и окон —
// для пополнения словарей assets/i18n/*.js. Запуск: node scripts/i18n-collect.mjs > /tmp/strings.json
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
const port = 8193, base = `http://localhost:${port}/`;
const srv = spawn('node', ['scripts/serve.js'], {env: {...process.env, PORT: port}, stdio: 'ignore'});
await new Promise(r => setTimeout(r, 800));
const b = await chromium.launch(), out = new Set();
const grab = p => p.evaluate(() => {
  const s = [], CYR = /[А-Яа-яЁё]/;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.nodeValue.trim(); if (t && CYR.test(t) && !n.parentNode.closest('script,style,[translate=no]')) s.push(t); }
  for (const a of ['placeholder', 'aria-label', 'title', 'alt', 'label']) for (const el of document.querySelectorAll(`[${a}]`)) { const t = el.getAttribute(a).trim(); if (CYR.test(t)) s.push(t); }
  s.push(document.title);
  return s;
});
for (const vp of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
  const p = await b.newPage({viewport: vp});
  p.setDefaultTimeout(1500);
  await p.route('https://api.github.com/**', r => r.abort());
  await p.addInitScript(() => { localStorage.setItem('lia_tok', 'x'); localStorage.setItem('lia_onb', 'later'); localStorage.setItem('lia_disc', '1'); });
  for (const u of ['', '?home']) { await p.goto(base + u); await p.waitForTimeout(500); (await grab(p)).forEach(x => out.add(x)); }
  await p.goto(base + 'app/');
  await p.waitForTimeout(800);
  await p.evaluate(() => { localStorage.setItem('lia_health', JSON.stringify({ids: ['hernia_lumbar', 'knee_oa', 'hypertension'], other: ''}));
    localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-10-05', end: '2026-10-09'}, {start: '2026-11-02', end: '2026-11-06'}], days: {}}));
    localStorage.setItem('lia_supps', JSON.stringify({list: [{id: 's1', name: 'Витамин D', dose: '1', times: ['am', 'pm'], food: 'with', start: '', end: '', note: ''}], log: {}})); });
  for (const t of ['progress', 'muscles', 'journal', 'program', 'library', 'food', 'supps', 'body', 'cycle', 'health']) {
    await p.goto(base + 'app/#' + t); await p.waitForTimeout(500);
    (await grab(p)).forEach(x => out.add(x));
    for (const sel of ['#list button', '#lib button', '#lib article', '.cyd', 'details:not([open]) > summary']) {
      const els = await p.locator(`#tab-${t} ${sel}`).all();
      for (const e of els.slice(0, sel.includes('summary') ? 20 : 2)) { try { await e.click({timeout: 800}); await p.waitForTimeout(150); (await grab(p)).forEach(x => out.add(x)); } catch (e) { /* */ } }
    }
  }
  // окна
  const dlg = async (open, extra) => { try { await p.goto(base + 'app/' + (open.hash || '')); await p.waitForTimeout(400); await open.fn(); await p.waitForTimeout(400); extra && await extra(); (await grab(p)).forEach(x => out.add(x)); } catch (e) { console.error(e.message.split('\n')[0]); } };
  await dlg({hash: '#journal', fn: () => p.locator('#add').click()});
  await dlg({hash: '#food', fn: () => p.locator('#add').click()});
  await dlg({hash: '#body', fn: () => p.locator('#add').click()});
  await dlg({hash: '#journal', fn: () => p.locator('#djopen2').click()}, async () => { await p.locator('#dj_text').fill('12.09 HM\nПрисед 3х10 40\nНепонятное 3*10\nабракадабра\n\n15.09\nЖим 3*8 20'); await p.locator('#dj_go').click(); await p.waitForTimeout(300); });
  await dlg({hash: '#program', fn: async () => { await p.locator('#pg_text').fill('День 1\nПрисед 3*8 4*12\nНепонятное 3*10\nДень 2\nЖим 3*10'); await p.locator('#pg_textgo').click(); }});
  await dlg({hash: '', fn: () => p.locator('#mnb').click()});
  await dlg({hash: '', fn: async () => { await p.locator('#mnb').click(); await p.locator('#onbopen').click(); }});
  await dlg({hash: '#journal', fn: () => p.locator('#wk article [data-edit], #wk article button').first().click()});
  await p.close();
}
await b.close(); srv.kill();
console.log(JSON.stringify([...out].sort(), null, 0));
