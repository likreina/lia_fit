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
// публичные страницы кроме главной (scripts/seo.mjs → PUBLIC_PAGES)
const PAGES = ['1rm/'];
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
    const landingH1 = await p.evaluate(() => document.querySelector('h1').textContent);
    fs.mkdirSync(lang, {recursive: true});
    fs.writeFileSync(`${lang}/index.html`, html.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n<!-- Сгенерировано scripts/prerender.cjs из index.html — не править вручную -->\n'));
    console.log(`${lang}/index.html`);
    for (const page of PAGES) {
      const p2 = await c.newPage();
      await p2.route(u => new URL(u).pathname === '/' + page, async r => {
        const res = await r.fetch();
        await r.fulfill({response: res, body: (await res.text()).replace(' data-static-lang="ru"', '')});
      });
      // скрипт страницы не нужен: переводим разметку тем же модулем, что и на сайте
      await p2.route(/\/assets\/js\/onerm\.js/, r => r.fulfill({contentType: 'text/javascript', body: ''}));
      await p2.goto(`http://localhost:${port}/${page}`);
      await p2.evaluate(async () => (await import('/assets/js/i18n.js')).initI18n());
      await p2.waitForFunction(l => document.documentElement.lang === l, lang);
      let out = await p2.evaluate(async ({lang, locale, SITE, page, landingH1}) => {
        const {t} = await import('/assets/js/i18n.js');
        const d = document, h = d.documentElement, url = SITE + lang + '/' + page;
        h.classList.remove('i18n-wait');
        if (!h.className) h.removeAttribute('class');
        h.removeAttribute('dir');
        h.dataset.staticLang = lang;
        for (const a of d.querySelectorAll('a[data-lang-link]')) {
          const l = a.dataset.langLink;
          a.setAttribute('href', l === lang ? './' : '../../' + (l === 'ru' ? '' : l + '/') + page);
          if (l === lang) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        }
        const set = (sel, attr, v) => d.querySelector(sel)?.setAttribute(attr, v);
        set('link[rel=canonical]', 'href', url);
        set('meta[property="og:url"]', 'content', url);
        set('meta[property="og:locale"]', 'content', locale);
        set('meta[property="og:image"]', 'content', SITE + 'assets/img/og' + (page === '1rm/' ? '-1rm' : '') + '.' + lang + '.jpg');
        // картинка превью общая с главной, на ней её заголовок
        set('meta[property="og:image:alt"]', 'content', page === '1rm/' ? t(d.querySelector('meta[property="og:image:alt"]').content) : landingH1);
        const ld = d.querySelector('script[type="application/ld+json"]'), j = JSON.parse(ld.textContent);
        Object.assign(j['@graph'][0], {'@id': url + '#webpage', url, name: d.title, inLanguage: lang});
        ld.textContent = JSON.stringify(j);
        return '<!DOCTYPE html>\n' + h.outerHTML + '\n';
      }, {lang, locale, SITE, page, landingH1});
      out = out.replace(/((?:href|src)=")\.\.\/(assets\/|app\/)/g, '$1../../$2');
      fs.mkdirSync(`${lang}/${page}`, {recursive: true});
      fs.writeFileSync(`${lang}/${page}index.html`, out.replace('<!DOCTYPE html>\n', `<!DOCTYPE html>\n<!-- Сгенерировано scripts/prerender.cjs из ${page}index.html — не править вручную -->\n`));
      console.log(`${lang}/${page}index.html`);
    }
    await c.close();
  }
  await b.close();
  srv.kill();
})();
