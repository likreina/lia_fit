import {test,expect,withToken} from '../fixtures.js';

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

test('UX19 CTA starts exact variant with explicit save, and protects late or existing drafts at 390 DE',async({page,repo,errors})=>{
  await boot(page,repo,390,844,'de','dark');
  const original=JSON.stringify(repo.data.workouts);
  await page.locator('#lq').fill('Hip Thrust');
  const opener=page.locator(`#llist [data-library-open="${bridge}"]`);
  const card=page.locator('#tqv'), cta=card.getByRole('button',{name:'Zum Training hinzufügen'});
  await opener.click();
  await expect(cta).toBeInViewport({ratio:1});
  await card.locator(`[data-library-variant="${machine}"]`).click();
  await expect(cta).toHaveAttribute('data-ladd',machine);
  await cta.click();
  const form=page.locator('#ov');
  await expect(form).toBeVisible();
  await expect(form.locator('#rows .exs')).toHaveCount(1);
  await expect(form.locator('#rows .exs')).toHaveValue(machine);
  await expect(cta).not.toBeFocused();
  expect(repo.puts).toHaveLength(0);
  await page.goBack();await expect(form).toBeHidden();
  await expect(card).toBeVisible();
  const draft=JSON.stringify({date:'2026-12-15',gym:'QA',t:Date.now(),rows:[{sel:bridge,exn:'',w:'42',s:'3',r:'10',l:'',n:'existing'}]});
  await page.evaluate(raw=>localStorage.setItem('lia_draft',raw),draft);
  await cta.click();
  await expect(cta).toBeHidden();await expect(form).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('lia_draft'))).toBe(draft);
  await page.goBack();await expect(card).toBeHidden();
  await opener.click();await expect(card).toBeVisible();await expect(cta).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('lia_draft'))).toBe(draft);
  expect(JSON.stringify(repo.data.workouts)).toBe(original);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});

test('UX19 viewing-only demo card does not mount a workout CTA',async({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/app/?demo#library');
  const search=page.locator('#lq');await expect(search).toBeVisible();
  await search.fill('мост');
  await page.locator(`#llist [data-library-open="${bridge}"]`).click();
  const card=page.locator('#tqv');await expect(card).toBeVisible();
  await expect(card.locator('.ux19-card-cta [data-ladd]')).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
