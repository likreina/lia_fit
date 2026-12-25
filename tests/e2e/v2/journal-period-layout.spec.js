import {test,expect} from '../fixtures.js';

for(const lang of ['ru','en','de']){
  test('UX-02: открытый фильтр журнала не скрывает поля и кнопки '+lang,async({page},info)=>{
    const width=info.project.name==='mobile'?320:1280;
    await page.setViewportSize({width,height:width===320?568:800});
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/?demo#journal?startDate=2026-12-01');
    const filter=page.locator('.journalToolbar .jfilt');
    const container=page.locator('#journalPeriodSheet');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(container).toHaveJSProperty('open',false);
    const trigger=filter.locator('summary');
    if(!(await trigger.isVisible()))await page.locator('#journalMore').click();
    if(info.project.use.hasTouch)await trigger.tap();
    else await trigger.click();
    await expect(container).toHaveJSProperty('open',true);
    await container.locator('[data-jpm="custom"]').click();
    await expect(container.locator('#jf')).toHaveValue('2026-12-01');
    const geometry=await container.evaluate(el=>{
      const rect=node=>node.getBoundingClientRect();
      const panel=rect(el.querySelector('.jsumbox'));
      const owner=document.querySelector('.journalToolbar .jfilt');
      const summary=rect(owner.querySelector('summary'));
      const more=rect(owner.parentElement.querySelector('.jhead summary'));
      return {
        panel:panel.width,
        // подписи не налезают друг на друга, в каком бы порядке они ни стояли
        summaryClear:summary.right<=more.left||more.right<=summary.left,
        fields:['#jf','#jt','#jsum','#jr'].map(sel=>{
          const r=rect(el.querySelector(sel));
          return {width:r.width,contained:r.left>=panel.left-1&&r.right<=panel.right+1&&r.bottom<=panel.bottom+1};
        }),
        overflow:document.documentElement.scrollWidth>innerWidth
      };
    });
    expect(geometry.panel).toBeGreaterThanOrEqual(240);
    expect(geometry.summaryClear).toBe(true);
    expect(geometry.overflow).toBe(false);
    for(const field of geometry.fields){
      expect(field.contained).toBe(true);
      expect(field.width).toBeGreaterThanOrEqual(44);
    }
    await container.locator('#jt').fill('2026-12-14');
    await expect(container.locator('#jt')).toHaveValue('2026-12-14');
    await container.locator('#jr').click();
    await expect(container.locator('#jf')).toHaveValue('');
    await expect(container.locator('#jt')).toHaveValue('');
  });
}
