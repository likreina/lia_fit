import {test,expect,withToken} from './fixtures.js';

for(const seeded of [false,true]) test(`Journal Repeat preserves local draft · ${seeded}`,async({page,repo,errors})=>{
  const source=repo.data.workouts.find(w=>!w.arch && w.items?.length);
  expect(source).toBeTruthy();
  repo.data.workouts=[source];
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#splash')).toHaveCount(0);
  await page.locator('#wk [data-card]').first().click();
  const repeat=page.locator('#workoutCard [data-cp]').first();
  await expect(repeat).toBeVisible();
  const marker='Синтетический черновик для повтора из журнала';
  const raw=await page.evaluate(({seeded,marker})=>{
    if(!seeded){localStorage.removeItem('lia_draft');return null;}
    const raw=JSON.stringify({date:'2026-01-17',gym:'',t:Date.now(),rows:[{sel:'__new',exn:marker,w:'17',s:'2',r:'8',l:'',n:'',mc:''}]});
    localStorage.setItem('lia_draft',raw);return raw;
  },{seeded,marker});
  await repeat.click();
  if(seeded){
    const resume=page.locator('#msg').getByRole('button',{name:'Продолжить черновик',exact:true});
    await expect(resume).toBeVisible();
    await expect(page.locator('#ov')).toBeHidden();
    expect(await page.evaluate(()=>localStorage.getItem('lia_draft'))).toBe(raw);
    await resume.click();
    await expect(page.locator('#ov')).toBeVisible();
    await expect(page.locator('#rows .exn').first()).toHaveValue(marker);
    await expect(page.locator('#fd')).toHaveValue('2026-01-17');
    expect(await page.evaluate(()=>localStorage.getItem('lia_draft'))).toBe(raw);
  }else{
    await expect(page.locator('#ov')).toBeVisible();
    await expect(page.locator('#rows .row')).toHaveCount(source.items.length);
    expect(await page.evaluate(()=>localStorage.getItem('lia_draft'))).toBeNull();
  }
  expect(repo.puts).toHaveLength(0);
});
