import {test,expect,choosePeriod} from '../fixtures.js';

const cases=[
  [320,568,'ru','light',['Тренировок','Время','В удержании'],'40 мин','5 мин'],
  [390,844,'de','dark',['Trainings','Zeit','In Halteübungen'],'40 Min.','5 Min.'],
  [1280,800,'en','light',['Workouts','Time','In holds'],'40 min','5 min'],
];
const holds=s=>[{kind:'holds',items:[{s}]}];
const testChannel=process.env.UX18_TEST_CHANNEL==='1';
const route=testChannel?'/test/app/#sports':'/app/#sports';
const init=async(page,lang,theme)=>{
  await page.clock.setFixedTime(new Date('2026-12-13T13:00:00+03:00' /* воскресенье: записи 12–13 декабря в текущей неделе */));
  await page.route('**/*',r=>['localhost','127.0.0.1','api.github.com'].includes(new URL(r.request().url()).hostname)?r.fallback():r.abort());
  await page.addInitScript(({lang,theme})=>Object.assign(localStorage,{lia_lang:lang,lia_theme:theme,
    lia_tok:'test-token',lia_disc:'1',lia_onb:'later','t:lia_tok':'test-token','t:lia_disc':'1','t:lia_onb':'later'}),{lang,theme});
  await page.goto(route);
  if(testChannel)await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
};

for(const [width,height,lang,theme,labels,time,hold] of cases){
  test(`UX-18 Pilates only uses its own measured facts · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    repo.data.workouts=[];
    repo.data.profile.sports=[{id:'yoga'},{id:'pilates'},{id:'swim'}];
    repo.data.profile.acts=[
      {id:'qa-pilates',date:'2026-12-12',sport:'pilates',sec:2400,blocks:holds(300)},
      {id:'qa-pilates-hold',date:'2026-11-11',sport:'pilates',blocks:holds(25)},
      {id:'qa-yoga',date:'2026-12-13',sport:'yoga',sec:3600,blocks:holds(600)},
      {id:'qa-swim',date:'2026-12-13',sport:'swim',sec:1800,blocks:[{kind:'intervals',items:[{m:500,s:720}]}]},
    ];
    await init(page,lang,theme);
    const controls=page.locator('#overview-analytics'), picker=page.locator('#overview-sport-button');
    const sheet=page.locator('#overviewSportSheet');
    const choose=async key=>{
      await picker.click();
      await expect(sheet).toBeVisible();
      await sheet.locator(`[data-pvo-choice="${key}"]`).click();
      await expect(sheet).toBeHidden();
      await expect(picker).toHaveAttribute('data-sport',key);
    };
    await choose('pilates');
    await choosePeriod(page,'7');
    const card=controls.locator('section[aria-labelledby=sp_pilates]'),strip=card.locator('.ux-pilates-summary');
    const values=strip.locator('.ux-distance-value'),summaryTime=controls.locator('.pvo-metrics dd').nth(1);
    await expect(strip.locator('dt')).toHaveText(labels);
    await expect(values).toHaveText(['1',time,hold]);
    await expect(summaryTime).toHaveText(time);
    await expect(controls.locator('#sp_yoga,#sp_swim')).toHaveCount(0);
    await card.scrollIntoViewIfNeeded();
    expect(await strip.evaluate(el=>document.documentElement.scrollWidth<=document.documentElement.clientWidth&&
      [...el.querySelectorAll('dt,dd')].every(node=>node.scrollWidth<=node.clientWidth+1))).toBe(true);
    await page.screenshot({path:info.outputPath('pilates-summary-filled.png'),scale:'css'});

    await choosePeriod(page,'custom');
    await page.locator('#op_f').fill('2026-11-11');
    await page.locator('#op_t').fill('2026-11-11');
    await expect(values).toHaveText(['1','—','0:25']);
    // Нет длительности: прочерк на месте цифры, причина строкой ниже.
    await expect(summaryTime).toHaveText('—');
    await expect(controls.locator('.pvo-metrics dd.trs')).toHaveText(/not recorded|nicht erfasst|не записана/);
    await expect(strip.locator('dd .sr')).toHaveCount(1);
    await choosePeriod(page,'7');
    await choose('yoga');
    await expect(card).toHaveCount(0);
    await expect(controls.locator('.ux-yoga-summary .ux-distance-value').first()).toHaveText('1');
    await choose('all');
    await expect(card).toBeVisible();
    await expect(controls.locator('.ux-pilates-summary,.ux-yoga-summary')).toHaveCount(0);
    expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
  });
}

test('UX-18 single Pilates uses the same facts without a sport picker',async({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  repo.data.workouts=[];
  repo.data.profile.sports=[{id:'pilates'}];
  repo.data.profile.acts=[{id:'qa-only-pilates',date:'2026-12-13',sport:'pilates',sec:1200,blocks:[]}];
  await init(page,'ru','light');
  await expect(page.locator('#overview-sport-button,#overview-sport')).toHaveCount(0);
  await expect(page.locator('.ux-pilates-summary .ux-distance-value')).toHaveText(['1','20 мин','—']);
  expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
});
