import {test,expect,withToken} from '../fixtures.js';

const fixed = new Date('2026-12-13T13:00:00+03:00' /* воскресенье: записи 12–13 декабря в текущей неделе */);
const cases = [
  [320,568,'ru','light',['Тренировок','Дистанция','Лучший темп'],'1225 м','на 100 м','За выбранный период тренировок нет.'],
  [390,844,'de','dark',['Trainings','Distanz','Bestes Tempo'],'1225 m','pro 100 m','Im ausgewählten Zeitraum gab es keine Trainings.'],
  [1280,800,'en','light',['Workouts','Distance','Best pace'],'1225 m','per 100 m','No workouts in the selected period.'],
];
const entry=(id,date,sport,m,s)=>({id,date,sport,sec:s,blocks:m?[{kind:'intervals',items:[{m,s}]}]:[]});

for (const [width,height,lang,theme,labels,distance,unit,emptyText] of cases) {
  test(`UX-18 swimming summary · ${width} ${lang} ${theme}`, async ({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(fixed);
    await page.route('**/*',route=>{
      const host=new URL(route.request().url()).hostname;
      return ['localhost','127.0.0.1','api.github.com'].includes(host) ? route.fallback() : route.abort();
    });
    repo.data.workouts=[];
    repo.data.profile.sports=[{id:'swim'},{id:'bike'}];
    repo.data.profile.acts=[
      {id:'qa-swim-25',date:'2026-12-12',sport:'swim',pool:25,sec:490,blocks:[{kind:'intervals',items:[{m:400,s:480},{m:25,s:10}]}]},
      {...entry('qa-swim-50','2026-12-13','swim',800,1040),pool:50},
      entry('qa-old','2026-11-11','swim',1500,1200),
      entry('qa-untimed','2026-11-12','swim',500,0),
      entry('qa-no-distance','2026-11-13','swim',0,670),
      entry('qa-bike','2026-12-13','bike',25000,3600),
    ];
    await withToken(page);
    await page.addInitScript(({lang,theme})=>Object.assign(localStorage,{lia_lang:lang,lia_theme:theme,lia_disc:'1',lia_onb:'later'}),{lang,theme});
    await page.goto('/app/#sports');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const controls=page.locator('#overview-analytics');
    const sport=controls.locator('#overview-sport-button');
    const chooseSport=async key=>{
      await sport.click();
      const sheet=page.locator('#overviewSportSheet');
      await expect(sheet).toBeVisible();
      await sheet.locator('[data-pvo-choice="'+key+'"]').click();
      await expect(sheet).toBeHidden();
      await expect(sport).toHaveAttribute('data-sport',key);
    };
    await chooseSport('swim');
    await controls.locator('#overview-period').selectOption('7');
    const swim=controls.locator('section[aria-labelledby="sp_swim"]');
    await swim.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('swimming-summary-filled.png'),scale:'css'});
    const strip=swim.locator('.ux-swim-summary');
    await expect(strip.locator('dt')).toHaveText(labels);
    await expect(strip.locator('dd .ux-swim-summary-value')).toHaveText(['2',distance,'2:00']);
    await expect(strip.locator('.ux-swim-summary-unit')).toHaveText(unit);
    await expect(strip).not.toContainText(/(?:^|[^\p{N}])(?:25|50)\s+[мm](?:\s|$)/u);
    const g=await strip.evaluate(el=>{
      const cells=[...el.children].map(x=>x.getBoundingClientRect());
      const label=getComputedStyle(el.querySelector('dt')),value=getComputedStyle(el.querySelector('.ux-swim-summary-value'));
      return {
        oneRow:cells.length===3&&cells.every((r,i)=>Math.abs(r.top-cells[0].top)<1&&(!i||r.left>=cells[i-1].right-1)),
        noOverflow:el.scrollWidth<=el.clientWidth&&document.documentElement.scrollWidth===innerWidth
          &&[...el.querySelectorAll('dt,dd')].every(x=>x.scrollWidth<=x.clientWidth+1),
        labelType:[label.fontSize,label.lineHeight],
        valueType:[value.fontSize,value.lineHeight,value.fontWeight],
        cellSpacing:getComputedStyle(el.children[1]).paddingInlineStart,
      };
    });
    expect(g).toEqual({oneRow:true,noOverflow:true,labelType:['14px','20px'],valueType:['20px','28px','600'],cellSpacing:'8px'});
    if(width===320) expect(await strip.locator('dt').evaluateAll(labels=>labels.slice(0,2).every(label=>{
      const range=document.createRange();
      range.selectNodeContents(label);
      const [first,...rest]=[...range.getClientRects()];
      return first&&rest.every(rect=>rect.top===first.top)&&first.right<=label.parentElement.getBoundingClientRect().right;
    }))).toBe(true);
    await expect(swim.locator('.ux-swim-summary-time dd')).not.toBeEmpty();
    await expect(controls.locator('section[aria-labelledby="sp_bike"]')).toHaveCount(0);

    await controls.locator('#overview-period').selectOption('custom');
    const from=controls.locator('#op_f'),to=controls.locator('#op_t');
    await from.fill('2026-11-12'); await to.fill('2026-11-12');
    await expect(strip.locator('dd .ux-swim-summary-value')).toHaveText(['1',lang==='ru'?'500 м':'500 m','—']);
    await expect(strip.locator('.ux-swim-summary-unit')).toHaveCount(0);
    await expect(strip.locator('dd .sr')).toHaveCount(1);
    await from.fill('2026-11-13'); await to.fill('2026-11-13');
    await expect(strip.locator('dd .ux-swim-summary-value')).toHaveText(['1','—','—']);
    await expect(strip.locator('dd .sr')).toHaveCount(2);
    await swim.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('swimming-summary-unrecorded.png'),scale:'css'});
    await from.fill('2026-11-10'); await to.fill('2026-11-10');
    await expect(strip).toHaveCount(0);
    await expect(swim.getByText(emptyText,{exact:true})).toBeVisible();
    await chooseSport('bike');
    await expect(swim).toHaveCount(0);
    await expect(controls.locator('section[aria-labelledby="sp_bike"]')).toBeVisible();
    await controls.locator('#overview-period').selectOption('7');
    await chooseSport('all');
    await expect(swim).toBeVisible();
    await expect(strip).toHaveCount(0);
    expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
  });
}

test('UX-18 swimming summary without an unnecessary sport filter', async ({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=[];
  repo.data.profile.sports=[{id:'swim'}];
  repo.data.profile.acts=[entry('qa-only','2026-12-12','swim',300,380)];
  await withToken(page);
  await page.goto('/app/#sports');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#overview-sport, #overview-sport-button')).toHaveCount(0);
  const swim=page.locator('#spt section[aria-labelledby=sp_swim]');
  await expect(swim.locator('.ux-swim-summary-value')).toHaveText(['1','300 м','2:07']);
  expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
});
