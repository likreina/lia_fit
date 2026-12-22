import {test,expect,startJournalWorkout,withToken} from '../fixtures.js';

const when=new Date('2026-12-14T12:00:00+03:00');
const near=(actual,expected)=>expect(Math.abs(actual-expected)).toBeLessThanOrEqual(1);
const scroll=(page,y)=>page.evaluate(y=>(innerWidth<600?document.querySelector('#appView'):window).scrollTo({top:y,behavior:'instant'}),y);
const geometry=page=>page.evaluate(()=>{
  const existing=document.querySelector('[data-card="qa-finish-known-0"]');
  const inserted=document.querySelector('[data-card^="w-2026-12-14-lv-"]');
  return {
    y:innerWidth<600?document.querySelector('#appView').scrollTop:window.scrollY,
    mainTop:document.querySelector('#main').getBoundingClientRect().top,
    alertHeight:document.querySelector('#shellAlerts').getBoundingClientRect().height,
    existing:existing.getBoundingClientRect().top,
    insertion:inserted?existing.getBoundingClientRect().top-inserted.getBoundingClientRect().top:0,
  };
});

for(const [width,height,targetY,userScroll,internalOrigin] of [[390,844,178,false,true],[810,1080,194,true,true],[1280,800,0,false,false]]){
  test(`UX04 finish preserves the Journal viewport through the pending strip at ${width}px`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(when);
    await withToken(page);
    repo.data.workouts=Array.from({length:48},(_,i)=>({
      id:`qa-finish-known-${i}`,date:new Date(Date.UTC(2026,11,13-i)).toISOString().slice(0,10),gym:'QA',
      items:[{ex:'Жим штанги лёжа',s:1,r:8,w:40}],
    }));
    await page.addInitScript(ts=>{
      localStorage.setItem('lia_lang','ru');
      localStorage.setItem('lia_disc','1');
      const cur={v:2,t0:ts-62_000,acc:0,day:'2026-12-14',gym:'QA',title:'QA same Journal',
        list:[{ex:'Жим штанги лёжа',wt:'total',sets:[{w:42,r:8,k:'n',done:true}]}],restEnd:0,restFor:0};
      localStorage.setItem('lia_live',JSON.stringify({ts,cur,drafts:[]}));
    },when.getTime());
    await page.goto('/app/#'+(internalOrigin?'food':'journal'));
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/\bboot\b/);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    if(internalOrigin) await page.locator('a[data-grp=train]').click();
    await expect(page.locator('#tab-journal')).toBeVisible();
    await expect(page.locator('#lvmini')).toBeVisible();
    if(width<1024) await page.locator('#jall').click(); // Свёрнутый список из двух недель короче прокрутки: раскрываем.
    await scroll(page,targetY);
    await expect.poll(()=>page.evaluate(()=>history.state?.y??0)).toBe(targetY);
    const before=await geometry(page);
    expect(before.y).toBe(targetY);
    expect(before.alertHeight).toBe(0);
    const origin=await page.evaluate(()=>({hash:location.hash,step:history.state.shellStep}));

    let release,started,held=false;
    const gate=new Promise(resolve=>{release=resolve;});
    const requested=new Promise(resolve=>{started=resolve;});
    await page.route('https://api.github.com/**',async route=>{
      if(!held&&route.request().method()==='PUT'){
        held=true;
        started();
        await gate;
      }
      await route.fallback(); // the suite's in-memory GitHub mock
    });
    try{
      if(targetY>0){
        const point=await page.locator('#lvmini').evaluate(button=>{
          const r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          return {x,y,hit:button.contains(document.elementFromPoint(x,y))};
        });
        expect(point.hit).toBe(true);
        await page.mouse.click(point.x,point.y);
      }else await startJournalWorkout(page);
      expect(await page.evaluate(()=>history.state?.y??0)).toBe(targetY);
      await page.locator('#lv_set_action[data-live-action=finish]').click();
      await page.locator('#lve_asis').click();
      await expect(page.locator('#lv.on,#lvend.on,#lvmini:visible')).toHaveCount(0);
      await expect(page.locator('#sectionTitle')).toBeFocused();
      await requested;
      await expect(page.locator('#st')).toHaveAttribute('data-sync','pending');
      await expect.poll(()=>page.evaluate(()=>({hash:location.hash,step:history.state.shellStep}))).toEqual(origin);
      const pending=await geometry(page);
      console.log('UX04_JOURNAL_BEFORE_AND_PENDING',JSON.stringify({width,before,pending}));
      expect(pending.alertHeight).toBeGreaterThanOrEqual(44);
      expect(pending.insertion).toBeGreaterThan(44);
      expect(repo.puts).toHaveLength(0);
      if(targetY>0){
        near(pending.mainTop,before.mainTop);
        near(pending.existing-before.existing,pending.insertion);
      }else{
        expect(pending.y).toBe(0);
        await expect(page.locator('#st')).toBeInViewport();
      }

      if(userScroll){
        await scroll(page,pending.y+37);
        await expect.poll(async()=>(await geometry(page)).y).toBe(pending.y+37);
        // A quick Back can arrive before WebKit delivers the scroll event from
        // removing the strip. Keep that event out of this history round trip.
        await page.evaluate(settledY=>{
          addEventListener('scroll',event=>{
            if(event.target===document&&scrollY===settledY)event.stopImmediatePropagation();
          },{capture:true});
        },targetY+37);
      }
      const visual=await geometry(page);
      release();
      await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
      await expect(page.locator('#st')).toBeHidden();
      const settled=await geometry(page);
      expect(settled.alertHeight).toBe(0);
      near(settled.y,userScroll?targetY+37:targetY);
      near(settled.existing,userScroll?visual.existing:(before.existing+settled.insertion));
      if(internalOrigin){
        await page.goBack();
        await expect(page.locator('#tab-food')).toBeVisible();
        await page.goForward();
        await expect(page.locator('#tab-journal')).toBeVisible();
        await expect.poll(async()=>(await geometry(page)).y).toBe(settled.y);
        await expect(page.locator('#lv.on,#lvend.on,#lvmini:visible')).toHaveCount(0);
      }
      expect(repo.puts).toHaveLength(1);
      expect(repo.data.workouts.filter(w=>w.id.startsWith('w-2026-12-14-lv-'))).toHaveLength(1);
      expect(await page.evaluate(()=>localStorage.getItem('lia_live'))).toBeNull();
      console.log('UX04_JOURNAL_OFFSET',JSON.stringify({width,before,pending,settled,userScroll}));
    }finally{release();}
  });
}
