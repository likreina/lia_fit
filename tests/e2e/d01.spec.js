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
