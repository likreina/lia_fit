import {test, expect, revealProgressSubnav} from '../fixtures.js';

for (const viewport of [{width:320,height:568},{width:390,height:844}]) {
  test.describe(`mobile archive ${viewport.width}`,()=>{
    test.use({viewport, hasTouch:true});
    test('no duplicate dock gap on Today, Journal, Food or Progress', async ({page})=>{
      await page.goto('/app/?demo#progress');
      for(const [group, tab] of [['today','progress'],['train','journal'],['food','food'],['progress','sports']]){
        await page.locator(`.rail [data-grp="${group}"]`).tap();
        await expect(page.locator('#tab-'+tab)).toBeVisible();
        const result=await page.evaluate(tab=>{
          const pane=document.querySelector('#appView'), main=document.querySelector('#main'), dock=document.querySelector('#dock');
          const section=document.querySelector('#tab-'+tab), footer=document.querySelector('.appfoot');
          pane.scrollTop=pane.scrollHeight;
          return {mainPad:parseFloat(getComputedStyle(main).paddingBottom),
            footerGap:footer.getBoundingClientRect().top-section.getBoundingClientRect().bottom,
            end:Math.abs(pane.scrollHeight-pane.clientHeight-pane.scrollTop),
            overlap:footer.getBoundingClientRect().bottom-dock.getBoundingClientRect().top,
            journal:tab==='journal'?parseFloat(getComputedStyle(section.querySelector('.wrap')).paddingBottom):0};
        },tab);
        expect(result.mainPad).toBeLessThanOrEqual(16);
        expect(result.journal).toBeLessThanOrEqual(16);
        expect(result.footerGap).toBeLessThanOrEqual(20);
        expect(result.end).toBeLessThanOrEqual(2);
        expect(result.overlap).toBeLessThanOrEqual(2);
      }
    });
    test('static route heading has no rectangle; keyboard tab focus stays visible and steps fields stack', async ({page})=>{
      await page.goto('/app/?demo#progress');
      await page.locator('.rail [data-grp="progress"]').tap();
      const title=page.locator('#sectionTitle');
      await expect(title).toBeFocused();
      await expect(title).toHaveCSS('outline-style','none');
      await page.keyboard.press('Tab');
      const active=page.locator(':focus-visible');
      await expect(active).toHaveCount(1);
      expect(await active.evaluate(x=>getComputedStyle(x).outlineStyle)).not.toBe('none');
      await revealProgressSubnav(page);
      const rail=page.locator('#subw'), steps=rail.locator('a[href="#steps"]');
      await steps.tap();
      // по макету дата — строка «Дата … значение» в общей рамке
      const date=await page.locator('#tab-steps .sdate').boundingBox(), count=await page.locator('#s_n').boundingBox();
      expect(count.y).toBeGreaterThanOrEqual(date.y+date.height+4);
      expect(Math.abs(count.x-date.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(count.width-date.width)).toBeLessThanOrEqual(2);
      expect(Math.min(date.height,count.height)).toBeGreaterThanOrEqual(44);
      await expect(page.locator('#s_d')).toHaveAttribute('type','date');
    });
  });
}
