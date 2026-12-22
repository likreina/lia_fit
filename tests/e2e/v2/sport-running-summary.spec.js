import {test,expect,withToken} from '../fixtures.js';

const fixed = new Date('2026-12-13T13:00:00+03:00' /* воскресенье: записи 12–13 декабря в текущей неделе */);
const cases = [
  [320,568,'ru','light',['Тренировок','Дистанция','Лучший темп'],'11,5 км','мин/км','За выбранный период тренировок нет.'],
  [390,844,'de','dark',['Trainings','Distanz','Bestes Tempo'],'11,5 km','min/km','Im ausgewählten Zeitraum gab es keine Trainings.'],
  [1280,800,'en','light',['Workouts','Distance','Best pace'],'11.5 km','min/km','No workouts in the selected period.'],
];
const entry=(id,date,sport,m,s)=>({id,date,sport,sec:s,blocks:m?[{kind:'intervals',items:[{m,s}]}]:[]});

for (const [width,height,lang,theme,labels,distance,unit,emptyText] of cases) {
  test(`UX-18 running summary · ${width} ${lang} ${theme}`, async ({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(fixed);
    await page.route('**/*',route=>{
      const host=new URL(route.request().url()).hostname;
      return ['localhost','127.0.0.1','api.github.com'].includes(host) ? route.fallback() : route.abort();
    });
    repo.data.workouts=[];
    repo.data.profile.sports=[{id:'run'},{id:'bike'}];
    repo.data.profile.acts=[
      entry('qa-r1','2026-12-12','run',5000,1700),
      entry('qa-r2','2026-12-13','run',6500,1950),
      entry('qa-old','2026-11-11','run',9000,2160),
      entry('qa-untimed','2026-11-12','run',1900,0),
      entry('qa-no-distance','2026-11-13','run',0,670),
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
    await chooseSport('run');
    await controls.locator('#overview-period').selectOption('7');
    const run=controls.locator('section[aria-labelledby="sp_run"]');
    await run.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('running-summary-filled.png'),scale:'css'});
    const strip=run.locator('.ux-run-summary');
    await expect(strip.locator('dt')).toHaveText(labels);
    await expect(strip.locator('dd .ux-run-summary-value')).toHaveText(['2',distance,'5:00']);
    await expect(strip.locator('.ux-run-summary-unit')).toHaveText(unit);
    const g=await strip.evaluate(el=>{
      const cells=[...el.children].map(x=>x.getBoundingClientRect());
      const label=getComputedStyle(el.querySelector('dt')),value=getComputedStyle(el.querySelector('.ux-run-summary-value'));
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
    await expect(run.locator('.ux-run-summary-time dd')).not.toBeEmpty();
    await expect(controls.locator('section[aria-labelledby="sp_bike"]')).toHaveCount(0);

    await controls.locator('#overview-period').selectOption('custom');
    const from=controls.locator('#op_f'),to=controls.locator('#op_t');
    await from.fill('2026-11-12'); await to.fill('2026-11-12');
    await expect(strip.locator('dd .ux-run-summary-value')).toHaveText(['1',lang==='en'?'1.9 km':lang==='de'?'1,9 km':'1,9 км','—']);
    await expect(strip.locator('.ux-run-summary-unit')).toHaveCount(0);
    await expect(strip.locator('dd .sr')).toHaveCount(1);
    await from.fill('2026-11-13'); await to.fill('2026-11-13');
    await expect(strip.locator('dd .ux-run-summary-value')).toHaveText(['1','—','—']);
    await expect(strip.locator('dd .sr')).toHaveCount(2);
    await run.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('running-summary-unrecorded.png'),scale:'css'});
    await from.fill('2026-11-10'); await to.fill('2026-11-10');
    await expect(strip).toHaveCount(0);
    await expect(run.getByText(emptyText,{exact:true})).toBeVisible();
    await chooseSport('bike');
    await expect(run).toHaveCount(0);
    await expect(controls.locator('section[aria-labelledby="sp_bike"]')).toBeVisible();
    await controls.locator('#overview-period').selectOption('7');
    await chooseSport('all');
    await expect(run).toBeVisible();
    await expect(strip).toHaveCount(0);
    expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
  });
}

test('UX-18 running summary without an unnecessary sport filter', async ({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=[];
  repo.data.profile.sports=[{id:'run'}];
  repo.data.profile.acts=[entry('qa-only','2026-12-12','run',5000,1740)];
  await withToken(page);
  await page.goto('/app/#sports');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#overview-sport, #overview-sport-button')).toHaveCount(0);
  const run=page.locator('#spt section[aria-labelledby=sp_run]');
  await expect(run.locator('.ux-run-summary-value')).toHaveText(['1','5 км','5:48']);
  expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
});
