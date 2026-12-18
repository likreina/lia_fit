import {test,expect} from '@playwright/test';

const cases=[
  [320,740,'de','light'],[1280,800,'ru','dark'],
  [390,844,'de','light'],[390,844,'en','dark'],
  [768,830,'ru','light'],[768,830,'de','dark'],
];

for(const [width,height,lang,theme] of cases){
  test(`Today week link fits rendered text and arrow · ${width} ${lang} ${theme}`,async({page,baseURL},info)=>{
    await page.setViewportSize({width,height});
    const localOrigin=new URL(baseURL).origin;
    await page.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===localOrigin?r.continue():r.abort());
    await page.addInitScript(([lang,theme])=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
    },[lang,theme]);
    await page.clock.setFixedTime(new Date('2026-12-10T14:00:00+03:00'));
    await page.goto('/app/?demo');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    const link=page.locator('.today-week-link');
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href',/^#journal\?workout=/);
    await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
    const bounds=await link.evaluate(el=>{
      const box=el.getBoundingClientRect();
      const rect = q => {
        const range = document.createRange(), node=el.querySelector(q);
        range.selectNodeContents(node); return range.getBoundingClientRect();
      };
      const title=rect('.today-record-main b'),cta=rect('.today-record-action');
      return {height:box.height,left:box.left,right:box.right,top:box.top,bottom:box.bottom,
        title:[title.left,title.right,title.top,title.bottom],cta:[cta.left,cta.right,cta.top,cta.bottom]};
    });
    await link.screenshot({path:info.outputPath('today-week-link.png'),scale:'css'});
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    for(const [left,right,top,bottom] of [bounds.title,bounds.cta]){
      expect(left).toBeGreaterThanOrEqual(bounds.left-0.5);
      expect(right).toBeLessThanOrEqual(bounds.right+0.5);
      expect(top).toBeGreaterThanOrEqual(bounds.top-0.5);
      expect(bottom).toBeLessThanOrEqual(bounds.bottom+0.5);
    }
    expect(Math.max(bounds.cta[0]-bounds.title[1],bounds.cta[2]-bounds.title[3])).toBeGreaterThanOrEqual(4);

  });
}
