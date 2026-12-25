// Готовые страницы лендинга на других языках: en/index.html, de/index.html.
// Поисковики видят переведённый текст сразу, без JavaScript, а страницы связаны через hreflang.
// Источник — русский index.html и словари assets/i18n; перевод делает тот же модуль, что и на сайте.
// Запуск после правок лендинга или словарей: node scripts/prerender.cjs
// (тест tests/e2e/landing.spec.js падает, если страницы устарели).
const {chromium} = require('@playwright/test');
const {spawn} = require('node:child_process');
const fs = require('node:fs');

// адрес сайта — один на проект (seo.json)
const SITE = require('../seo.json').site;
const LANGS = {en: {locale: 'en_GB', browser: 'en-GB'}, de: {locale: 'de_DE', browser: 'de-DE'}};

(async () => {
  const port = 4198;
  const srv = spawn(process.execPath, ['scripts/serve.js'], {env: {...process.env, PORT: String(port)}, stdio: 'ignore'});
  await new Promise(r => setTimeout(r, 600));
  const b = await chromium.launch({executablePath:process.env.PW_CHROMIUM_EXECUTABLE||undefined});
  for (const [lang, {locale, browser}] of Object.entries(LANGS)) {
    const c = await b.newContext({locale: browser, reducedMotion: 'reduce'});
    // язык — из настроек браузера (lia_lang не задаём: иначе корень сам уведёт на /en/)
    const p = await c.newPage();
    // Русская страница закреплена за своим языком (data-static-lang="ru": её не переводит язык браузера,
    // иначе Googlebot с en-US видит английский текст по русскому адресу). Для перевода снимаем метку на лету.
    await p.route(u => new URL(u).pathname === '/', async r => {
      const res = await r.fetch();
      await r.fulfill({response: res, body: (await res.text()).replace(' data-static-lang="ru"', '')});
    });
    await p.goto(`http://localhost:${port}/?home`);
    // перевод закончен, когда модуль страницы заполнил переключатель языка (после initI18n)
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langsel option'), lang);
    await p.waitForTimeout(300);
    let html = await p.evaluate(({lang, locale, SITE}) => {
      const d = document, h = d.documentElement;
      // убрать следы работы скриптов: их снова выполнит браузер посетителя
      h.classList.remove('js-rv', 'i18n-wait');
      if (!h.className) h.removeAttribute('class');
      h.removeAttribute('dir');
      h.dataset.staticLang = lang;
      d.querySelectorAll('.in').forEach(e => { e.classList.remove('in'); });
      d.getElementById('langsel').innerHTML = '';
      // ссылки на языковые версии: страница лежит в /<lang>/
      for (const a of d.querySelectorAll('a[data-lang-link]')) {
        const l = a.dataset.langLink;
        a.setAttribute('href', l === lang ? './' : l === 'ru' ? '../' : '../' + l + '/');
        if (l === lang) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      }
      const set = (sel, attr, v) => { const e = d.querySelector(sel); if (e) e.setAttribute(attr, v); };
      set('link[rel=canonical]', 'href', SITE + lang + '/');
      set('meta[property="og:url"]', 'content', SITE + lang + '/');
      set('meta[property="og:locale"]', 'content', locale);
      const image=SITE+'assets/img/og.'+lang+'.jpg', imageAlt=d.querySelector('h1')?.textContent||d.title;
      set('meta[property="og:image"]','content',image);
      set('meta[name="twitter:image"]','content',image);
      set('meta[property="og:image:alt"]','content',imageAlt);
      set('meta[name="twitter:image:alt"]','content',imageAlt);
      const ld = d.querySelector('script[type="application/ld+json"]');
      // JSON-LD: страница своя на каждом языке, организация, сайт и приложение — общие
      if (ld) {
        const j = JSON.parse(ld.textContent), url = SITE + lang + '/';
        for (const n of j['@graph']) if (n['@type'] === 'WebPage') Object.assign(n, {'@id': url + '#webpage', url, name: d.title, inLanguage: lang});
        // приложение: описание и возможности — те же слова, что видны на странице этого языка
        for (const n of j['@graph']) if (n['@type'] === 'WebApplication') Object.assign(n, {
          description: d.querySelector('meta[name=description]').content,
          featureList: [...d.querySelectorAll('#features .grid4 h3')].map(e => e.textContent),
        });
        ld.textContent = JSON.stringify(j);
      }
      return '<!DOCTYPE html>\n' + h.outerHTML + '\n';
    }, {lang, locale, SITE});
    // пути: страница лежит на уровень глубже
    html = html.replace(/((?:href|src|srcset)=")(assets\/|app\/)/g, '$1../$2')
      .replace(/'\.\/assets\//g, "'../assets/")
      .replace("location.replace('app/'", "location.replace('../app/'");
    fs.mkdirSync(lang, {recursive: true});
    fs.writeFileSync(`${lang}/index.html`, html.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- Сгенерировано scripts/prerender.cjs из index.html — не править вручную -->\n'));
    console.log(`${lang}/index.html`);
    await c.close();
  }
  await b.close();
  srv.kill();
})();
