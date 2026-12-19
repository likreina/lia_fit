import AxeBuilder from '@axe-core/playwright';
import {test, expect, openProfileActions} from './fixtures.js';

test.describe('лендинг', () => {
  test('первый экран: заголовок, кнопка в дневник, снимки загружены', async ({page, repo, errors}) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1')).toHaveText('Тренировки, питание и восстановление — в одном дневнике');
    const cta = page.locator('.hero-copy a.primary');
    await expect(cta).toHaveAttribute('href', 'app/');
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

  test('кнопка ведёт в дневник', async ({page, repo, errors}) => {
    await page.goto('/');
    await page.locator('.hero-copy a.primary').click();
    await expect(page).toHaveURL(/\/app\/$/);
    await expect(page.locator('#bento .today-summary').first()).toBeVisible();
  });

  test('вопросы раскрываются', async ({page, repo, errors}) => {
    await page.goto('/#faq');
    const d = page.locator('details', {hasText: 'Это бесплатно?'});
    await d.locator('summary').click();
    await expect(d.locator('p')).toBeVisible();
  });

  test('SEO: описание, canonical и превью для соцсетей', async ({page, request, repo, errors}) => {
    await page.goto('/');
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.{60,}/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://likreina.github.io/lia_fit/');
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
    await expect(page.locator('#bento .today-summary').first()).toBeVisible();
    await openProfileActions(page);
    await page.locator('#mnp').getByRole('link', {name: 'Сайт STREBIVO'}).click();
    await expect(page).toHaveURL(/\/\?home$/);
    await expect(page.locator('h1')).toHaveText('Тренировки, питание и восстановление — в одном дневнике');
  });
});

test.describe('лендинг на других языках', () => {
  for (const [lang, browser, h1] of [['en', 'en-GB', 'Workouts, nutrition and recovery — in one log'], ['de', 'de-DE', 'Training, Ernährung und Regeneration – in einem Tagebuch']]) {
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
      await expect(p.locator('h1')).toHaveText('Тренировки, питание и восстановление — в одном дневнике');
      await expect(p).toHaveTitle("Дневник тренировок, питания и прогресса — STREBIVO");
      await expect(p.locator('.shots img').first()).toHaveAttribute('src', /app-desktop-light\.webp/);
      // перейти на свой язык можно в один шаг — переключателем
      await p.locator('#langsel').selectOption(locale.slice(0, 2));
      await expect(p).toHaveURL(new RegExp(`/${locale.slice(0, 2)}/$`));
      await c.close();
    });
  }

  test('выбор языка открывает страницу на нём и запоминается', async ({page}) => {
    await page.goto('/?home');
    await page.locator('#langsel').selectOption('de');
    await expect(page).toHaveURL(/\/de\/\?home$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    expect(await page.evaluate(() => localStorage.getItem('lia_lang'))).toBe('de');
    await page.locator('#langsel').selectOption('ru');
    await expect(page).toHaveURL(/\/\?home$/);
    await expect(page.locator('h1')).toHaveText('Тренировки, питание и восстановление — в одном дневнике');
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
