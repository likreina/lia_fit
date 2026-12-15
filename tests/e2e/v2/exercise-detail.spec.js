import {test,expect} from '../fixtures.js';

for (const width of [320,390,1280]) {
  test('Карточка упражнения: адаптивная шапка, Esc/Назад, фильтр и фокус — '+width,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height:width===320?568:844});
    await page.goto('/app/#library');
    const search = page.locator('#lq'), card=page.locator('#tqv'), title=page.locator('#tqvt');
    const menu=page.locator('#exerciseDetailActions'), more=page.locator('#exerciseDetailMore');
    await search.fill('ягодичный мост');
    for(const detail of await page.locator('#llist details').all()) await detail.evaluate(d=>{d.open=true});
    const item=page.locator('#llist [data-ltq="Ягодичный мост"]').first();
    await item.click();
    await expect(title).toHaveText('Ягодичный мост');
    await expect(title).toBeFocused();
    const detailHeader = await card.locator('.exercise-detail-head').boundingBox();
    expect(detailHeader.y).toBeGreaterThanOrEqual(0);
    expect(detailHeader.y).toBeLessThan(180);
    const illustration = card.locator('#tqill');
    await expect(illustration).toBeVisible();
    expect((await illustration.boundingBox()).y).toBeGreaterThan(detailHeader.y);
    await expect(card).toHaveAttribute('aria-modal',width<1024?'true':'false');
    if(width<1024) expect(await page.locator('main').evaluate(el=>!!el.closest('[inert]'))).toBe(true);
    else {
      expect(await page.locator('main').evaluate(el=>!!el.closest('[inert]'))).toBe(false);
      const list=await page.locator('#libraryMaster').boundingBox(), pane=await card.boundingBox();
      expect(list.x+list.width).toBeLessThanOrEqual(pane.x+1);
    }
    await expect(more).toBeVisible();
    await page.screenshot({path:info.outputPath('exercise-'+width+'-header.png')});
    await more.click();
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link')).toHaveCount(2);
    const head = await card.locator('.exercise-detail-head').boundingBox();
    const actions = await menu.boundingBox();
    expect(actions.y).toBeGreaterThanOrEqual(head.y+head.height-1);
    await page.screenshot({path:info.outputPath('exercise-'+width+'.png')});
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();
    await expect(card).toBeVisible();
    await more.click();
    await page.goBack();
    await expect(menu).toBeHidden();
    await expect(card).toBeVisible();
    await expect(page).toHaveURL(/exercise=/);
    await page.goBack();
    await expect(card).toBeHidden();
    await expect(search).toHaveValue('ягодичный мост');
    await expect(item).toBeFocused();
    await page.goForward();
    await expect(title).toHaveText('Ягодичный мост');
    await expect(card).toBeVisible();
    await card.locator('.exercise-detail-back').click();
    await expect(card).toBeHidden();
    await expect(search).toHaveValue('ягодичный мост');
  });
}
