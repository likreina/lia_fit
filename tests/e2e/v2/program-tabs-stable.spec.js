import {test,expect,withToken} from '../fixtures.js';

const source={
  id:'qa-program-tabs',name:'QA Programme',start:'2026-12-01',weeks:2,status:'active',
  days:[{name:'QA Day',items:[{id:'hip',ex:'Ягодичный мост',plan:[{s:3,r:8,raw:'3×8'}]}]}],
  done:[{w:1,d:0,wid:'qa-program-tabs-workout',date:'2026-12-01'}],
};
const planWorkout={id:'qa-program-tabs-workout',date:'2026-12-01',gym:'QA',items:[{ex:'Ягодичный мост',pi:'hip',s:3,r:8,w:40}]};

for(const [width,height,lang,theme] of [[320,568,'ru','dark'],[320,568,'de','light'],[390,844,'en','dark'],[1280,800,'de','dark']]){
  test(`UX08 · Program tabs keep the same location in every view · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
    repo.data.workouts=[structuredClone(planWorkout)];
    repo.data.profile={mode:'program',programs:[structuredClone(source)]};
    await withToken(page);
    await page.addInitScript(([l,t])=>{
      localStorage.setItem('lia_lang',l);localStorage.setItem('lia_theme',t);localStorage.setItem('lia_disc','1');
    },[lang,theme]);
    await page.goto('/app/#program');
    await expect(page.locator('#splash')).toBeHidden();
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const body=page.locator('#pg_body'), control=body.getByRole('tablist');
    const measure=()=>control.evaluate(el=>{
      const r=el.getBoundingClientRect(), pane=document.querySelector('#appView');
      return {left:Math.round(r.left),top:Math.round(r.top+window.scrollY+pane.scrollTop),
        width:Math.round(r.width),height:Math.round(r.height),
        buttonFits:[...el.querySelectorAll('button')].every(b=>{
          const q=b.getBoundingClientRect(),label=document.createRange();
          label.selectNodeContents(b);
          return q.width>=44&&q.height>=44&&q.left>=r.left&&q.right<=r.right
            &&[...label.getClientRects()].every(t=>t.left>=q.left-1&&t.right<=q.right+1);
        })};
    });
    // Вкладки сначала в фокусе и на виду: сжатие шапки при прокрутке к ним проверяется отдельно,
    // здесь — что сами вкладки не двигаются при смене вида.
    await control.locator('[aria-selected=true]').focus();
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const start=await measure();
    expect(start.buttonFits).toBe(true);
    for(const [id,content] of [['cal','.pgplanw'],['res','.pgres'],['next','.pgnext']]){
      const tab=control.locator(`[data-pgtab="${id}"]`);
      await tab.press('Enter');
      await expect(tab).toBeFocused();
      await expect(tab).toHaveAttribute('aria-selected','true');
      await expect(body.locator(content).first()).toBeVisible();
      expect(await measure()).toEqual(start);
    }
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
