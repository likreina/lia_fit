
import {env} from 'node:process';
import {test,expect,withToken,choosePeriod} from '../fixtures.js';

const cases=[
  [320,568,'ru','light'],[320,568,'de','dark'],[360,780,'en','dark'],
  [375,812,'de','light'],[390,844,'en','light'],[393,852,'ru','dark'],
  [414,896,'de','dark'],[430,932,'ru','light'],[768,1024,'de','light'],
  [1024,800,'en','dark'],[1440,900,'ru','light'],
];
const labels={
  ru:['Тренировки','Тоннаж','Время','рекордов','Длительность не записана'],
  en:['Workouts','Tonnage','Time','Records','Duration not recorded'],
  de:['Trainings','Tonnage','Zeit','Rekorde','Dauer nicht erfasst'],
};
const workout=(id,date,metrics={})=>({id,date,gym:'QA',items:[{ex:'Ягодичный мост',w:35,r:8,s:3}],...metrics});
const fixed=new Date('2026-12-13T13:00:00+03:00'); // воскресенье: вся календарная неделя уже позади

for(const [width,height,lang,theme] of cases){
  test(`A1.1-06 compact summary · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(fixed);
    repo.data.workouts=[workout('qa-timed','2026-12-13',{dur:52,kcal:240,hr:120}),workout('qa-untimed','2026-12-12')];
    repo.data.profile.sports=[{id:'strength'},{id:'run'}];
    repo.data.profile.acts=[];
    await withToken(page);
    await page.addInitScript(([l,t])=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_theme',t);localStorage.setItem('lia_disc','1');},[lang,theme]);
    await page.goto('/app/#sports');
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});

    const view=page.locator('#overview-analytics'), primary=view.locator('.pvo-scoreboard'), toolbar=page.locator('.pvo-toolbar');
    const period=toolbar.locator('#overview-period'),sport=toolbar.locator('#overview-sport-button');
    const value=i=>primary.locator(':scope > div').nth(i).locator('dd').first();
    if(env.DOT_QA_CAPTURE) await page.screenshot({path:info.outputPath('progress-summary.png'),scale:'css'});
    const g=await view.evaluate(n=>{
      const bounds=n.querySelector('.pvo-scoreboard').getBoundingClientRect();
      const rail=document.querySelector('.pvo-filter-rail');
      const railBounds=rail.getBoundingClientRect();
      const controls=[...rail.querySelectorAll('button,select')].filter(x=>x.getClientRects().length).map(x=>x.getBoundingClientRect());
      const middle=r=>r.top+r.height/2;
      const row=[...n.querySelector('.pvo-scoreboard').children].map(x=>x.getBoundingClientRect());
      return {
        oneRow:controls.every(r=>Math.abs(middle(r)-middle(controls[0]))<2),
        ordered:controls.every(r=>r.bottom<=bounds.top)&&row[0].left<row[1].left&&(innerWidth>=600?row[1].left<row[2].left:row[0].top<row[2].top),
        hitSizes:controls.every(r=>r.width>=44&&r.height>=44&&r.left>=railBounds.left&&r.right<=railBounds.right+1),
        noClipping:[...n.querySelectorAll('.pvo-scoreboard :is(dt,dd)')].every(e=>e.scrollWidth<=e.clientWidth+1)&&document.documentElement.scrollWidth<=document.documentElement.clientWidth,
        noInvisibleControls:rail.scrollWidth===rail.clientWidth,
      };
    });
    expect(g).toEqual({oneRow:true,ordered:true,hitSizes:true,noClipping:true,noInvisibleControls:true});
    const words=labels[lang];
    await expect(primary.locator('dt')).toHaveText(words.slice(0,4));
    const timeLabel=primary.locator('dt').nth(2);
    expect(await timeLabel.evaluate(label=>{
      const range=document.createRange();range.selectNodeContents(label);
      return new Set([...range.getClientRects()].map(r=>Math.round(r.bottom))).size===1; // первая буква рисуется отдельно
    })).toBe(true);
    await expect(value(0)).toHaveText(/^2 \/ \d+$/);
    await expect(value(1)).toHaveText(/^1[,.]7/);
    await expect(value(2)).toHaveText(/52/);
    await expect(value(3)).toHaveText('0');
    await expect(view.locator('.pvo-extra-metrics dd')).toHaveText([/240/,'120']);
    await expect(view.locator('a[href="#recovery"]')).toHaveCount(0);
    await expect(period.locator('option')).toHaveCount(5);
    await expect(period).toHaveValue('7');
    // с 1024 px вместо списка — сегменты: фокус идёт с последнего из них на вид спорта
    const wide=width>=1024, segment=v=>toolbar.locator(`.pvo-seg [data-per="${v}"]`);
    if(wide) await expect(segment(7)).toHaveAttribute('aria-pressed','true');
    const before=wide?segment('custom'):period;
    await before.focus();
    await page.keyboard.press('Tab');
    await expect(sport).toBeFocused();
    await page.keyboard.press('Enter');
    await page.locator('#overviewSportSheet [data-pvo-choice=run]').click();
    await expect(sport).toBeFocused();
    await expect(sport).toHaveAttribute('data-sport','run');
    await page.keyboard.press('Enter');
    await page.locator('#overviewSportSheet [data-pvo-choice=all]').click();
    await page.keyboard.press('Shift+Tab');
    await expect(before).toBeFocused();
    const chosen=await choosePeriod(page,'custom');
    await expect(period).toHaveValue('custom');
    await expect(chosen).toBeFocused();
    await page.locator('#op_f').fill('2026-12-12');
    await page.locator('#op_t').fill('2026-12-12');
    await expect(value(0)).toHaveText('1');
    await expect(value(2)).toHaveText('—');
    await expect(primary.locator(':scope > div').nth(2)).toContainText(words[4]);
    await expect(view.locator('.pvo-extra-metrics')).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}

test('UX-11 quarter and year preserve the existing inclusive calendar bounds',async({page,repo,errors})=>{
  await page.clock.setFixedTime(new Date('2026-12-14T13:00:00+03:00')); // скользящие окна, не неделя
  repo.data.workouts=[
    workout('qa-future','2026-12-15',{dur:99}),
    workout('qa-today','2026-12-14',{dur:4}),
    workout('qa-quarter-edge','2026-09-14',{dur:12}),
    workout('qa-before-quarter','2026-09-13',{dur:36}),
    workout('qa-year-edge','2025-12-14',{dur:7}),
    workout('qa-before-year','2025-12-13',{dur:96}),
  ];
  repo.data.profile.acts=[];
  await withToken(page);
  await page.goto('/app/#sports');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
  const view=page.locator('#overview-analytics'), range=view.locator('.pvo-metrics-range'),select=page.locator('#overview-period');
  for(const [preset,name,from,n,duration] of [
    [91,'3 месяца','2026-09-14','2',16],[365,'Год','2025-12-14','4',59],
  ]){
    await expect(select.locator('option[value="'+preset+'"]')).toHaveText(name);
    const chosen=await choosePeriod(page,preset);
    await expect(select).toHaveValue(String(preset));
    await expect(chosen).toBeFocused();
    await expect(range).toHaveAttribute('data-from',from);
    await expect(range).toHaveAttribute('data-to','2026-12-14');
    await expect(view.locator('.pvo-scoreboard > div').first().locator('dd').first()).toHaveText(new RegExp('^'+n+' /'));
    await expect(view.locator('.pvo-scoreboard > div').nth(2).locator('dd')).toHaveText(new RegExp('^'+duration+' '));
    await expect(view.locator('.pvo-active-days')).toContainText(n);
    await expect(view.locator('.pvo-goal')).toHaveText('Цель на период');
  }
  await expect(page.locator('#jheat')).toContainText('Все виды');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('weight and tonnage charts reflect the selected dates without a reserved chart row',async({page,repo,errors})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=[workout('qa-card','2026-12-13',{dur:52})];
  repo.data.body=[{date:'2026-12-04',w:58},{date:'2026-12-13',w:56.7}];
  repo.data.profile.steps={'2026-11-25':5010};
  await withToken(page);
  await page.goto('/app/#sports');
  const weight=page.locator('.pvo-weight'),trend=page.locator('.pvo-load');
  await expect(weight.locator('.kv')).toContainText('56,7');
  await expect(weight.locator('svg')).toHaveCount(0);
  await choosePeriod(page,30);
  await expect(weight.locator('svg')).toBeVisible();
  const gap=await weight.evaluate(n=>n.querySelector('svg').getBoundingClientRect().top-n.querySelector('.kv').getBoundingClientRect().bottom);
  expect(gap).toBeLessThan(24);
  await expect(trend.locator('svg')).toBeVisible();
  await choosePeriod(page,'custom');
  await page.locator('#op_f').fill('2026-12-03');
  await page.locator('#op_t').fill('2026-12-07');
  await expect(weight.locator('.kv')).toContainText('58');
  await expect(weight.locator('.kv')).not.toContainText('56,7');
  await expect(trend).toHaveCount(0);
  await expect(page.locator('.pvo-result')).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('the period highlight links to the exact record, with no record borrowed from another interval',async({page,repo,errors})=>{
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=[
    workout('qa-first','2026-12-04',{items:[{ex:'Ягодичный мост',w:30,r:8,s:3}]}),
    workout('qa-record','2026-12-06',{items:[{ex:'Ягодичный мост',w:40,r:8,s:3}]}),
    workout('qa-latest','2026-12-13',{items:[{ex:'Ягодичный мост',w:35,r:8,s:3}]}),
  ];
  repo.data.profile.acts=[];
  await withToken(page);
  await page.goto('/app/#sports');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const result=page.locator('.pvo-result'), records=page.locator('.pvo-scoreboard > div').nth(3).locator('dd');
  await expect(records).toHaveText('0');
  await expect(result).toHaveCount(0);
  await choosePeriod(page,30);
  await expect(records).toHaveText('1');
  await expect(result.getByRole('link')).toHaveAttribute('href','#journal?workout=qa-record');
  await result.getByRole('link').click();
  await expect(page.locator('#workoutCard article')).toHaveAttribute('data-id','qa-record');
  await expect(page.locator('#workoutCard article')).toContainText('40 кг');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});
