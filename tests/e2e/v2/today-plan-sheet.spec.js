import {test,expect,withToken} from '../fixtures.js';

const plannedDay='QA Plan: A';
const exercises=[
  ['QA Split squat with a very long alternative name',3,10],
  ['QA Romanian deadlift',3,12],
  ['QA Lunges',4,12],
  ['QA Row',2,8],
];
const plan={id:'qa-today-plan-sheet',name:'QA Plan archive',coach:'Тренер QA <A>',src:'manual',weeks:1,status:'active',
  start:'2026-12-15',days:[{name:plannedDay,items:exercises.map(([ex,s,r],i)=>({ex,...(i===2?{w:12.5}:{}),plan:[{s,r,raw:`${s}×${r}`}]}))}],done:[]};
const flags=page=>page.evaluate(()=>Object.entries(localStorage).filter(([key])=>/lia_(?:pend|cache|live)(?:$|_)/.test(key)).sort());
const root=page=>page.locator('#ovtoday');
const sheet=page=>page.locator('#todayPlanSheet');
const openButton=page=>root(page).locator('.today-plan-open');

async function boot(page,repo,{width,height,lang,theme,program=plan,workouts=[]}){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  repo.data.workouts=workouts;
  repo.data.profile={mode:'program',programs:[structuredClone(program)]};
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-plan-sheet');localStorage.setItem('t:lia_disc','1');localStorage.setItem('t:lia_onb','later');
  },{lang,theme});
  await page.goto('/app/#progress');
  await expect(page.locator('#splash')).toBeHidden();
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(root(page)).toHaveAttribute('data-today-state','planned');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
}

for(const [width,height,lang,theme,prefix,label,close] of [
  [320,568,'ru','light','Посмотреть план','Начать тренировку','Закрыть'],
  [390,844,'de','dark','Plan ansehen','Training starten','Schließen'],
  [768,1024,'en','light','View plan','Start workout','Close'],
  [1280,800,'ru','dark','Посмотреть план','Начать тренировку','Закрыть'],
]){
  test(`UX-03 plan opens without writes · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await boot(page,repo,{width,height,lang,theme});
    const before=await flags(page), stored=JSON.stringify(repo.data), base=await page.evaluate(()=>history.length);
    const opener=openButton(page), popup=sheet(page), heading=popup.getByRole('heading',{name:plannedDay,exact:true});
    const start=popup.getByRole('button',{name:label,exact:true}), cancel=popup.getByRole('button',{name:close,exact:true});
    await expect(opener).toContainText(prefix);
    // Аудит D17: тренер и программа только в подробностях, на карточке — неделя, день и объём.
    await expect(root(page).locator('.today-plan-day')).not.toContainText(plan.coach);
    await expect(root(page).locator('button.primary')).toHaveCount(1);
    await expect(popup).toBeHidden();
    if(width===320&&info.project.use.hasTouch) await opener.tap();
    else if(width===320) await opener.click();
    else await opener.press('Enter');
    await expect(page.getByRole('dialog',{name:plannedDay,exact:true})).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(heading).toHaveCSS('outline-style','none');
    await expect(popup.locator('li .ovpn')).toHaveText(exercises.map(([ex])=>ex));
    await expect(popup.locator('li .ovps')).toHaveText(exercises.map(([,s,r])=>`${s}×${r}`));
    await expect(popup.locator('.today-plan-heading .note')).toContainText(plan.coach);
    if(lang!=='ru'){
      const translatedCoach=lang==='de'?'Trainer:':'Coach:';
      await expect(popup.locator('.today-plan-heading .note')).toContainText(translatedCoach);
      await expect(root(page).locator('.today-plan-day')).toContainText(lang==='de'?'Woche':'Week');
    }
    await expect(popup.locator('.today-plan-assigned')).toHaveText(lang==='en'?'12.5 kg':lang==='de'?'12,5 kg':'12,5 кг');
    await expect(popup.locator('.today-plan-hint')).toHaveCount(0);
    const bounds=await popup.boundingBox();
    const styles=await popup.evaluate(el=>{
      const css=getComputedStyle(el.firstElementChild);
      return {scrollWidth:el.scrollWidth,padX:parseFloat(css.paddingInlineStart),padBottom:parseFloat(css.paddingBottom),
        scrim:getComputedStyle(el,'::backdrop').backgroundColor};
    });
    expect(styles.scrollWidth).toBeLessThanOrEqual(bounds.width);
    expect(styles.padX).toBeGreaterThanOrEqual(16);
    expect(styles.padBottom).toBeGreaterThanOrEqual(16);
    expect(styles.scrim).toBe(theme==='dark'?'rgba(0, 0, 0, 0.72)':'rgba(0, 0, 0, 0.52)');
    if(width>=600){ // на планшете окно тоже по центру, шторка снизу только на телефоне
      expect(bounds.width).toBe(440);
      // На компьютере у страницы зарезервирована полоса прокрутки: окно стоит по центру видимой области.
      expect(bounds.x*2+bounds.width).toBeCloseTo(await page.evaluate(()=>document.body.getBoundingClientRect().right),0);
      expect(bounds.y*2+bounds.height).toBeCloseTo(height,0);
    }else{
      expect(bounds.width).toBe(width);
      expect(bounds.y+bounds.height).toBeCloseTo(height,0);
    }
    // Firefox теряет доли пикселя при вычитании двух координат в boundingBox.
    // Проверяем высоту непосредственно в DOM, не округляя и не меняя минимумы.
    for(const [target,min] of [[popup.locator('li').first(),56],[cancel,44],[start,52]]){
      await expect(target).toBeVisible();
      expect(await target.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(min);
    }
    await page.keyboard.press('Shift+Tab');await expect(start).toBeFocused();
    await page.keyboard.press('Tab');await expect(cancel).toBeFocused();
    if(process.env.DOT_UX03_PLAN_EVIDENCE)
      await page.screenshot({path:info.outputPath(`today-plan-${width}-${lang}-${theme}.png`)});
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.press('Space');
    await expect(popup).toBeVisible();
    if(width===320&&info.project.use.hasTouch) await page.touchscreen.tap(1,1);
    else if(width===320) await page.mouse.click(1,1);
    else await cancel.click();
    await expect(popup).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(opener).toHaveCSS('outline-style','none');
    await expect(page.locator('#lv')).toBeHidden();
    expect(await flags(page)).toEqual(before);
    expect(await page.evaluate(()=>history.length)).toBe(base);
    expect(JSON.stringify(repo.data)).toBe(stored);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}

test('UX-03 plan shows assigned loads separately from past estimates and missing values',async({page,repo,errors})=>{
  const program=structuredClone(plan);
  delete program.days[0].name;
  program.days[0].items=[
    {ex:'QA Pyramid',w:12.5,plan:[{s:2,r:10,raw:'2×10',sets:[{w:12.5,r:10},{w:17.5,r:8}]}]},
    {ex:'Ягодичный мост',plan:[{s:3,r:8,raw:'3×8'}]},
    {ex:'QA Without assigned values',plan:[]},
  ];
  const workouts=[{id:'qa-old-bridge',date:'2026-12-13',gym:'A',items:[{ex:'Ягодичный мост',s:3,r:8,w:40}]}];
  await boot(page,repo,{width:390,height:844,lang:'en',theme:'dark',program,workouts});
  const before=await flags(page);
  await openButton(page).click();
  await expect(sheet(page).getByRole('heading',{name:'Day 1',exact:true})).toBeFocused();
  const rows=sheet(page).locator('li');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator('.ovps')).toHaveText('12.5 kg × 10 · 17.5 kg × 8');
  await expect(rows.nth(0).locator('.today-plan-assigned,.today-plan-hint')).toHaveCount(0);
  await expect(rows.nth(1).locator('.ovps')).toHaveText('3×8');
  await expect(rows.nth(1).locator('.today-plan-hint')).toContainText('40 kg');
  await expect(rows.nth(1).locator('.today-plan-assigned')).toHaveCount(0);
  await expect(rows.nth(2).locator('.ovpn')).toHaveText('QA Without assigned values');
  await expect(rows.nth(2).locator('.today-plan-reference')).toContainText('rep target');
  await page.keyboard.press('Escape');
  await expect(openButton(page)).toBeFocused();
  expect(await flags(page)).toEqual(before);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('UX-03 a long plan scrolls inside the sheet and remains keyboard dismissible at 320',async({page,repo,errors})=>{
  const program=structuredClone(plan);
  program.days[0].items=Array.from({length:18},(_,i)=>({ex:`QA Exercise ${i+1}`,plan:[{s:3,r:10,raw:'3×10'}]}));
  await boot(page,repo,{width:320,height:568,lang:'en',theme:'light',program});
  await openButton(page).click();
  const popup=sheet(page), start=popup.getByRole('button',{name:'Start workout',exact:true});
  await expect(popup.locator('li')).toHaveCount(18);
  await expect(popup.locator('li').last()).not.toBeInViewport();
  await page.keyboard.press('Shift+Tab');
  await expect(start).toBeFocused();await expect(start).toBeInViewport();
  await expect(popup.locator('li').last()).toBeInViewport();
  expect(await popup.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();await expect(openButton(page)).toBeFocused();
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('UX-03 the sheet opens the same real planned session once; reopening resumes it',async({page,repo,errors})=>{
  await boot(page,repo,{width:390,height:844,lang:'ru',theme:'dark'});
  const popup=sheet(page);
  await openButton(page).click();
  const historyBefore=await page.evaluate(()=>history.length);
  await popup.getByRole('button',{name:'Начать тренировку',exact:true}).click();
  await expect(popup).toBeHidden();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_exercises')).toContainText(exercises[0][0]);
  await expect(page.locator('#lv_exercises')).toContainText(exercises[3][0]);
  const draft=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')));
  const first=await draft();
  expect(first.cur.prog).toEqual({id:plan.id,w:1,d:0});
  expect(first.cur.list.map(item=>item.ex)).toEqual(exercises.map(([ex])=>ex));
  expect(first.drafts).toHaveLength(0);
  expect(await page.evaluate(()=>history.length)).toBe(historyBefore+1);
  await page.locator('#lv_min').click();
  await expect(page.locator('#lv')).toBeHidden();
  await expect(root(page)).toHaveAttribute('data-today-state','live');
  await expect(openButton(page)).toHaveCount(0);
  await root(page).locator('[data-qa=live]').click();
  await expect(page.locator('#lv')).toBeVisible();
  const second=await draft();
  expect(second.cur.t0).toBe(first.cur.t0);
  expect(second.cur.prog).toEqual(first.cur.prog);
  expect(second.drafts).toHaveLength(0);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('UX-03 dismisses a stale preview when leaving Today, without starting anything',async({page,repo,errors})=>{
  await boot(page,repo,{width:1280,height:800,lang:'en',theme:'light'});
  const before=await flags(page);
  await openButton(page).click();
  await expect(sheet(page)).toBeVisible();
  // A route can change externally while a native modal has the focus.
  await page.evaluate(()=>{location.hash='program'});
  await expect(page).toHaveURL(/#program$/);
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator('#lv')).toBeHidden();
  expect(await flags(page)).toEqual(before);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('план, «Далее» и активный подход показывают вес на текущие повторы, а не вес прошлого раза',async({page,repo,errors})=>{
  const smith='Присед в Смите глубокий', pull='Верхний блок, обратный хват', leg='Жим одной ногой, тренажёр 45° с блинами';
  const i=(ex,mc,w,r,wt)=>({ex,mc,w,r,s:3,...(wt?{wt}:{}),sets:Array.from({length:3},()=>({w,r}))});
  const program={...plan,days:[{name:plannedDay,items:[
    {ex:smith,mc:'qa-sm',plan:[{s:3,r:12,raw:'3×12'}]},
    {ex:pull,mc:'qa-pull',plan:[{s:3,r:20,raw:'3×20'}]},
    {ex:leg,mc:'qa-leg',plan:[{s:3,r:12,raw:'3×12'}]},
  ]}]};
  const workouts=[
    {id:'qa-s-older',date:'2026-12-09',gym:'A',items:[i(smith,'qa-sm',12.5,12),{...i(pull,'qa-pull',35,15),s:4,sets:Array.from({length:4},()=>({w:35,r:15}))}]},
    {id:'qa-load-new',date:'2026-12-13',gym:'A',items:[i(smith,'qa-sm',15,10),i(pull,'qa-pull',47,5),i(leg,'qa-leg',12.5,15,'leg')]},
  ];
  await page.addInitScript(([leg,pull])=>localStorage.setItem('lia_steps',JSON.stringify({[leg+'|qa-leg']:2.5,[pull+'|qa-pull']:2.5})),[leg,pull]);
  await boot(page,repo,{width:390,height:844,lang:'ru',theme:'dark',program,workouts});
  await openButton(page).click();
  const rows=sheet(page).locator('li');
  await expect(rows.nth(0).locator('.today-plan-hint')).toHaveText('Совет: 12,5 кг');
  await expect(rows.nth(1).locator('.today-plan-hint')).toHaveText('Совет (оценка): 27,5 кг');
  await expect(rows.nth(1)).not.toContainText('47 кг');
  await expect(rows.nth(2).locator('.today-plan-hint')).toHaveText('Совет: 15 кг на ногу');
  await expect(sheet(page)).not.toContainText('Прошлый раз');
  expect(repo.puts).toHaveLength(0);
  await sheet(page).getByRole('button',{name:'Начать тренировку',exact:true}).click();
  await expect(page.locator('#lv_list .lvx:visible .lv-ref-rec > span:not(.lv-ref-apply)')).toHaveText('Совет: 12,5 кг');
  const next=page.locator('#lv_next');
  await expect(next.locator('[data-next-plan]')).toHaveText('3 × 20');
  await expect(next.locator('[data-next-weight]')).toHaveText('Совет (оценка): 27,5 кг');
  await expect(next).not.toContainText(/Прошлый раз|47×5/);
  await next.getByRole('button').click();
  await expect(next.locator('[data-next-weight]')).toHaveText('Совет: 15 кг на ногу');
  await expect(page.locator('#lv_list .lvx:visible .lv-ref-rec > span:not(.lv-ref-apply)')).toHaveText('Совет (оценка): 27,5 кг');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
