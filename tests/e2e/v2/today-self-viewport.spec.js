import {test, expect} from '../fixtures.js';

const labels={ru:'Повторить тренировку',en:'Repeat workout',de:'Training wiederholen'};
const sizes=[[320,568],[390,844],[412,839],[768,1024]];
const lastLink='.today-week-link';

const measure=page=>page.evaluate(()=>{
  const app=document.querySelector('#appView'), dock=document.querySelector('#dock');
  const at=(w,h)=>document.elementFromPoint(w,h);
  const rect=el=>el?.getBoundingClientRect();
  const dockRect=rect(dock), floor=dockRect.height>0?dockRect.top:innerHeight;
  const bounds=el=>{
    if(!el)return null;
    const r=rect(el),x=r.left+r.width/2,y=r.top+r.height/2;
    return {inside:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=floor,
      hit:[[x,r.top+3],[x,y],[x,r.bottom-3],[r.left+3,y],[r.right-3,y]].every(([px,py])=>el.contains(at(px,py))),
      h:r.height,w:r.width};
  };
  const textRect=el=>{const range=document.createRange();range.selectNodeContents(el);return range.getBoundingClientRect()};
  const caption=document.querySelector('#today-stat-food'), nutrition=caption.parentElement.querySelector('a');
  return {width:innerWidth,height:innerHeight,scroll:app.scrollTop+scrollY,
    overflow:[document.documentElement.scrollWidth-document.documentElement.clientWidth,app.scrollWidth-app.clientWidth],
    primary:bounds(document.querySelector('#ovtoday .today-day-action')),
    nutrition:bounds(nutrition),nutritionTextClear:textRect(caption).bottom<=textRect(nutrition).top+0.5,
    summary:bounds(document.querySelector('.today-summary')), last:bounds(document.querySelector('.today-week-link')),
    mood:bounds(document.querySelector('#bento .wmood'))};
});

for(const [lang,label] of Object.entries(labels)){
  for(const [width,height] of sizes){
    test(`UX-03 · self: первое действие и прокрутка ${width}×${height} ${lang}`,async({page,repo,errors,browserName,isMobile})=>{
      await page.setViewportSize({width,height});
      await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
      await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
      await page.goto('/app/?demo');
      // Translation can temporarily hide the whole body while the splash
      // is still attached. Wait for the app to finish booting before hit tests.
      await expect(page.locator('#splash')).toHaveCount(0);
      const html=page.locator('html');
      await expect(html).not.toHaveClass(/\bboot\b/);
      await expect(html).toHaveAttribute('lang',lang);
      const hero=page.locator('#ovtoday');
      await expect(hero).toHaveAttribute('data-today-state','self');
      const primary=hero.locator('button.today-day-action');
      await expect(primary).toHaveCount(1);
      await expect(primary).toHaveText(label);
      const initial=await measure(page);
      expect([initial.width,initial.height]).toEqual([width,height]);
      expect(initial.scroll).toBe(0);
      expect(initial.overflow).toEqual([0,0]);
      expect(initial.summary.inside).toBe(true);
      expect(initial.primary).toMatchObject({inside:true,hit:true});
      expect(Math.min(initial.primary.h,initial.primary.w)).toBeGreaterThanOrEqual(44);
      expect(initial.nutrition).toMatchObject({inside:true,hit:true});
      expect(Math.min(initial.nutrition.h,initial.nutrition.w)).toBeGreaterThanOrEqual(44);
      expect(initial.nutritionTextClear).toBe(true);
      if(width===390||width===412)expect(initial.mood.inside).toBe(true);
      const last=page.locator(lastLink);
      if(browserName==='webkit'&&isMobile){
        // Mobile WebKit does not implement Playwright wheel input. Real Tab presses
        // exercise the browser's keyboard navigation and automatic reveal instead.
        for(let n=0;n<80;n++){
          if(await last.evaluate(node=>node===document.activeElement))break;
          await page.keyboard.press('Tab');
        }
        await expect(last).toBeFocused();
      }else{
        await page.mouse.move(width/2,Math.min(460,height-130));
        await page.mouse.wheel(0,2700);
      }
      await expect.poll(async()=>{const r=await measure(page);return r.scroll>0&&r.last?.inside&&r.last?.hit}).toBe(true);
      await expect(last).toBeVisible();
      expect((await measure(page)).overflow).toEqual([0,0]);
      expect(repo.puts).toHaveLength(0);
      expect(errors).toHaveLength(0);
    });
  }
}
