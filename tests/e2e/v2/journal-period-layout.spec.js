import {test,expect} from '../fixtures.js';

for(const lang of ['ru','en','de']){
  test('UX-02: открытый фильтр журнала не скрывает поля и кнопки '+lang,async({page},info)=>{
    const width=info.project.name==='mobile'?320:1280;
    await page.setViewportSize({width,height:width===320?568:800});
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/?demo#journal?startDate=2026-12-01');
    const filter=page.locator('.journalToolbar .jfilt');
    await expect(filter).toHaveAttribute('open','');
    await expect(filter.locator('#jf')).toHaveValue('2026-12-01');
    const geometry=await filter.evaluate(el=>{
      const rect=node=>node.getBoundingClientRect();
      const panel=rect(el.querySelector('.jsumbox'));
      const summary=rect(el.querySelector('summary'));
      const more=rect(el.parentElement.querySelector('.jhead summary'));
      return {
        panel:panel.width,
        summaryClear:summary.right<=more.left,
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
    await filter.locator('#jt').fill('2026-12-14');
    await expect(filter.locator('#jt')).toHaveValue('2026-12-14');
    await filter.locator('#jr').click();
    await expect(filter.locator('#jf')).toHaveValue('');
    await expect(filter.locator('#jt')).toHaveValue('');
  });
}
