// Собирает публикуемую часть сайта в dist/ (или в папку из OUT) — только то, что нужно браузеру.
// Используется в деплое на GitHub Pages; тесты, скрипты и конфиги не публикуются.
//
// Сброс кэша: GitHub Pages разрешает браузеру кэшировать файлы на 10 минут. Без версий
// после выпуска браузер мог взять новую страницу, но старые стили и скрипты — и всё
// «разъезжалось». Поэтому ко всем ссылкам на assets/ (в HTML, манифесте и import'ах JS)
// добавляется ?v=<хеш содержимого assets/>: новый выпуск — новые адреса.
import {cp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {build} from 'esbuild';

import {check as textCheck} from './text-check.mjs';

// тексты без запрещённых оборотов (scripts/banned-phrases.txt) — иначе сборка не идёт
{const h = textCheck(); if (h.length) { console.error('Запрещённые обороты:\n' + h.join('\n')); process.exit(1); }}

const out = process.env.OUT || 'dist';
// Дневник (data.json) живёт в приватном lia_fit-data; сайт читает и пишет его через GitHub API.
const files = ['index.html', 'en', 'de', 'app', 'assets', 'robots.txt', 'sitemap.xml'];

async function walk(dir) {
  const res = [];
  for (const e of await readdir(dir, {withFileTypes: true})) {
    const p = join(dir, e.name);
    res.push(...(e.isDirectory() ? await walk(p) : [p]));
  }
  return res.sort();
}

await rm(out, {recursive: true, force: true});
await mkdir(out, {recursive: true});
for (const f of files) await cp(f, `${out}/${f}`, {recursive: true});
await writeFile(`${out}/.nojekyll`, '');

// Скорость: дневник — один сжатый файл вместо ~30 модулей цепочкой (меньше запросов и в 2–3 раза
// меньше байт). Пути вида new URL('../i18n/…', import.meta.url) не ломаются: бандл лежит там же,
// где был app.js. Остальные модули в dist не нужны — их не кэширует и сервис-воркер.
// i18n.js нужен лендингу отдельно, стили просто сжимаются.
const tmp = `${out}/.js`;
await build({entryPoints: ['assets/js/app.js', 'assets/js/i18n.js'], bundle: true, splitting: true, format: 'esm', minify: true,
  target: 'es2022', charset: 'utf8', outdir: tmp, chunkNames: 'chunk-[hash]', legalComments: 'none', logLevel: 'warning'});
await rm(`${out}/assets/js`, {recursive: true});
await cp(tmp, `${out}/assets/js`, {recursive: true});
await rm(tmp, {recursive: true});
for (const f of await readdir('assets/css')) await build({entryPoints: [`assets/css/${f}`], minify: true, charset: 'utf8', outfile: `${out}/assets/css/${f}`,
  allowOverwrite: true, logLevel: 'warning'});

const hash = createHash('sha256');
for (const f of await walk('assets')) hash.update(f).update(await readFile(f));
hash.update(await readFile('brand.json'));
const v = hash.digest('hex').slice(0, 10);

const rules = [
  // HTML: href/src/srcset на assets/ и ../assets/ (кроме абсолютных адресов)
  [/\.html$/, s => s.replace(/((?:href|src|srcset)=")((?:\.\.\/)?assets\/[^"?#]+)"/g, `$1$2?v=${v}"`)
    .replace(/(from\s*'\.{1,2}\/(?:\.\.\/)?assets\/[^'?]+\.js)'/g, `$1?v=${v}'`)],
  // JS-модули: import ... from './x.js'
  // JS-модули: import … from './x.js', import("./x.js") — в исходниках и в сжатом бандле
  [/\.js$/, s => s.replace(/((?:from\s*|import\s*\(\s*)(["'])\.\/[^"'?]+\.js)\2/g, `$1?v=${v}$2`)],
  // манифест: иконки
  [/\.webmanifest$/, s => s.replace(/("src":\s*"[^"?]+)"/g, `$1?v=${v}"`)],
];
// Бренд: рабочее название из исходников заменяется на утверждённое из brand.json (тексты, словари, манифест)
const brand = JSON.parse(await readFile('brand.json', 'utf8'));
const swaps = Object.keys(brand.base).filter(l => brand.name[l] && brand.name[l] !== brand.base[l]).map(l => [brand.base[l], brand.name[l]]);
if (swaps.length) rules.push([/\.(html|js|txt|webmanifest|json|xml)$/, s => swaps.reduce((t, [a, b]) => t.split(a).join(b), s)]);
let n = 0;
for (const f of await walk(out)) {
  const rs = rules.filter(([re]) => re.test(f));
  if (!rs.length) continue;
  const src = await readFile(f, 'utf8'), res = rs.reduce((t, r) => r[1](t), src);
  if (res !== src) { await writeFile(f, res); n++; }
}
// Офлайн-режим: сервис-воркер кэширует оболочку сайта этой версии. Запросы к GitHub API
// (другой домен) он не трогает — данные всегда идут в сеть, а без сети копятся на устройстве.
const shell = ['./', 'index.html', 'app/', 'app/index.html', 'app/manifest.webmanifest',
  ...(await walk(join(out, 'assets'))).map(f => f.slice(out.length + 1).split('\\').join('/'))
    // картинки лендинга, словари других языков и pdf.js не нужны сразу — кэшируются при первом обращении
    .filter(f => !/^assets\/(img|i18n|vendor\/pdfjs)\//.test(f)).map(f => `${f}?v=${v}`)];
await writeFile(`${out}/sw.js`, `// Сгенерировано scripts/build.js — версия ${v}
const C = 'lia-${v}', FILES = ${JSON.stringify(shell)};
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    // страницы — сначала сеть (свежая версия), без сети — из кэша
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match(u.pathname.includes('/app/') ? 'app/' : './'))));
    return;
  }
  // файлы с версией в адресе не меняются — сначала кэш; загруженные по требованию тоже кладём в кэш
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
    if (res.ok && u.searchParams.get('v') === '${v}') { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return res;
  })));
});
`);
console.log(`Сайт собран в ${out}/: ${files.join(', ')} · версия файлов ${v} (${n} файлов со ссылками)`);
