// Собирает публикуемую часть сайта в dist/ (или в папку из OUT) — только то, что нужно браузеру.
// Используется в деплое на GitHub Pages; тесты, скрипты и конфиги не публикуются.
//
// Сброс кэша: GitHub Pages разрешает браузеру кэшировать файлы на 10 минут. Без версий
// после выпуска браузер мог взять новую страницу, но старые стили и скрипты — и всё
// «разъезжалось». Поэтому ко всем ссылкам на assets/ (в HTML, манифесте и import'ах JS)
// добавляется ?v=<хеш содержимого assets/>: новый выпуск — новые адреса.
import {cp, mkdir, readdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {execSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join, relative} from 'node:path';
import {build} from 'esbuild';
import {swSource} from './sw.mjs';
import {OCR_ASSETS} from '../assets/js/ocr-assets.js';
import {seoFiles, verificationMeta} from './seo.mjs';

import {check as textCheck} from './text-check.mjs';

// тексты без запрещённых оборотов (scripts/banned-phrases.txt) — иначе сборка не идёт
{const h = textCheck(); if (h.length) { console.error('Запрещённые обороты:\n' + h.join('\n')); process.exit(1); }}

const out = process.env.OUT || 'dist';
// CHANNEL=test — тестовая версия (ветка develop) для подпапки /test/: свой кэш, тестовый профиль данных, не индексируется
const test = process.env.CHANNEL === 'test';
const sharedTestStorage = test && process.env.SHARED_TEST_ORIGIN === '1';
// Дневник (data.json) живёт в приватном lia_fit-data; сайт читает и пишет его через GitHub API.
// robots.txt, sitemap.xml и 404.html создаёт scripts/seo.mjs — из того, что реально собрано
const files = ['index.html', '1rm', 'vs', 'en', 'de', 'app', 'admin', 'assets'];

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
// админка проверяет новые тексты по тому же списку запрещённых оборотов
await cp('scripts/banned-phrases.txt', `${out}/admin/banned-phrases.txt`);

// OCR загружается по запросу с того же origin. В превью и тестах используются одни и те же файлы.
const ocr = `${out}/assets/vendor/ocr`;
await mkdir(ocr, {recursive: true});
for (const file of ['tesseract.min.js', 'worker.min.js']) await cp('node_modules/tesseract.js/dist/' + file, ocr + '/' + file);
for (const file of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']) {
  await cp('node_modules/tesseract.js-core/' + file, ocr + '/' + file);
}
for (const lang of ['rus', 'eng']) {
  const data = lang + '.traineddata.gz';
  await cp(`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${data}`, ocr + '/' + data);
}
await cp('node_modules/tesseract.js/LICENSE.md', ocr + '/LICENSE.txt');
await cp('node_modules/tesseract.js-core/LICENSE', ocr + '/LICENSE-core.txt');

// Скорость: дневник — один сжатый файл вместо ~30 модулей цепочкой (меньше запросов и в 2–3 раза
// меньше байт). Пути вида new URL('../i18n/…', import.meta.url) не ломаются: бандл лежит там же,
// где был app.js. Остальные модули в dist не нужны — их не кэширует и сервис-воркер.
// i18n.js нужен лендингу отдельно, стили просто сжимаются.
const ocrHash = createHash('sha256');
let ocrBytes = 0;
for (const file of OCR_ASSETS) {
  const data = await readFile(join(ocr, file));
  ocrHash.update(file).update(data);
  ocrBytes += data.length;
}
const ocrVersion = ocrHash.digest('hex').slice(0, 16);
const tmp = `${out}/.js`;
await build({entryPoints: ['assets/js/app.js', 'assets/js/i18n.js', 'assets/js/boot-fail.js', 'assets/js/admin-page.js', 'assets/js/onerm.js', 'assets/js/page-menu.js'], bundle: true, splitting: true, format: 'esm', minify: true,
  target: 'es2022', charset: 'utf8', outdir: tmp, chunkNames: 'chunk-[hash]', legalComments: 'none', logLevel: 'warning'});
await rm(`${out}/assets/js`, {recursive: true});
for (const file of await walk(tmp)) {
  const content = await readFile(file, 'utf8');
  await writeFile(file, content.replaceAll('__STREBIVO_OCR_VERSION__', ocrVersion)
    .replaceAll('__STREBIVO_OCR_BYTES__', String(ocrBytes)));
}
await cp(tmp, `${out}/assets/js`, {recursive: true});
await rm(tmp, {recursive: true});
for (const f of await walk('assets/css')) if (f.endsWith('.css')) await build({entryPoints: [f], minify: true, charset: 'utf8', outfile: join(out, f),
  allowOverwrite: true, logLevel: 'warning'});

// Скорость дневника: ~30 таблиц стилей подряд в app/index.html блокировали первый показ (Lighthouse,
// мобильная сеть: FCP 4,3 с, из них ≈1,5 с — ожидание CSS). Подряд идущие таблицы склеиваются в один
// файл в том же порядке — каскад и @layer не меняются, исходники остаются раздельными.
// Отдельными остаются: inter.css (относительные url шрифтов и их ?v) и live-workout.css —
// live-workout.js ищет его ссылку и подключает файл сам, если ссылки нет.
const APP_CSS_KEEP = ['inter.css', 'v2/live-workout.css'];
{
  const page = join(out, 'app/index.html');
  const html = await readFile(page, 'utf8');
  const link = /<link rel="stylesheet" href="\.\.\/assets\/css\/([^"?]+\.css)">\n/g;
  const runs = [];
  let run = null;
  for (const m of html.matchAll(link)) {
    const keep = APP_CSS_KEEP.includes(m[1]);
    if (!keep && run && run.end === m.index) { run.files.push(m[1]); run.end = m.index + m[0].length; continue; }
    if (run) runs.push(run);
    run = keep ? null : {start: m.index, end: m.index + m[0].length, files: [m[1]]};
  }
  if (run) runs.push(run);
  let res = html;
  for (const [i, r] of [...runs.entries()].reverse()) {
    if (r.files.length < 2) continue;
    const name = `app-${i + 1}.css`;
    await build({stdin: {contents: r.files.map(f => `@import "./${f}";`).join('\n'), resolveDir: 'assets/css', loader: 'css'},
      bundle: true, minify: true, charset: 'utf8', outfile: join(out, 'assets/css', name), logLevel: 'warning'});
    res = res.slice(0, r.start) + `<link rel="stylesheet" href="../assets/css/${name}">\n` + res.slice(r.end);
  }
  await writeFile(page, res);
}

// Контрольная форма только в превью PR и локальной матрице. В оболочку SW не входит.
const preview = test && (process.env.GITHUB_EVENT_NAME === 'pull_request' || process.env.UX_PREVIEW === '1');
if (preview) {
  await cp('tests/preview', join(out, 'ui'), {recursive: true});
  await cp('assets/js/v2/components.js', join(out, 'ui/components.js'));
}

// Версия сборки — из всех входных файлов: страницы, assets, словари, brand.json, package.json и сам
// скрипт сборки. Любая правка, которая меняет результат, меняет версию (и кэш у пользователей).
const hash = createHash('sha256');
for (const f of files) for (const p of (await stat(f)).isDirectory() ? await walk(f) : [f]) hash.update(p).update(await readFile(p));
for (const f of ['brand.json', 'seo.json', 'package.json', 'package-lock.json', 'scripts/build.js', 'scripts/sw.mjs', 'scripts/seo.mjs']) hash.update(f).update(await readFile(f));
if (sharedTestStorage) hash.update('shared-test-storage');
if (preview) for (const p of await walk('tests/preview')) hash.update(p).update(await readFile(p));
const v = hash.digest('hex').slice(0, 10);
// The generated preview lives beside assets, including when mounted under /test/.
if (preview) await writeFile(join(out, 'ui/fonts.css'), `@import "../assets/css/inter.css?v=${v}";\n`);
// version.json: номер версии продукта, сборка, коммит и дата — показываются в профиле и справке
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
// коммит — той папки, что собирается (тестовая версия собирается из своей копии develop)
let commit;
try { commit = execSync('git rev-parse HEAD', {stdio: ['ignore', 'pipe', 'ignore']}).toString().trim(); } catch (e) { commit = process.env.GITHUB_SHA || ''; }
await writeFile(`${out}/version.json`, JSON.stringify({version: pkg.version, build: v, commit: commit.slice(0, 7), channel: test ? 'test' : 'stable', date: new Date().toISOString().slice(0, 10)}) + '\n');

const rules = [
  // HTML: href/src/srcset на assets/, ../assets/, ../../assets/ (кроме абсолютных адресов)
  [/\.html$/, s => (test ? s.replace(/<html /, '<html data-channel="test"' + (sharedTestStorage ? ' data-test-storage="isolated"' : '') + ' ').replace(/<head>/, '<head>\n<meta name="robots" content="noindex">') : s).replace(/((?:href|src|srcset)=")((?:\.\.\/)*assets\/[^"?#]+)"/g, `$1$2?v=${v}"`)
    .replace(/(from\s*'\.{1,2}\/(?:\.\.\/)*assets\/[^'?]+\.js)'/g, `$1?v=${v}'`)],
  // Дневник — личный экран, а не страница для поиска: noindex (в тестовой версии noindex уже у всех страниц)
  ...(test ? [] : [[/^app[\\/]index\.html$/, s => s.replace(/<head>/, '<head>\n<meta name="robots" content="noindex">')]]),
  // подтверждение прав в Google Search Console и Яндекс Вебмастере — на главной основной версии (seo.json)
  ...(test || !verificationMeta() ? [] : [[/^index\.html$/, s => s.replace(/<head>/, '<head>\n' + verificationMeta())]]),
  // JS-модули: import … from, import "./x.js" и import("./x.js") — в том числе после минификации.
  [/\.js$/, s => s.replace(/(\b(?:from\s*|import\s*(?:\(\s*)?)(["'])\.\/[^"'?]+\.js)\2/g, `$1?v=${v}$2`)],
  // Cache CSS font requests under the same build revision as the pre-cached assets.
  [/^assets[\\/]css[\\/]inter\.css$/, s => s.replace(/(\.\.\/fonts\/inter-[a-z0-9-]+\.woff2)/g, `$1?v=${v}`)],
  // манифест: иконки
  [/\.webmanifest$/, s => s.replace(/("src":\s*"[^"?]+)"/g, `$1?v=${v}"`)],
];
// Бренд: рабочее название из исходников заменяется на утверждённое из brand.json (тексты, словари, манифест)
const brand = JSON.parse(await readFile('brand.json', 'utf8'));
const swaps = Object.keys(brand.base).filter(l => brand.name[l] && brand.name[l] !== brand.base[l]).map(l => [brand.base[l], brand.name[l]]);
if (swaps.length) rules.push([/\.(html|js|txt|webmanifest|json|xml)$/, s => swaps.reduce((t, [a, b]) => t.split(a).join(b), s)]);
let n = 0;
for (const f of await walk(out)) {
  const rs = rules.filter(([re]) => re.test(relative(out, f)));
  if (!rs.length) continue;
  const src = await readFile(f, 'utf8'), res = rs.reduce((t, r) => r[1](t), src);
  if (res !== src) { await writeFile(f, res); n++; }
}
// Для поисковых роботов: robots.txt, sitemap.xml (только основная версия) и 404.html — по собранным страницам
for (const [f, body] of Object.entries(await seoFiles(out, {test}))) await writeFile(join(out, f), body);
// Офлайн-режим: сервис-воркер кэширует оболочку сайта этой версии. Запросы к GitHub API
// (другой домен) он не трогает — данные всегда идут в сеть, а без сети копятся на устройстве.
const shell = ['./', 'index.html', 'app/', 'app/index.html', 'app/manifest.webmanifest',
  ...(await walk(join(out, 'assets'))).map(f => f.slice(out.length + 1).split('\\').join('/'))
    // картинки лендинга, словари других языков и pdf.js не нужны сразу — кэшируются при первом обращении
    .filter(f => !/^assets\/(img|i18n|vendor\/(pdfjs|ocr))\//.test(f) && !f.startsWith('assets/js/admin-page.js')).map(f => `${f}?v=${v}`)];
await writeFile(`${out}/sw.js`, swSource(v, shell, {test, ocrVersion, ocrAssets: OCR_ASSETS}));
// Отдельный адрес тестовой версии (Cloudflare Pages, #126): заголовки — не индексировать, не встраивать
if (test) await writeFile(`${out}/_headers`, '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n');
console.log(`${test ? 'Тестовая версия' : 'Сайт'} собран${test ? 'а' : ''} в ${out}/: ${files.join(', ')} · версия файлов ${v} (${n} файлов со ссылками)`);
