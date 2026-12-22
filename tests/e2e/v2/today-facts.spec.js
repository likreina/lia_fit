import {test,expect,withToken} from '../fixtures.js';

const date='2026-12-15',yesterday='2026-12-14';
const now=new Date(date+'T12:00:00+03:00');
const strength=(id='fact-strength',d=date)=>({id,date:d,gym:'A',min:45,items:[{ex:'Жим',w:30,s:3,r:8}]});
const running={id:'fact-run',date,type:'run',sport:'run',min:24,km:4};
const sports=[{id:'strength',freq:2},{id:'run',freq:3}];
const plan={id:'fact-program',name:'QA Program',src:'manual',start:date,weeks:1,status:'active',
  days:[{name:'QA Train',items:[{ex:'Жим',plan:[{s:3,r:8,raw:'3×8'}]}]}],done:[]};
const hero=page=>page.locator('#ovtoday');
const rows=page=>hero(page).locator('.today-done-row');
async function boot(page,sport='all'){
  await withToken(page);
  await page.clock.setFixedTime(now);
  await page.addInitScript(ctx=>{localStorage.setItem('lia_ctx',ctx);localStorage.setItem('lia_lang','ru');},sport);
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
}

test('UX-03: одна силовая тренировка — факт, подходы, объём, ссылка без красного действия',async({page,repo,errors})=>{
  repo.data.profile={mode:'program',programs:[plan]};
  repo.data.workouts=[strength()];
  await boot(page);
  await expect(hero(page)).toHaveAttribute('data-today-state','done');
  await expect(hero(page)).toContainText('Сегодня тренировка записана');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('45 мин');
  await expect(rows(page)).toContainText('720 кг');
  await expect(rows(page)).toContainText('3 подхода');
  // Макет: под записанной тренировкой — следующий день программы со своим стартом.
  await expect(hero(page).locator('.primary')).toHaveText('Начать тренировку');
  await expect(hero(page).locator('.today-plan-day')).toContainText('QA Train');
  await expect(hero(page)).not.toContainText('завтра');
  await rows(page).getByRole('link',{name:'Открыть: Силовые'}).click();
  await expect(page).toHaveURL(/#journal\?workout=fact-strength$/);
  await expect(page.locator('#workoutCard')).toBeVisible();
  await page.goBack();
  await expect(hero(page)).toHaveAttribute('data-today-state','done');
  await hero(page).getByRole('button',{name:'+ Другой вид спорта'}).click();
  await expect(page.locator('#spkv')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: день с силовой и бегом показывает ровно два записанных факта, не план',async({page,repo,errors})=>{
  repo.data.profile={sports,acts:[running],mode:'program',programs:[plan],wgoal:3};
  repo.data.workouts=[strength(),{...strength('archived'),arch:true},strength('not-yet','2026-12-16')];
  await boot(page);
  await expect(hero(page)).toHaveAttribute('data-today-state','multiple');
  await expect(rows(page).locator('p')).toContainText(['Силовые','Бег']);
  await expect(rows(page).nth(1)).toContainText('4 км');
  await expect(rows(page).nth(1)).toContainText('24:00');
  await expect(hero(page).locator('[data-pgstart]')).toHaveCount(1);
  await expect(page.locator('[data-qa=week-goal] .sr')).toHaveText('Тренировок за неделю · 2 из 5');
  await rows(page).getByRole('link',{name:'Открыть: Бег'}).click();
  await expect(page).toHaveURL(/#journal\?sport=run&startDate=2026-12-15&endDate=2026-12-15$/);
  await expect(page.locator('#wk .wact')).toHaveCount(1);
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: в выбранном беге учитывается бег, неизвестные число подходов и дистанция не рисуются',async({page,repo,errors})=>{
  repo.data.profile={sports,acts:[{...running,km:0,min:0}]};
  repo.data.workouts=[strength()];
  await boot(page,'run');
  await expect(hero(page)).toHaveAttribute('data-today-state','done');
  await expect(rows(page).locator('p')).toContainText('Бег');
  await expect(rows(page)).not.toContainText(/0 км|0:00|подход| т$| кг/);
  await hero(page).getByRole('button',{name:'Ещё тренировка'}).click();
  await expect(page.locator('#aform')).toBeVisible();
  await expect(page.locator('#a_type')).toHaveValue('run');
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: реальная история без пригодной подсказки всё равно самостоятельный режим',async({page,repo,errors})=>{
  repo.data.profile={};
  repo.data.workouts=[{id:'qa-empty-history',date:yesterday,gym:'A',items:[]}];
  await boot(page);
  await expect(hero(page)).toHaveAttribute('data-today-state','self');
  await expect(hero(page)).toContainText('Последняя тренировка: 14 декабря');
  await expect(hero(page)).not.toContainText(/по плану|отдохнуть|предыдущий понедельник/i);
  await expect(hero(page).locator('[data-ovday]')).toHaveCount(0);
  await expect(hero(page).getByRole('button',{name:'Начать тренировку'})).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: самостоятельный повтор берёт реальную запись истории',async({page,repo,errors})=>{
  repo.data.profile={};
  repo.data.workouts=[strength('qa-history',yesterday)];
  await boot(page);
  await expect(hero(page)).toHaveAttribute('data-today-state','self');
  await expect(hero(page)).toContainText('Жим');
  await hero(page).getByRole('button',{name:'Повторить тренировку'}).click();
  await expect(page.locator('#lv_list')).toContainText('Жим');
  await expect(page.locator('#lv')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: незавершённая тренировка сохраняет приоритет перед двумя фактами без дубля',async({page,repo,errors})=>{
  repo.data.profile={sports,acts:[running],mode:'program',programs:[plan]};
  repo.data.workouts=[strength()];
  await page.addInitScript(ts=>{
    if(localStorage.getItem('lia_live'))return;
    const cur={v:2,title:'QA Current',day:'2026-12-15',t0:ts,gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts,cur,drafts:[]}));
  },now.getTime());
  await boot(page);
  await expect(hero(page)).toHaveAttribute('data-today-state','live');
  await expect(hero(page)).toContainText('QA Current');
  await expect(rows(page)).toHaveCount(0);
  await expect(page.locator('#lvmini')).toBeHidden();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur.t0);
  await hero(page).getByRole('button',{name:'Продолжить тренировку'}).click();
  await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('40');
  await page.locator('#lv_min').click();
  await expect(hero(page)).toHaveAttribute('data-today-state','live');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur.t0)).toBe(before);
  expect(repo.puts).toHaveLength(0);
});

for(const v of ['auto','show','hide']){
  test('PS01 permissions: active workout accessible under '+v,async({page,repo,errors})=>{
    repo.data.profile={sports,acts:[running],trainingPreferences:{todayFood:v,todayWater:v,todayMood:v==='hide'?'hide':'show'}};
    repo.data.workouts=[strength()];
    await page.addInitScript(({ts,date})=>{
      const cur={v:2,title:'QA remains accessible',day:date,t0:ts,gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
      localStorage.setItem('lia_live',JSON.stringify({ts,cur,drafts:[]}));
    },{ts:now.getTime(),date});
    await boot(page);
    await expect(hero(page)).toHaveAttribute('data-today-state','live');
    await hero(page).getByRole('button',{name:'Продолжить тренировку'}).press('Enter');
    await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('40');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
