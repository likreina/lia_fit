import {test, expect, addBtn} from './fixtures.js';
import {devices} from '@playwright/test';

// Экраны iOS, Android, Huawei и планшеты: ничего не выходит за ширину, нижняя панель не перекрывает содержимое.
// Huawei P30 (Huawei Browser на Chromium) — своего профиля в Playwright нет, задаём вручную.
const HUAWEI = {viewport: {width: 360, height: 780}, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 10; ELE-L29; HMSCore 6.11.0.302) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.5735.196 HuaweiBrowser/14.0.5.302 Mobile Safari/537.36'};
const LIST = [['iPhone SE', devices['iPhone SE']], ['iPhone 15 Pro Max', devices['iPhone 15 Pro Max']], ['Galaxy S9+', devices['Galaxy S9+']],
  ['Huawei P30', HUAWEI], ['iPad Mini', devices['iPad Mini']], ['Pixel 7 альбомная', devices['Pixel 7 landscape']]];
const TABS = ['progress', 'muscles', 'library', 'food', 'journal', 'body'];

for (const [name, dev] of LIST) {
  test.describe(name, () => {
    const {defaultBrowserType, ...d} = dev;
    test.use(d);
    test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'набор устройств прогоняется один раз'));

    test('все вкладки без горизонтальной прокрутки, панель не перекрывает низ', async ({page, repo, errors}) => {
      for (const t of TABS) {
        await page.goto('/app/#' + t);
        await expect(page.locator('#tab-' + t)).toBeVisible();
        const r = await page.evaluate(() => {
          // Меню внизу до 1023px; на планшете прокручивается документ, поэтому меряем у конца страницы.
          const bottomTabs = innerWidth < 1024;
          if (innerWidth >= 600 && bottomTabs) window.scrollTo(0, document.documentElement.scrollHeight);
          const tabs = document.querySelector('nav.tabs').getBoundingClientRect();
          const view = document.querySelector('#appView');
          const content = view.getBoundingClientRect();
          return {sw: document.documentElement.scrollWidth, w: innerWidth, overflow: view.scrollWidth - view.clientWidth,
            gap: bottomTabs ? tabs.top - content.bottom : content.left - tabs.right,
            edge: bottomTabs ? innerHeight - tabs.bottom : tabs.left, height: tabs.height};
        });
        expect(r.sw, `${t}: ширина`).toBeLessThanOrEqual(r.w);
        expect(r.overflow, t).toBeLessThanOrEqual(1);
        expect(r.gap, `${t}: меню не перекрывает содержимое`).toBeGreaterThanOrEqual(-1);
        expect(Math.abs(r.edge), `${t}: панель у края экрана`).toBeLessThanOrEqual(1);
        expect(r.height, t).toBeGreaterThanOrEqual(44);
      }
    });

    test('окно тренировки помещается на экран', async ({page, repo, errors}) => {
      await page.goto('/app/');
      await addBtn(page).click();
      await expect(page.locator('#ov .dlg')).toBeVisible();
      const b = await page.locator('#ov .dlg').boundingBox(), vw = page.viewportSize().width;
      expect(b.x).toBeGreaterThanOrEqual(-1);
      expect(b.x + b.width).toBeLessThanOrEqual(vw + 1);
      await expect(page.locator('#form button[type=submit]')).toBeInViewport();
    });
  });
}
