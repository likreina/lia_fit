import {test,expect,withToken} from '../fixtures.js';

const bridge='Ягодичный мост', machine='Ягодичный мост (тренажёр)', smith='Ягодичный мост в Смите';
const copy={
  ru:['Техника','Мышцы','В журнале','Ещё нет в дневнике'],
  de:['Technik','Muskeln','Im Tagebuch','Noch nicht im Tagebuch'],
  en:['Technique','Muscles','In the diary','Not in the diary yet'],
};
async function boot(page,repo,width,height,lang,theme){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  const rec=(ex,w,r,vid='bb',extra={})=>({ex,s:1,r,w,fid:'hip_thrust',vid,wt:'total',...extra});
  repo.data.workouts=[
    {id:'qa-ux19-bar-dec03',date:'2026-12-03',gym:'A',items:[rec(bridge,45,11)]},
    {id:'qa-ux19-bar-dec12',date:'2026-12-12',gym:'A',items:[rec(bridge,55,11),rec(bridge,50,10),rec(bridge,200,1,'bb',{wu:true})]},
    {id:'qa-ux19-lever-other',date:'2026-12-10',gym:'C',items:[rec(machine,95,8,'lever')]},
    {id:'qa-ux19-lever-last',date:'2026-12-14',gym:'B',items:[rec(machine,80,11,'lever')]},
  ];
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-ux19-tabs');localStorage.setItem('t:lia_onb','later');localStorage.setItem('t:lia_disc','1');
  },{lang,theme});
  await page.goto('/app/#library');
  await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
}
const libraryOpen=(page)=>page.locator(`#llist [data-library-open="${bridge}"]`);
const cardRoute=(page)=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('exercise');
for(const [width,height,lang,theme] of [[320,568,'ru','light'],[768,1024,'de','dark'],[1280,800,'en','dark']]){
  test(`UX19 actual technique, muscle map and same-variant diary tabs · ${width} ${lang}`,async({page,repo,errors},info)=>{
    await boot(page,repo,width,height,lang,theme);
    const original=JSON.stringify(repo.data.workouts);
    await page.locator('#lq').fill('мост');const opener=libraryOpen(page);await opener.click();
    const card=page.locator('#tqv'), [t,m,d,empty]=copy[lang], bar=card.getByRole('tablist');
    await expect(bar.getByRole('tab')).toHaveCount(3);
    const tabs=[t,m,d].map(name=>bar.getByRole('tab',{name,exact:true}));
    await expect(tabs[0]).toHaveAttribute('aria-selected','true');
    await expect(card.getByRole('tabpanel',{name:t,exact:true})).toBeVisible();
    await expect(card.locator('#tqill')).toBeVisible();
    expect((await tabs[0].boundingBox()).height).toBeGreaterThanOrEqual(44);
    const record=await page.evaluate(()=>history.length);
    await tabs[0].focus();await page.keyboard.press('ArrowRight');await expect(tabs[1]).toBeFocused();
    await expect(tabs[1]).toHaveAttribute('aria-selected','true');
    const muscles=card.getByRole('tabpanel',{name:m,exact:true});
    await expect(muscles.locator('#tqbody .bm.hot').first()).toBeVisible();
    await expect(muscles.locator('progress[value="70"]')).toBeVisible();
    await expect(card.locator('#tqill')).toBeHidden();
    if(process.env.DOT_UX19_EVIDENCE){
      await muscles.locator('.ux19-detail-muscle-copy').scrollIntoViewIfNeeded();
      await page.screenshot({path:info.outputPath(`muscles-${width}-${lang}.png`)});
      await tabs[1].focus();
    }
    await page.keyboard.press('End');await expect(tabs[2]).toBeFocused();
    const diary=card.getByRole('tabpanel',{name:d,exact:true});
    await expect(diary.locator('.ux19-diary-value[data-stat="estimate"]')).toHaveText(/66[,.]7/);
    await expect(diary.locator('a.ux19-diary-workout')).toHaveCount(2);
    await expect(diary.locator('a.ux19-diary-workout').first()).toHaveAttribute('href','#journal?workout=qa-ux19-bar-dec12');
    await expect(diary).not.toContainText('80 kg');
    await expect(diary).not.toContainText('80 кг');
    if(process.env.DOT_UX19_EVIDENCE){
      await diary.locator('.ux19-diary-metrics').scrollIntoViewIfNeeded();
      await page.screenshot({path:info.outputPath(`diary-${width}-${lang}.png`)});
    }
    await card.locator(`[data-library-variant="${machine}"]`).click();
    await expect.poll(()=>cardRoute(page)).toBe(machine);
    await expect(tabs[2]).toHaveAttribute('aria-selected','true');
    await expect(diary.locator('.ux19-diary-value[data-stat="estimate"]')).toHaveText('—');
    await expect(diary.locator('a.ux19-diary-workout')).toHaveCount(2);
    await expect(diary.locator('a.ux19-diary-workout').first()).toHaveAttribute('href','#journal?workout=qa-ux19-lever-last');
    await expect(diary).not.toContainText(/55 (?:кг|kg)/);
    await card.locator(`[data-library-variant="${smith}"]`).click();
    await expect(diary.getByText(empty,{exact:true})).toBeVisible();
    await expect(diary.locator('a.ux19-diary-workout')).toHaveCount(0);
    expect(await page.evaluate(()=>history.length)).toBe(record);
    await tabs[2].focus();await page.keyboard.press('Home');await expect(tabs[0]).toBeFocused();
    await page.keyboard.press('Escape');await expect(card).toBeHidden();await expect(opener).toBeFocused();
    expect(JSON.stringify(repo.data.workouts)).toBe(original);expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}

for(const width of [320,1280]){
  test(`UX19 diary link opens the exact saved workout · ${width}`,async({page,repo,errors})=>{
    await boot(page,repo,width,width===320?568:800,'ru','light');
    await page.locator('#lq').fill('мост');await libraryOpen(page).click();
    const card=page.locator('#tqv');
    const exercise=width===1280?machine:bridge;
    const workout=width===1280?'qa-ux19-lever-last':'qa-ux19-bar-dec12';
    if(exercise===machine)await card.locator(`[data-library-variant="${machine}"]`).click();
    await expect.poll(()=>cardRoute(page)).toBe(exercise);
    const tab=card.getByRole('tab',{name:'В журнале',exact:true});
    await tab.click();
    const item=card.locator('a.ux19-diary-workout').first();
    const route=`#journal?workout=${workout}`;
    await expect(item).toHaveAttribute('href',route);
    await item.click();
    await expect.poll(()=>new URL(page.url()).hash).toBe(route);
    await expect(page.locator('#workoutCard')).toBeVisible();
    await expect(page.locator('#workoutDetailBody')).toContainText(width===1280?/80/:/55/);
    await expect(card).toBeHidden();
    for(const visit of ['back','forward','back']){
      if(visit==='forward'){
        await page.goForward();
        await expect.poll(()=>new URL(page.url()).hash).toBe(route);
        await expect(page.locator('#workoutCard')).toBeVisible();
        await expect(card).toBeHidden();
      }else{
        await page.goBack();
        await expect.poll(()=>cardRoute(page)).toBe(exercise);
        await expect(card).toBeVisible();
        await expect(tab).toHaveAttribute('aria-selected','true');
        await expect(item).toBeFocused();
      }
    }
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}


test('UX19 progress link uses the existing graph route and returns to the exact link',async({page,repo,errors})=>{
  await boot(page,repo,1280,800,'ru','light');
  await page.locator('#lq').fill('мост');await libraryOpen(page).click();
  const card=page.locator('#tqv');
  await card.getByRole('tab',{name:'В журнале',exact:true}).click();
  const link=card.locator('a.ux19-diary-progress');
  await expect(link).toHaveAttribute('href','#growth?exercise=hip_thrust');
  await link.click();
  await expect(page).toHaveURL(/#growth\?exercise=hip_thrust$/);
  await expect(page.locator('#detail')).toBeVisible();
  await expect(page.locator('#detail h2')).toContainText('Ягодичный мост');
  await expect(card).toBeHidden();
  await page.goBack();await expect(link).toBeFocused();
  await expect(card.getByRole('tab',{name:'В журнале',exact:true})).toHaveAttribute('aria-selected','true');
  await page.keyboard.press('Escape');await expect(card).toBeHidden();await expect(libraryOpen(page)).toBeFocused();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
