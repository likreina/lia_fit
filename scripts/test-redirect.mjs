// Историческая чистая переадресация для регрессионных тестов. В Deploy не используется.
// #126: /test/ на GitHub Pages после переезда тестовой версии на свой адрес (Cloudflare Pages).
// Пишет страницы-перенаправления вместо приложения. Не читает и не очищает хранилища общего origin.
// Фрагмент пути и префикс имени кэша не доказывают принадлежность старому TEST.
// node scripts/test-redirect.mjs <папка> <адрес TEST>
import {mkdir, writeFile} from 'node:fs/promises';
const [dir, url] = process.argv.slice(2);
if (!dir || !/^https:\/\/[a-z0-9.-]+\/?$/i.test(url || '')) { console.error('нужны папка и адрес вида https://strebivo-test.pages.dev/'); process.exit(1); }
const base = url.replace(/\/?$/, '/');
const page = to => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>STREBIVO TEST переехал</title>
<script>
location.replace(${JSON.stringify(to)});
</script></head><body style="font:16px system-ui;padding:24px">Тестовая версия теперь по адресу <a href="${to}">${to}</a>.</body></html>\n`;
for (const [sub, to] of [['', base], ['app', base + 'app/']]) {
  await mkdir(`${dir}/${sub}`, {recursive: true});
  await writeFile(`${dir}/${sub}/index.html`.replace('//', '/'), page(to));
}
console.log(`/test/ → ${base}`);
