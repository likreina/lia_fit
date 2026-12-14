import {test,expect} from '../fixtures.js';

for(const [width,height,lang,theme] of [[1280,800,'ru','dark'],[320,740,'de','light']]){
  test(`UX-03 weekly record text stays separated from the badge and arrow · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(new Date('2026-12-10T14:00:00+03:00'));
    await page.addInitScript(([l,t])=>{
      localStorage.setItem('lia_lang',l);
      localStorage.setItem('lia_theme',t);
      localStorage.setItem('lia_disc','1');
    },[lang,theme]);
    await page.goto('/app/?demo');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const link=page.locator('.today-week-link');
    await expect(link).toBeVisible();
    await expect(link.locator('.trl')).toHaveText(lang==='ru'?'Главное':'Highlight');
    await expect(link.locator(':scope > span').nth(1)).toContainText(lang==='ru'?'Новый рекорд':'Neue Bestleistung');
    const g=await link.evaluate(el=>{
      const rects=n=>{const r=document.createRange();r.selectNodeContents(n);return [...r.getClientRects()];};
      const box=el.getBoundingClientRect(),[label,result,arrow]=[...el.children].map(rects);
      return {
        height:box.height, overflow:document.documentElement.scrollWidth-innerWidth,
        firstGap:Math.min(...result.map(r=>r.x))-Math.max(...label.map(r=>r.right)),
        lastGap:Math.min(...arrow.map(r=>r.x))-Math.max(...result.map(r=>r.right)),
        outer:Math.max(...arrow.map(r=>r.right))-box.right,
      };
    });
    expect(g.firstGap).toBeGreaterThanOrEqual(7.5);
    expect(g.lastGap).toBeGreaterThanOrEqual(7.5);
    expect(g.outer).toBeLessThanOrEqual(0.5);
    expect(g.height).toBeGreaterThanOrEqual(44);
    expect(g.overflow).toBe(0);
    await link.click();
    await expect(page.locator('#tab-sports')).toBeVisible();
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
