import {test,expect,withToken,pickJournalSport} from '../fixtures.js';

const iso='2026-12-03',savedDate='2026-12-04',fixed=new Date('2026-12-14T14:00:00+03:00');
const gym='A',exercise='Присед со штангой';
const old={id:'qa-calendar-original',date:'2026-12-02',gym,items:[{ex:exercise,w:40,s:2,r:8}]};
const manual={date:savedDate,gym,rows:[{sel:exercise,exn:'',w:'37',s:'3',r:'9',l:'',n:'QA untouched draft',wt:'total'}],t:+fixed-300000};
const live={ts:+fixed,cur:{title:'QA active strength',t0:+fixed-9000,gym,
  list:[{ex:exercise,sets:[{w:42,r:8,done:true,k:'n'}]}],restEnd:+fixed+60000,restFor:60},drafts:[]};
const url='#journal?view=calendar&month=2026-12&day='+iso+'&startDate=2026-12-01&endDate=2026-12-31';
const day=p=>p.locator('#journalCalendarDay');
const CTA=(p,name)=>day(p).getByRole('button',{name});
const raw=(p,key)=>p.evaluate(k=>localStorage.getItem(k),key);
const params=p=>p.evaluate(()=>Object.fromEntries(new URLSearchParams(location.hash.split('?')[1])));
const openDraftForm=p=>p.locator('#ov.on');
const staleAlert=p=>p.locator('#form #ferr');

async function setup({page,repo,isMobile,draft=null,active=null,sport=''}){
  repo.data.workouts=[old];
  repo.data.profile=sport?{sports:[{id:'strength'},{id:'run'}]}:{};
  await page.setViewportSize(isMobile?{width:320,height:568}:{width:1280,height:800});
  await page.clock.setFixedTime(fixed);
  await withToken(page);
  await page.addInitScript(({draft,active})=>{
    if(sessionStorage.getItem('calendar-entry-seeded'))return;
    sessionStorage.setItem('calendar-entry-seeded','1');
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_disc','1');
    if(draft)localStorage.setItem('lia_draft',JSON.stringify(draft));
    if(active)localStorage.setItem('lia_live',JSON.stringify(active));
  },{draft,active});
  await page.goto('/app/'+url+(sport?'&sport='+sport:''));
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await expect(day(page)).toContainText(sport==='run'?'Нет тренировок с этим фильтром':'В этот день тренировок нет');
}

test('Календарь · минувшая дата до фокуса, отмена и одна явная запись',async({page,repo,errors,isMobile})=>{
  await setup({page,repo,isMobile});
  const before=await params(page);
  const begin=CTA(page,'Записать силовую на 3 декабря');
  await expect(begin).toBeVisible();
  const touch=await begin.boundingBox();
  expect(Math.min(touch.height,touch.width)).toBeGreaterThanOrEqual(44);
  await begin.click();
  await expect(openDraftForm(page)).toBeVisible();
  await expect(page.locator('#fd')).toHaveValue(iso);
  await expect(page.locator(isMobile?'#dt':'#fd')).toBeFocused();
  expect(await params(page)).toMatchObject({...before,form:'workout'});
  expect(await raw(page,'lia_draft')).toBeNull();
  expect(repo.puts).toHaveLength(0);
  await page.locator('#cancel').click();
  await expect(openDraftForm(page)).toHaveCount(0);
  await expect(page.locator('#leave')).toBeHidden();
  await expect(begin).toBeFocused();
  expect(await params(page)).toEqual(before);
  expect(await raw(page,'lia_draft')).toBeNull();

  await page.goForward();
  await expect(openDraftForm(page)).toBeVisible();
  await expect(page.locator('#fd')).toHaveValue(iso);
  await page.locator('#rows .exs').selectOption(exercise);
  await page.locator('#rows .fs').fill('3');
  await page.locator('#rows .fr').fill('9');
  await page.locator('#rows .fw').fill('37');
  await expect.poll(async()=>JSON.parse(await raw(page,'lia_draft'))?.date).toBe(iso);
  await page.locator('#form button[type=submit]').click();
  await expect(openDraftForm(page)).toHaveCount(0);
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(await params(page)).toEqual(before);
  expect(await raw(page,'lia_draft')).toBeNull();
  const added=repo.data.workouts.find(w=>w.id!==old.id);
  expect(added).toMatchObject({date:iso,items:[{ex:exercise,w:37,s:3,r:9}]});
  expect(repo.data.workouts.find(w=>w.id===old.id)).toMatchObject(old);
  await expect(day(page).locator('button[data-card]')).toHaveCount(1);
  await expect(day(page).locator(`button[data-card="${added.id}"]`)).toBeFocused();
  expect(repo.puts).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('Календарь · очистка собственной строки допускает новый ввод и явное сохранение',async({page,repo,errors,isMobile})=>{
  await setup({page,repo,isMobile});
  await CTA(page,'Записать силовую на 3 декабря').click();
  const weight=page.locator('#rows .fw');
  await weight.fill('37');
  await expect.poll(async()=>JSON.parse(await raw(page,'lia_draft'))?.rows[0].w).toBe('37');
  await weight.clear();
  expect(await raw(page,'lia_draft')).toBeNull();
  expect(repo.puts).toHaveLength(0);
  await weight.fill('41');
  await expect.poll(async()=>JSON.parse(await raw(page,'lia_draft'))?.rows[0].w).toBe('41');
  await page.locator('#rows .exs').selectOption(exercise);
  await page.locator('#rows .fs').fill('2');
  await page.locator('#rows .fr').fill('8');
  await page.locator('#form button[type=submit]').click();
  await expect(openDraftForm(page)).toHaveCount(0);
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts.filter(w=>w.id!==old.id)).toMatchObject([{date:iso,items:[{ex:exercise,w:41,s:2,r:8}]}]);
  expect(await raw(page,'lia_draft')).toBeNull();
  expect(errors).toEqual([]);
});

test('Календарь · отказ хранилища не меняет владельца черновика и не мешает восстановлению',async({page,repo,errors,isMobile})=>{
  await setup({page,repo,isMobile});
  await CTA(page,'Записать силовую на 3 декабря').click();
  const weight=page.locator('#rows .fw');
  await weight.fill('37');
  const saved=await raw(page,'lia_draft');
  expect(JSON.parse(saved).rows[0].w).toBe('37');
  await page.evaluate(()=>{
    const del=Storage.prototype.removeItem,set=Storage.prototype.setItem;
    Storage.prototype.removeItem=function(k){if(this===localStorage&&k==='lia_draft')throw new DOMException('Synthetic failure','SecurityError');return del.call(this,k)};
    Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==='lia_draft')throw new DOMException('Synthetic failure','QuotaExceededError');return set.call(this,k,v)};
    // Restore the native methods before retrying the user input.
    window.addEventListener('qa-storage-resume',()=>{Storage.prototype.removeItem=del;Storage.prototype.setItem=set},{once:true});
  });
  await weight.clear();
  expect(await raw(page,'lia_draft')).toBe(saved);
  await weight.fill('39');
  expect(await raw(page,'lia_draft')).toBe(saved);
  expect(repo.puts).toHaveLength(0);
  await page.evaluate(()=>window.dispatchEvent(new Event('qa-storage-resume')));
  await weight.clear();
  expect(await raw(page,'lia_draft')).toBeNull();
  await weight.fill('42');
  await expect.poll(async()=>JSON.parse(await raw(page,'lia_draft'))?.rows[0].w).toBe('42');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Календарь · старый черновик открывается на прежнюю дату, отказ возвращает его без правок',async({page,repo,errors,isMobile})=>{
  await setup({page,repo,isMobile,draft:manual});
  const before=await params(page);
  const stored=await raw(page,'lia_draft');
  await expect(CTA(page,'Записать силовую на 3 декабря')).toHaveCount(0);
  await expect(day(page)).toContainText('Есть черновик от 4 декабря');
  const resume=CTA(page,'Продолжить черновик');
  await resume.click();
  await expect(openDraftForm(page)).toBeVisible();
  await expect(page.locator('#fd')).toHaveValue(savedDate);
  await expect(page.locator('#rows .fw')).toHaveValue('37');
  await expect(page.locator('#rows .fn')).toHaveValue('QA untouched draft');
  expect(await raw(page,'lia_draft')).toBe(stored);
  await page.locator('#rows .fw').fill('77');
  await page.locator('#cancel').click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leave [value=leave]').click();
  await expect(openDraftForm(page)).toHaveCount(0);
  await expect(resume).toBeFocused();
  expect(await raw(page,'lia_draft')).toBe(stored);
  expect(await params(page)).toEqual(before);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Календарь · свёрнутая тренировка продолжается без изменения подхода или ручного черновика',async({page,repo,errors,isMobile})=>{
  await setup({page,repo,isMobile,draft:manual,active:live});
  const before=await params(page);
  const stored=await raw(page,'lia_draft'),running=await raw(page,'lia_live');
  await expect(CTA(page,'Записать силовую на 3 декабря')).toHaveCount(0);
  await expect(CTA(page,'Продолжить черновик')).toHaveCount(0);
  const resume=CTA(page,'Продолжить тренировку');
  await resume.click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_list [data-f=w]').first()).toHaveValue('42');
  await expect(page.locator('#lv_h')).toBeFocused();
  expect(JSON.parse(await raw(page,'lia_live')).cur.t0).toBe(live.cur.t0);
  expect(JSON.parse(await raw(page,'lia_live')).cur.restEnd).toBe(live.cur.restEnd);
  await page.locator('#lv_min').click();
  await expect(page.locator('#lv')).toBeHidden();
  await expect(resume).toBeFocused();
  expect(await params(page)).toEqual(before);
  expect(await raw(page,'lia_live')).toBe(running);
  expect(await raw(page,'lia_draft')).toBe(stored);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Календарь · запись не маскируется под бег, черновик из другой вкладки не заменяется',async({page,context,repo,errors,isMobile,baseURL})=>{
  await setup({page,repo,isMobile,sport:'run'});
  await expect(CTA(page,'Записать силовую на 3 декабря')).toHaveCount(0);
  await pickJournalSport(page,'strength');
  const begin=CTA(page,'Записать силовую на 3 декабря');
  await expect(begin).toBeVisible();
  await begin.click();
  await expect(page.locator('#fd')).toHaveValue(iso);
  const weight=page.locator('#rows .fw');
  await weight.fill('42');
  await expect.poll(async()=>JSON.parse(await raw(page,'lia_draft'))?.rows[0].w).toBe('42');
  const second=await context.newPage();
  try{
    await second.goto(new URL('/version.json',baseURL).href);
    await second.evaluate(draft=>{localStorage.setItem('lia_draft',JSON.stringify(draft));},manual);
    const snapshot=await raw(page,'lia_draft');
    await weight.clear();
    expect(await raw(page,'lia_draft')).toBe(snapshot);
    await page.locator('#rows .exs').selectOption(exercise);
    await page.locator('#rows .fs').fill('3');
    await page.locator('#rows .fr').fill('9');
    await page.locator('#form button[type=submit]').click();
    await expect(staleAlert(page)).toContainText('Черновик изменился в другой вкладке');
    expect(await raw(page,'lia_draft')).toBe(snapshot);
    expect(repo.puts).toHaveLength(0);
    await page.locator('#cancel').click();
    await expect(page.locator('#leave')).toBeVisible();
    await page.locator('#leave [value=leave]').click();
    await expect(openDraftForm(page)).toHaveCount(0);
    await page.reload();
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(CTA(page,'Продолжить черновик')).toBeVisible();
    expect(await raw(page,'lia_draft')).toBe(snapshot);
  }finally{await second.close();}
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
