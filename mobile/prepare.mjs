// Готовит веб-часть приложения: из собранного сайта (dist/) в mobile/www/.
// Лендинг и сервис-воркер в приложении не нужны: файлы лежат на телефоне и обновляются вместе с приложением.
import {cp, readFile, rm, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Переход сохраняет ?параметры и #раздел; адрес — с index.html, иначе Capacitor отдаст корневую страницу.
export const entry = `<!doctype html>
<meta charset="utf-8">
<title>STREBIVO</title>
<script>location.replace('app/index.html' + location.search + location.hash)</script>
`;

// Скачивание копии, Excel и PDF в приложении: mobile/native-save.js, до скриптов сайта.
export const saveScript = '<script src="../native-save.js"></script>';

export function withNativeSave(html) {
  if (html.includes(saveScript)) return html;
  if (!html.includes('</head>')) throw new Error('В app/index.html нет </head>: некуда подключить native-save.js');
  return html.replace('</head>', saveScript + '\n</head>');
}

export async function prepare(dist, out) {
  await rm(out, {recursive: true, force: true});
  for (const dir of ['app', 'assets']) await cp(`${dist}/${dir}`, `${out}/${dir}`, {recursive: true});
  await cp(`${dist}/version.json`, `${out}/version.json`);
  await writeFile(`${out}/index.html`, entry);
  await cp(new URL('native-save.js', import.meta.url), `${out}/native-save.js`);
  const app = `${out}/app/index.html`;
  await writeFile(app, withNativeSave(await readFile(app, 'utf8')));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepare(`${root}dist`, `${root}mobile/www`);
  console.log('Веб-часть приложения готова: mobile/www');
}
