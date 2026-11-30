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

const out = process.env.OUT || 'dist';
// data.json не публикуется: сайт читает и пишет его через GitHub API, а не как статический файл.
const files = ['index.html', 'app', 'assets', 'robots.txt', 'sitemap.xml'];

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

const hash = createHash('sha256');
for (const f of await walk('assets')) hash.update(f).update(await readFile(f));
const v = hash.digest('hex').slice(0, 10);

const rules = [
  // HTML: href/src/srcset на assets/ и ../assets/ (кроме абсолютных адресов)
  [/\.html$/, s => s.replace(/((?:href|src|srcset)=")((?:\.\.\/)?assets\/[^"?#]+)"/g, `$1$2?v=${v}"`)],
  // JS-модули: import ... from './x.js'
  [/\.js$/, s => s.replace(/(from\s*'\.\/[^'?]+\.js)'/g, `$1?v=${v}'`)],
  // манифест: иконки
  [/\.webmanifest$/, s => s.replace(/("src":\s*"[^"?]+)"/g, `$1?v=${v}"`)],
];
let n = 0;
for (const f of await walk(out)) {
  const rule = rules.find(([re]) => re.test(f));
  if (!rule) continue;
  const src = await readFile(f, 'utf8'), res = rule[1](src);
  if (res !== src) { await writeFile(f, res); n++; }
}
console.log(`Сайт собран в ${out}/: ${files.join(', ')} · версия файлов ${v} (${n} файлов со ссылками)`);
