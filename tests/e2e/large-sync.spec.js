import {workoutBase} from '../../assets/js/core.js';
import {test,expect,withToken} from './fixtures.js';

test('F1 · два клиента, большой снимок, 409, офлайн и повторный вход',async({page,context,errors,repo})=>{
  test.setTimeout(90000);
  const original={id:'original',date:'2026-12-01',items:[{ex:'Test',iid:'line',pi:'plan',wt:'arm',nd:1,grip:'rev',future:{x:[0,null]},w:20,s:1,r:8}]};
  const data={v:2,workouts:[original],body:[],profile:{pad:'x'.repeat(6*1024*1024)}};
  let sha='a'.repeat(40),offline=false,puts=0,blobs=0,conflicts=0;
  const route=async r=>{
    const req=r.request();
    if(offline)return r.abort();
    if(req.method()==='PUT'){
      const body=req.postDataJSON();
      if(!conflicts){
        expect(body.sha).toBe(sha);
        conflicts++;
        data.workouts.push({...original,id:'second'});
        sha='b'.repeat(40);
      }
      if(body.sha!==sha)return r.fulfill({status:409,json:{}});
      Object.assign(data,JSON.parse(Buffer.from(body.content,'base64').toString()));
      puts++;
      sha='c'.repeat(40);
      return r.fulfill({json:{content:{sha}}});
    }
    const buf=Buffer.from(JSON.stringify(data));
    if(req.url().includes('/git/blobs/')){
      blobs++;
      expect(req.url()).toContain('/git/blobs/'+sha);
      return r.fulfill({json:{sha,size:buf.length,encoding:'base64',content:buf.toString('base64')}});
    }
    return r.fulfill({json:{sha,size:buf.length,encoding:'none',content:''}});
  };
  await withToken(page);
  await page.route('https://api.github.com/**',route);
  await page.goto('/app/#journal');
  const ready=p=>expect(p.locator('#st')).toHaveAttribute('data-s','ok',{timeout:15000});
  await ready(page);
  await expect(page.locator('[data-id="original"]').first()).toBeVisible();
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await ready(page);
  expect(blobs).toBe(1);
  offline=true;
  await page.locator('#wk [data-card]').first().click();
  const more=page.locator('#workoutDetailActions #routeMore');
  if(await more.isVisible()){
    await more.click();
    await page.locator('#routeMenu [data-ed]').click();
  }else await page.locator('#workoutDetailBody [data-ed]').click();
  const expected=structuredClone(original);
  expected.date='2026-12-02';expected.items[0].w=22;
  await page.locator('#rows .fw').first().fill('22');
  await page.locator('#fd').fill('2026-12-02');
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#st')).toHaveAttribute('data-s','bad');
  const pending=await page.evaluate(()=>localStorage.lia_pend);
  expect(JSON.parse(pending)).toEqual([{t:'up',w:expected,before:workoutBase(original,expected)}]);
  await page.reload();
  await expect(page.locator('#st')).toHaveAttribute('data-s','bad');
  await expect(page.locator('#wk [data-id="original"]')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.lia_pend)).toBe(pending);
  offline=false;
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await ready(page);
  expect(conflicts).toBe(1);
  expect(puts).toBe(1);
  expect(data.workouts.find(w=>w.id==='original')).toEqual(expected);
  expect(await page.evaluate(()=>localStorage.lia_pend)).toBe('[]');
  const other=await context.newPage();
  await withToken(other);
  await other.route('https://api.github.com/**',route);
  await other.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
  await other.goto('http://127.0.0.1:'+new URL(page.url()).port+'/app/#journal');
  await ready(other);
  await expect(other.locator('#wk article[data-id]')).toHaveCount(2);
  const stored=await other.evaluate(async()=>{
    const db=await new Promise(resolve=>{
      const req=indexedDB.open('strebivo-diary');req.onsuccess=()=>resolve(req.result);
    });
    return new Promise(resolve=>{
      const req=db.transaction('snapshots').objectStore('snapshots').get(localStorage.lia_large);
      req.onsuccess=()=>resolve(req.result.workouts.find(w=>w.id==='original'));
    });
  });
  expect(stored).toEqual(expected);
  expect(data.profile.pad.length).toBe(6*1024*1024);
  expect(repo.puts).toHaveLength(0);
});

test('F3 · повтор старой копии, правка и удаление одной из тренировок за дату',async({page,repo,errors})=>{
  await withToken(page);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/app/#journal');
  const saved=()=>expect(page.locator('#st')).toContainText('Сохранено');
  await saved();
  const row={date:'2026-12-01',gym:'A',items:[{ex:'Test',s:2,w:10,r:8}]};
  const rows=[row,{...row,gym:'B'},{...row,id:'w-2026-12-01',gym:'C'}];
  const ids=['w-2026-12-01-2','w-2026-12-01-3','w-2026-12-01'];
  for(let i=1;i<=2;i++){
    // F2: замена дневника копией идёт только после предпросмотра и подтверждения
    await page.locator('#imp').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rows))});
    await expect(page.locator('#fixt')).toHaveText('Заменить дневник копией?');
    await page.locator('#fixok').click();
    await expect.poll(()=>repo.puts.length).toBe(i);
    await saved();
    expect(repo.data.workouts.map(w=>w.id)).toEqual(ids);
  }
  await page.reload();
  await saved();
  await page.locator('#wk [data-card="'+ids[0]+'"]').click();
  await page.locator('#workoutDetailBody [data-ed]').click();
  await page.locator('#fd').fill('2026-12-02');
  await page.locator('#form button[type=submit]').click();
  await expect.poll(()=>repo.puts.length).toBe(3);
  await saved();
  expect(repo.data.workouts).toHaveLength(3);
  expect(repo.data.workouts.find(w=>w.id===ids[0]).date).toBe('2026-12-02');
  await page.goto('/app/#journal');
  await page.locator('#wk [data-card="'+ids[1]+'"]').click();
  const del=page.locator('#workoutDetailBody [data-del]');
  if(!await del.isVisible())await page.locator('#workoutDetailBody .xmore summary').click();
  page.once('dialog',d=>d.accept());
  await del.click();
  await expect.poll(()=>repo.puts.length).toBe(4);
  await page.reload();
  await saved();
  expect(repo.data.workouts.map(w=>w.id).sort()).toEqual([ids[0],ids[2]].sort());
  expect(repo.data.workouts.find(w=>w.id===ids[2])).toEqual(rows[2]);
});

test('F2 · отказ от замены копией оставляет дневник и облако как были',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const before=JSON.stringify(repo.data),puts=repo.puts.length;
  const rows=[{date:'2026-12-01',gym:'A',items:[{ex:'Test',s:2,w:10,r:8}]}];
  await page.locator('#imp').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rows))});
  await expect(page.locator('#fixt')).toHaveText('Заменить дневник копией?');
  await page.locator('#fixno').click();
  await expect(page.locator('#fixv')).toBeHidden();
  await expect(page.locator('.msg',{hasText:'Копия загружена'})).toHaveCount(0);
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(repo.puts.length).toBe(puts);
  expect(JSON.stringify(repo.data)).toBe(before);
});
