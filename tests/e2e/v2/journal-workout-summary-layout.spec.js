import {test,expect,withToken} from '../fixtures.js';

const record={id:'qa-ux07-summary-layout',title:'QA Workout summary layout',date:'2026-12-03',gym:'A',dur:52,hr:125,
  items:['Присед в Смите','Жим ногами','Ягодичный мост','Болгарские выпады','Гравитрон','Тяга верхнего блока'].map((ex,i)=>({
    ex,w:42-i,s:2,r:8,n:i===0?'QA long but readable text in the exercise card. A note is not part of the comparison.':'',
  }))};
const activity={id:'qa-ux07-summary-run',name:'QA Running unaffected',type:'run',sport:'run',date:'2026-12-02',sec:1200,min:20,
  blocks:[{kind:'intervals',items:[{m:4000,s:1200}]}]};
const detail=p=>p.locator('#workoutDetailBody');
const row=(p,id)=>p.locator('#wk [data-card="'+id+'"]');

const bounds=body=>body.evaluate(b=>{
  const get=selector=>{const e=b.querySelector(selector),r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
  return {summary:get('.journal-training-summary'),exercises:get('.journal-training-exercises'),actions:get('.journal-training > .acts'),
    body:b.clientWidth,overflow:b.scrollWidth-b.clientWidth};
});

for(const [theme,lang] of [['light','ru'],['dark','de']]){
  test('UX-07 · сводка справа в широкой карточке, под шапкой в узкой '+lang,async({page,repo,errors},testInfo)=>{
    Object.assign(repo.data,{workouts:[record],profile:{acts:[activity],sports:[{id:'strength'},{id:'run'}]}});
    await page.setViewportSize({width:1280,height:800});
    await withToken(page);
    await page.addInitScript(({theme,lang})=>{
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_disc','1');
    },{theme,lang});
    await page.goto('/app/#journal');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    await row(page,record.id).press('Enter');
    await expect(detail(page).locator('.journal-training-exercise')).toHaveCount(6);
    for(const width of [1280,1920,768,320]){
      await page.setViewportSize({width,height:width===320?568:800});
      await expect(detail(page).locator('.journal-training')).toBeVisible();
      const {body,summary,exercises,actions,overflow}=await bounds(detail(page));
      expect(overflow).toBeLessThanOrEqual(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      if(width>=1280){
        expect(body).toBeGreaterThanOrEqual(576);
        expect(Math.abs(summary.y-exercises.y)).toBeLessThanOrEqual(1);
        expect(summary.x-exercises.x-exercises.w).toBeCloseTo(16,0);
        expect(exercises.w).toBeGreaterThanOrEqual(279.5);
        expect(summary.w).toBeGreaterThanOrEqual(279.5);
        expect(actions.x).toBeCloseTo(summary.x,0);
        expect(actions.y).toBeLessThan(exercises.y+exercises.h);
      }else{
        expect(summary.x).toBeCloseTo(exercises.x,0);
        expect(exercises.y).toBeGreaterThan(summary.y);
      }
      if(width===1280||width===320){
        await page.screenshot({path:testInfo.outputPath('workout-summary-'+width+'.png')});
      }
    }
    await page.setViewportSize({width:1280,height:800});
    // CSS viewport metrics can settle before the shell moves the shared menu
    // out of the phone header and closes it for the desktop breakpoint.
    const desktopActions=page.locator('#workoutDetailActions');
    const menu=desktopActions.locator('#routeMore'), options=desktopActions.locator('#routeMenu');
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute('aria-expanded','false');
    await menu.press('Enter');
    await expect(options).toBeVisible();
    await expect(menu).toHaveAttribute('aria-expanded','true');
    const edit=options.locator('[role=menuitem][data-ed="'+record.id+'"]');
    await expect(edit).toBeVisible();
    await expect(edit).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#ov.on')).toHaveAttribute('data-mode','edit');
    await expect(page.locator('#fd')).toHaveValue(record.date);
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await page.goBack();
    await expect(row(page,record.id)).toBeFocused();
    await row(page,'activity:'+activity.id).press('Enter');
    await expect(detail(page).locator('.journal-training')).toHaveCount(0);
    await expect(detail(page).locator('.journal-facts')).toContainText('20:00');
    expect(await detail(page).evaluate(e=>getComputedStyle(e).containerType)).toBe('normal');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
