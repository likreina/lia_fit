import {test, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const sizes = [[320,568],[390,844],[768,1024],[1280,800],[1920,1080]];
for (const [width,height] of sizes) for (const theme of ['light','dark']) for (const lang of ['ru','en','de']) {
  test(`Фундамент · ${width}×${height} · ${lang} · ${theme}`, async ({page,browserName}, info) => {
    // Firefox и WebKit проходят все размеры. В Chromium разделяем мобильный и настольный ввод.
    if (browserName === 'chromium') {
      test.skip((width < 768 ? 'mobile' : 'desktop') !== info.project.name);
    }
    await page.setViewportSize({width,height});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`/test/ui/?lang=${lang}&theme=${theme}`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('h1')).toHaveText({ru:'Компоненты',en:'Components',de:'Komponenten'}[lang]);
    await expect(page.locator('.primary')).toHaveCount(1);
    const violations = await page.evaluate(async () => {
      await document.fonts.ready;
      const problems = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push('overflow');
      if (![...document.fonts].some(face => face.status === 'loaded')) problems.push('Inter');
      for (const th of document.querySelectorAll('th')) {
        const range = document.createRange();
        range.selectNodeContents(th);
        if (range.getClientRects().length > 1) problems.push(th.textContent);
      }
      const boxes = [];
      for (const el of document.querySelectorAll('button,input,a,select')) {
        const {width, height, left, right, top, bottom} = el.getBoundingClientRect();
        if (!width && !height) continue;
        const name = el.id || el.textContent;
        if (width < 44 || height < 44 || right > innerWidth || left < 0 ||
          el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) problems.push(name);
        for (const b of boxes) {
          if (Math.max(left-b.right,b.left-right,top-b.bottom,b.top-bottom) < 7.99) problems.push([name,b.name]);
        }
        boxes.push({name,top,bottom,left,right});
      }
      return problems;
    });
    expect(violations).toEqual([]);
    if (process.env.UX_SHOTS) await page.screenshot({path: `${process.env.UX_SHOTS}/${info.project.name}/${width}-${theme}-${lang}.png`, fullPage:true, scale:'css'});
    if (width === 320 || width === 1280) {
      const {violations} = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
      expect(violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

// страница предпросмотра не открывает дневник и не должна ничего писать: сеанс из общей настройки здесь не нужен
test.use({storageState: {cookies: [], origins: []}});

test('Подсказки, Enter, отмена, подтверждение, фокус и состояния показателя', async ({page}) => {
  await page.goto('/test/ui/');
  const weight = page.locator('#weight'), reps = page.locator('#reps');
  await expect(weight).toHaveValue('');
  await page.locator('#check').click();
  await expect(weight).toHaveAttribute('aria-invalid','true');
  await page.locator('[data-step="2.5"]').click();
  await expect(weight).toHaveValue('42,5');
  await weight.press('Enter');
  await expect(reps).toBeFocused();
  await reps.fill('8');
  await reps.press('Enter');
  await expect(reps).not.toBeFocused();
  await expect(page.locator('#result')).toBeHidden();
  await page.locator('#check').click();
  await expect(page.locator('#result')).toHaveClass('notice ok');
  const opener = page.locator('.icon:visible');
  await opener.click();
  if (page.viewportSize().width >= 1024) await page.locator('[role=menuitem][data-dialog=help]').click();
  await expect(page.locator('#help')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  const reset = page.locator('[data-dialog=confirm]:visible');
  await reset.click();
  await page.locator('[value=cancel]').click();
  await expect(weight).toHaveValue('42,5');
  await reset.click();
  await page.locator('[value=reset]').click();
  await expect(weight).toHaveValue('');
  await page.locator('[data-label=zero]').click();
  await expect(page.locator('.stat')).toHaveText('0');
  await expect(page.locator('.ring')).toBeVisible();
  await page.locator('[data-label=none]').click();
  await expect(page.locator('.stat')).toHaveText('—');
  await expect(page.locator('.ring')).toHaveCount(0);
  await page.locator('[data-label=noGoal]').click();
  await expect(page.locator('.ring')).toHaveCount(0);
  await expect(page.locator('#metric button')).toBeVisible();
  await page.locator('#theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});
