// SEO-04: в поиск попадают только публичные страницы лендинга, языковые версии связаны,
// тестовая версия и личные экраны закрыты от индексации (docs/seo/README.md).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, existsSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {SEO, headInfo, checkAlternates, robotsTxt, sitemapXml, notFoundHtml, verificationMeta, seoFiles, llmsTxt} from '../../scripts/seo.mjs';

const S = SEO.site;
const page = (url, langs = {ru: S, en: S + 'en/', de: S + 'de/', 'x-default': S}) => ({url, alternates: langs});

test('адрес сайта один: seo.json совпадает с canonical русской страницы', () => {
  assert.match(S, /^https:\/\/[^/]+\/(.+\/)?$/);
  assert.equal(headInfo(readFileSync('index.html', 'utf8')).canonical, S);
});

test('разбор <head>: noindex, canonical, hreflang — при любом порядке атрибутов', () => {
  const h = headInfo('<head><meta content="noindex, follow" name="robots"><link href="https://x/a/" rel="canonical">' +
    '<link rel="alternate" href="https://x/a/" hreflang="ru"><link hreflang="en" rel="alternate" href="https://x/a/en/"></head>');
  assert.deepEqual(h, {noindex: true, canonical: 'https://x/a/', alternates: {ru: 'https://x/a/', en: 'https://x/a/en/'}});
  assert.equal(headInfo('<meta name="description" content="noindex в тексте">').noindex, false);
});

test('hreflang: взаимные ссылки проходят, односторонние и битые — ошибка', () => {
  const ok = [page(S), page(S + 'en/'), page(S + 'de/')];
  assert.deepEqual(checkAlternates(ok), []);
  // de не знает про en
  const bad = [page(S), page(S + 'en/'), page(S + 'de/', {ru: S, de: S + 'de/', 'x-default': S})];
  assert.ok(checkAlternates(bad).some(e => e.includes('hreflang="en"')));
  // ссылка на страницу, которой нет среди индексируемых
  assert.ok(checkAlternates([page(S, {ru: S, fr: S + 'fr/', 'x-default': S})]).some(e => e.includes('/fr/')));
  // без x-default
  assert.ok(checkAlternates([page(S, {ru: S})]).some(e => e.includes('x-default')));
});

test('robots.txt: в основной версии — Sitemap и Clean-param, в тестовой — без Sitemap и без Disallow', () => {
  const prod = robotsTxt({site: S, test: false});
  assert.match(prod, new RegExp(`^Sitemap: ${S}sitemap\\.xml$`, 'm'));
  assert.match(prod, new RegExp(`^Clean-param: home&demo&sport ${new URL(S).pathname}$`, 'm'));
  assert.doesNotMatch(prod, /^Disallow/m);
  const t = robotsTxt({site: S, test: true});
  assert.doesNotMatch(t, /^(Sitemap|Disallow)/m);
  assert.match(t, /^Allow: \/$/m);
});

test('sitemap.xml экранирует адреса', () => {
  assert.match(sitemapXml([page('https://x/?a=1&b=2', {})]), /<loc>https:\/\/x\/\?a=1&amp;b=2<\/loc>/);
});

test('страница 404: noindex, три языка, ссылки абсолютные', () => {
  const h = notFoundHtml({home: S});
  assert.ok(headInfo(h).noindex);
  for (const u of [S, S + 'en/', S + 'de/']) assert.ok(h.includes(`href="${u}"`), u);
  assert.match(h, /lang="en"/);
  assert.match(h, /lang="de"/);
  assert.doesNotMatch(h, /<script\b/, 'без внешних файлов: страница открывается на любой глубине адреса');
  const links = [...h.matchAll(/<link\b[^>]*>/g)].map(m => m[0]);
  assert.deepEqual(links.map(l => /rel="icon"/.test(l) && /href="data:image\/svg\+xml,/.test(l)), [true], 'единственный link — значок вкладки внутри страницы');
  const svg = decodeURIComponent(links[0].match(/href="data:image\/svg\+xml,([^"]+)"/)[1]);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 512 512">/);
});

// Сборка обоих каналов: то, что реально публикуется
const stable = mkdtempSync(join(tmpdir(), 'lia-seo-')), testOut = mkdtempSync(join(tmpdir(), 'lia-seo-t-'));
execFileSync(process.execPath, ['scripts/build.js'], {env: {...process.env, OUT: stable}});
execFileSync(process.execPath, ['scripts/build.js'], {env: {...process.env, OUT: testOut, CHANNEL: 'test'}});
test.after(() => { rmSync(stable, {recursive: true, force: true}); rmSync(testOut, {recursive: true, force: true}); });
const read = (dir, f) => readFileSync(join(dir, f), 'utf8');

test('основная версия: в sitemap ровно лендинг на трёх языках, дневник закрыт noindex', () => {
  const xml = read(stable, 'sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(locs, [S, S + '1rm/', S + 'de/', S + 'de/1rm/', S + 'de/vs/hevy/', S + 'de/vs/onlyfits/', S + 'de/vs/strong/', S + 'en/', S + 'en/1rm/', S + 'en/vs/hevy/', S + 'en/vs/onlyfits/', S + 'en/vs/strong/', S + 'vs/hevy/', S + 'vs/onlyfits/', S + 'vs/strong/']);
  assert.doesNotMatch(xml, /\/app\/|\/test\/|\/ui\/|404/);
  for (const f of ['index.html', 'en/index.html', 'de/index.html']) {
    const h = headInfo(read(stable, f));
    assert.equal(h.noindex, false, f);
    assert.equal(h.alternates['x-default'], S, f);
  }
  assert.ok(headInfo(read(stable, 'app/index.html')).noindex, 'app/ — личный экран');
  assert.ok(headInfo(read(stable, '404.html')).noindex);
  assert.match(read(stable, 'robots.txt'), new RegExp(`Sitemap: ${S}sitemap.xml`));
  assert.ok(!existsSync(join(stable, '_headers')), 'заголовки noindex тестовой версии не попадают в основную');
});

test('llms.txt: те же страницы, что в sitemap, с их Title и Description, без своего текста', () => {
  const txt = read(stable, 'llms.txt');
  const sitemap = [...read(stable, 'sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const links = [...txt.matchAll(/^- \[[^\]]+\]\(([^)]+)\)/gm)].map(m => m[1]);
  assert.deepEqual([...links].sort(), [...sitemap].sort());
  assert.match(txt, /^# STREBIVO\n\n> \S/);
  for (const f of ['index.html', 'en/index.html', 'de/index.html']) {
    const h = read(stable, f), title = h.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, "&");
    const url = headInfo(h).canonical;
    assert.ok(txt.includes(`[${title}](${url})`), f);
  }
  assert.doesNotMatch(txt, /\/app\/|\/test\/|404/);
  assert.ok(!existsSync(join(testOut, 'llms.txt')), 'в тестовой версии llms.txt нет');
});

test('llms.txt: главная первой, языки по порядку, неизвестный язык — в конце', () => {
  const p = (url, lang, title) => ({url, lang, title, description: title + ' d', alternates: {}});
  const txt = llmsTxt([p('https://x/de/', 'de', 'De'), p('https://x/', 'ru', 'Ru'), p('https://x/fr/', 'fr', 'Fr'), p('https://x/en/', 'en', 'En')], 'https://x/');
  assert.equal(txt, '# STREBIVO\n\n> Ru d\n\n## Русский\n\n- [Ru](https://x/): Ru d\n\n## English\n\n- [En](https://x/en/): En d\n\n## Deutsch\n\n- [De](https://x/de/): De d\n\n## fr\n\n- [Fr](https://x/fr/): Fr d\n');
});

test('тестовая версия: noindex на всех страницах и в заголовках, sitemap нет', () => {
  for (const f of ['index.html', 'en/index.html', 'de/index.html', 'app/index.html', '404.html']) assert.ok(headInfo(read(testOut, f)).noindex, f);
  assert.match(read(testOut, '_headers'), /X-Robots-Tag: noindex, nofollow/);
  assert.ok(!existsSync(join(testOut, 'sitemap.xml')));
  assert.doesNotMatch(read(testOut, 'robots.txt'), /^Sitemap/m);
  // 404 ведёт на главную своего адреса, а не на основную версию
  assert.match(read(testOut, '404.html'), /href="\/"/);
});

test('JSON-LD: корректный JSON, только подтверждённые сведения — без цен, оценок и отзывов', () => {
  for (const f of ['index.html', 'en/index.html', 'de/index.html']) {
    const h = read(stable, f), lang = f.split('/')[0].replace('index.html', 'ru'), url = lang === 'ru' ? S : S + lang + '/';
    const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    assert.equal(blocks.length, 1, f);
    const g = blocks[0]['@graph'];
    assert.deepEqual(g.map(n => n['@type']), ['Organization', 'WebSite', 'WebPage', 'WebApplication'], f);
    const wp = g.find(n => n['@type'] === 'WebPage');
    assert.equal(wp.url, url, f);
    assert.equal(wp.inLanguage, lang, f);
    // The serialized HTML title uses entities; JSON-LD contains the decoded text.
    const escapedTitle = h.match(/<title>([^<]+)<\/title>/)[1];
    const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
    assert.equal(wp.name, escapedTitle.replace(/&(amp|lt|gt|quot|apos);/g,(_,entity)=>entities[entity]), f);
    // описание и возможности приложения — те же, что видит посетитель на этой странице
    const app = g.find(n => n['@type'] === 'WebApplication');
    assert.equal(app.description, h.match(/<meta name="description" content="([^"]*)"/)[1], f);
    const features = h.split('id="features"')[1].split('class="more')[0];
    assert.deepEqual(app.featureList, [...features.matchAll(/<h3>([^<]*)<\/h3>/g)].map(m => m[1]), f);
    assert.doesNotMatch(JSON.stringify(g), /offers|aggregateRating|review|price|ratingValue|userInteractionCount/i, f);
    for (const n of g) for (const k of ['url', 'logo']) if (n[k]) assert.ok(n[k].startsWith(S), `${f}: ${n[k]}`);
  }
});

test('коды подтверждения Search Console и Вебмастера: meta-теги, неверный код — ошибка сборки', () => {
  assert.equal(verificationMeta({}), '');
  assert.equal(verificationMeta({google: 'abcDEF_123-xyz', yandex: '0123456789abcdef'}),
    '<meta name="google-site-verification" content="abcDEF_123-xyz">\n<meta name="yandex-verification" content="0123456789abcdef">');
  assert.throws(() => verificationMeta({google: '"><script>'}), /неверный код/);
});

// Сборка основной версии останавливается, если canonical или hreflang нарушены или языковая версия пропала.
// Папка сборки — синтетическая: три страницы с <head>, как у лендинга.
const ALT = {ru: S, en: S + 'en/', de: S + 'de/', 'x-default': S};
const head = ({canonical, alternates = ALT, noindex = false, lang = 'ru'}) => `<!DOCTYPE html><html lang="${lang}"><head>` +
  (noindex ? '<meta name="robots" content="noindex">' : '') + `<link rel="canonical" href="${canonical}">` +
  Object.entries(alternates).map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${u}">`).join('') + '</head><body></body></html>';
function fakeBuild(pages) {
  const d = mkdtempSync(join(tmpdir(), 'seo-'));
  for (const [rel, html] of Object.entries(pages)) {
    mkdirSync(join(d, rel, '..'), {recursive: true});
    writeFileSync(join(d, rel), html);
  }
  return d;
}
const good = (alternates = ALT, noindex = false) => ({
  'index.html': head({canonical: S, alternates, noindex}),
  'en/index.html': head({canonical: S + 'en/', lang: 'en', alternates, noindex}),
  'de/index.html': head({canonical: S + 'de/', lang: 'de', alternates, noindex}),
});
const fails = async (pages, re, testChannel = false) => {
  const d = fakeBuild(pages);
  try { await assert.rejects(seoFiles(d, {test: testChannel}), re); } finally { rmSync(d, {recursive: true, force: true}); }
};

test('сборка: верные canonical и hreflang — sitemap из трёх страниц', async () => {
  const d = fakeBuild(good());
  try {
    const f = await seoFiles(d, {test: false});
    assert.deepEqual([...f['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]), [S, S + 'de/', S + 'en/']);
  } finally { rmSync(d, {recursive: true, force: true}); }
});

test('сборка падает: нет языковой версии (de/index.html не собран)', async () => {
  const p = good(); delete p['de/index.html'];
  await fails(p, /hreflang="de".*страницы нет среди индексируемых/s);
});

test('сборка падает: canonical версии указывает на другую страницу', async () => {
  await fails({...good(), 'de/index.html': head({canonical: S})}, /de\/.*страницы нет среди индексируемых/s);
});

test('сборка падает: языковая версия закрыта noindex', async () => {
  await fails({...good(), 'en/index.html': head({canonical: S + 'en/', noindex: true})}, /en\//);
});

test('сборка падает: hreflang одной версии пропал у всех страниц', async () => {
  const {de, ...noDe} = ALT;
  assert.ok(de);
  await fails({'index.html': head({canonical: S, alternates: noDe}), 'en/index.html': head({canonical: S + 'en/', alternates: noDe})},
    /нет обязательной языковой версии hreflang="de"/);
});

test('сборка падает: главная без canonical на себя', async () => {
  await fails({...good(), 'index.html': head({canonical: S + 'en/'})}, /главной нет среди индексируемых/);
});

test('сборка падает: hreflang указывает на чужой адрес', async () => {
  await fails({...good(), 'de/index.html': head({canonical: S + 'de/', alternates: {...ALT, en: 'https://example.com/en/'}})}, /hreflang/);
});

test('сборка падает: взаимные hreflang с перепутанными EN и DE', async () => {
  await fails(good({...ALT, en: ALT.de, de: ALT.en}), /неверный набор или адрес hreflang/);
});

test('сборка падает: x-default ведёт на английскую версию', async () => {
  await fails(good({...ALT, 'x-default': ALT.en}), /неверный набор или адрес hreflang/);
});

test('сборка падает: язык HTML не соответствует адресу', async () => {
  await fails({...good(), 'en/index.html': head({canonical: ALT.en, lang: 'de'})}, /en\/index\.html: неверный html lang/);
});

test('сборка падает: лишняя страница без noindex, даже без canonical', async () => {
  await fails({...good(), 'extra/index.html': '<!DOCTYPE html><html lang="ru"><head></head></html>'},
    /extra\/index\.html: служебная страница без noindex/);
});

test('TEST: проверяются noindex лендинга и служебных страниц', async () => {
  const d = fakeBuild(good(ALT, true));
  try {
    assert.equal((await seoFiles(d, {test: true}))['sitemap.xml'], undefined);
  } finally { rmSync(d, {recursive: true, force: true}); }
  await fails(good(), /неверный noindex для канала/, true);
  await fails({...good(ALT, true), 'ui/index.html': '<html><head></head></html>'},
    /ui\/index\.html: служебная страница без noindex/, true);
});
