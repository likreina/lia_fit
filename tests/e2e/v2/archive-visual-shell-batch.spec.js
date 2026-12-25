import {test,expect,withToken} from '../fixtures.js';

const ready=async page=>{await expect(page.locator('#splash,html.boot')).toHaveCount(0);};
const measure=locator=>locator.evaluate(el=>{
  const r=el.getBoundingClientRect(),s=getComputedStyle(el);
  return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height,
    color:s.color,background:s.backgroundColor,weight:s.fontWeight,
    size:s.fontSize,leading:s.lineHeight,border:s.borderInlineStartColor,borderWidth:s.borderInlineStartWidth,
    hittable:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
    internalOverflow:el.scrollWidth-el.clientWidth};
});
async function evidence(page,testInfo,label){
  const {env}=globalThis.process||{env:{}};
  if(env.DOT_ARCHIVE_VISUAL_EVIDENCE)await page.screenshot({path:testInfo.outputPath(label),scale:'css'});
}

for(const [width,height,lang,theme] of [[320,568,'de','dark'],[390,844,'ru','light'],[768,1024,'de','light'],[1280,800,'ru','light'],[1920,1080,'de','dark']]){
  test(`UX archive visual shell · ${width} ${lang} ${theme}`,async({page,repo,errors},testInfo)=>{
    await page.setViewportSize({width,height});
    await page.addInitScript(([l,t])=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_theme',t);},[lang,theme]);
    await page.goto('/app/?demo#journal');await ready(page);
    const dock=page.locator('#dock nav.tabs');
    await expect(dock.locator('a[data-grp]:visible')).toHaveCount(5);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const active=dock.locator('a[data-grp=train][aria-current=page]');
    await expect(active).toBeVisible();
    const ink=(await measure(page.locator('#sectionTitle'))).color;
    const selected=page.locator('#subw a[href="#journal"][aria-current=page]');
    await expect(selected).toBeVisible();
    if(width<600){
      const a=await measure(active),icon=page.locator('#dock nav.tabs a[data-grp=train][aria-current=page] .ti').first();
      const i=await measure(icon);
      // Макет 46:357: у активной вкладки телефона красные и значок, и подпись.
      expect(a).toMatchObject({background:'rgba(0, 0, 0, 0)',weight:'600',size:width<360?'10px':'11px',leading:'20px'});
      expect([i.w,i.h]).toEqual([24,24]);expect(i.color).toBe(a.color);expect(a.color).not.toBe(ink);
      const tabs=await dock.locator('a[data-grp]:visible').all();
      const t=await Promise.all(tabs.map(measure));
      expect(t.every(r=>r.w>=44&&r.h>=44&&r.hittable&&r.internalOverflow===0)).toBe(true);
      await expect(page.locator('#dock a[data-grp=profile]')).toBeVisible();
    }else if(width>=1024){
      const a=await measure(selected),next=await measure(page.locator('#subw a[href="#library"]'));
      expect(a).toMatchObject({color:ink,background:'rgba(0, 0, 0, 0)',weight:'600',border:'rgb(214, 45, 32)',borderWidth:'2px'});
      expect(a.border).not.toBe(next.border);
      expect(a.h).toBeGreaterThanOrEqual(44);
      const rail=await measure(dock);
      expect(rail.w).toBe(248);
      await expect(page.locator('#journalSplit .wkscroll')).toBeVisible();
    }else{
      const a=await measure(selected);
      expect(a.background).not.toBe('rgba(0, 0, 0, 0)');
      await expect(page.locator('#sectionHead #subw')).toBeVisible();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
    await evidence(page,testInfo,`archive02-${width}-${lang}-${theme}.png`);
  });
}

const dated=new Date('2026-12-15T12:00:00+03:00');
const plan={id:'visual-batch-plan',name:'QA Archive',src:'manual',start:'2026-12-15',weeks:1,status:'active',
  days:[{name:'Ягодицы и спина',items:['Жим','Ягодичный мост','Тяга верхнего блока','Румынская тяга'].map(ex=>({ex,plan:[{s:3,r:10,raw:'3×10'}]}))}],done:[]};

for(const [width,height,theme] of [[390,844,'light'],[1280,800,'dark']]){
  test(`UX archive planned Today · ${width} ${theme}`,async({page,repo,errors},testInfo)=>{
    await page.setViewportSize({width,height});
    repo.data.profile={mode:'program',programs:[plan]};
    repo.data.food=[{id:'visual-qa-food',date:'2026-12-15',name:'QA Food',meal:'breakfast',kcal:450}];
    await withToken(page);await page.clock.setFixedTime(dated);
    await page.addInitScript(t=>{localStorage.setItem('lia_theme',t);localStorage.setItem('lia_disc','1');},theme);
    await page.goto('/app/#progress');await ready(page);
    const hero=page.locator('#ovtoday[data-today-state=planned]'), cta=hero.locator('button[data-pgstart]'),
      summary=hero.locator('.today-plan-open'),past=hero.locator('.today-past'),sheet=page.locator('#todayPlanSheet');
    await expect(hero).toBeVisible();await expect(cta).toHaveCount(1);
    const inner=hero.locator(':scope > .ovplan');
    await expect(inner).toHaveCSS('border-top-width','0px');
    await expect(inner).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
    expect((await measure(cta)).h).toBeGreaterThanOrEqual(48); // высота главной кнопки по макету Figma
    expect((await measure(past)).h).toBeGreaterThanOrEqual(44);
    expect((await measure(summary)).h).toBeGreaterThanOrEqual(44);
    if(width===390){
      const h=await measure(page.locator('#dock nav.tabs'));
      // Макет: карточка программы выше экрана; главная кнопка доезжает над нижним меню.
      await cta.evaluate(el=>el.scrollIntoView({block:'center'}));
      expect((await measure(cta)).bottom).toBeLessThan(h.y);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await expect(sheet).toBeHidden();
    await summary.click();await expect(sheet.locator('h2')).toBeFocused();
    await expect(sheet.locator('li')).toHaveCount(4);
    await expect(sheet.locator('li').first()).toContainText('3×10');
    await sheet.getByRole('button',{name:'Закрыть',exact:true}).press('Enter');
    await expect(sheet).toBeHidden();await expect(summary).toBeFocused();
    if(theme==='dark'&&await page.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches)){
      await cta.hover();
      await expect(cta).toHaveCSS('background-color','rgb(214, 45, 32)');
      await expect(cta).toHaveCSS('color','rgb(255, 255, 255)');
      await expect(cta).toHaveCSS('border-top-color','rgb(255, 255, 255)');
    }
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
    await evidence(page,testInfo,`archive03-plan-${width}-${theme}.png`);
  });
}
