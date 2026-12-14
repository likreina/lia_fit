import {test, expect, withToken, addBtn, openProfileActions} from './fixtures.js';

test.describe('телефон', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'только мобильная раскладка'));

  test('вкладки внизу экрана и все помещаются', async ({page, repo, errors}) => {
    await page.goto('/app/');
    const vh = page.viewportSize().height;
    const bar = await page.locator('nav.tabs').boundingBox();
    expect(bar.y + bar.height).toBeGreaterThanOrEqual(vh - 1);
    for (const a of await page.locator('.tabs a').all()) await expect(a).toBeInViewport({ratio: 1});
    await expect(page.locator('.tabs a')).toHaveCount(4);
    await expect(page.locator('header a[data-grp=profile]')).toHaveAccessibleName('Профиль');
  });

  test('действия дневника открываются через профиль в шапке', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await expect(page.locator('#ovtoday')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Ещё действия', exact: true})).toBeHidden();
    await openProfileActions(page);
    await expect(page.locator('#mnp').getByRole('link', {name: 'Сайт STREBIVO'})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mnp')).toBeHidden();
    await expect(page.locator('#mnb')).toBeFocused();
    await expect(page.locator('#tab-profile')).toBeVisible();
  });

  test('шапка компактная — не больше пятой части экрана', async ({page, repo, errors}) => {
    await page.goto('/app/');
    const h = (await page.locator('header').boundingBox()).height;
    expect(h).toBeLessThan(page.viewportSize().height / 5);
  });

  test('плавающая кнопка зависит от вкладки', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#body');
    await expect(page.locator('#add')).toHaveAccessibleName('Записать замер');
    await expect(page.locator('#badd')).toBeHidden();
    await addBtn(page).click();
    await expect(page.locator('#bv')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.tabs a[data-grp=train]').click();
    await expect(page.locator('#add')).toHaveAccessibleName('Записать тренировку');
    await addBtn(page).click();
    await expect(page.locator('#ov')).toBeVisible();
  });

  test('при прокрутке вниз кнопка сжимается, но сохраняет подпись', async ({page, repo, errors}) => {
    await page.goto('/app/#journal');
    await expect(page.locator('#wk article').first()).toBeVisible();
    await page.mouse.wheel(0, 800);
    await expect(page.locator('html')).toHaveClass(/fabmin/);
    const box = await page.locator('#add').boundingBox();
    expect(box.width).toBeLessThan(70);
    await expect(page.locator('#add')).toHaveAccessibleName(/Записать тренировку/);
    await page.mouse.wheel(0, -400);
    await expect(page.locator('html')).not.toHaveClass(/fabmin/);
  });

  test('из упражнения можно вернуться к списку', async ({page, repo, errors}) => {
    await page.goto('/app/#growth');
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

  test('боковое меню с полными названиями, кнопки «назад» нет', async ({page, repo, errors}) => {
    await page.goto('/app/');
    const bar = await page.locator('nav.tabs').boundingBox();
    expect(bar.x).toBe(0);
    expect(bar.height).toBeGreaterThan(page.viewportSize().height - 2);
    await expect(page.locator('.tabs a[data-grp]')).toHaveText(['Сегодня', 'Тренировки', 'Питание', 'Прогресс', 'Профиль']);
    await expect(page.locator('#detail .back')).toBeHidden();
  });
});
