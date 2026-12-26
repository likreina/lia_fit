// Файлы для поисковых роботов: robots.txt, sitemap.xml и страница 404. Создаёт scripts/build.js.
//
// Sitemap не пишется руками: в него попадают только собранные страницы, которые можно индексировать —
// без noindex и с canonical на самих себя. Языковые версии берутся из hreflang в <head>
// и сверяются с адресом каждой языковой версии и главной страницей по умолчанию.
// Адрес сайта — один на весь проект, в seo.json (переезд на свой домен — правка этого файла,
// canonical и hreflang в index.html и перегенерация en/de: docs/seo/README.md).
import {readFile, readdir} from 'node:fs/promises';
import {join, relative, sep} from 'node:path';

// Знак STREBIVO из assets/icons/icon.svg: страница 404 не грузит внешних файлов.
const LOGO = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#d62d20"/><g fill="none" stroke="#fff" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"><path d="M108 348 L204 252 L268 308 L396 180"/><path d="M300 172 H404 V276"/></g></svg>';

export const SEO = JSON.parse(await readFile(new URL('../seo.json', import.meta.url), 'utf8'));

// Атрибуты тега: <link rel="alternate" hreflang="en" href="…"> → {rel, hreflang, href}
const attrs = tag => Object.fromEntries([...tag.matchAll(/([a-z:-]+)\s*=\s*"([^"]*)"/gi)].map(m => [m[1].toLowerCase(), m[2]]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => attrs(m[0]));

/** Что видит робот в <head>: запрет индексации, canonical и языковые версии. */
export function headInfo(html) {
  const robots = tags(html, 'meta').filter(a => (a.name || '').toLowerCase() === 'robots').map(a => a.content || '').join(',');
  const links = tags(html, 'link');
  const canonical = links.find(a => a.rel === 'canonical')?.href || null;
  const alternates = Object.fromEntries(links.filter(a => a.rel === 'alternate' && a.hreflang).map(a => [a.hreflang, a.href]));
  return {noindex: /noindex/i.test(robots), canonical, alternates};
}

async function walk(dir) {
  const res = [];
  for (const e of await readdir(dir, {withFileTypes: true})) {
    const p = join(dir, e.name);
    if (e.isDirectory()) res.push(...await walk(p)); else res.push(p);
  }
  return res.sort();
}

/**
 * Страницы для sitemap: собранные HTML без noindex, у которых canonical указывает на них же.
 * @param {string} out папка сборки
 * @param {string} site адрес сайта с «/» в конце
 */
export async function indexablePages(out, site) {
  const pages = [];
  for (const f of await walk(out)) {
    if (!f.endsWith('.html')) continue;
    const rel = relative(out, f).split(sep).join('/');
    const url = site + rel.replace(/(^|\/)index\.html$/, '$1');
    const html = await readFile(f, 'utf8');
    const info = headInfo(html);
    if (info.noindex || info.canonical !== url) continue;
    pages.push({url, alternates: info.alternates, lang: tags(html, 'html')[0]?.lang || '', ...pageText(html)});
  }
  // главная — первой
  return pages.sort((a, b) => a.url.localeCompare(b.url));
}

/** Проверка hreflang: версии ссылаются друг на друга и на себя, есть x-default, все адреса — в sitemap. */
export function checkAlternates(pages) {
  const byUrl = new Map(pages.map(p => [p.url, p]));
  const errors = [];
  for (const p of pages) {
    const alt = p.alternates, langs = Object.keys(alt);
    if (!langs.length) continue;
    if (!Object.values(alt).includes(p.url)) errors.push(`${p.url}: среди hreflang нет ссылки на себя`);
    if (!alt['x-default']) errors.push(`${p.url}: нет hreflang="x-default"`);
    for (const [l, u] of Object.entries(alt)) {
      const other = byUrl.get(u);
      if (!other) { errors.push(`${p.url}: hreflang="${l}" ведёт на ${u} — страницы нет среди индексируемых`); continue; }
      for (const [l2, u2] of Object.entries(alt)) if (other.alternates[l2] !== u2) errors.push(`${u}: hreflang="${l2}" не совпадает с ${p.url}`);
    }
  }
  return [...new Set(errors)];
}

const unescape = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Title и Description страницы — как их видит поисковик. */
export function pageText(html) {
  const title = unescape((html.match(/<title>([^<]*)<\/title>/i)?.[1] || '').trim());
  const description = unescape(tags(html, 'meta').find(a => (a.name || '').toLowerCase() === 'description')?.content || '');
  return {title, description};
}

/**
 * llms.txt (формат llmstxt.org): список индексируемых страниц для ИИ-ассистентов.
 * Пишется из тех же страниц, что sitemap, их Title и Description, без своего текста:
 * в файле нет ничего, чего нет на самих страницах. Сначала главная, потом остальные — по языкам.
 */
export function llmsTxt(pages, site) {
  const home = pages.find(p => p.url === site);
  const names = {ru: 'Русский', en: 'English', de: 'Deutsch'};
  const order = Object.keys(names);
  const line = p => `- [${p.title}](${p.url})${p.description ? ': ' + p.description : ''}`;
  const out = ['# STREBIVO', ''];
  if (home?.description) out.push('> ' + home.description, '');
  for (const lang of [...order, ...new Set(pages.map(p => p.lang).filter(l => !order.includes(l)))]) {
    const list = pages.filter(p => p.lang === lang).sort((a, b) => a.url.length - b.url.length || a.url.localeCompare(b.url));
    if (list.length) out.push(`## ${names[lang] || lang}`, '', ...list.map(line), '');
  }
  return out.join('\n').replace(/\n+$/, '\n');
}

const xml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function sitemapXml(pages) {
  const urls = pages.map(p => {
    const alt = Object.entries(p.alternates).map(([l, u]) => `\n    <xhtml:link rel="alternate" hreflang="${xml(l)}" href="${xml(u)}"/>`).join('');
    return `  <url><loc>${xml(p.url)}</loc>${alt}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * robots.txt. Служебные адреса не закрываются Disallow: робот должен прочитать их noindex,
 * иначе страница может попасть в выдачу по внешним ссылкам — без описания.
 * Clean-param — для Яндекса: ?home, ?demo и ?sport не создают отдельных страниц.
 * Файл действует, только если лежит в корне домена (на likreina.github.io/lia_fit/ его не читают).
 */
export function robotsTxt({site, test}) {
  const head = '# STREBIVO: правила для поисковых роботов. Файл создаёт scripts/build.js — не правь вручную.\n';
  if (test) return head + '# Тестовая версия: каждая страница отдаёт noindex (заголовок X-Robots-Tag и meta).\n# Disallow не ставим: иначе робот не увидит noindex.\nUser-agent: *\nAllow: /\n';
  const path = new URL(site).pathname;
  return head + `User-agent: *\nAllow: /\nClean-param: home&demo&sport ${path}\n\nSitemap: ${site}sitemap.xml\n`;
}

/**
 * Страница 404: настоящий статус 404 и noindex, ссылки на главную на трёх языках.
 * Открывается по любому несуществующему адресу на любой глубине, поэтому без внешних файлов и с абсолютными ссылками.
 */
// Тот же знак — значок вкладки 404 прямо в странице (data:), без запроса к assets/
const ICON = 'data:image/svg+xml,' + encodeURIComponent(LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(' aria-hidden="true"', ''));

export function notFoundHtml({home}) {
  const a = (href, text) => `<a href="${xml(href)}">${text}</a>`;
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Страница не найдена · Page not found · Seite nicht gefunden — STREBIVO</title>
<link rel="icon" type="image/svg+xml" href="${ICON}">
<style>
/* значения — из assets/css/tokens.css (--bg, --ink, --mute, --acc-ink): страница не грузит внешних файлов */
:root{color-scheme:light dark;--fg:light-dark(#111,#f5f5f5);--mut:light-dark(#5c5c5c,#aaa);--bg:light-dark(#f5f5f5,#101010);--acc:light-dark(#c42a1e,#f0473a);--cta:#d92d20;--faint:light-dark(#e2e2e2,#333)}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 Inter,system-ui,sans-serif}
body{min-height:100vh;display:grid;grid-template-rows:auto 1fr auto}
.logo{display:flex;align-items:center;gap:8px;padding:20px 28px;color:var(--fg);line-height:28px;text-decoration:none}
.logo svg{width:28px;height:28px}
main{align-self:center;justify-self:center;box-sizing:border-box;width:100%;max-width:432px;padding:24px;text-align:center}
footer{display:flex;flex-wrap:wrap;justify-content:center;gap:0 24px;padding:16px 24px;font-size:14px;text-align:center}
.code{margin:0;font-size:96px;line-height:1.1;font-weight:800;color:var(--faint)}
h1{font-size:26px;line-height:1.25;margin:16px 0}
p{margin:0 0 12px;color:var(--mut)}
footer p{margin:0;line-height:44px}
footer a{display:inline-block;margin-left:8px}
a{color:var(--acc);font-weight:600;display:block;min-height:44px;line-height:44px}
.btn{min-height:48px;line-height:48px;border-radius:6px;margin-top:8px;text-decoration:none}
.main{margin-top:16px;background:var(--cta);color:#fff}
.second{border:1px solid var(--fg);color:var(--fg)}
@media (min-width:600px){.acts{display:flex;justify-content:center;gap:12px;margin-top:16px}.acts .btn{margin:0;padding:0 18px}}
@media (max-width:599px){main{max-width:393px}footer{display:block}footer p{line-height:20px;padding-top:12px}footer a{display:block;margin:0}}
</style>
</head>
<body>
<a class="logo" href="${xml(home)}">${LOGO}STREBIVO</a>
<main>
<p class="code" aria-hidden="true">404</p>
<h1>Такой страницы нет</h1>
<p>Возможно, ссылка устарела или в адресе опечатка. Твои записи на месте — они хранятся на этом устройстве.</p>
<div class="acts"><a class="btn main" href="${xml(home + 'app/')}">Открыть дневник</a>
<a class="btn second" href="${xml(home)}">На главную</a></div>
</main>
<footer>
<p lang="en">This page does not exist. ${a(home + 'en/', 'Go to the home page')}</p>
<p lang="de">Diese Seite gibt es nicht. ${a(home + 'de/', 'Zur Startseite')}</p>
</footer>
</body>
</html>
`;
}

/**
 * Коды подтверждения прав в Google Search Console и Яндекс Вебмастере (seo.json → verification) —
 * meta-теги для главной основной версии. Код — только буквы, цифры, «-» и «_».
 */
export function verificationMeta(v = SEO.verification || {}) {
  const names = {google: 'google-site-verification', yandex: 'yandex-verification'};
  return Object.entries(names).filter(([k]) => v[k]).map(([k, name]) => {
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(v[k])) throw new Error(`seo.json: неверный код подтверждения ${k}`);
    return `<meta name="${name}" content="${v[k]}">`;
  }).join('\n');
}

/** Языковые версии лендинга, без которых сборка основной версии не проходит. */
export const REQUIRED_LANGS = ['ru', 'en', 'de', 'x-default'];
const LANDING = {ru: 'index.html', en: 'en/index.html', de: 'de/index.html'};
/** Публичные страницы кроме главной (папки с «/» в конце). */
export const PUBLIC_PAGES = ['1rm/', 'vs/hevy/', 'vs/strong/', 'vs/onlyfits/'];

async function checkLanding(out, site, test) {
  const expected = {ru: site, en: site + 'en/', de: site + 'de/', 'x-default': site};
  const errors = [];
  for (const [lang, path] of Object.entries(LANDING)) {
    const html = await readFile(join(out, path), 'utf8');
    const info = headInfo(html);
    const links = tags(html, 'link');
    if (tags(html, 'html')[0]?.lang !== lang) errors.push(path + ': неверный html lang — ожидается ' + lang);
    if (links.filter(a => a.rel === 'canonical').length !== 1 || info.canonical !== expected[lang]) {
      errors.push(path + ': неверный canonical');
    }
    if (info.noindex !== test) errors.push(path + ': неверный noindex для канала');
    const alternates = links.filter(a => a.rel === 'alternate' && a.hreflang);
    if (alternates.length !== REQUIRED_LANGS.length || REQUIRED_LANGS.some(key => info.alternates[key] !== expected[key])) {
      errors.push(path + ': неверный набор или адрес hreflang');
    }
  }
  const landingPaths = new Set(Object.values(LANDING));
  // остальные публичные страницы: если есть русская, нужны все языковые версии с теми же правилами
  for (const page of PUBLIC_PAGES) {
    if (await readFile(join(out, page, 'index.html'), 'utf8').catch(() => null) === null) continue;
    const urls = {ru: site + page, en: site + 'en/' + page, de: site + 'de/' + page, 'x-default': site + page};
    for (const [lang, dir] of [['ru', ''], ['en', 'en/'], ['de', 'de/']]) {
      const path = dir + page + 'index.html';
      landingPaths.add(path);
      const html = await readFile(join(out, path), 'utf8').catch(() => null);
      if (html === null) { errors.push(path + ': нет языковой версии'); continue; }
      const info = headInfo(html);
      if (tags(html, 'html')[0]?.lang !== lang) errors.push(path + ': неверный html lang — ожидается ' + lang);
      if (info.canonical !== urls[lang]) errors.push(path + ': неверный canonical');
      if (info.noindex !== test) errors.push(path + ': неверный noindex для канала');
      if (REQUIRED_LANGS.some(key => info.alternates[key] !== urls[key])) errors.push(path + ': неверный набор или адрес hreflang');
    }
  }
  for (const f of await walk(out)) {
    if (!f.endsWith('.html')) continue;
    const path = relative(out, f).split(sep).join('/');
    if (!landingPaths.has(path) && !headInfo(await readFile(f, 'utf8')).noindex) {
      errors.push(path + ': служебная страница без noindex');
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
}

/**
 * Все файлы для роботов одной сборки.
 * @returns {Promise<Record<string, string>>} путь в папке сборки → содержимое
 */
export async function seoFiles(out, {test, site = SEO.site}) {
  const files = {'robots.txt': robotsTxt({site, test}), '404.html': notFoundHtml({home: test ? '/' : site})};
  if (test) {
    await checkLanding(out, site, true);
    return files;
  }
  const pages = await indexablePages(out, site);
  if (!pages.length) throw new Error('sitemap: нет ни одной индексируемой страницы (canonical на себя и без noindex)');
  const errors = checkAlternates(pages);
  // главная и все языковые версии обязательны: пропавшая страница или hreflang не должны тихо выпасть из sitemap
  const home = pages.find(p => p.url === site);
  if (!home) errors.push(`${site}: главной нет среди индексируемых (noindex или canonical не на себя)`);
  else for (const l of REQUIRED_LANGS) if (!home.alternates[l]) errors.push(`${site}: нет обязательной языковой версии hreflang="${l}"`);
  if (errors.length) throw new Error('hreflang:\n' + errors.join('\n'));
  await checkLanding(out, site, false);
  files['sitemap.xml'] = sitemapXml(pages);
  files['llms.txt'] = llmsTxt(pages, site);
  return files;
}
