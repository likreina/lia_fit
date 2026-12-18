import {env} from 'node:process';
import {test,expect,withToken} from '../fixtures.js';

const cases=[
  [320,568,'ru','light'],[320,568,'de','dark'],[390,844,'en','light'],[390,844,'ru','dark'],
  [768,1024,'de','light'],[768,1024,'en','dark'],[1280,800,'ru','light'],[1280,800,'de','dark'],
];
const labels={
  ru:['Тренировок','Время','Активных дней','Длительность не записана'],
  en:['Workouts','Time','Active days','Duration not recorded'],
  de:['Trainings','Zeit','Aktive Tage','Dauer nicht erfasst'],
};
const workout=(id,date,metrics={})=>({id,date,gym:'QA',items:[{ex:'Ягодичный мост',w:35,r:8,s:3}],...metrics});
const fixed=new Date('2026-12-14T13:00:00+03:00');

for(const [width,height,lang,theme] of cases){
  test(`UX-11 archive summary strip · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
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

    const view=page.locator('#overview-analytics'), primary=view.locator('.pvo-metrics'), toolbar=view.locator('.pvo-toolbar');
    if(env.DOT_QA_CAPTURE) await page.screenshot({path:info.outputPath('overview-archive.png'),scale:'css'});
    const g=await view.evaluate(n=>{
      const bounds=n.querySelector('.pvo-metrics').getBoundingClientRect();
      const controls=[...n.querySelectorAll('.pvo-toolbar :is(button,select)')].map(x=>x.getBoundingClientRect());
      const row=[...n.querySelector('.pvo-metrics').children].slice(0,3).map(x=>x.getBoundingClientRect());
      const content=[...n.querySelectorAll('.pvo-metrics :is(dt,dd)')];
      const dock=document.querySelector('#dock').getBoundingClientRect();
      return {
        oneRow:row.length===3&&row.every(r=>Math.abs(r.top-row[0].top)<1),
        ordered:controls.every(r=>r.bottom<=bounds.top)&&row[0].left<row[1].left&&row[1].left<row[2].left,
        hitSizes:controls.every(r=>r.width>=44&&r.height>=44),
        noClipping:content.every(e=>e.scrollWidth<=e.clientWidth+1)&&document.documentElement.scrollWidth===innerWidth,
        aboveDock:innerWidth>=600||bounds.bottom<=dock.top,
        oneLocalRail: innerWidth>=600 || (() => {
          const rail=n.querySelector('.pvo-filter-rail');
          const r=rail.getBoundingClientRect();
          return rail.scrollWidth>rail.clientWidth&&controls.every(c=>c.top>=r.top&&c.bottom<=r.bottom)
            &&controls.every(c=>Math.abs(c.top-controls[0].top)<1);
        })(),
      };
    });
    expect(g).toEqual({oneRow:true,ordered:true,hitSizes:true,noClipping:true,aboveDock:true,oneLocalRail:true});
    const words=labels[lang];
    await expect(primary.locator('dt')).toHaveText(words.slice(0,3));
    await expect(primary.locator('dd')).toHaveText(['2',/52/,'2']);
    await expect(view.locator('.pvo-extra-metrics dd')).toHaveText([/240/,'120']);
    const sport=toolbar.locator('#overview-sport-button');
    await expect(sport).toBeVisible();
    if(width<=390){
      const rail=toolbar.locator('.pvo-filter-rail');
      const week=rail.locator('[data-op="7"]');
      const pageY=()=>page.evaluate(()=>scrollY+document.querySelector('#appView').scrollTop);
      const canHit=control=>control.evaluate(el=>{
        const pane=el.closest('.pvo-filter-rail').getBoundingClientRect(),r=el.getBoundingClientRect();
        return r.left>=pane.left-1&&r.right<=pane.right+1
          &&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
      const originalY=await pageY();
      expect(await rail.evaluate(e=>e.scrollLeft)).toBe(0);
      await week.click();
      await expect(week).toBeFocused();
      await page.keyboard.press('Tab');await expect(rail.locator('[data-op="30"]')).toBeFocused();
      await page.keyboard.press('Tab');await expect(rail.locator('[data-op="91"]')).toBeFocused();
      await page.keyboard.press('Tab');await expect(rail.locator('[data-op="365"]')).toBeFocused();
      const custom=rail.locator('[data-op=custom]');
      await page.keyboard.press('Tab');await expect(custom).toBeFocused();
      await expect.poll(()=>canHit(custom)).toBe(true);
      await page.keyboard.press('Tab');await expect(sport).toBeFocused();
      await expect.poll(()=>canHit(sport)).toBe(true);
      await expect.poll(()=>rail.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
      if(env.DOT_QA_CAPTURE && width===320 && lang==='de'){
        await page.screenshot({path:info.outputPath('overview-sport-focus.png'),scale:'css'});
      }
      await expect.poll(pageY).toBe(originalY);
      expect(await page.evaluate(()=>scrollX)).toBe(0);
      // Changing the native filter redraws the toolbar: the chosen value,
      // focus and local reveal survive; no jump back to the first chips.
      const choose=async id=>{
        await page.keyboard.press('Enter');
        await page.locator('#overviewSportSheet [data-pvo-choice="'+id+'"]').click();
      };
      await choose('run');
      await expect(sport).toBeFocused();
      await expect(sport).toHaveAttribute('data-sport','run');
      await expect.poll(()=>canHit(sport)).toBe(true);
      await choose('all');
      await page.keyboard.press('Shift+Tab');await expect(custom).toBeFocused();
      await expect.poll(()=>canHit(custom)).toBe(true);
      await page.keyboard.press('Enter');
      await expect(custom).toBeFocused();
      await expect(view.locator('#op_f')).toBeVisible();
    }

    // A recorded workout with no duration is present, but duration is unavailable.
    await toolbar.locator('[data-op=custom]').click();
    await view.locator('#op_f').fill('2026-12-12');
    await view.locator('#op_t').fill('2026-12-12');
    await expect(primary.locator('dd')).toHaveText(['1','—','1']);
    const missing=primary.locator('dd').nth(1).locator('[title]');
    await expect(missing).toHaveAttribute('title',words[3]);
    await expect(view.locator('.pvo-extra-metrics')).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}

test('UX-11 quarter and year preserve the existing inclusive calendar bounds',async({page,repo,errors})=>{
  await page.clock.setFixedTime(fixed);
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
  const view=page.locator('#overview-analytics'), range=view.locator('.pvo-metrics-range');
  for(const [preset,name,from,n,duration] of [
    [91,'3 месяца','2026-09-14','2',16],[365,'Год','2025-12-14','4',59],
  ]){
    const button=view.getByRole('button',{name,exact:true});
    await expect(button).toHaveAttribute('data-op',String(preset));
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
    await expect(button).toBeFocused();
    await expect(range).toHaveAttribute('data-from',from);
    await expect(range).toHaveAttribute('data-to','2026-12-14');
    await expect(view.locator('.pvo-metrics dd')).toHaveText([n,new RegExp('^'+duration+' '),n]);
    await expect(view.locator('.kring .kl')).not.toContainText('месяц');
  }
  await expect(page.locator('#jheat')).toContainText('Все виды');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('карточки показателей не резервируют пустые строки, даты идут с отдельными подписями',async({page,repo,errors})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=[workout('qa-card','2026-12-13',{dur:52})];
  repo.data.body=[{date:'2026-12-04',w:58},{date:'2026-12-13',w:56.7}];
  repo.data.profile.steps={'2026-11-25':5010};
  await withToken(page);
  await page.goto('/app/#sports');
  const weight=page.locator('#overview-analytics .kpi[aria-label="Вес"]');
  const steps=page.locator('#overview-analytics .kpi[aria-label="Шаги"]');
  await expect(weight.locator('.kv')).toContainText('56,7');
  await expect(steps.locator('.kv')).toHaveText('Нет записей');
  const geometry=await page.locator('#overview-analytics .kpis').evaluate(n=>[...n.querySelectorAll('.kpi')].map(card=>{
    const main=card.querySelector('.kv'), label=card.querySelector('.kl');
    return {height:card.getBoundingClientRect().height,gap:main?main.getBoundingClientRect().top-label.getBoundingClientRect().bottom:null};
  }));
  expect(geometry.every(x=>x.height<220)).toBe(true);
  expect(geometry.filter(x=>x.gap!=null).every(x=>x.gap>=7)).toBe(true);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
