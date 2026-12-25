import {test, expect, withToken} from '../fixtures.js';

const labels={ru:'Повторить тренировку',en:'Repeat workout',de:'Training wiederholen'};
const sizes=[[320,568],[390,844],[412,839],[768,1024]];
const lastLink='.today-meals > a';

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
  return {width:innerWidth,height:innerHeight,scroll:app.scrollTop+scrollY,
    overflow:[document.documentElement.scrollWidth-document.documentElement.clientWidth,app.scrollWidth-app.clientWidth],
    primary:bounds(document.querySelector('#ovtoday .today-day-action')),
    week:bounds(document.querySelector('.today-weekbar .today-head')), last:bounds(document.querySelector('.today-meals > a')),
    mood:bounds(document.querySelector('#bento .wmood'))};
});

for(const [lang,label] of Object.entries(labels)){
  for(const [width,height] of sizes){
    test(`UX-03 · self: первое действие и прокрутка ${width}×${height} ${lang}`,async({page,repo,errors,browserName,isMobile})=>{
      await page.setViewportSize({width,height});
      await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
      // «Самостоятельно» — дневник с тренировками и без программы. В примере дневника есть активная
      // программа, поэтому там «Сегодня» показывает тренировку по программе.
      repo.data.profile={...repo.data.profile,sex:'f'};
      // Одна домашняя тренировка, как в примере дневника: короткие названия, без длинного списка подсказок.
      repo.data.workouts=[{id:'qa-self',date:'2026-12-09',gym:'Дом',items:[
        {ex:'Ягодичный мост',w:75,r:10,s:3},{ex:'Выпады с гантелями',w:12,r:10,s:3},{ex:'Тяга гантели в наклоне',w:14,r:10,s:3}]}];
      repo.data.food=[{id:'qa-food',date:'2026-12-13',meal:'breakfast',g:200,k100:120,name:'QA'}];
      await withToken(page);
      await page.addInitScript(l=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_disc','1');localStorage.setItem('lia_onb','later');},lang);
      await page.goto('/app/#progress');
      await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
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
      expect(initial.week.inside).toBe(true);
      expect(initial.primary).toMatchObject({inside:true,hit:true});
      expect(Math.min(initial.primary.h,initial.primary.w)).toBeGreaterThanOrEqual(44);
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
