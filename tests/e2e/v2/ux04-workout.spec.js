import {test,expect,startJournalWorkout} from '../fixtures.js';
import {chooseWorkoutExercise,showWorkoutTable} from './ux04-test-tools.js';

const day='2026-12-14';
const stamp=new Date(day+'T12:00:00+03:00');
const A='Жим штанги лёжа', B='Ягодичный мост';
const set=(w='',r='',done=false,k='n')=>({w,r,done,k});
const exercise=(ex,sets,meta={})=>({ex,sets,wt:'total',...meta});
const basic=()=>[
  exercise(A,[set(42.5,8),set(42.5,8),set(45,8)]),
  exercise(B,[set(50.5,10)],{mc:'QA-M2',plan:{r:10,s:1,w:50.5,raw:'1×10'}})
];
const row=(page,k)=>page.locator(`#lv_list .lvx:visible tr[data-live-row="${k}"]`);
const opened=page=>page.locator('#lv.on');
async function setup(page,repo,{width=390,height=844,lang='ru',theme='light',list=basic(),auto=false,history=false,old=false,route='progress'}={}){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(stamp);
  repo.data.workouts=history?[{id:'previous-test',date:'2026-12-12',gym:'A',items:[{ex:A,s:1,r:8,w:40}]}]:[];
  const current={v:2,t0:stamp.getTime()-62_000,acc:0,day,gym:'A',title:'QA Live',list,restEnd:0,restFor:0};
  await page.addInitScript(({lang,theme,current,auto,old})=>{
    localStorage.setItem('lia_lang',lang);
    localStorage.setItem('lia_theme',theme);
    for(const pre of ['','t:']){
      localStorage.setItem(pre+'lia_tok','mock-ux04');
      localStorage.setItem(pre+'lia_onb','later');
      localStorage.setItem(pre+'lia_disc','1');
      if(!sessionStorage.getItem('ux04-fixture-seeded')){
        localStorage.setItem(pre+'lia_restauto',auto?'1':'0');
        localStorage.setItem(pre+'lia_live',JSON.stringify(old?current:{ts:current.t0,cur:current,drafts:[]}));
      }
    }
    sessionStorage.setItem('ux04-fixture-seeded','1');
  },{lang,theme,current,auto,old});
  // Эти проверки — про вид «Один подход»; по умолчанию теперь открыта таблица.
  await page.addInitScript(()=>{for(const k of ['lia_live_view','t:lia_live_view'])if(!localStorage.getItem(k))localStorage.setItem(k,'focus')});
  await page.goto('/app/#'+route);
  await expect(page.locator('#splash')).toBeHidden();
  const open=page.locator(route==='journal'?'#lvmini':'#ovtoday [data-qa=live]');
  await expect(open).toBeVisible();
  const routeBefore=await page.evaluate(()=>({step:history.state?.shellStep||0,path:location.hash}));
  await open.click();
  await expect(opened(page)).toBeVisible();
  await expect.poll(()=>page.locator('#lv .ux04').evaluate(el=>getComputedStyle(el).display)).toBe('grid');
  return routeBefore;
}
const draft=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur);
async function onScreen(locator){
  expect(await locator.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return r.width>=44&&r.height>=44&&r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&el.contains(p);
  })).toBe(true);
}

for(const [width,height,lang,theme] of [[320,568,'ru','light'],[390,844,'de','dark'],[768,1024,'en','light'],[1280,800,'ru','dark']]){
  test(`UX04 visible focus/card/actions · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await setup(page,repo,{width,height,lang,theme});
    await onScreen(page.locator('#lv_min'));
    await onScreen(page.locator('#lv_done'));
    await onScreen(page.locator('#lv_set_action'));
    await onScreen(row(page,0).locator('[data-wd="1"]'));
    const rep=row(page,0).locator('[data-rep-step="1"]'), weights=row(page,0).locator('[data-wd="1"]');
    await onScreen(rep);
    const repBox=await rep.boundingBox(), weightBox=await weights.boundingBox();
    expect(weightBox.height).toBe(height<=640?50:62);
    expect(repBox.y).toBeGreaterThanOrEqual(weightBox.y+weightBox.height);
    await expect(page.locator('#lv_set_action')).not.toHaveText('');
    expect(await page.locator('#lv .lv-content').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    if(width===1280){
      // компьютер по макету: список слева, карточка справа, «Готово» рядом с отдыхом
      const rects=await page.locator('#lv .ux04').evaluate(el=>{
        const get=sel=>el.querySelector(sel).getBoundingClientRect();
        const list=get('.lv-exercise-strip'), card=get('.lvx:not([hidden])'), foot=get('.lvfoot');
        return [list.right<=card.left,foot.left>list.right,Math.abs(foot.right-card.right)<=1,foot.top>=card.bottom];
      });
      expect(rects).toEqual([true,true,true,true]);
    }
    await page.screenshot({path:info.outputPath(`UX04-${width}-${lang}-${theme}.png`)});
    expect(repo.puts).toHaveLength(0);
  });
}

test('TR-02: тип выполненного подхода меняется в правке этого подхода, отмена его не меняет',async({page,repo,errors})=>{
  await setup(page,repo,{list:[exercise(A,[set(40,8,true,'d'),set(40,8)])]});
  const kind=k=>page.locator(`#lv_list .lvx:visible [data-set-kind="${k}"][data-k="0"]`);
  const menu=()=>page.locator('#lv_list .lvx:visible [data-more]').click();
  await page.locator('[data-live-select-set="0"]:visible').click();
  await menu();
  await expect(kind('d')).toHaveAttribute('aria-pressed','true');
  await kind('n').click();
  expect((await draft(page)).list[0].sets[0].k).toBe('d');
  await page.locator('#lv_cancel_correction').click();
  expect((await draft(page)).list[0].sets[0]).toMatchObject({w:40,r:8,done:true,k:'d'});
  await page.locator('[data-live-select-set="0"]:visible').click();
  await menu();
  await kind('n').click();
  await expect(kind('n')).toHaveAttribute('aria-pressed','true');
  await page.locator('#lv_set_action').click();
  expect((await draft(page)).list[0].sets[0]).toMatchObject({w:40,r:8,done:true,k:'n'});
  expect((await draft(page)).list[0].sets[1]).toMatchObject({done:false,k:'n'});
});
test('UX04 exact history placeholders, Enter, correction rollback and confirmed correction, switch/reload',async({page,repo,errors})=>{
  await setup(page,repo,{list:[exercise(A,[set(),set()]),exercise(B,[set(50,10)])],history:true});
  const w=row(page,0).locator('[data-f=w]'),r=row(page,0).locator('[data-f=r]');
  await expect(w).toHaveValue('');await expect(w).toHaveAttribute('placeholder','40');
  await expect(r).toHaveValue('');await expect(r).toHaveAttribute('placeholder','8');
  await w.focus();await page.keyboard.press('Enter');await expect(r).toBeFocused();
  await page.keyboard.press('Enter');expect((await draft(page)).list[0].sets[0].done).toBe(false);
  await page.locator('#lv_set_action').click();
  expect((await draft(page)).list[0].sets[0]).toMatchObject({w:40,r:8,done:true});
  await page.locator('[data-live-select-set="0"]:visible').click();
  await row(page,0).locator('[data-f=r]').fill('10');
  expect((await draft(page)).list[0].sets[0].r).toBe(8);
  await page.locator('#lv_cancel_correction').click();
  expect((await draft(page)).list[0].sets[0].r).toBe(8);
  await page.locator('[data-live-select-set="0"]:visible').click();
  await row(page,0).locator('[data-f=r]').fill('11');
  await page.locator('#lv_set_action').click();
  expect((await draft(page)).list[0].sets[0]).toMatchObject({w:40,r:11,done:true});
  await expect(page.locator('#lv_rest')).toBeHidden();
  await chooseWorkoutExercise(page,1);
  await row(page,0).locator('[data-f=w]').fill('53,5');
  await showWorkoutTable(page);
  await expect(row(page,0).locator('[data-f=w]')).toHaveValue('53,5');
  const before=await draft(page);
  await page.locator('#lv_min').click();await expect(opened(page)).toHaveCount(0);
  await page.reload();await expect(page.locator('#splash')).toBeHidden();
  await page.locator('#ovtoday [data-qa=live]').click();
  await expect(page.locator('#lv_list .lvx:visible .lv-set-card')).toHaveAttribute('data-view','table');
  await chooseWorkoutExercise(page,1);
  await expect(row(page,0).locator('[data-f=w]')).toHaveValue('53,5');
  expect(await draft(page)).toEqual(before);expect(repo.puts).toHaveLength(0);
});

test('UX04 rest only starts for working sets; pause/minimize/reopen and remember remains tied to original equipment',async({page,repo,errors})=>{
  const list=[exercise(A,[set(40,8,false,'w'),set(40,8,false,'d'),set(42,8)],{mc:'A-1'}),exercise(A,[set(40,8)],{mc:'A-2'})];
  await setup(page,repo,{list,auto:true,old:true});
  await page.locator('#lv_set_action').click();await expect(page.locator('#lv_rest')).toBeHidden();
  await page.locator('#lv_set_action').click();await expect(page.locator('#lv_rest')).toBeHidden();
  await page.locator('#lv_set_action').click();await expect(page.locator('#lv_rv')).toHaveText('01:30');
  await page.locator('#lv_rest [data-rd="15"]').click();await expect(page.locator('#lv_rv')).toHaveText('01:45');
  await page.locator('#lv_rpause').click();
  await chooseWorkoutExercise(page,1);
  await page.locator('#lv_rremember').click();
  await page.locator('#lv_min').click();
  await page.locator('#ovtoday [data-qa=live]').click();
  await expect(page.locator('#lv_rl2')).toHaveText('Пауза');
  await expect(page.locator('#lv_rv')).toHaveText('01:45');
  const preferences=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_rests')));
  expect(Object.entries(preferences).map(([k,v])=>[JSON.parse(k)[2],v])).toEqual([['A-1',105]]);
  await page.locator('#lv_rest [data-rskip]').click();
  await expect(page.locator('#lv_rbtn')).toBeFocused();
  await page.locator('#lv_rbtn').click();
  await expect(page.locator('#lv_rsel [data-rs="90"]')).toBeFocused();
  await page.keyboard.press('Escape');await expect(page.locator('#lv_rbtn')).toBeFocused();
  await expect.poll(()=>Object.values(repo.data.profile.trainingPreferences?.restByVariant||{})).toEqual([105]);
  expect(repo.data.workouts).toEqual([]);
});

test('UX04 finish Cancel/Back, ordinary queue failure and exactly one confirmed workout',async({page,repo,errors})=>{
  const routeBefore=await setup(page,repo,{list:[exercise(A,[set(40,8,true),set(42,9)],{fid:'bench_press',rom:'norm'})]});
  const confirm=page.locator('#lvend'), open=page.locator('#lv_done'), apply=page.locator('#lve_asis');
  await open.click();await expect(confirm).toBeVisible();
  await expect(confirm).toContainText('Только они попадут в журнал');
  await expect(page.locator('#lve_h')).toBeFocused();
  await page.keyboard.press('Escape');await expect(confirm).toBeHidden();await expect(open).toBeFocused();
  await open.click();await page.goBack();await expect(confirm).toBeHidden();await expect(open).toBeFocused();
  expect(repo.puts).toHaveLength(0);
  const old=await draft(page);
  await page.evaluate(()=>{
    const real=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(window.liveFail&&this===localStorage&&k==='lia_pend')throw new DOMException('quota','QuotaExceededError');
      return real.call(this,k,v);
    };
    window.liveFail=true;
  });
  await open.click();await apply.click();await expect(confirm).toBeVisible();
  await expect(page.locator('#lve_err')).toContainText('Не удалось сохранить');
  await expect(apply).toBeEnabled();expect(await draft(page)).toEqual(old);expect(repo.puts).toHaveLength(0);
  await page.evaluate(()=>{window.liveFail=false;});
  await apply.click();
  await expect(opened(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#journal/);
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts[0].items).toMatchObject([{iid:expect.any(String),ex:A,s:1,w:40,r:8,rom:'norm'}]);
  await page.goBack();
  await expect(page.locator('#tab-progress')).toBeVisible();
  expect(await page.evaluate(()=>({step:history.state?.shellStep||0,path:location.hash}))).toEqual(routeBefore);
  await expect(opened(page)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/#journal/);
  await page.reload();await expect(page.locator('#splash')).toBeHidden();
  await expect(page.locator('#lvmini')).toBeHidden();
  expect(repo.puts).toHaveLength(1);
});


test('UX04 explicit discard confirmation keeps a draft on Cancel and does not put on Exit',async({page,repo,errors})=>{
  await setup(page,repo,{list:[exercise(A,[set(42,9,true)])]});
  const before=await draft(page), exit=page.locator('#lv_cancel'), confirm=page.locator('#lvend');
  // Аудит D08: выход без записи — в меню тренировки, не у основной кнопки.
  await expect(page.locator('.lvfoot #lv_cancel')).toHaveCount(0);
  await expect(exit).toBeHidden();
  await page.locator('#lv_title').click();
  await onScreen(exit);
  await exit.click();
  await expect(confirm).toBeVisible();
  await expect(page.locator('#lve_asis')).toBeHidden();
  await confirm.locator('[data-lve=back]').click();
  await expect(exit).toBeFocused();expect(await draft(page)).toEqual(before);
  await exit.click();await confirm.locator('[data-lve=drop]').click();
  await expect(opened(page)).toHaveCount(0);
  await expect(page.locator('#lvmini')).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('lia_live'))).toBeNull();
  expect(repo.puts).toHaveLength(0);
});

test('UX04 demo marks are visibly demo-only and leave no real draft after reload',async({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const nativeGet=Storage.prototype.getItem;
    const nativeOpen=IDBFactory.prototype.open;
    window.qaOrdinaryLiveDraft=()=>nativeGet.call(localStorage,'lia_live')||nativeGet.call(localStorage,'t:lia_live');
    window.qaLiveIdbOpens=0;
    IDBFactory.prototype.open=function(name,...args){
      if(name==='lia')window.qaLiveIdbOpens++;
      return nativeOpen.call(this,name,...args);
    };
    localStorage.setItem('lia_lang','ru');
  });
  await page.goto('/app/?demo#journal');await expect(page.locator('#splash')).toBeHidden();
  await startJournalWorkout(page);
  if(await page.locator('#spkv.on').isVisible()){
    await page.locator('[data-spk=strength]').click();
    await page.locator('#spk_start').click();
  }
  // В демо есть программа: сначала предлагается её день.
  await page.locator('#bypr_free').click();
  await expect(opened(page)).toBeVisible();
  await page.locator('#lv_q').fill(A);await page.locator('#lv_qb').click();
  await row(page,0).locator('[data-f=r]').fill('8');
  await page.locator('#lv_set_action').click();
  await expect(page.locator('#lv_feedback')).toContainText('Журнал не изменён');
  expect(await page.evaluate(()=>window.qaOrdinaryLiveDraft())).toBeNull();
  expect(await page.evaluate(()=>window.qaLiveIdbOpens)).toBe(0);
  await page.reload();await expect(page.locator('#splash')).toBeHidden();
  await expect(page.locator('#lvmini')).toBeHidden();
  expect(repo.puts).toHaveLength(0);
});

test('UX04 late IndexedDB read cannot overwrite a valid edit made after the read began',async({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  repo.data.workouts=[];
  const current={v:2,t0:stamp.getTime()-70_000,acc:0,day,gym:'A',title:'QA Hydration',list:[exercise(A,[set(40,8)])],restEnd:0,restFor:0};
  const fresh=structuredClone(current);fresh.list[0].sets[0].w=65;
  await page.goto('/version.json');
  await page.evaluate(async({older,newer})=>{
    for(const pre of ['','t:']){
      localStorage.setItem(pre+'lia_live',JSON.stringify(older));
      localStorage.setItem(pre+'lia_tok','mock-ux04');
      localStorage.setItem(pre+'lia_onb','later');
      localStorage.setItem(pre+'lia_disc','1');
    }
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('lia',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('kv');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('kv','readwrite');
      for(const key of ['live:main','live:T:test'])tx.objectStore('kv').put(newer,key);
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });
    db.close();
  },{older:{ts:stamp.getTime(),cur:current,drafts:[]},newer:{ts:stamp.getTime()+1,cur:fresh,drafts:[]}});
  await page.clock.setFixedTime(stamp);
  await page.addInitScript(()=>{
    const nativeGet=IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get=function(key){
      const req=nativeGet.call(this,key);
      if(this.name!=='kv'||!String(key).startsWith('live:'))return req;
      const handler=Object.getOwnPropertyDescriptor(IDBRequest.prototype,'onsuccess');
      Object.defineProperty(req,'onsuccess',{
        configurable:true,get(){return handler.get.call(req);},
        set(callback){
          handler.set.call(req,event=>{
            window.qaReleaseHydration=()=>{callback.call(req,event);window.qaHydrationReleased=true;};
          });
        }
      });
      return req;
    };
  });
  await page.goto('/app/#progress');await expect(page.locator('#splash')).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>typeof window.qaReleaseHydration)).toBe('function');
  await page.locator('#ovtoday [data-qa=live]').click();
  const input=row(page,0).locator('[data-f=w]');
  await expect(input).toHaveValue('40');await input.fill('43,5');
  await page.evaluate(()=>window.qaReleaseHydration());
  await expect.poll(()=>page.evaluate(()=>window.qaHydrationReleased)).toBe(true);
  await expect(input).toHaveValue('43,5');
  expect((await draft(page)).list[0].sets[0]).toEqual(set(43.5,8));
  expect(repo.puts).toHaveLength(0);
});


test('UX04 finishing inside Journal removes both workout layers without pushing another Journal',async({page,repo,errors})=>{
  const base=await setup(page,repo,{route:'journal',list:[exercise(A,[set(42,8,true)])]});
  await page.locator('#lv_set_action[data-live-action=finish]').click();
  await page.locator('#lve_asis').click();
  await expect(page.locator('#lv')).toBeHidden();await expect(page.locator('#lvend')).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>({step:history.state?.shellStep||0,path:location.hash}))).toEqual(base);
  await expect.poll(()=>repo.puts.length).toBe(1);
  await expect(page.locator('#wk [data-card]')).toHaveCount(1);
});

test('UX04 · шаг веса сохраняет DOM, фокус, соседний ввод и прокрутку',async({page,repo,errors})=>{
  await setup(page,repo,{});
  const button=row(page,0).locator('[data-wd="1"]');
  await button.focus();
  const initial=await button.evaluate(b=>{
    window.stepButton=b;
    return b.closest('.lv-content').scrollTop;
  });
  const reps=row(page,0).locator('[data-f=r]');
  await button.press('Enter');
  await expect(button).toBeFocused();
  expect(await button.evaluate(b=>b===window.stepButton&&b.closest('.lv-content').scrollTop)).toBe(initial);
  await expect(reps).toHaveValue('8');
  await expect(row(page,0).locator('[data-f=w]')).not.toHaveValue('42,5');
});

test('Аудит 21.12: нажатие на готовый подход открывает его исправление, вес нельзя стереть молча',async({page,repo,errors})=>{
  await setup(page,repo,{list:[exercise(A,[set(42.5,8,true),set(42.5,8,true),set(45,8,true)]),exercise(B,[set(50,10)])]});
  // все подходы первого упражнения готовы, поэтому экран открывается на втором — переходим к первому
  await chooseWorkoutExercise(page,0);
  await showWorkoutTable(page);
  const w=k=>row(page,k).locator('[data-f=w]');
  await expect(w(2)).toHaveAttribute('readonly','');
  await w(2).click();
  await expect(w(2)).not.toHaveAttribute('readonly','');
  await expect(w(2)).toBeFocused();
  await w(2).fill('');
  await page.locator('#lv_set_action').click();
  expect((await draft(page)).list[0].sets[2]).toMatchObject({w:45,r:8,done:true});
  await expect(w(2)).toBeFocused();
  // изменённую правку молча не бросаем
  await w(0).click();
  await expect(w(0)).toHaveAttribute('readonly','');
  await page.locator('#lv_cancel_correction').click();
  // нетронутая правка закрывается сама при переходе к соседнему подходу
  await w(0).click();
  await expect(w(0)).not.toHaveAttribute('readonly','');
  await w(1).click();
  await expect(w(1)).not.toHaveAttribute('readonly','');
  await expect(w(0)).toHaveAttribute('readonly','');
  await w(1).fill('47,5');
  await page.locator('#lv_set_action').click();
  expect((await draft(page)).list[0].sets[1]).toMatchObject({w:47.5,r:8,done:true});
  expect(repo.puts).toHaveLength(0);expect(errors).toEqual([]);
});
