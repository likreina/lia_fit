import {test,expect,withToken} from '../fixtures.js';

const dated=new Date('2026-12-15T12:00:00+03:00');
const plan={id:'ux03-fixture',name:'QA UX03',src:'manual',start:'2026-12-15',weeks:1,status:'active',
  days:[{name:'QA Day',items:[{ex:'Жим',plan:[{s:3,r:8,raw:'3×8'}]}]}],done:[]};
const hero=page=>page.locator('#ovtoday');

test('UX-03: текущая тренировка важнее плана и открывается без дубля',async({page,repo,errors})=>{
  repo.data.profile={mode:'program',programs:[plan]};
  await withToken(page);
  await page.clock.setFixedTime(dated);
  await page.addInitScript(()=>{
    if(localStorage.getItem('lia_live'))return;
    const cur={title:'QA UX03 Live',t0:Date.now(),gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts:Date.now(),cur,drafts:[]}));
  });
  await page.goto('/app/#progress');
  await expect(hero(page)).toHaveAttribute('data-today-state','live');
  await expect(hero(page).locator('.ovpt')).toHaveText('QA UX03 Live');
  await expect(hero(page).locator('#today-running-sets')).toHaveText('Подходы · 1 из 1');
  await expect(hero(page).locator('.primary')).toHaveCount(1);
  await expect(page.locator('[data-pgstart], .qacts [data-qa=live]')).toHaveCount(0);
  await expect(page.locator('#lvmini')).toBeHidden();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur.t0);
  await hero(page).locator('[data-qa=live]').click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('40');
  await expect(page.locator('#lvbusy')).toBeHidden();
  await page.locator('#lv_min').click();
  await expect(page.locator('#lv')).toBeHidden();
  await expect(hero(page).locator('[data-qa=live]')).toBeFocused();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur.t0)).toBe(before);
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: план открывается в отдельном листе, и у дня один старт',async({page,repo,errors})=>{
  repo.data.profile={mode:'program',programs:[plan]};
  await withToken(page);
  await page.clock.setFixedTime(dated);
  await page.goto('/app/#progress');
  await expect(hero(page)).toHaveAttribute('data-today-state','planned');
  await expect(hero(page).locator('.primary')).toHaveCount(1);
  const open=hero(page).locator('.today-plan-open'), workout=page.locator('#todayPlanSheet');
  await expect(workout).toBeHidden();
  await expect(page.locator('#splash')).toBeHidden();
  await open.click();
  await expect(workout.locator('li')).toContainText('3×8');
  await expect(workout.locator('h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(workout).toBeHidden();
  await expect(open).toBeFocused();
  await hero(page).locator('[data-pgstart]').click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_list')).toContainText('Жим');
  expect(repo.puts).toHaveLength(0);
});

for(const [lang,label] of [['ru','Начать тренировку'],['en','Start workout'],['de','Training starten']]){
  test(`UX-03: новая карточка без плана, 4 размера и две темы · ${lang}`,async({page,repo,errors},info)=>{
    test.skip(info.project.name!=='desktop','CSS-размеры проверяются в том же Chromium');
    repo.data=null;
    await withToken(page);
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/#progress');
    for(const theme of ['light','dark']){
      await page.evaluate(t=>localStorage.setItem('lia_theme',t),theme);
      await page.reload();
      await expect(hero(page)).toHaveAttribute('data-today-state','new');
      await expect(page.locator('html')).toHaveAttribute('lang',lang);
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      const start=hero(page).locator('.primary');
      await expect(start).toHaveText(label);
      for(const width of [320,390,768,1280]){
        await page.setViewportSize({width,height:844});
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const box=await start.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x+box.width).toBeLessThanOrEqual(width);
        if(process.env.DOT_UX03_EVIDENCE) await page.screenshot({path:info.outputPath(`today-${lang}-${theme}-${width}.png`)});
      }
    }
  });
}

test('UX-03: быстрые действия идут перед самочувствием и открывают нужный экран',async({page,repo,errors})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/app/?demo#progress');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const quick=page.locator('#bento .today-quick');
  const order=await page.locator('#bento .today-main').evaluate(el=>[...el.children].map(node=>node.className));
  expect(order.findIndex(x=>x.includes('today-quickbox'))).toBeLessThan(order.findIndex(x=>x.includes('wmood')));
  await expect(quick.locator('a')).toHaveText(['Еда','Вода','Замер','Шаги']);
  for(const a of await quick.locator('a').all()) expect((await a.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await quick.locator('a',{hasText:'Еда'}).click();
  await expect(page.locator('#fdv')).toBeVisible();
  await page.goBack();
  await expect(quick).toBeVisible();
  await quick.locator('a',{hasText:'Вода'}).click();
  await expect(page.locator('#fwater')).toBeFocused();
  await page.goBack();
  await quick.locator('a',{hasText:'Замер'}).click();
  await expect(page.locator('#bv')).toBeVisible();
  await page.goBack();
  await quick.locator('a',{hasText:'Шаги'}).click();
  await expect(page.locator('#sform2')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: настройки видимости синхронизируются и не стирают записи',async({page,repo,errors})=>{
  await withToken(page);
  await page.clock.setFixedTime(dated);
  repo.data.water={'2026-12-15':1250};
  repo.data.food=[{date:'2026-12-15',n:'QA Meal',kcal:530}];
  repo.data.machines=[];repo.data.muscles={}; // canonical empty collections on a normal synced diary
  const before=JSON.stringify(repo.data);
  await page.goto('/app/#progress');
  const panel=page.locator('#todayPrefs'), open=page.locator('#todayMore');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('.today-water')).toContainText('1,25');
  await open.click();
  await expect(panel).toBeVisible();
  for(const name of ['food','water','mood'])await panel.locator('[name='+name+'][value=hide]').check();
  await panel.locator('button[type=submit]').click();
  await expect(panel).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.locator('#bento .tfood,#bento .today-water,#bento .wmood')).toHaveCount(0);
  await expect(page.locator('#bento .today-quick')).toContainText('Еда');
  await page.reload();
  await expect(page.locator('#bento .today-hidden-note')).toBeVisible();
  await open.click();
  await expect(panel.locator('[name=water][value=hide]')).toBeChecked();
  await panel.locator('[name=water][value=show]').check();
  await panel.locator('button[type=submit]').click();
  await expect(page.locator('.today-water')).toContainText('1,25');
  await expect.poll(()=>repo.data.profile.trainingPreferences).toMatchObject({todayFood:'hide',todayWater:'show',todayMood:'hide'});
  const after=structuredClone(repo.data);
  delete after.profile.trainingPreferences;
  expect(after).toEqual(JSON.parse(before));
});

test('UX-03: ошибка записи настроек не скрывает данные и не закрывает окно',async({page,repo,errors})=>{
  await page.goto('/app/?demo#progress');
  await page.locator('#todayMore').click();
  const panel=page.locator('#todayPrefs');
  await page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='lia_today_visibility') throw new DOMException('Test quota','QuotaExceededError');
      return original.call(this,key,value);
    };
  });
  await panel.locator('[name=mood][value=hide]').check();
  await panel.locator('button[type=submit]').click();
  await expect(panel.locator('[role=status]')).toContainText('Не удалось сохранить');
  await expect(panel).toBeVisible();
  await expect(page.locator('#bento .wmood')).toHaveCount(1);
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: сводка, приёмы пищи и фиксированная неделя без дублей',async({page,repo,errors})=>{
  const session={id:'ux03-week',date:'2026-12-14',gym:'A',min:45,items:[{ex:'Жим',w:30,s:3,r:8}]};
  repo.data.workouts=[session];
  repo.data.profile={wgoal:3};
  repo.data.food=[
    {id:'ux03-meal-1',date:'2026-12-15',name:'QA Food A',meal:'breakfast',kcal:120},
    {id:'ux03-meal-2',date:'2026-12-15',name:'QA Food B',meal:'lunch',kcal:260}
  ];
  await withToken(page);
  await page.clock.setFixedTime(dated);
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const summary=page.locator('#bento .today-summary');
  await expect(summary.locator('.today-stat')).toHaveCount(2);
  await expect(summary.locator('#today-stat-train + .today-stat-value .sr')).toHaveText('Тренировок за неделю · 1 из 3');
  await expect(summary.locator('#today-stat-food + .today-stat-value')).toHaveText('380 ккал');
  await expect(page.locator('#bento .today-meals h3')).toContainText('380 ккал');
  await expect(page.locator('#bento .today-meals dl dd')).toHaveText(['120 ккал','260 ккал']);
  const week=page.locator('#bento .today-week');
  await expect(week).toContainText('720 кг');
  await expect(week).toContainText('45 мин');
  await expect(page.locator('#bento #overview-period,#bento .ovgoals,#bento .brecs')).toHaveCount(0);
  await page.locator('#bento .today-week-link').click();
  await expect(page).toHaveURL(/#sports$/);
  await expect(page.locator('#overview-period')).toBeVisible();
  await expect(page.locator('#overview-analytics .ovgoals')).toBeVisible();
  await expect(page.locator('#jheat')).toBeVisible();
  await page.locator('#overview-period').selectOption('30');
  await page.goBack();
  await expect(week).toContainText('Эта неделя');
  await expect(week).toContainText('720 кг');
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: без заданной цели нет вымышленного кольца; самочувствие можно изменить из сводки',async({page,repo,errors})=>{
  repo.data.profile={sex:'m'};
  repo.data.workouts=[{id:'ux03-before',date:'2026-11-01',gym:'A',items:[{ex:'Жим',w:12,s:1,r:8}]}];
  await withToken(page);
  await page.clock.setFixedTime(dated);
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#today-stat-train + .today-stat-value b')).toHaveText('0');
  await expect(page.locator('#bento .today-ring-train')).toHaveCount(0);
  await expect(page.locator('#bento .today-summary a[href="#profile"]')).toHaveText('Задать цель');
  await page.locator('#bento [data-wmood="4"]').click();
  await expect(page.locator('[data-today-mood]')).toHaveText('отлично');
  await expect(page.locator('#bento .wmood')).toHaveCount(0);
  await page.locator('[data-qa=edit-mood]').click();
  await expect(page.locator('#bento [data-wmood="4"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#bento [data-wmood="3"]').click();
  await expect(page.locator('[data-today-mood]')).toHaveText('хорошо');
  await page.reload();
  await expect(page.locator('[data-today-mood]')).toHaveText('хорошо');
  await expect(page.locator('#bento .wmood')).toHaveCount(0);
});

test('UX-03: две колонки только на широком экране, чтение сводки перед карточкой',async({page,repo,errors})=>{
  await page.goto('/app/?demo#progress');
  const summary=page.locator('#bento .today-summary'),hero=page.locator('#ovtoday'),aside=page.locator('#bento .today-aside');
  await expect(summary).toBeVisible();
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:844});
    const [s,h,a]=await Promise.all([summary.boundingBox(),hero.boundingBox(),aside.boundingBox()]);
    expect(s.y).toBeLessThan(h.y);
    if(width>=900) expect(a.x).toBeGreaterThan(h.x+h.width);
    else expect(a.y).toBeGreaterThan(h.y);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('UX-03: авто показывает воду при известной норме без выдуманного объёма',async({page,repo,errors})=>{
  repo.data.profile={w:70};
  repo.data.water={};
  await withToken(page);
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#bento .today-water')).toContainText('За сегодня нет записей о воде');
  await expect(page.locator('#bento .today-water')).not.toContainText('0 л');
});

test('UX-03: выбранный вид спорта открывается из быстрых действий',async({page,repo,errors})=>{
  repo.data.profile={sports:[{id:'strength',freq:2},{id:'run',freq:3}]};
  await withToken(page);
  await page.addInitScript(()=>localStorage.setItem('lia_ctx','run'));
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#ctxs')).toHaveValue('run');
  await expect(page.locator('#bento .today-quick').locator('a,button')).toHaveText(['Бег','Вода','Замер','Шаги']);
  await page.locator('#bento .today-quick [data-qa=sport]').click();
  await expect(page.locator('#aform')).toBeVisible();
  await expect(page.locator('#a_type')).toHaveValue('run');
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: карточка питания использует ту же дневную норму, что и дневник',async({page,repo,errors})=>{
  const day='2026-12-15';
  await withToken(page);
  await page.clock.setFixedTime(dated);
  repo.data.profile={w:70,h:170,by:1990,sex:'f'};
  repo.data.workouts=[{id:'today-burn',date:day,gym:'A',kcal:120,items:[{ex:'Жим',w:30,s:1,r:8}]}];
  repo.data.food=[{id:'today-intake',date:day,name:'QA Food',meal:'breakfast',kcal:380}];
  await page.goto('/app/#progress');
  const nutrition=page.locator('#today-stat-food').locator('..');
  await expect(nutrition.locator('.today-ring-food')).toHaveCount(1);
  const before=(await nutrition.locator('a').textContent()).trim();
  await nutrition.locator('a').click();
  const remaining=page.locator('#fsum .fleft');
  await expect(remaining).toHaveText(before);
  await page.locator('#fburn').check();
  await expect(remaining).not.toHaveText(before);
  const after=(await remaining.textContent()).trim();
  await page.goBack();
  await expect(nutrition.locator('a')).toHaveText(after);
  expect(repo.puts).toHaveLength(0);
});
