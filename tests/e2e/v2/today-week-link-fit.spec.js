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
    await expect(link).toHaveAttribute('href','#sports');
    await expect(link.locator(':scope > span')).toHaveCount(3);
    await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
    const bounds=await link.evaluate(el=>{
      const textBounds=n=>{
        const range=document.createRange();
        range.selectNodeContents(n);
        const rects=[...range.getClientRects()].filter(r=>r.width&&r.height);
        return {left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right)),lines:rects.map(({left,right,top,bottom})=>({left,right,top,bottom}))};
      };
      const [label,detail,arrow]=[...el.children].map(textBounds);
      const r=el.getBoundingClientRect();
      return {left:r.left,right:r.right,height:r.height,label,detail,arrow};
    });
    await link.screenshot({path:info.outputPath('today-week-link.png'),scale:'css'});
    console.log('Today weekly text bounds',JSON.stringify({width,lang,theme,...bounds}));
    expect(bounds.label.lines.length).toBeGreaterThan(0);
    expect(bounds.detail.lines.length).toBeGreaterThan(0);
    expect(bounds.arrow.lines.length).toBe(1);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.label.left).toBeGreaterThanOrEqual(bounds.left-0.5);
    const labelOverlap=bounds.label.lines.some(a=>bounds.detail.lines.some(b=>
      Math.min(a.right,b.right)-Math.max(a.left,b.left)>0.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>0.5));
    expect(labelOverlap,'highlight label must not overlap summary text on the same line').toBe(false);
    expect(bounds.arrow.left-bounds.detail.right,'summary text must not overlap the arrow').toBeGreaterThanOrEqual(0);
    expect(bounds.arrow.right,'arrow must stay inside the link').toBeLessThanOrEqual(bounds.right+0.5);
  });
}
