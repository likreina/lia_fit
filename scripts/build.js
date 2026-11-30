// Собирает публикуемую часть сайта в dist/ — только то, что нужно браузеру.
// Используется в деплое на GitHub Pages; тесты, скрипты и конфиги не публикуются.
import {cp, mkdir, rm, writeFile} from 'node:fs/promises';

const out = 'dist';
// data.json не публикуется: сайт читает и пишет его через GitHub API, а не как статический файл.
const files = ['index.html', 'app', 'assets', 'robots.txt', 'sitemap.xml'];

await rm(out, {recursive: true, force: true});
await mkdir(out, {recursive: true});
for (const f of files) await cp(f, `${out}/${f}`, {recursive: true});
await writeFile(`${out}/.nojekyll`, '');
console.log(`Сайт собран в ${out}/: ${files.join(', ')}`);
