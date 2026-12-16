import {test, expect, withToken, openProfileActions} from './fixtures.js';

async function accessibleHeaderAction(page, name) {
  const action=page.locator('#sectionHead #add');
  await expect(action).toBeVisible();
  await expect(action).toBeInViewport({ratio:1});
  await expect(action).toHaveAccessibleName(name);
  const box=await action.boundingBox();
  expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);
  expect(await action.evaluate(el=>{
    const r=el.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    const separate=other=>{const b=other.getBoundingClientRect();return !b.width||!b.height||
      r.right<=b.left+1||r.left>=b.right-1||r.bottom<=b.top+1||r.top>=b.bottom-1;};
    return (hit===el||el.contains(hit))&&[...document.querySelectorAll('#sectionTitle,#profileShortcut a,nav.tabs')].every(separate);
  })).toBe(true);
  return {action,box};
}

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
    const h = (await page.locator('#sectionHead').boundingBox()).height;
    expect(h).toBeLessThan(page.viewportSize().height / 5);
  });

  test('действие в шапке зависит от вкладки', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#body');
    const {action: measure}=await accessibleHeaderAction(page,'Записать замер');
    await expect(page.locator('#badd')).toBeHidden();
    await measure.click();
    await expect(page.locator('#bv')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#bv')).toBeHidden();
    await page.locator('.tabs a[data-grp=train]').click();
    await expect(page).toHaveURL(/#journal$/);
    const {action: workout}=await accessibleHeaderAction(page,'Записать');
    await workout.click();
    await expect(page.locator('#ov')).toBeVisible();
  });

  test('компактное действие в шапке при прокрутке, сохраняя имя и зону касания', async ({page, repo, errors}) => {
    await page.goto('/app/#journal');
    await expect(page.locator('#wk article').first()).toBeVisible();
    await expect(page.locator('#splash')).toHaveCount(0);
    const {box: expanded}=await accessibleHeaderAction(page,'Записать');
    const viewport=await page.locator('#appView').boundingBox();
    await page.mouse.move(viewport.x+viewport.width/2, viewport.y+viewport.height/2);
    await page.mouse.wheel(0,800);
    await expect.poll(()=>page.locator('#appView').evaluate(el=>el.scrollTop)).toBeGreaterThan(160);
    await expect(page.locator('html')).toHaveClass(/fabmin/);
    const {box: compact}=await accessibleHeaderAction(page,'Записать');
    expect(compact.width).toBeLessThan(70);
    expect(compact.width).toBeCloseTo(expanded.width,1);
    await page.mouse.wheel(0,-800);
    await expect(page.locator('html')).not.toHaveClass(/fabmin/);
    const {box: restored}=await accessibleHeaderAction(page,'Записать');
    expect(restored.width).toBeCloseTo(expanded.width,1);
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
