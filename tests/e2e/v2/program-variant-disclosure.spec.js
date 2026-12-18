import {test,expect,withToken} from '../fixtures.js';

const main='Ягодичный мост со штангой', lone='Со штангой';
const date=['2026-12-02','2026-12-09'];
const variants=[
  [320,568,'ru','light','История тренировок','Скрыть историю тренировок','кг','journal'],
  [390,844,'de','dark','Trainingsverlauf','Trainingsverlauf ausblenden','kg','journal'],
  [768,1024,'en','light','Workout history','Hide workout history','kg','growth'],
  [1280,800,'ru','dark','История тренировок','Скрыть историю тренировок','кг','program'],
];

async function ready(page,repo,{width,height,lang,theme,tab}){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  const dayItems=[{ex:main,id:'main'},{ex:lone,id:'lone'}];
  repo.data.profile={mode:'program',programs:[{id:'qa-ux10-history',name:lone,status:'active',weeks:2,start:date[0],
    days:[{name:'QA Day',items:dayItems.map(({ex,id})=>({id,ex,src:ex,plan:[{s:1,r:8,raw:'1×8'}]}))}],
    done:date.map((d,i)=>({date:d,w:i+1,d:0,wid:`history-${i}`}))}]};
  repo.data.workouts=date.map((d,i)=>({id:`history-${i}`,date:d,gym:'QA',
    items:dayItems.filter(({id})=>!i||id==='main').map(({ex,id})=>({ex,pi:id,w:i?50:40,s:1,r:8}))}));
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-ux10');localStorage.setItem('t:lia_disc','1');localStorage.setItem('t:lia_onb','later');
  },{lang,theme});
  await page.goto(`/app/#${tab}`);
  await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  if(tab==='program')await page.locator('[data-pgtab=res]').click();
}

for(const [width,height,lang,theme,show,hide,kg,tab] of variants){
  test(`UX10 native variation disclosure · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await ready(page,repo,{width,height,lang,theme,tab});
    const report=page.locator({journal:'#jres .gprog',growth:'#gprog .gprog',program:'#tab-program .pgres'}[tab]).first();
    const row=report.locator('.pgrx > li').filter({has:page.locator('details')}).first();
    const summary=row.locator('details > summary');
    const firstLast=row.locator('.pgrxfl');
    await expect(report.locator('h3')).toHaveText(lone);
    await expect(firstLast).toContainText(`40 ${kg} × 8`);await expect(firstLast).toContainText(`50 ${kg} × 8`);
    const pseudo=await summary.evaluate(el=>getComputedStyle(el,'::after').content);
    if(pseudo!=='none')console.log(`Archived comparison: observed ::after content ${pseudo}; native summary ${await summary.ariaSnapshot()}`);
    expect(pseudo).toBe('none');
    const name=await row.locator('.pgrxn b').textContent();
    const trigger=summary.getByText(show,{exact:true}), closing=summary.getByText(hide,{exact:true});
    await expect(trigger).toBeVisible();await expect(closing).toBeHidden();
    await expect(summary).toHaveAccessibleName(`${name} ${show}`);
    await expect(summary).toHaveAccessibleDescription(new RegExp(`40 ${kg}.*50 ${kg}`));
    const details=row.locator('.pgvh');
    const ref=await summary.getAttribute('aria-controls');
    await expect(details).toHaveAttribute('id',ref);
    await expect(details).toBeHidden();
    const duplicated=await page.evaluate(()=>{
      const all=[...document.querySelectorAll('[id^="ux10-history-"]')];
      return all.length-new Set(all.map(el=>el.id)).size;
    });
    expect(duplicated).toBe(0);
    if(width===320&&info.project.use.hasTouch)await trigger.tap();
    else if(width===320)await trigger.click();
    else {
      // Native keyboard focus, including Firefox which distinguishes focus() from Tab.
      await summary.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(summary).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await expect(details).toBeVisible();
    await expect(closing).toBeVisible();await expect(trigger).toBeHidden();
    await expect(summary).toHaveAccessibleName(`${name} ${hide}`);
    if(width===320&&info.project.use.hasTouch)await summary.focus(); // physical tap and keyboard focus are separate actions
    await expect(summary).toBeFocused();
    await expect(details).toContainText(`1×8 · 40 ${kg}`);await expect(details).toContainText(`1×8 · 50 ${kg}`);
    if(width!==320){
      const style=await summary.evaluate(el=>({
        match:el.matches(':focus-visible'),outline:getComputedStyle(el).outlineStyle,w:getComputedStyle(el).outlineWidth,
      }));
      expect(style).toEqual({match:true,outline:'solid',w:'2px'});
    }
    if(process.env.DOT_UX10_EVIDENCE)await page.screenshot({path:info.outputPath(`ux10-history-${width}-${lang}-${theme}.png`)});
    await page.keyboard.press('Space');
    await expect(details).toBeHidden();await expect(summary).toBeFocused();await expect(trigger).toBeVisible();
    const single=report.locator('.pgsingle');
    await expect(single.locator('.pgrxn b')).toHaveText(lone);
    await expect(single.locator('.pgrxfl')).not.toContainText('→');
    await expect(single.locator('.pgvh-action')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}
