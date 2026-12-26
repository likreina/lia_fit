import AxeBuilder from '@axe-core/playwright';
import {test, expect, openProfileActions} from './fixtures.js';

// На телефоне выбор языка лежит в меню ☰, на компьютере по макету — ссылками в подвале.
async function chooseLang(page, l) {
  const menu = page.locator('#menuBtn');
  if (await menu.isVisible()) { await menu.click(); await page.locator('#langsel').selectOption(l); }
  else await page.locator(`footer a[data-lang-link=${l}]`).click();
}

test.describe('лендинг', () => {
  test('меню телефона: открывается, ведёт к разделу и закрывается', async ({page, repo, errors}, info) => {
    test.skip(info.project.name !== 'mobile', 'на компьютере разделы стоят в строке шапки');
    await page.goto('/?home');
    const menu = page.locator('#menuBtn'), link = page.locator('#menu a[href="#faq"]');
    await expect(link).toBeHidden();
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await link.click();
    await expect(page).toHaveURL(/#faq$/);
    await expect(link).toBeHidden();
    await menu.click();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();
  });

  // Размеры из кадров Figma «Лендинг»: 23:2, 24:2, 44:4643 и 44:2326.
  test('сетка по макетам: поля, колонки, заголовки, ничего не обрезано', async ({page, repo, errors}, info) => {
    test.skip(info.project.name !== 'desktop', 'размеры меняются внутри одного браузера');
    await page.emulateMedia({reducedMotion: 'reduce'});
    for (const [width, side, sports, h1, h2] of [[1440, 120, 3, 60, 40], [1024, 85, 3, 38, 40], [810, 105, 3, 38, 28], [393, 16, 2, 38, 28], [320, 16, 2, 34, 26]]) {
      await page.setViewportSize({width, height: 900});
      await page.goto('/?home');
      await page.evaluate(() => document.fonts.ready);
      const got = await page.evaluate(() => {
        const wraps = [...document.querySelectorAll('main .band > .wrap')].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().left));
        const cards = [...document.querySelectorAll('.spc')].map(e => e.getBoundingClientRect());
        const cut = [...document.querySelectorAll('h1,h2,h3,p,a,li,dd,b,summary')].filter(e => e.checkVisibility() && !e.matches('.skip') && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.textContent.trim().slice(0, 30));
        const size = s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize);
        return {left: [...new Set(wraps)], sports: cards.filter(r => r.top === cards[0].top).length, h1: size('h1'), h2: size('#sp-h'), cut, over: [...document.querySelectorAll('.set > *')].filter(e => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.textContent), hidden: (() => { const r = document.querySelector('.plaque.record')?.getBoundingClientRect(); return !r?.width ? [] : [...document.querySelectorAll('.hero-copy :is(h1,p,a,li)')].filter(e => { const b = document.createRange(); b.selectNodeContents(e); const q = b.getBoundingClientRect(); return q.right > r.left + 1 && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }).map(e => e.textContent); })(), scroll: document.documentElement.scrollWidth - innerWidth};
      });
      expect(got.left.length, `${width}: у всех секций один левый край`).toBe(1);
      expect(Math.abs(got.left[0] - side), `${width}: поле ${got.left[0]}`).toBeLessThanOrEqual(8);
      expect(got.sports, `${width}: карточек спорта в ряд`).toBe(sports);
      expect(got.h1).toBeCloseTo(h1, 0);
      expect(got.h2).toBe(h2);
      expect(got.cut, `${width}: обрезано`).toEqual([]);
      expect(got.over, `${width}: таблица подходов без наложения`).toEqual([]);
      expect(got.hidden, `${width}: плашка закрывает текст`).toEqual([]);
      expect(got.scroll).toBeLessThanOrEqual(0);
    }
  });

  test('первый экран: заголовок, главная кнопка в пример, вход отдельно, снимки загружены', async ({page, repo, errors}) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1')).toHaveText('Дневник тренировок и питания с планом и прогрессом');
    const cta = page.locator('.hero-copy a.primary');
    await expect(cta).toHaveAttribute('href', 'app/?demo');
    // Учётку завести нельзя: без входа посетителя ведём только в пример, все остальные ссылки в дневник — «Войти»
    const own = await page.locator('a[href^="app/"]:not([href*="demo"])').evaluateAll(l => l.map(a => [a.getAttribute('href'), a.textContent.trim()].join(' ')));
    expect(new Set(own)).toEqual(new Set(['app/?login Войти']));
    for (const img of await page.locator('.shots img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    }
    const {sw, w} = await page.evaluate(() => ({sw: document.documentElement.scrollWidth, w: innerWidth}));
    expect(sw).toBeLessThanOrEqual(w);
  });

  test('карточки видов спорта открывают демо этого вида', async ({page, repo, errors}) => {
    await page.goto('/');
    const run = page.locator('#sports a.spc', {hasText: 'Бег'});
    await expect(run).toHaveAttribute('href', 'app/?demo&sport=run');
    await run.click();
    await expect(page.locator('#ctxs')).toHaveValue('run');
    await expect(page.locator('#ovtoday')).toContainText('бег');
    await expect(page.locator('#bento .trep')).toBeHidden();
  });

  test('axe: нет нарушений WCAG 2.2 AA', async ({page, repo, errors}) => {
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/');
    const r = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });

  test('главная кнопка открывает пример, «Войти» ведёт в дневник', async ({page, repo, errors}) => {
    await page.goto('/');
    await page.locator('.hero-copy a.primary').click();
    await expect(page).toHaveURL(/\/app\/\?demo$/);
    await expect(page.locator('.demobar')).toBeVisible();
    await expect(page.locator('#bento #ovtoday').first()).toBeVisible();
    await page.goto('/?home');
    await page.locator('.hero-copy .have a').click();
    await expect(page).toHaveURL(/\/app\/\?login$/);
    await expect(page.locator('#bento #ovtoday').first()).toBeAttached();
  });

  test('вопросы раскрываются', async ({page, repo, errors}) => {
    await page.goto('/#faq');
    const d = page.locator('details', {hasText: 'Нужно что-то устанавливать?'});
    await d.locator('summary').click();
    await expect(d.locator('p')).toBeVisible();
  });

  test('SEO: описание, canonical и превью для соцсетей', async ({page, request, repo, errors}) => {
    await page.goto('/');
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.{60,}/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://strebivo.com/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og\.jpg$/);
    expect((await request.get('/assets/img/og.jpg')).ok()).toBe(true);
    expect((await request.get('/robots.txt')).ok()).toBe(true);
    expect((await request.get('/sitemap.xml')).ok()).toBe(true);
  });
});

test.describe('перенаправления', () => {
  test('кто уже пользовался дневником — сразу попадает в него', async ({page, repo, errors}) => {
    await page.addInitScript(() => localStorage.setItem('lia_fit_v1', '[]'));
    await page.goto('/');
    await expect(page).toHaveURL(/\/app\/$/);
  });

  test('старые ссылки вида /#journal открывают нужную вкладку дневника', async ({page, repo, errors}) => {
    await page.goto('/#journal');
    await expect(page).toHaveURL(/\/app\/#journal$/);
    await expect(page.locator('#tab-journal')).toBeVisible();
  });

  test('из дневника можно открыть лендинг через меню, и он не перенаправляет обратно', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await expect(page.locator('#bento #ovtoday').first()).toBeVisible();
    await openProfileActions(page);
    await page.locator('#mnp').getByRole('link', {name: 'Сайт STREBIVO'}).click();
    await expect(page).toHaveURL(/\/\?home$/);
    await expect(page.locator('h1')).toHaveText('Дневник тренировок и питания с планом и прогрессом');
  });
});

test.describe('лендинг на других языках', () => {
  for (const [lang, browser, h1] of [['en', 'en-GB', 'Workout and nutrition log with your plan and progress'], ['de', 'de-DE', 'Trainings- und Ernährungstagebuch mit Plan und Fortschritt']]) {
    test(`/${lang}/ — готовая страница совпадает с переводом и не устарела (иначе: node scripts/prerender.cjs)`, async ({browser: b}) => {
      const c = await b.newContext({locale: browser});
      await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      // живой перевод русской страницы — как в scripts/prerender.cjs: метку закреплённого языка снимаем на лету
      await c.route(u => new URL(u).pathname === '/', async r => {
        const res = await r.fetch();
        await r.fulfill({response: res, body: (await res.text()).replace(' data-static-lang="ru"', '')});
      });
      const p = await c.newPage();
      const text = () => p.evaluate(() => { const m = document.querySelector('main').cloneNode(true); return m.innerText.replace(/\s+/g, ' ').trim(); });
      await p.goto('/?home');
      await expect(p.locator('html')).toHaveAttribute('lang', lang);
      await expect(p.locator('h1')).toHaveText(h1); // перевод применился: под нагрузкой одной паузы мало
      await p.waitForTimeout(200);
      const live = await text();
      await p.goto(`/${lang}/`);
      await expect(p.locator('html')).toHaveAttribute('lang', lang);
      if (h1) await expect(p.locator('h1')).toHaveText(h1);
      expect(await text()).toBe(live);
      // переводы без JavaScript: в исходном HTML нет русского текста (кроме подписи переключателя языка)
      // исходный HTML разбирает сам браузер (DOMParser), а не регулярное выражение: скрипты и комментарии убираются как узлы
      const body = await p.evaluate(async url => {
        const d = new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html');
        // скрипты и ссылки на другие языки (их подписи — на своём языке: «Русский») не проверяем
        for (const n of d.querySelectorAll('script, a[data-lang-link]')) n.remove();
        const it = d.createNodeIterator(d, NodeFilter.SHOW_COMMENT), cm = [];
        for (let n = it.nextNode(); n; n = it.nextNode()) cm.push(n);
        for (const n of cm) n.remove();
        return d.documentElement.outerHTML.split('Язык · Language').join('');
      }, `/${lang}/`);
      expect(body.match(/[А-Яа-яЁё][^<>"]*/g)).toBeNull();
      for (const l of ['ru', 'en', 'de', 'x-default']) await expect(p.locator(`link[rel=alternate][hreflang="${l}"]`)).toHaveCount(1);
      await expect(p.locator('link[rel=canonical]')).toHaveAttribute('href', new RegExp(`/${lang}/$`));
      // картинки и стили грузятся по путям на уровень выше
      for (const img of await p.locator('.shots img').all()) {
        await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
      }
      await c.close();
    });
  }

  // SEO-01: Googlebot рендерит страницы с en-US. Русский адрес должен оставаться русским при любом языке браузера,
  // иначе поисковик видит по нему английский текст — дубль /en/, а русская версия выпадает из выдачи.
  for (const locale of ['en-US', 'de-DE']) {
    test(`русская страница не переводится сама при языке браузера ${locale}`, async ({browser: b}) => {
      const c = await b.newContext({locale});
      await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      const p = await c.newPage();
      await p.goto('/');
      await expect(p).toHaveURL(/\/$/);
      await p.waitForLoadState('networkidle');
      await expect(p.locator('html')).toHaveAttribute('lang', 'ru');
      await expect(p.locator('h1')).toHaveText('Дневник тренировок и питания с планом и прогрессом');
      await expect(p).toHaveTitle("Дневник тренировок, питания и прогресса — STREBIVO");
      await expect(p.locator('.shots img').first()).toHaveAttribute('src', /app-phone-light\.webp/);
      // перейти на свой язык можно прямо на странице
      await chooseLang(p, locale.slice(0, 2));
      await expect(p).toHaveURL(new RegExp(`/${locale.slice(0, 2)}/$`));
      await c.close();
    });
  }

  test('выбор языка открывает страницу на нём и запоминается', async ({page}) => {
    await page.goto('/?home');
    await chooseLang(page, 'de');
    await expect(page).toHaveURL(/\/de\/\?home$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    expect(await page.evaluate(() => localStorage.getItem('lia_lang'))).toBe('de');
    await chooseLang(page, 'ru');
    await expect(page).toHaveURL(/\/\?home$/);
    await expect(page.locator('h1')).toHaveText('Дневник тренировок и питания с планом и прогрессом');
  });

  // SEO-04: язык задаёт адрес. Сохранённый выбор другого языка не уводит с явно открытой версии.
  for (const saved of ['ru', 'en', 'de']) {
    test(`сохранённый язык ${saved} не перенаправляет с /, /en/, /de/`, async ({page}) => {
      await page.addInitScript(l => localStorage.setItem('lia_lang', l), saved);
      for (const [path, lang] of [['/?home', 'ru'], ['/en/?home', 'en'], ['/de/?home', 'de']]) {
        await page.goto(path);
        await page.waitForTimeout(300);
        expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('#langsel')).toHaveValue(lang);
      }
    });
  }

  test('ссылки между языками — обычные <a href>, работают без JavaScript', async ({browser: b}) => {
    const c = await b.newContext({javaScriptEnabled: false});
    const p = await c.newPage();
    const hrefs = {'/': {ru: './', en: 'en/', de: 'de/'}, '/en/': {ru: '../', en: './', de: '../de/'}, '/de/': {ru: '../', en: '../en/', de: './'}};
    for (const [path, want] of Object.entries(hrefs)) {
      await p.goto(path);
      for (const [l, h] of Object.entries(want)) {
        const a = p.locator(`footer a[hreflang="${l}"]`);
        await expect(a).toHaveAttribute('href', h);
        await expect(a).toHaveAttribute('lang', l);
      }
      await expect(p.locator('footer a[aria-current=page]')).toHaveAttribute('hreflang', path === '/' ? 'ru' : path.slice(1, 3));
    }
    // переход по ссылке ведёт на нужную версию
    await p.goto('/en/');
    await p.locator('footer a[hreflang=de]').click();
    await expect(p).toHaveURL(/\/de\/$/);
    await expect(p.locator('html')).toHaveAttribute('lang', 'de');
    await p.locator('footer a[hreflang=ru]').click();
    await expect(p.locator('html')).toHaveAttribute('lang', 'ru');
    await c.close();
  });

  // Регрессия: с русской страницы в английском браузере вход открывался на английском
  for (const [path, title] of [['/?home', 'Вход в дневник'], ['/de/?home', 'Bei deinem Tagebuch anmelden'], ['/1rm/', 'Вход в дневник'], ['/de/1rm/', 'Bei deinem Tagebuch anmelden']]) {
    test(`«Войти» с ${path} открывает вход на языке страницы`, async ({browser: b}) => {
      const c = await b.newContext({locale: 'en-US', storageState: {cookies: [], origins: []}});
      const p = await c.newPage();
      await p.goto(path);
      await p.locator('.nav a[href*="app/?login"]:visible').click();
      await expect(p.getByRole('heading', {name: title}).first()).toBeVisible();
      await c.close();
    });
  }

  test('выбранный раньше язык важнее языка страницы', async ({page}) => {
    await page.addInitScript(() => localStorage.setItem('lia_lang', 'de'));
    await page.goto('/?home');
    await page.locator('.nav a[href*="app/?login"]:visible').click();
    await expect(page).toHaveURL(/app\//);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  });

  test('ссылка на язык в подвале запоминает выбор и сохраняет ?home', async ({page}) => {
    await page.goto('/?home');
    await page.locator('footer a[hreflang=en]').click();
    await expect(page).toHaveURL(/\/en\/\?home$/);
    expect(await page.evaluate(() => localStorage.getItem('lia_lang'))).toBe('en');
  });
});

// Регрессия: в тёмной теме текст лендинга был #111 на #101010 (жёсткий цвет перекрывал тему)
for (const scheme of ['dark', 'light']) {
  test(`лендинг: заголовки читаются в ${scheme === 'dark' ? 'тёмной' : 'светлой'} теме`, async ({page}) => {
    await page.emulateMedia({colorScheme: scheme});
    await page.goto('/');
    const low = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d');
      const rgb = s => { c.fillStyle = '#000'; c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const lum = s => { const [r, g, b] = rgb(s).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const bg = el => { for (; el; el = el.parentElement) { const b = getComputedStyle(el).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; } return '#fff'; };
      return [...document.querySelectorAll('main h2, main h3')].filter(el => el.offsetParent).map(el => {
        const a = lum(getComputedStyle(el).color), b = lum(bg(el));
        return [(Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), el.textContent.trim().slice(0, 30)];
      }).filter(([r]) => r < 4.5);
    });
    expect(low).toEqual([]);
  });
}
