import {test, expect, withToken} from './fixtures.js';

test.describe('телефон', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'только мобильная раскладка'));

  test('вкладки внизу экрана и все помещаются', async ({page, repo, errors}) => {
    await page.goto('/app/');
    const vh = page.viewportSize().height;
    const bar = await page.locator('nav.tabs').boundingBox();
    expect(bar.y + bar.height).toBeGreaterThanOrEqual(vh - 1);
    for (const a of await page.locator('.tabs a').all()) await expect(a).toBeInViewport({ratio: 1});
    await expect(page.locator('.tabs a[data-tab=body]')).toHaveAccessibleName('Тело');
  });

  test('шапка занимает не больше трети экрана, статистика — только на «Прогрессе»', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await expect(page.locator('#stats')).toBeVisible();
    const h = (await page.locator('header').boundingBox()).height;
    expect(h).toBeLessThan(page.viewportSize().height / 3);
    await page.locator('.tabs a[data-tab=journal]').click();
    await expect(page.locator('#stats')).toBeHidden();
  });

  test('плавающая кнопка зависит от вкладки', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#body');
    await expect(page.locator('#add')).toHaveAccessibleName('Записать замер');
    await expect(page.locator('#badd')).toBeHidden();
    await page.locator('#add').click();
    await expect(page.locator('#bv')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.tabs a[data-tab=journal]').click();
    await expect(page.locator('#add')).toHaveAccessibleName('Записать тренировку');
    await page.locator('#add').click();
    await expect(page.locator('#ov')).toBeVisible();
  });

  test('при прокрутке вниз кнопка сжимается, но сохраняет подпись', async ({page, repo, errors}) => {
    await page.goto('/app/#journal');
    await page.mouse.wheel(0, 800);
    await expect(page.locator('html')).toHaveClass(/fabmin/);
    const box = await page.locator('#add').boundingBox();
    expect(box.width).toBeLessThan(70);
    await expect(page.locator('#add')).toHaveAccessibleName(/Записать тренировку/);
    await page.mouse.wheel(0, -400);
    await expect(page.locator('html')).not.toHaveClass(/fabmin/);
  });

  test('из упражнения можно вернуться к списку', async ({page, repo, errors}) => {
    await page.goto('/app/');
    const ex = page.locator('#list .ex').nth(3);
    const name = await ex.locator('.nm').textContent();
    await ex.click();
    await expect(page.locator('#detail h2')).toContainText(name);
    await expect(page.locator('#list')).not.toBeInViewport();
    await page.locator('#detail .back').click();
    await expect(page.locator('#list .ex[aria-current=true]')).toBeFocused();
    await expect(page.locator('#list .ex[aria-current=true]')).toBeInViewport();
  });
});

test.describe('компьютер', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'только десктопная раскладка'));

  test('вкладки сверху с полными названиями, кнопки «назад» нет', async ({page, repo, errors}) => {
    await page.goto('/app/');
    const bar = await page.locator('nav.tabs').boundingBox();
    expect(bar.y).toBeLessThan(400);
    await expect(page.locator('.tabs a[data-tab=journal]')).toHaveAccessibleName('Журнал тренировок');
    await expect(page.locator('.tabs a[data-tab=body]')).toHaveAccessibleName('Вес и замеры');
    await expect(page.locator('#detail .back')).toBeHidden();
  });
});
