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
    await expect(link.locator('.today-record-main small')).toHaveText(lang==='ru'?'Новый рекорд':'Neue Bestleistung');
    await expect(link.locator('.today-record-action')).toHaveText(lang==='ru'?'Открыть тренировку ›':'Training öffnen ›');
    const href=await link.getAttribute('href'), id=new URL(href,'https://example.test').hash.split('workout=')[1];
    expect(id).toBeTruthy();
    const geometry=await link.evaluate(el=>{
      const a=el.querySelector('.today-record-main').getBoundingClientRect(),b=el.querySelector('.today-record-action').getBoundingClientRect();
      return {horizontal:b.x-a.right,vertical:b.y-a.bottom,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,height:el.getBoundingClientRect().height};
    });
    expect(Math.max(geometry.horizontal,geometry.vertical)).toBeGreaterThanOrEqual(7.5);
    expect(geometry.overflow).toBeLessThanOrEqual(0);
    expect(geometry.height).toBeGreaterThanOrEqual(44);
    await link.click();
    await expect(page.locator('#workoutCard')).toBeVisible();
    await expect(page.locator('#workoutCard article')).toHaveAttribute('data-id',decodeURIComponent(id));
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
