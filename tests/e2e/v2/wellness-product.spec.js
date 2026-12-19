import {test,expect} from '../fixtures.js';

const day='2026-12-10',prior='2026-12-09',old='2026-10-01';
const body=(id,date,patch={})=>({id,date,w:62.35,waist:70.4,n:'',...patch});
const food=(id,date,kcal)=>({id,date,name:'QA '+id,meal:'lunch',g:100,k100:kcal,p100:0,f100:0,c100:0});
const blank=()=>({workouts:[],body:[],muscles:{},machines:[],profile:{wgoal:3},food:[],water:{}});
async function start(page,repo,hash,{width=390,height=844,lang='ru',theme='light',data={},well=null,cycle=null}={}){
  repo.data={...blank(),...data};
  await page.setViewportSize({width,height});
  // Keep all app I/O on loopback or the fixture's in-memory GitHub interceptor.
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
  });
  await page.addInitScript(({lang,theme,well,cycle})=>{
    if(sessionStorage.getItem('wellness-v2-started'))return;
    sessionStorage.setItem('wellness-v2-started','1');
    for(const [k,value] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,value);
    if(well)localStorage.setItem('t:lia_well',JSON.stringify(well));
    if(cycle)localStorage.setItem('t:lia_cycle',JSON.stringify(cycle));
  },{lang,theme,well,cycle});
  await page.clock.setFixedTime(new Date(day+'T12:00:00Z'));
  await page.goto('/test/app/#'+hash);
  await ready(page,lang);
}
async function ready(page,lang='ru'){
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).not.toHaveClass(/\bboot\b/);
}
const noPageOverflow=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
const draftOps=page=>page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'));
const dateButton=(page,date)=>page.locator('#uxFoodWeek [data-food-date="'+date+'"]');

test('UX20 · weekly food detects a real zero, missing day and recorded-only average',async({page,repo,errors},info)=>{
  await start(page,repo,'food',{width:320,height:568,data:{food:[food('zero',prior,0),food('known','2026-12-08',500)]}});
  const sums=page.locator('#fsum'),nutrition=page.locator('#tab-food');
  await expect(nutrition).toBeVisible();
  await expect(sums).toHaveAttribute('data-state','empty');
  await expect(sums.locator('.fkc')).toHaveCount(0);
  await expect(sums.locator('.fleft')).toHaveText('За этот день ничего не записано');
  await expect(sums.locator('.fcalc')).toHaveCount(0);
  await expect(dateButton(page,prior)).toHaveAccessibleName(/Есть записи/);
  await dateButton(page,prior).press('Enter');
  await expect(dateButton(page,prior)).toBeFocused();
  await expect(sums.locator('.fkc b')).toHaveText('0');
  await expect(nutrition.locator('.fmeal').filter({hasText:'Обед'})).toContainText('0 ккал');
  await expect(page.locator('#fpsum .fpgrid')).toContainText('250 ккал');
  await expect(page.locator('#fpsum')).toContainText('учтено дней: 2 из 7');
  await nutrition.locator('[data-fp="91"]').click();
  await expect(page.locator('#fpsum')).toContainText('учтено дней: 2 из 91');
  await expect(nutrition.locator('[data-fp="91"]')).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>page.locator('#fch rect').evaluateAll(rows=>rows.some(r=>Number(r.getAttribute('width'))>0)&&rows.every(r=>Number(r.getAttribute('width'))>=0))).toBe(true);
  await noPageOverflow(page);
  await page.screenshot({path:info.outputPath('nutrition-320-ru.png')});
  expect(await draftOps(page)).toEqual([]);
  expect(repo.puts).toEqual([]);
});

test('UX20 · real synthetic food Save and reload leave one entry on the selected day',async({page,repo,errors})=>{
  await start(page,repo,'food',{data:{food:[food('other-day',prior,245)]}});
  const tab=page.locator('#tab-food');
  await expect(tab.locator('#fsum')).toHaveAttribute('data-state','empty');
  await tab.locator('[data-fadd="lunch"]').click();
  const form=page.locator('#fdform');
  await expect(form).toBeVisible();
  await form.locator('#fd_q').fill('QA фактическая порция');
  await form.locator('#fd_g').fill('100');
  await form.locator('#fd_k').fill('123');
  await form.locator('button[type="submit"]').click();
  await expect(form).toBeHidden();
  const meal=tab.locator('.fmeal').filter({hasText:'Обед'});
  await expect(meal).toContainText('QA фактическая порция');
  expect((await draftOps(page)).filter(op=>op.t==='fup')).toHaveLength(1);
  await page.reload();await ready(page);
  await expect(meal.getByRole('button',{name:'QA фактическая порция'})).toHaveCount(1);
  await expect(meal).toContainText('123 ккал');
  await expect(tab.locator('#fsum .fkc b')).toHaveText('123');
  expect(repo.puts).toEqual([]);
});

test('UX15 · new diary, one precise measurement, reload, filtered history and an empty period',async({page,repo,errors})=>{
  await start(page,repo,'body',{width:320,height:568});
  const tab=page.locator('#tab-body'),history=tab.locator('#btb');
  await expect(tab.locator('#uxBodyEmpty')).toContainText('Замеров пока нет');
  await expect(tab.locator('#bwnow')).toBeHidden();
  await tab.locator('#uxBodyEmpty').getByRole('button',{name:'Записать замер'}).click();
  const form=page.locator('#bform');
  await form.locator('#b_w').fill('62,35');
  await form.locator('button[type="submit"]').click();
  await expect(form).toBeHidden();
  await expect(tab.locator('#uxBodyOne')).toBeVisible();
  await expect(history).toContainText('62,35');
  expect((await draftOps(page)).filter(op=>op.t==='bup')).toHaveLength(1);
  await page.reload();await ready(page);
  await expect(history).toContainText('62,35');
  await tab.locator('#bper [data-bp="custom"]').click();
  await tab.locator('#bp_t').fill(old);
  await expect(tab.locator('#uxBodyEmpty')).toContainText('За выбранный период замеров нет');
  await expect(history).toBeHidden();
  await tab.locator('#bper [data-bp="all"]').click();
  await expect(history).toContainText('62,35');
  await noPageOverflow(page);
  expect(repo.puts).toEqual([]);
});

test('UX15 · one range constrains the displayed chart and actual history table',async({page,repo,errors},info)=>{
  await start(page,repo,'body',{lang:'de',theme:'dark',width:768,height:1024,data:{
    body:[body('qa-old',old,{w:64.25}),body('qa-recent',prior,{w:62.35})]}});
  const tab=page.locator('#tab-body'),table=tab.locator('#btb');
  await expect(table).toContainText('64,25');
  await tab.getByRole('button',{name:'Woche',exact:true}).click();
  await expect(table).toContainText('62,35');
  await expect(table).not.toContainText('64,25');
  await expect(tab.locator('#uxBodyOne')).toBeVisible();
  await expect(tab.locator('#bper [data-bp="7"]')).toHaveAttribute('aria-pressed','true');
  await noPageOverflow(page);
  await page.screenshot({path:info.outputPath('measurements-768-de-dark.png')});
  expect(repo.puts).toEqual([]);
});

const marks=Object.fromEntries(Array.from({length:7},(_,i)=>['2026-12-'+String(i+4).padStart(2,'0'),{mood:i<3?'4':i<6?'1':'3',sleep:'3'}]));
const lifts=Object.keys(marks).map((date,i)=>({id:'qa-rx-'+i,date,gym:'A',
  items:[{ex:i<3?'Ягодичный мост':'Подтягивания в гравитроне',s:1,r:8,w:45}]}));
test('UX17 · exact existing strength, count gate, direct route and keyboard out of selected date',async({page,repo,errors},info)=>{
  await start(page,repo,'sports',{width:320,height:568,well:{v:1,days:{...marks,[old]:{mood:'2'}}},data:{workouts:lifts}});
  const sections=page.locator('#subToggle');
  await sections.click();
  await expect(sections).toHaveAttribute('aria-expanded','true');
  await page.locator('#subw').getByRole('link',{name:'Восстановление',exact:true}).click();
  await expect(page).toHaveURL(/#recovery$/);
  const rx=page.locator('#recoveryView');
  await expect(rx.locator('.rx-bars').first().locator('span')).toHaveCount(28);
  await expect(rx.getByText(/Отмечено дней.*7 \/ 28/)).toBeVisible();
  const strength=rx.getByRole('table').first();
  await expect(strength.getByRole('row',{name:/отлично/})).toContainText('100 %');
  await expect(strength.getByRole('row',{name:/плохо/})).toContainText('Мало данных');
  await expect(strength.getByRole('row',{name:/так себе/})).not.toContainText('%');
  await expect(rx.getByText('Цикл не отслеживается')).toBeVisible();
  const backDay=rx.getByRole('button',{name:'Предыдущий день'});
  await backDay.press('Space');await expect(backDay).toBeFocused();
  await expect(rx.getByRole('status')).toContainText('Тренировка');
  await rx.getByRole('button',{name:'Предыдущий период'}).click();
  await expect(rx.getByRole('link',{name:'Отметить сейчас'})).toBeVisible();
  await rx.getByRole('button',{name:'Следующий период'}).click();
  await expect(strength.getByRole('row',{name:/отлично/})).toContainText('100 %');
  await page.reload();await ready(page);
  await expect(rx.getByText('Настроение',{exact:true})).toBeVisible();
  await page.goto('/test/app/#progress');await ready(page);
  const mood=page.getByRole('link',{name:'Самочувствие',exact:true});
  await expect(mood).toBeVisible();
  await expect(page.locator('[data-qa=edit-mood]')).toBeVisible();
  for(let i=0;i<60&&!(await mood.evaluate(el=>el===document.activeElement));i++)await page.keyboard.press('Tab');
  await expect(mood).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#recovery$/);
  await expect(rx.getByText('Настроение',{exact:true})).toBeVisible();
  await noPageOverflow(page);
  await page.screenshot({path:info.outputPath('recovery-320-ru.png')});
  expect(repo.puts).toEqual([]);
  expect(await draftOps(page)).toEqual([]);
});

test('UX17 · cycle-enabled and sparse data do not invent percentages or migrate storage',async({page,repo,errors})=>{
  await start(page,repo,'recovery',{width:1280,height:800,lang:'en',well:{v:1,days:{[day]:{mood:'4',stress:'3'}}},
    cycle:{on:true,days:{},periods:[{start:prior}]}});
  const rx=page.locator('#recoveryView');
  await expect(rx.getByText(/Shown after a week/)).toBeVisible();
  await expect(rx.getByText(/Not enough data/)).toBeVisible();
  await expect(rx.getByRole('table')).toHaveCount(0);
  await expect(rx.getByText('Cycle tracking is off')).toHaveCount(0);
  expect(await page.evaluate(d=>JSON.parse(localStorage['t:lia_well']).days[d],day)).toEqual({mood:'4',stress:'3'});
  expect(repo.puts).toEqual([]);
});
