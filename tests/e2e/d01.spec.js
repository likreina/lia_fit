import {test, expect, withToken} from './fixtures.js';
const W0 = {id: 'f5', date: '2026-12-01', gym: 'G', items: [{id:'qa-row-1',ext:{kept:[false,0,null]},ex: 'Жим лёжа', m: false, s: 3, r: 8, w: 40, v: '', l: '', n: '', wt: 'total'}]};
async function openEdit(page){
  // на телефоне после правки карточка тренировки остаётся открытой поверх списка — строку журнала тогда не нажать
  const row = page.locator('#wk [data-card]').first(), open = page.locator('#workoutDetailActions #routeMore, #workoutDetailBody [data-ed]');
  await expect(row.or(open).filter({visible:true}).first()).toBeVisible();
  if (!(await open.filter({visible:true}).first().isVisible())) await row.click();
  const more = page.locator('#workoutDetailActions #routeMore');
  if (await more.isVisible()) { await more.click(); await page.locator('#routeMenu [data-ed]').click(); }
  else await page.locator('#workoutDetailBody [data-ed]').click();
  await expect(page.locator('#rows .fw').first()).toBeVisible();
}
for(const same of [false,true]) test('D01 · 409 '+(same?'конфликт веса':'вес и заметка'),async({page,repo})=>{
  const original={...W0,extra:{keep:true},note:'old'};
  repo.data.workouts=[original];
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await openEdit(page);
  await page.locator('#rows .fw').first().fill('47');
  let rejected=0;
  await page.route('https://api.github.com/**',route=>{
    if(route.request().method()==='PUT' && route.request().postDataJSON().sha!==repo.sha){
      rejected++;
      return route.fulfill({status:409,json:{}});
    }
    return route.fallback();
  });
  const other=structuredClone(original);
  if(same)other.items[0].w=52;
  else other.items[0].n='заметка A';
  repo.data.workouts=[other];repo.sha='other';
  await page.locator('#form button[type=submit]').click();
  await expect.poll(()=>rejected).toBe(1);
  const queue=()=>page.evaluate(()=>JSON.parse(localStorage.lia_pend));
  if(same){
    await expect(page.locator('#st')).toContainText('Конфликт');
    await page.reload();
    await expect(page.locator('#st')).toContainText('Конфликт');
    expect((await queue())[0].w.items[0].w).toBe(47);
    expect(repo.puts).toHaveLength(0);
    expect(repo.data.workouts).toEqual([other]);
  }else{
    await expect.poll(queue).toEqual([]);
    expect(repo.data.workouts).toEqual([{...other,items:[{...other.items[0],w:47}]}]);
    expect(repo.puts).toHaveLength(1);
  }
});

test('D01 · stale tab cannot replace another tab’s offline queue',async({page,repo})=>{
  repo.data.workouts=[W0];
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  const tab=await page.context().newPage();
  await tab.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===new URL(page.url()).origin)return route.continue();
    if(url.hostname==='api.github.com'&&route.request().method()==='GET')
      return route.fulfill({json:{sha:repo.sha,content:Buffer.from(JSON.stringify(repo.data)).toString('base64')}});
    return route.abort();
  });
  await tab.goto(page.url());
  await expect(tab.locator('#st')).toHaveAttribute('data-s','ok');
  await openEdit(tab);
  await openEdit(page);
  repo.status=503;
  await page.locator('#rows .fw').first().fill('47');
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator("#ov")).toBeHidden();
  const pending=await page.evaluate(()=>localStorage.lia_pend);
  expect(JSON.parse(pending)[0].w.items[0].w).toBe(47);
  await tab.locator('#rows .fw').first().fill('53');
  await tab.locator('#form button[type=submit]').click();
  await expect(tab.locator('#ferr')).toContainText('Не удалось сохранить');
  await expect(tab.locator('#rows .fw').first()).toHaveValue('53');
  expect(await tab.evaluate(()=>localStorage.lia_pend)).toBe(pending);
  await tab.close();
  await page.reload();
  await expect(page.locator('#st')).toHaveAttribute('data-s','bad');
  repo.status=null;
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts[0].items[0].w).toBe(47);
});

test('D01 · ручная запись с нуля: две правки после 409 и конфликт одного веса',async({page,repo,errors})=>{
  repo.data.workouts=[];
  await withToken(page);
  await page.goto('/app/#journal');
  const ready=()=>expect(page.locator('#st')).toContainText('Сохранено');
  const submit=()=>page.locator('#form button[type=submit]').click();
  const queue=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lia_pend')||'[]'));
  const local=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lia_fit_v1')));
  await ready();
  await page.locator('#add:visible').click();
  await page.locator('#fgp .add').click();
  await page.locator('#fg').fill('QA');
  const row=page.locator('#rows .row').first();
  await row.locator('.exs').selectOption('__new');
  await row.locator('.exn').fill('QA D01');
  for(const [field,value] of [['fw','20'],['fs','3'],['fr','8']])await row.locator('.'+field).fill(value);
  await submit();
  await expect.poll(()=>repo.puts.length).toBe(1);
  await ready();
  const initial=structuredClone(repo.data.workouts);
  expect(initial).toHaveLength(1);
  expect(initial[0].items[0].iid).toMatch(/^[a-f0-9-]{36}$/);
  expect(await local()).toEqual(initial);
  // Future attributes arrive after creation. The form must preserve them.
  repo.data.workouts[0].items[0].extra={keep:[false,0,null]};
  repo.sha='extended';
  await page.reload();await ready();
  expect(await local()).toEqual(repo.data.workouts);
  const expected=structuredClone(repo.data.workouts);
  let conflicts=0;
  await page.route('https://api.github.com/**',route=>{
    const req=route.request();
    if(req.method()==='PUT'&&req.postDataJSON().sha!==repo.sha){
      conflicts++;return route.fulfill({status:409,json:{}});
    }
    return route.fallback();
  });
  await openEdit(page);
  await row.locator('.fw').fill('35');
  repo.data.workouts[0].items[0].n='A';
  repo.sha='note-A';
  await submit();
  await expect.poll(()=>repo.puts.length).toBe(2);
  await ready();
  Object.assign(expected[0].items[0],{n:'A',w:35});
  expect(conflicts).toBe(1);
  expect(repo.data.workouts).toEqual(expected);
  await page.reload();await ready();
  expect(await local()).toEqual(expected);
  expect(await queue()).toEqual([]);
  await openEdit(page);
  await row.locator('.fw').fill('47');
  repo.data.workouts[0].items[0].w=52;
  repo.sha='weight-A';
  const pending=structuredClone(expected[0]);
  pending.items[0].w=47;
  expected[0].items[0].w=52;
  await submit();
  for(const reload of [false,true]){
    if(reload)await page.reload();
    await expect(page.locator('#st')).toContainText('Конфликт');
    await expect(page.locator('#st')).not.toContainText('Сохранено');
    expect((await queue()).map(op=>op.w)).toEqual([pending]);
    expect(repo.data.workouts).toEqual(expected);
    expect(repo.puts).toHaveLength(2);
  }
  expect(conflicts).toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
});
