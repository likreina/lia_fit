// Готовит веб-часть приложения: из собранного сайта (dist/) в mobile/www/.
// Лендинг и сервис-воркер в приложении не нужны: файлы лежат на телефоне и обновляются вместе с приложением.
import {cp, rm, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Переход сохраняет ?параметры и #раздел; адрес — с index.html, иначе Capacitor отдаст корневую страницу.
export const entry = `<!doctype html>
<meta charset="utf-8">
<title>STREBIVO</title>
<script>location.replace('app/index.html' + location.search + location.hash)</script>
`;

export async function prepare(dist, out) {
  await rm(out, {recursive: true, force: true});
  for (const dir of ['app', 'assets']) await cp(`${dist}/${dir}`, `${out}/${dir}`, {recursive: true});
  await cp(`${dist}/version.json`, `${out}/version.json`);
  await writeFile(`${out}/index.html`, entry);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepare(`${root}dist`, `${root}mobile/www`);
  console.log('Веб-часть приложения готова: mobile/www');
}
