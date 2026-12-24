import {test,expect,withToken} from '../fixtures.js';

const day='2026-12-18', now=new Date(day+'T12:00:00+03:00');
const exercise='Жим штанги лёжа', machine='QA-A';
const data=()=>({ts:now.getTime()-60000,cur:{v:2,t0:now.getTime()-60000,day,gym:'BF',title:'QA',
  restEnd:0,restFor:0,list:[{ex:exercise,mc:machine,wt:'total',sets:[{w:22.5,r:7,done:false,k:'n'},{w:22.5,r:7,done:false,k:'n'}]}]},drafts:[]});
async function start(page,{oldAuto=false}={}) {
  await withToken(page);
  await page.clock.setFixedTime(now);
  await page.addInitScript(({draft,auto})=>{
    localStorage.setItem('lia_onb','later');localStorage.setItem('lia_disc','1');
    localStorage.setItem('lia_lang','ru');
    if (!sessionStorage.getItem('training-prefs-seeded')) {
      localStorage.setItem('lia_live',JSON.stringify(draft));localStorage.setItem('lia_restauto',auto?'1':'0');
      localStorage.setItem('lia_steps','{}');sessionStorage.setItem('training-prefs-seeded','1');
    }
  },{draft:data(),auto:oldAuto});
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await page.locator('#lvmini').click();
  await expect(page.locator('#lv')).toHaveClass(/\bon\b/);
}
async function isolated(browser,repo,baseURL) {
  const c=await browser.newContext({baseURL,locale:'ru-RU',timezoneId:'Europe/Moscow',serviceWorkers:'block',reducedMotion:'reduce'});
  await c.route('https://fonts.googleapis.com/**',r=>r.abort());
  await c.route('https://fonts.gstatic.com/**',r=>r.abort());
  await c.route('https://api.github.com/**',r=>{
    const req=r.request(), body=req.method()==='PUT'?req.postDataJSON():null;
    if (req.method()==='GET') return r.fulfill({json:{sha:repo.sha,content:Buffer.from(JSON.stringify(repo.data)).toString('base64')}});
    if (body) {
      if (body.sha!==repo.sha) {repo.conflicts=(repo.conflicts||0)+1;return r.fulfill({status:409,json:{message:'fixture conflict'}});}
      repo.puts.push(body);repo.data=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));repo.sha='second-'+repo.puts.length;
      return r.fulfill({json:{content:{sha:repo.sha}}});
    }
    return r.fulfill({status:405,json:{}});
  });
  return c;
}

test('PS-03/04/05: second browser reads variant rest and fractional step, disabled auto does not start a timer',async({page,browser,repo,errors,baseURL})=>{
  repo.data.profile.onb=day;
  const old=structuredClone(repo.data.workouts);
  await start(page,{oldAuto:true});
  const run=page.locator('#lv');
  await run.locator('#lv_title').click();
  await run.locator('#lv_rl').selectOption('120');
  await run.locator('#lv_ra').uncheck();
  await page.keyboard.press('Escape'); // на телефоне настройки — шторка поверх экрана
  await run.locator('.lvx:visible [data-more]').click();
  await run.locator('.lvx:visible [data-stp]').click();
  await run.locator('.lvx:visible [data-stv="1.25"]').click();
  await run.locator('#lv_rbtn').click();
  await run.locator('#lv_rsel [data-rs="90"]').click();
  await run.locator('#lv_rest [data-rd="15"]').click();
  await run.locator('#lv_rremember').click();
  await expect.poll(()=>repo.data.profile.trainingPreferences).toMatchObject({autoRest:false,restSeconds:120,
    stepByMachine:{[exercise+'|'+machine]:1.25}});
  await expect.poll(()=>Object.values(repo.data.profile.trainingPreferences.restByVariant??{})).toContain(105);
  const c=await isolated(browser,repo,baseURL);
  try {
    const other=await c.newPage();
    await start(other,{oldAuto:true});
    const dialog=other.locator('#lv');
    await dialog.locator('#lv_title').click();
    await expect(dialog.locator('#lv_ra')).not.toBeChecked();
    await expect(dialog.locator('#lv_rl')).toHaveValue('120');
    await other.keyboard.press('Escape'); // на телефоне настройки — шторка поверх экрана
    await expect(dialog.locator('.lvx:visible [data-stp]')).toContainText('1,25');
    await expect(dialog.locator('#lv_rest')).toBeHidden();
    await dialog.locator('#lv_set_action').click();
    await expect(dialog.locator('#lv_rest')).toBeHidden();
    await dialog.locator('#lv_rbtn').click();
    await expect(dialog.locator('#lv_rsel [data-rs="105"]')).toBeVisible();
    await dialog.locator('[data-reset-variant-rest]').click();
    await expect.poll(()=>Object.values(repo.data.profile.trainingPreferences.restByVariant)).toEqual([null]);
    await dialog.locator('#lv_rbtn').click();
    await expect(dialog.locator('#lv_rsel [data-rs="105"]')).toHaveCount(0);
    await expect(dialog.locator('#lv_rest')).toBeHidden();
    expect(repo.data.workouts).toEqual(old);
    const local=await other.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur);
    expect(local.list[0].sets[0]).toMatchObject({w:22.5,r:7,done:true});
  } finally {await c.close();}
});

test('PS-06: Today visibility appears on a second browser and resetting it respects unrelated fields',async({page,browser,baseURL,repo,errors})=>{
  repo.data.profile.onb=day;
  const open=async p=>{
    await withToken(p);
    await p.goto('/app/#progress');
    await expect(p.locator('#st')).toHaveAttribute('data-sync','synced');
    await p.locator('#todayMore').click();
    return p.locator('#today-prefs-form');
  };
  const first=await open(page);
  await first.locator('[name=food][value=hide]').check();
  await first.locator('[name=water][value=show]').check();
  await first.locator('[type=submit]').click();
  await expect.poll(()=>repo.data.profile.trainingPreferences).toMatchObject({todayFood:'hide',todayWater:'show'});
  const c=await isolated(browser,repo,baseURL);
  try {
    const other=await c.newPage(), second=await open(other);
    await expect(second.locator('[name=food][value=hide]')).toBeChecked();
    await expect(second.locator('[name=water][value=show]')).toBeChecked();
    // The other client changes an unrelated preference while this form is open.
    repo.data.profile.trainingPreferences.todayMood='hide';
    repo.sha='stale-pref-test';
    await second.locator('[name=food][value=auto]').check();
    await second.locator('[type=submit]').click();
    await expect.poll(()=>repo.data.profile.trainingPreferences).toMatchObject({todayFood:'auto',todayWater:'show',todayMood:'hide'});
    expect(repo.conflicts).toBe(1);
  } finally {await c.close();}
});

test('PS-06: offline queue preserves the remote winner for the same preference, applies its other change, and survives reload',async({page,browser,baseURL,repo,errors})=>{
  repo.data.profile={...repo.data.profile,onb:day,trainingPreferences:{todayFood:'show'}};
  const originalWorkouts=structuredClone(repo.data.workouts);
  const firstContext=await isolated(browser,repo,baseURL);
  try {
    const first=await firstContext.newPage(), firstErrors=[];
    first.on('pageerror',e=>firstErrors.push(e.message));
    let offline=false;
    await first.route('https://api.github.com/**',route=>offline?route.abort('internetdisconnected'):route.fallback());
    const load=async p=>{
      await withToken(p);
      await p.goto('/app/#progress');
      await expect(p.locator('#st')).toHaveAttribute('data-sync','synced');
    };
    const open=async p=>{
      await p.locator('#todayMore').click();
      return p.locator('#today-prefs-form');
    };
    await first.addInitScript(()=>localStorage.setItem('lia_today_visibility',JSON.stringify({water:'hide'})));
    await load(first);
    await load(page);
    const left=await open(first);
    await expect(left.locator('[name=food][value=show]')).toBeChecked();
    await expect(left.locator('[name=water][value=hide]')).toBeChecked();
    offline=true;
    await firstContext.setOffline(true);
    expect(await first.evaluate(()=>navigator.onLine)).toBe(false);
    await left.locator('[name=food][value=auto]').check();
    await left.locator('[name=mood][value=hide]').check();
    await left.locator('[type=submit]').click();
    const queue=()=>first.evaluate(()=>JSON.parse(localStorage.getItem('lia_pend')||'[]'));
    await expect.poll(queue).toEqual([
      {t:'training-pref',pref:'todayFood',key:null,value:'auto',prior:['show']},
      {t:'training-pref',pref:'todayMood',key:null,value:'hide',prior:[]},
    ]);
    expect(repo.puts).toHaveLength(0);

    const right=await open(page);
    await right.locator('[name=food][value=hide]').check();
    await right.locator('[type=submit]').click();
    await expect.poll(()=>repo.data.profile.trainingPreferences.todayFood).toBe('hide');

    offline=false;
    await firstContext.setOffline(false);
    await first.evaluate(()=>dispatchEvent(new Event('online')));
    await expect(first.locator('#st')).toHaveAttribute('data-sync','synced');
    await expect.poll(queue).toEqual([]);
    expect(repo.data.profile.trainingPreferences).toEqual({todayFood:'hide',todayMood:'hide'});
    expect(repo.data.workouts).toEqual(originalWorkouts);
    await first.reload();
    await expect(first.locator('#st')).toHaveAttribute('data-sync','synced');
    const restored=await open(first);
    await expect(restored.locator('[name=food][value=hide]')).toBeChecked();
    await expect(restored.locator('[name=mood][value=hide]')).toBeChecked();
    await expect(restored.locator('[name=water][value=hide]')).toBeChecked();
    expect(firstErrors).toEqual([]);
  } finally {await firstContext.close();}
});
