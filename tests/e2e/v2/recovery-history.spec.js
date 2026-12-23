import {test,expect} from '../fixtures.js';

const end='2026-12-10',moods=Object.fromEntries(Array.from({length:7},(_,i)=>[
  '2026-12-'+String(i+1).padStart(2,'0'),{mood:String(1+i%4),sleep:String(1+i%3)},
]));
const cycle={on:true,len:28,plen:5,periods:[{start:'2026-12-01',end:'2026-12-05'}],days:{}};
const workouts=['2026-12-01','2026-12-02','2026-12-03','2026-12-07'].map((date,i)=>({
  id:'qa-recovery-'+i,date,gym:'Synthetic gym',items:[{ex:i===3?'Подтягивания в гравитроне':'Ягодичный мост',s:1,r:8,w:42}],
}));
const strings={
  ru:['Обозначения графика','Чем выше точка, тем лучше самочувствие. Пропуски не учитываются.','Пропуски не учитываем','тренировка','Сила по фазам цикла','Фаза','% от лучшего','Тренировок','Менструальная','Фолликулярная','Мало данных','Предыдущий день'],
  en:['Chart legend','Height: poor → excellent. Missing entry, not zero.','Missing entry, not zero','workout','Strength by cycle phase','Phase','% of best result','Workouts','Menstrual','Follicular','Not enough data','Previous day'],
  de:['Diagrammlegende','Höhe: schlecht → ausgezeichnet. Kein Eintrag, nicht null.','Kein Eintrag, nicht null','training','Kraft nach Zyklusphase','Phase','% vom Bestwert','Trainings','Menstruation','Follikelphase','Nicht genügend Daten','Vorheriger Tag'],
};

for(const [lang,theme,width,height] of [['ru','dark',320,568],['en','light',390,844],['de','dark',320,568]]){
  test('UX17 archive mood legend and exact phase observations '+lang,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    repo.data={workouts,food:[],water:{},body:[],muscles:{},machines:[],profile:{}};
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
    });
    await page.addInitScript(({lang,theme,cycle,moods})=>{
      for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later','t:lia_well':JSON.stringify({v:1,days:moods}),'t:lia_cycle':JSON.stringify(cycle)}))localStorage.setItem(k,v);
    },{lang,theme,cycle,moods});
    await page.clock.setFixedTime(new Date(end+'T12:00:00Z'));
    await page.goto('/test/app/#recovery');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const sx=strings[lang],rx=page.locator('#recoveryView');
    const legend=rx.getByRole('list',{name:sx[0]});
    await expect(legend.getByRole('listitem').last()).toHaveText(new RegExp(sx[3],'i'));
    await expect(rx.locator('.rx-mood-note')).toHaveText(sx[1]);
    const chart=rx.locator('.rx-card .rx-bars').first();
    await expect(chart.locator('span')).toHaveCount(28);
    await expect(chart.locator('[data-level=missing]')).toHaveCount(21);
    await expect(chart.locator('em')).toHaveCount(4);
    const previous=rx.getByRole('button',{name:sx[11],exact:true});
    await previous.press('Enter');
    await expect(previous).toBeFocused();
    await expect(rx.getByRole('status')).toContainText(sx[2]);
    const phases=rx.getByRole('table',{name:sx[4],exact:true});
    await expect(phases.getByRole('columnheader')).toHaveText(sx.slice(5,8));
    const marked=phases.getByRole('row',{name:new RegExp(sx[8])});
    const sparse=phases.getByRole('row',{name:new RegExp(sx[9])});
    await expect(marked.getByRole('cell')).toHaveText(['100 %','3']);
    await expect(sparse.getByRole('cell').first()).toHaveText('—');
    await expect(sparse.getByRole('cell').last()).toHaveText(new RegExp('1.*'+sx[10]));
    await expect(phases.locator('tbody .rx-phase-key')).toHaveCount(4);
    const colors=await phases.evaluate(table=>Array.from(table.querySelectorAll('tbody .rx-phase-key'),el=>getComputedStyle(el).backgroundColor));
    expect(colors).toHaveLength(4);
    expect(new Set(colors).size).toBe(4);
    const widthMetrics=await phases.evaluate(table=>({
      table:table.getBoundingClientRect().width,client:table.parentElement.clientWidth,scroll:table.scrollWidth,
      labels:[...table.querySelectorAll('thead th,tbody .rx-strength-name')].map(node=>{
        const range=document.createRange();range.selectNodeContents(node);
        return [node.textContent,Math.ceil(node.closest('th').getBoundingClientRect().width),[...range.getClientRects()].map(x=>Math.ceil(x.width))];
      }),
    }));
    expect(widthMetrics.scroll,JSON.stringify(widthMetrics)).toBeLessThanOrEqual(widthMetrics.client);
    expect(await phases.evaluate(table=>[...table.querySelectorAll('thead th:last-child,tbody .rx-strength-name')].every(node=>{
      const range=document.createRange();range.selectNodeContents(node);
      const [line,...rest]=[...range.getClientRects()];
      return line&&rest.every(x=>Math.abs(x.top-line.top)<2)&&line.right<=node.closest('th').getBoundingClientRect().right;
    }))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await legend.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('mood-legend.png')});
    await phases.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('phase-table.png')});
    expect(await page.evaluate(()=>[localStorage['t:lia_well'],localStorage['t:lia_cycle'],JSON.parse(localStorage['t:lia_pend']||'[]')])).toEqual([
      JSON.stringify({v:1,days:moods}),JSON.stringify(cycle),[],
    ]);
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}

test('Q4 · each 28-day subscale independently requires 7 marks',async({page,repo,errors})=>{
  const days=Object.fromEntries(Object.entries(moods).map(([date,r],i)=>[date,{...r,...(i<6?{energy:'2'}:{})}]));
  await page.addInitScript(days=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');localStorage.setItem('lia_well',JSON.stringify({v:1,days}))},days);
  await page.clock.setFixedTime(new Date(end+'T12:00:00Z'));await page.goto('/app/#recovery');
  const sleep=page.locator('[data-rx-scale=sleep]'),energy=page.locator('[data-rx-scale=energy]');
  await expect(sleep.locator('[data-level]')).toHaveCount(28);
  await expect(sleep.locator('[data-level=missing]')).toHaveCount(21);
  await expect(sleep).toContainText('7 из 28');await expect(sleep).toContainText('Предварительно');
  await expect(energy).toContainText('6 из 28');await expect(energy).toContainText('Итоги появятся после недели отметок');
  await expect(energy.locator('[data-level]')).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
