import {test,expect} from '../fixtures.js';

const t0=new Date('2026-12-14T09:00:00Z');
const day='2026-12-14', workoutName='QA Keyboard';
const workoutRow=(page,k)=>page.locator(`#lv_list .lvx:visible tr[data-live-row="${k}"]`);
const panel=page=>page.locator('#lv.on');
const rest=page=>page.locator('#lv_rest');
const resting=page=>page.locator('#lv_rv');
const draft=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur);
const nav=page=>page.locator('#lv_exercises');
async function start(page,repo,{width=390,height=844,lang='ru',theme='light',motion='reduce',clock='fixed',marked=false,hold=false}={}){
  await page.setViewportSize({width,height});
  await page.emulateMedia({reducedMotion:motion});
  await page.clock.setFixedTime(t0);
  if(clock==='stale-test')await page.addInitScript(()=>{
    const set=window.setInterval.bind(window);
    window.setInterval=(callback,ms,...args)=>set((...values)=>{
      if(!(window.qaDelayRefresh&&ms===1000))callback(...values);
    },ms,...args);
  });
  repo.data.workouts=[];
  await page.addInitScript(({lang,theme,ts,day,title,marked,hold})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);
    const current={v:2,title,t0:ts-120_000,day,acc:0,gym:'A',restEnd:0,restFor:0,
      list:[{ex:'Жим штанги лёжа',wt:'total',fid:'bench_press',vid:'bb',sets:[{w:42.5,r:8,k:'n',done:marked},{w:44,r:9,k:'n',done:false}]},
        {ex:'Ягодичный мост',wt:'total',fid:'glute_bridge',vid:'bb',sets:[{w:32,r:9,k:'n',done:false}]}]};
    if(hold)current.list[0]={ex:'Планка',wt:'total',sets:[{w:'',r:'',k:'n',done:false},{w:'',r:'',k:'n',done:false}]};
    for(const prefix of ['','t:']){
      localStorage.setItem(prefix+'lia_live',JSON.stringify({ts,cur:current,drafts:[]}));
      localStorage.setItem(prefix+'lia_tok','synthetic-ux04');localStorage.setItem(prefix+'lia_disc','1');localStorage.setItem(prefix+'lia_onb','later');
    }
  },{lang,theme,ts:t0.getTime(),day,title:workoutName,marked,hold});
  // Эти проверки — про вид «Один подход»; по умолчанию теперь открыта таблица.
  await page.addInitScript(()=>{for(const k of ['lia_live_view','t:lia_live_view'])if(!localStorage.getItem(k))localStorage.setItem(k,'focus')});
  await page.goto('/app/#progress');
  await expect(page.locator('#splash')).toBeHidden();
  await page.locator('#ovtoday [data-qa=live]').click();
  await expect(panel(page)).toBeVisible();
  await expect.poll(()=>panel(page).locator('.ux04').evaluate(e=>getComputedStyle(e).display)).toBe('grid');
}
async function startRest(page,seconds=90){
  await page.locator('#lv_rbtn').press('Enter');
  await page.locator(`#lv_rsel [data-rs="${seconds}"]`).press('Enter');
  await expect(page.locator('#lv_rpause')).toBeFocused();
  await expect(rest(page)).toBeVisible();
}

test('UX04 keyboard · dialog accessible name and visible name in settings action',async({page,repo,errors})=>{
  await start(page,repo,{width:320,height:568,lang:'de',theme:'dark'});
  await expect(page.getByRole('dialog',{name:workoutName,exact:true})).toBeVisible();
  await expect(panel(page).locator('.lvx:visible [data-var]')).toHaveText('Mit Langhantel');
  const title=page.locator('#lv_title');
  await expect(title).toHaveAccessibleName(/^QA Keyboard/);
  await title.press('Enter');
  await expect(title).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#lv_details [data-gym][aria-pressed=true]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(title).toBeFocused();
  await expect(page.locator('#lv_details')).toBeHidden();
  expect(repo.puts).toHaveLength(0);
});

test('UX04 keyboard · Escape closes local disclosures before minimizing',async({page,repo,errors})=>{
  await start(page,repo,{width:390,height:844});
  const exercise=panel(page).locator('.lvx:visible');
  const variant=exercise.locator('[data-var]'), variantPanel=exercise.locator('.lvvar');
  await variant.press('Enter');
  await expect(variantPanel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeVisible();await expect(variantPanel).toBeHidden();await expect(variant).toBeFocused();
  const more=exercise.locator('[data-more]');
  await more.press('Enter');
  const step=exercise.locator('[data-stp]');
  await step.press('Enter');
  const custom=exercise.locator('[data-stother]');
  await custom.press('Enter');
  const input=exercise.locator('.lvstf input');
  await expect(input).toBeFocused();await input.fill('4,75');
  await page.keyboard.press('Escape');
  await expect(custom).toBeFocused();await expect(exercise.locator('.lvstf')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(step).toBeFocused();await expect(exercise.locator('.lvsteps')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();await expect(exercise.locator('.lvmenu')).toBeHidden();
  await expect(panel(page)).toBeVisible();
  const search=nav(page).locator('[data-live-search]');
  // на телефоне список упражнений открывается по «Упражнение N из M»
  const position=exercise.locator('[data-live-list]');
  await position.press('Enter');
  await search.press('Enter');await expect(page.locator('#lv_q')).toBeFocused();
  await page.keyboard.press('Escape');await expect(position).toBeFocused();
  await expect(page.locator('#lv_entry')).toBeHidden();
  expect(repo.puts).toHaveLength(0);
});

test('UX04 keyboard · correction remains operable while rest is paused',async({page,repo,errors})=>{
  await start(page,repo,{width:320,height:568,marked:true});
  await startRest(page);
  await page.locator('#lv_rpause').press('Enter');await expect(resting(page)).toHaveText('01:30');
  await panel(page).locator('.lvx:visible [data-live-select-set="0"]').press('Enter');
  const input=workoutRow(page,0).locator('[data-f=r]');
  await input.fill('11');
  const save=page.locator('#lv_set_action'),cancel=page.locator('#lv_cancel_correction');
  await expect(save).toBeVisible();await expect(cancel).toBeVisible();
  await save.press('Enter');
  expect((await draft(page)).list[0].sets[0]).toMatchObject({r:11,done:true});
  await expect(resting(page)).toHaveText('01:30');await expect(page.locator('#lv_rpause')).toHaveText('Продолжить');
  await page.locator('#lv_min').press('Enter');await expect(panel(page)).toHaveCount(0);
  await page.locator('#ovtoday [data-qa=live]').press('Enter');
  await expect(resting(page)).toHaveText('01:30');
  expect((await draft(page)).list[0].sets[0].r).toBe(11);
  expect(repo.puts).toHaveLength(0);
});

test('UX04 keyboard · expired timer cannot be revived by stale pause keypress',async({page,repo,errors})=>{
  await start(page,repo,{clock:'stale-test'});
  await startRest(page,60);
  const target=page.locator('#lv_rpause'), exact=await draft(page);
  // Delay the regular repaint, not the clock or the user's input.
  await page.evaluate(()=>{window.qaDelayRefresh=true;});
  await page.clock.setFixedTime(exact.restEnd+50);
  await target.press('Enter');
  await expect(rest(page)).toBeHidden();
  await expect(page.locator('#lv_rbtn')).toBeFocused();
  await expect(page.locator('#lv_say')).toContainText('Отдых закончился');
  expect(await draft(page)).toMatchObject({restEnd:0,restPause:0});
  expect(repo.puts).toHaveLength(0);
});

test('UX04 keyboard · refusal to remember rest is announced, clock and retry survive',async({page,repo,errors})=>{
  await start(page,repo);
  await startRest(page);
  await page.locator('#lv_rest [data-rd="15"]').press('Enter');
  await expect(resting(page)).toHaveText('01:45');
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&key==='lia_rests'&&window.qaFailRest)throw new DOMException('quota','QuotaExceededError');
      return set.call(this,key,value);
    };
    window.qaFailRest=true;
  });
  const remember=page.locator('#lv_rremember');
  await remember.press('Enter');
  await expect(page.locator('#lv_feedback')).toContainText('Не удалось сохранить');
  await expect(remember).toBeFocused();
  await expect(resting(page)).toHaveText('01:45');
  expect(await page.evaluate(()=>localStorage.getItem('lia_rests'))).toBeNull();
  await page.evaluate(()=>{window.qaFailRest=false;});
  await remember.press('Enter');
  await expect(page.locator('#lv_feedback')).toContainText('сохранено на устройстве');
  await expect(page.locator('#lv_rpause')).toBeFocused();
  expect(Object.values(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_rests'))))).toEqual([105]);
  await expect.poll(()=>Object.values(repo.data.profile.trainingPreferences?.restByVariant||{})).toEqual([105]);
  expect(repo.data.workouts).toEqual([]);
});

for(const [motion,width,height,lang,theme] of [
  ['reduce',320,568,'ru','dark'], ['no-preference',390,844,'en','light'],
  ['reduce',768,1024,'de','light'], ['no-preference',1280,800,'ru','dark']
]){
  test(`UX04 keyboard modal · ${motion} ${width} ${lang} ${theme}`,async({page,repo,errors})=>{
    await start(page,repo,{motion,width,height,lang,theme,marked:true});
    const op=page.locator('#lv_done'), message=page.locator('#lvend'), heading=page.locator('#lve_h'), back=message.locator('[data-lve=back]'), close=message.locator('[data-close]');
    const before=await draft(page);
    await op.press('Enter');await expect(message).toBeVisible();await expect(heading).toBeFocused();
    await expect.poll(()=>message.locator('.dlg').evaluate((el,{width,height})=>{
      const r=el.getBoundingClientRect(), mobile=width<600;
      const wide=mobile?width:440;
      return r.width===wide&&Math.abs((r.x+r.width/2)-document.body.clientWidth/2)<=1&&
        Math.abs((mobile?r.bottom:r.y+r.height/2)-(mobile?height:height/2))<=1;
    },{width,height})).toBe(true);
    await page.keyboard.press('Enter');
    await expect(message).toBeVisible();expect(repo.puts).toHaveLength(0);
    await back.focus();await page.keyboard.press('Tab');await expect(close).toBeFocused();
    await page.keyboard.press('Shift+Tab');await expect(back).toBeFocused();
    await page.keyboard.press('Escape');await expect(message).toBeHidden();await expect(op).toBeFocused();
    const exit=page.locator('#lv_cancel');
    await page.locator('#lv_title').press('Enter');
    await exit.press('Enter');await expect(heading).toBeFocused();
    await back.press('Enter');await expect(message).toBeHidden();await expect(exit).toBeFocused();
    expect(await draft(page)).toEqual(before);expect(repo.puts).toHaveLength(0);
  });
}

test('TR-07 · shortcuts ignore text inputs and held keys',async({page,repo,errors})=>{
  await start(page,repo,{width:1280,height:900});
  const heading=panel(page).locator('#lv_h');
  const action=page.locator('#lv_set_action');
  const weight=workoutRow(page,0).locator('[data-f=w]');
  await expect(action).toHaveAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');
  await weight.focus();
  await page.keyboard.press('Control+Enter');
  expect((await draft(page)).list.flatMap(row=>row.sets).filter(set=>set.done)).toHaveLength(0);
  await heading.focus();
  await page.keyboard.down('Control');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.keyboard.up('Control');
  await expect.poll(async()=>(await draft(page)).list.flatMap(row=>row.sets).filter(set=>set.done).length).toBe(1);
  if(!await rest(page).isVisible())await startRest(page);
  await heading.focus();
  await page.keyboard.press('Control+Shift+Space');
  await expect(page.locator('#lv_rpause')).toHaveText('Продолжить');
  await page.keyboard.press('Control+Shift+Space');
  await expect(page.locator('#lv_rpause')).toHaveText('Пауза');
  expect(repo.puts).toEqual([]);
  expect(errors).toEqual([]);
});

test('TR-06 · timed sets use mm:ss and the hold clock leaves rest untouched',async({page,repo,errors})=>{
  await start(page,repo,{width:390,height:844,hold:true});
  const row=workoutRow(page,0), time=row.locator('[data-f=r]');
  await expect(page.locator('#lv_hold')).toBeVisible();
  await time.fill('01:60');
  await expect(time).toHaveAttribute('aria-invalid','true');
  await page.locator('#lv_set_action').click();
  expect((await draft(page)).list[0].sets[0].done).toBe(false);
  await time.fill('01:30');
  await expect.poll(async()=>(await draft(page)).list[0].sets[0].r).toBe(90);
  await startRest(page,120);
  const before=(await draft(page)).restEnd;
  await page.locator('#lv_hold_start').click();
  await page.clock.setFixedTime(new Date(t0.getTime()+33_000));
  await page.locator('#lv_hold_stop').click();
  await expect(time).toHaveValue('00:33');
  expect((await draft(page)).restEnd).toBe(before);
  expect((await draft(page)).list[0].sets[0].done).toBe(false);
  await rest(page).locator('[data-rskip]').click();
  await expect(rest(page)).toBeHidden();
  await page.locator('#lv_set_action').click();
  await expect.poll(async()=>(await draft(page)).list[0].sets[0]).toMatchObject({r:33,done:true});
  expect(repo.puts).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe('UX04 touch keyboard',()=>{
  // The keyboard geometry is synthetic even on mobile projects. Set touch
  // on this scenario across engines, independent of the project's name.
  test.use({hasTouch:true});

  test('UX04 keeps the draft open when the mobile keyboard pans the viewport',async({page,repo,errors})=>{
    await page.addInitScript(()=>{
      const vv=window.visualViewport;
      let height=0,top=0;
      Object.defineProperties(vv,{
        height:{get:()=>window.innerHeight-height},
        offsetTop:{get:()=>top},
      });
      window.qaSetKeyboard=(shrink,offset)=>{
        height=shrink;top=offset;
        vv.dispatchEvent(new Event('resize'));vv.dispatchEvent(new Event('scroll'));
      };
    });
    await start(page,repo);
    expect(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches)).toBe(true);
    const weight=workoutRow(page,0).locator('[data-f=w]');
    await weight.focus();
    await page.evaluate(()=>window.qaSetKeyboard(280,230));
    await expect(page.locator('html')).toHaveClass(/kbopen/);
    await expect.poll(()=>panel(page).evaluate(el=>Math.round(el.getBoundingClientRect().top))).toBe(230);
    await weight.fill('33,125');
    await page.evaluate(()=>window.qaSetKeyboard(0,0));
    await expect(page.locator('html')).not.toHaveClass(/kbopen/);
    await expect(panel(page)).toBeVisible();
    await expect(weight).toHaveValue('33,125');
    await weight.press('Escape');
    await expect(panel(page)).toBeVisible();
    await expect.poll(async()=>(await draft(page)).list[0].sets[0].w).toBe(33.125);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
});
