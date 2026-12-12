// #126: /test/ на GitHub Pages после переезда тестовой версии на свой адрес (Cloudflare Pages).
// Пишет страницы-перенаправления вместо приложения. На общем с основной версией адресе убирает то,
// что оставила тестовая версия: её ключи (префикс «t:»), кэши и сервис-воркер /test/.
// node scripts/test-redirect.mjs <папка> <адрес TEST>
import {mkdir, writeFile} from 'node:fs/promises';
import {TEST_PREFIX} from './sw.mjs';
const [dir, url] = process.argv.slice(2);
if (!dir || !/^https:\/\/[a-z0-9.-]+\/?$/i.test(url || '')) { console.error('нужны папка и адрес вида https://strebivo-test.pages.dev/'); process.exit(1); }
const base = url.replace(/\/?$/, '/');
const page = to => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>STREBIVO TEST переехал</title>
<script>
try{for(const k of Object.keys(localStorage))if(k.startsWith('t:'))localStorage.removeItem(k)}catch(e){}
(async()=>{try{for(const r of await navigator.serviceWorker?.getRegistrations?.()||[])if(new URL(r.scope).pathname.includes('/test/'))await r.unregister();
for(const k of await caches.keys())if(k.startsWith(${JSON.stringify(TEST_PREFIX)}))await caches.delete(k)}catch(e){}location.replace(${JSON.stringify(to)})})();
</script></head><body style="font:16px system-ui;padding:24px">Тестовая версия теперь по адресу <a href="${to}">${to}</a>.</body></html>\n`;
for (const [sub, to] of [['', base], ['app', base + 'app/']]) {
  await mkdir(`${dir}/${sub}`, {recursive: true});
  await writeFile(`${dir}/${sub}/index.html`.replace('//', '/'), page(to));
}
console.log(`/test/ → ${base}`);
