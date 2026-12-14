import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const qaAPI='https://api.github.com/repos/likreina/lia_fit-qa-data/contents/data.json';
const token='qa-roundtrip-mock-only';
const day='2026-12-12',wellDay='2026-12-13',historyStart='2026-12-01';
const exercise='Жим штанги лёжа',plan='QA Программа из приложения';
const keepKey='p-roundtrip-other:lia_fit_v1',keepValue='[{"id":"qa-other-synthetic-profile"}]';
const empty=()=>({v:2,workouts:[],body:[],muscles:{},machines:[],profile:{mode:'self'},food:[],water:{}});
const old={id:'qa-destination-before',date:'2026-12-11',gym:'A',items:[{ex:exercise,w:21,s:2,r:8}]};
const jsonValue=(page,key)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),key);
const snapshot=page=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>key!=='t:lia_tok')));
const mood=page=>page.locator('.wmood [data-wmood="4"]');
const sleep=page=>page.locator('.wmood [data-wsc="sleep"][data-v="3"]');
const row=(page,id)=>page.locator('#wk [data-id="'+id+'"]');

async function profile(browser,baseURL,data,{source=false}={}){
  const url=new URL(baseURL);
  expect(url.protocol).toBe('http:');
  expect(['localhost','127.0.0.1']).toContain(url.hostname);
  const context=await browser.newContext({viewport:{width:320,height:568},locale:'ru-RU',timezoneId:'Europe/Moscow',
    acceptDownloads:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const tracker={remote:structuredClone(data),reads:0,puts:[],blocked:[],errors:[]};
  let allowed=source;
  await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),method=req.method();
    if(u.origin===url.origin&&method==='GET')return route.continue();
    if(u.origin+u.pathname===qaAPI&&method==='GET'){
      tracker.reads++;
      return route.fulfill({json:{content:Buffer.from(JSON.stringify(tracker.remote)).toString('base64'),
        sha:'qa-roundtrip-'+tracker.puts.length}});
    }
    if(u.origin+u.pathname===qaAPI&&method==='PUT'&&allowed){
      tracker.remote=JSON.parse(Buffer.from(req.postDataJSON().content,'base64').toString('utf8'));
      tracker.puts.push(structuredClone(tracker.remote));
      return route.fulfill({json:{content:{sha:'qa-roundtrip-'+tracker.puts.length}}});
    }
    if(!['GET','HEAD','OPTIONS'].includes(method))tracker.blocked.push({method,url:u.origin+u.pathname});
    return route.abort();
  });
  await context.addInitScript(({token,keepKey,keepValue})=>{
    if(sessionStorage.getItem('qa-roundtrip-loaded'))return;
    sessionStorage.setItem('qa-roundtrip-loaded','1');
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('t:lia_tok',token);
    localStorage.setItem('t:lia_disc','1');
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem(keepKey,keepValue);
  },{token,keepKey,keepValue});
  const page=await context.newPage();
  page.on('pageerror',e=>tracker.errors.push(e.message));
  await page.clock.setFixedTime(new Date((source?wellDay:'2026-12-14')+'T12:00:00+03:00'));
  return {context,page,tracker,allow:()=>{allowed=true;}};
}

async function ready(page){
  await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
}

async function sourceBackup(browser,baseURL){
  const {context,page,tracker}=await profile(browser,baseURL,empty(),{source:true});
  try{
    await page.goto(new URL('/test/app/#journal',baseURL).href);
    await ready(page);
    await page.locator('#add').click();
    await expect(page.locator('#ov.on')).toBeVisible();
    await page.locator('#fd').fill(day);
    const gym=page.locator('#fg');
    if(!await gym.isVisible())await page.locator('#fgp button',{hasText:'Новый зал'}).click();
    await gym.fill('QA Зал');
    const fields=page.locator('#rows .row').first();
    await fields.locator('.exs').selectOption(exercise);
    await fields.locator('.fw').fill('37');
    await fields.locator('.fs').fill('2');
    await fields.locator('.fr').fill('8');
    await page.locator('#form button[type=submit]').click();
    await expect.poll(()=>tracker.remote.workouts.length).toBe(1);
    const written=tracker.remote.workouts[0];
    expect(written).toMatchObject({date:day,gym:'QA Зал',items:[{ex:exercise,w:37,s:2,r:8}]});

    await page.getByRole('link',{name:'Планы',exact:true}).filter({visible:true}).click();
    await page.locator('#pg_text').fill('День 1\n'+exercise+' 2×8 3×10');
    await page.locator('#pg_textgo').click();
    await expect(page.locator('#pgv.on')).toBeVisible();
    await expect(page.locator('#pg_weeks')).toHaveValue('2');
    await page.locator('#pg_name').fill(plan);
    await page.locator('#pg_start').fill(historyStart);
    await expect(page.locator('#pg_link')).toBeEnabled();
    await page.locator('#pg_link').check();
    await page.locator('#pgform button[type=submit]').click();
    await expect.poll(()=>tracker.remote.profile.programs?.length).toBe(1);
    expect(tracker.remote.profile.programs[0]).toMatchObject({name:plan,weeks:2,
      done:[{w:1,d:0,wid:written.id,date:day}],days:[{items:[{ex:exercise,plan:[{s:2,r:8},{s:3,r:10}]}]}]});

    await page.goto(new URL('/test/app/#progress',baseURL).href);
    await ready(page);
    await mood(page).click();
    await page.locator('.wmood .wmore > summary').click();
    await sleep(page).click();
    await expect(sleep(page)).toHaveAttribute('aria-pressed','true');
    await expect.poll(async()=> (await jsonValue(page,'t:lia_well'))?.days?.[wellDay]).toMatchObject({mood:'4',sleep:'3'});
    await expect.poll(()=>tracker.remote.profile.vault?.v).toBe(1);
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const exportButton=page.locator('#bk');
    if(!await exportButton.isVisible())await page.locator('#mnb').click();
    await expect(exportButton).toBeVisible();
    const [download]=await Promise.all([page.waitForEvent('download'),exportButton.click()]);
    const bytes=await readFile(await download.path());
    const copy=JSON.parse(bytes);
    expect(download.suggestedFilename()).toBe('lia-fit-'+wellDay+'.json');
    expect(copy.workouts).toEqual(tracker.remote.workouts);
    expect(copy.profile.programs).toEqual(tracker.remote.profile.programs);
    expect(copy.local.well.days[wellDay]).toEqual({mood:'4',sleep:'3'});
    expect(copy.profile.vault.v).toBe(1);
    expect(tracker.errors).toEqual([]);
    expect(tracker.blocked).toEqual([]);
    return {bytes,copy,sourceWrites:tracker.puts.length};
  }finally{await context.close();}
}

async function preview(page,bytes){
  const trigger=page.locator('#impl');
  if(!await trigger.isVisible())await page.locator('#mnb').click();
  await expect(trigger).toBeVisible();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),trigger.click()]);
  await chooser.setFiles({name:'qa-app-authored.json',mimeType:'application/json',buffer:bytes});
  await expect(page.locator('#restore')).toBeVisible();
  await expect(page.locator('#restoreCancel')).toBeFocused();
  await expect(page.locator('#restoreCount')).toContainText('1');
  await expect(page.locator('#restoreParts')).toContainText('Самочувствие');
}

test('UX-21 · копия из приложения: настоящий экспорт, отмена, восстановление и перезапуск',async({browser,baseURL},info)=>{
  const {bytes,copy,sourceWrites}=await sourceBackup(browser,baseURL);
  const fresh={...empty(),workouts:[old]},write=copy.workouts[0];
  const {context,page,tracker,allow}=await profile(browser,baseURL,fresh);
  try{
    await page.goto(new URL('/test/app/#journal',baseURL).href);
    await ready(page);
    await expect(row(page,old.id)).toBeVisible();
    await expect(row(page,write.id)).toHaveCount(0);
    const before=await snapshot(page);
    await preview(page,bytes);
    await info.attach('restore-preview',{body:await page.locator('#restore').screenshot(),contentType:'image/png'});
    expect(await snapshot(page)).toEqual(before);
    expect(tracker.remote).toEqual(fresh);
    expect(tracker.puts).toHaveLength(0);
    expect(tracker.blocked).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('#restore')).toBeHidden();
    await expect(page.locator('#impl')).toBeFocused();
    expect(await snapshot(page)).toEqual(before);
    expect(tracker.remote).toEqual(fresh);
    expect(tracker.puts).toHaveLength(0);
    expect(tracker.blocked).toEqual([]);

    await preview(page,bytes);
    expect(await snapshot(page)).toEqual(before);
    expect(tracker.puts).toHaveLength(0);
    expect(tracker.blocked).toEqual([]);
    await page.keyboard.press('Tab');
    await expect(page.locator('#restoreApply')).toBeFocused();
    allow();
    await page.keyboard.press('Enter');
    await expect(page.locator('#restore')).toBeHidden();
    await expect(row(page,write.id)).toBeVisible();
    await expect(row(page,old.id)).toHaveCount(0);
    await expect.poll(()=>tracker.puts.length).toBe(2);
    const [replacement,vault]=tracker.puts;
    const {local,...standard}=copy;
    expect(replacement).toEqual(standard);
    expect(vault).toEqual({...standard,profile:{...standard.profile,vault:vault.profile.vault}});
    expect(vault.profile.vault).not.toEqual(standard.profile.vault);
    expect(vault.profile.vault).toMatchObject({v:1});
    expect(await jsonValue(page,'t:lia_well')).toEqual(local.well);
    expect(await jsonValue(page,'t:lia_pend')).toEqual([]);
    expect((await snapshot(page))[keepKey]).toBe(keepValue);

    await page.reload();
    await ready(page);
    await expect(row(page,write.id)).toBeVisible();
    await expect(row(page,old.id)).toHaveCount(0);
    await page.getByRole('link',{name:'Планы',exact:true}).filter({visible:true}).click();
    await expect(page.locator('#pghh')).toHaveText(plan);
    await page.getByRole('tab',{name:'Календарь'}).click();
    await expect(page.locator('#tab-program .pgplanw .pgplan tbody tr td')).toHaveText([exercise,'2×8','3×10']);
    await expect(page.locator('#tab-program .pgplanw .pgplan .pgdone td.n').first()).toContainText('✓');

    await page.clock.setFixedTime(new Date(wellDay+'T12:00:00+03:00'));
    await page.goto(new URL('/test/app/#progress',baseURL).href);
    // A hash-only navigation does not recompute an already-mounted Today
    // card for the test clock's new date; boot a fresh document on that date.
    await page.reload();
    await ready(page);
    await expect(page.locator('#ovtoday .ovdate')).toContainText('13 декабря');
    await expect(mood(page)).toHaveAttribute('aria-pressed','true');
    await expect(sleep(page)).toHaveAttribute('aria-pressed','true');
    expect(await jsonValue(page,'t:lia_well')).toEqual(local.well);
    expect((await snapshot(page))[keepKey]).toBe(keepValue);
    expect(tracker.puts).toHaveLength(2);
    expect(tracker.blocked).toEqual([]);
    expect(tracker.errors).toEqual([]);
    await info.attach('roundtrip-proof',{contentType:'application/json',body:JSON.stringify({
      sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,v:copy.v,
      sourceWrites,destinationReads:tracker.reads,destinationWrites:tracker.puts.length,
      workouts:copy.workouts.length,programs:copy.profile.programs.length,personalSections:Object.keys(local),
      prevWrites:0,otherProfilePreserved:true,
    })});
  }finally{await context.close();}
});
