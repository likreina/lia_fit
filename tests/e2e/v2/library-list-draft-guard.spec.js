import {test,expect,withToken,startJournalWorkout} from '../fixtures.js';

const bridge='Ягодичный мост', machine='Ягодичный мост (тренажёр)';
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
const draft=JSON.stringify({date:'2026-12-15',gym:'QA',t:new Date('2026-12-15T12:00:00+03:00').getTime(),rows:[{sel:bridge,exn:'',w:'42',s:'3',r:'10',l:'',n:'original draft'}]});
async function chooseMachine(page){
  await page.locator('#lq').fill('ягодичный мост');
  await page.locator(`#llist [data-ladd="${machine}"]`).click();
}
const getDraft=page=>page.evaluate(()=>localStorage.getItem('lia_draft'));
test('library Add preserves the original draft and resumes only on explicit choice',async({page,repo,errors})=>{
  await boot(page,repo,390,844,'de','dark');
  const original=JSON.stringify(repo.data.workouts);
  await page.evaluate(raw=>localStorage.setItem('lia_draft',raw),draft);
  await chooseMachine(page);
  const form=page.locator('#ov'), resume=page.getByRole('button',{name:'Entwurf fortsetzen'});
  await expect(form).toBeHidden();await expect(resume).toBeVisible();
  expect(await getDraft(page)).toBe(draft);
  await resume.click();
  await expect(form).toBeVisible();
  await expect(form.locator('.exs')).toHaveCount(1);
  await expect(form.locator('.exs')).toHaveValue(bridge);
  await expect(form.locator('.fw')).toHaveValue('42');
  await expect(form.locator('.fn')).toHaveValue('original draft');
  expect(await getDraft(page)).toBe(draft);
  await form.locator('.fw').fill('49');
  await expect.poll(async()=>JSON.parse(await getDraft(page)).rows.map(r=>[r.sel,r.w,r.s,r.r,r.n])).toEqual([[bridge,'49','3','10','original draft']]);
  expect(JSON.stringify(repo.data.workouts)).toBe(original);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
test('library Add rejects stale resume and still opens exact variant in a fresh form',async({page,repo,errors})=>{
  await boot(page,repo,390,844,'de','dark');
  await page.evaluate(raw=>localStorage.setItem('lia_draft',raw),draft);
  await chooseMachine(page);
  const form=page.locator('#ov');
  const resume=page.getByRole('button',{name:'Entwurf fortsetzen'});
  const latest=draft.replace('original draft','newer draft');
  await expect(resume).toBeVisible();
  await page.evaluate(raw=>localStorage.setItem('lia_draft',raw),latest);
  await resume.click();await expect(form).toBeHidden();
  expect(await getDraft(page)).toBe(latest);
  await chooseMachine(page);await expect(resume).toBeVisible();
  await page.evaluate(()=>localStorage.removeItem('lia_draft'));
  await resume.click();await expect(form).toBeHidden();
  expect(await getDraft(page)).toBeNull();
  await chooseMachine(page);
  await expect(form).toBeVisible();await expect(form.locator('.exs')).toHaveValue(machine);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
test('library list action offers to continue the real active synthetic Live session',async({page,repo,errors})=>{
  const stamp=new Date('2026-12-15T12:00:00+03:00');
  await page.setViewportSize({width:390,height:844});await page.clock.setFixedTime(stamp);
  const current={v:2,t0:stamp.getTime()-62000,acc:0,day:'2026-12-15',gym:'QA',title:'QA Live',list:[{ex:'Жим штанги лёжа',sets:[{w:42,r:8,done:true,k:'n'}],wt:'total'}],restEnd:0,restFor:0};
  await page.addInitScript(current=>{
    localStorage.setItem('lia_lang','de');
    for(const p of ['', 't:']){
      localStorage.setItem(p+'lia_onb','later');localStorage.setItem(p+'lia_tok','qa-ux19-live');localStorage.setItem(p+'lia_disc','1');
      if(!sessionStorage.getItem('live-fixture'))localStorage.setItem(p+'lia_live',JSON.stringify({ts:current.t0,cur:current,drafts:[]}));
    }
    sessionStorage.setItem('live-fixture','1');
  },current);
  await page.goto('/app/#library');await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#lvmini')).toBeVisible();
  await page.locator('#lq').fill('ягодичный мост');await page.locator('#llist [data-ladd="Ягодичный мост (тренажёр)"]').click();
  await expect(page.locator('#ov')).toBeHidden();
  await page.getByRole('button',{name:'Training fortsetzen'}).click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_list')).toContainText(/Barbell bench press|Bankdrücken|Жим штанги лёжа/);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
test('stale manual resume refuses once Live starts',async({page,repo,errors})=>{
  await boot(page,repo,390,844,'de','dark');
  await page.evaluate(raw=>localStorage.setItem('lia_draft',raw),draft);
  await chooseMachine(page);
  const resume=page.getByRole('button',{name:'Entwurf fortsetzen'});
  await expect(resume).toBeVisible();
  await page.evaluate(()=>{location.hash='#journal'});
  await startJournalWorkout(page);
  await expect(page.locator('#lv')).toBeVisible();
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#ov')).toBeHidden();
  expect(await getDraft(page)).toBe(draft);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
