import {test,expect,withToken,choosePeriod} from '../fixtures.js';

const testChannel=process.env.UX18_TEST_CHANNEL==='1';
const cases = [
  [320,568,'ru','light',['Тренировок','Время','В удержании'],'1 ч 10 мин','5 мин','сумма','За выбранный период тренировок нет.'],
  [390,844,'de','dark',['Trainings','Zeit','In Halteübungen'],'1 Std. 10 Min.','5 Min.','gesamt','Im ausgewählten Zeitraum gab es keine Trainings.'],
  [1280,800,'en','light',['Workouts','Time','In holds'],'1 h 10 min','5 min','total','No workouts in the selected period.'],
];
const holds=(...seconds)=>[{kind:'holds',items:seconds.map(s=>({s}))}];
const yoga=(id,date,sec,blocks=[])=>({id,date,sport:'yoga',sec,blocks});

for (const [width,height,lang,theme,labels,time,hold,unit,empty] of cases) {
  test(`UX-18 yoga summary · ${width} ${lang} ${theme}`,async ({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(new Date('2026-12-13T13:00:00+03:00' /* воскресенье: записи 12–13 декабря в текущей неделе */));
    await page.route('**/*',route=>['localhost','127.0.0.1','api.github.com'].includes(new URL(route.request().url()).hostname)
      ? route.fallback() : route.abort());
    repo.data.workouts=[];
    repo.data.profile.sports=[{id:'yoga'},{id:'swim'}];
    repo.data.profile.acts=[
      yoga('qa-yoga-a','2026-12-12',2400,holds(120,180)),
      yoga('qa-yoga-b','2026-12-13',1800),
      yoga('qa-yoga-hold-only','2026-11-11',0,holds(25)),
      yoga('qa-yoga-no-time','2026-11-12',0),
      {id:'qa-other',date:'2026-12-12',sport:'swim',sec:1800},
    ];
    await withToken(page);
    await page.addInitScript(({lang,theme})=>Object.assign(localStorage,{lia_lang:lang,lia_theme:theme,lia_disc:'1',lia_onb:'later'}),{lang,theme});
    if(testChannel) await page.addInitScript(()=>Object.assign(localStorage,{'t:lia_tok':'test-token','t:lia_onb':'later','t:lia_disc':'1'}));
    await page.goto(testChannel?'/test/app/#sports':'/app/#sports');
    if(testChannel) await expect(page.locator('html')).toHaveAttribute('data-channel','test');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const controls=page.locator('#overview-analytics'),picker=page.locator('#overview-sport-button');
    const choose=async key=>{
      await picker.click();
      const sheet=page.locator('#overviewSportSheet');
      await expect(sheet).toBeVisible();
      await sheet.locator(`[data-pvo-choice="${key}"]`).click();
      await expect(sheet).toBeHidden();
      await expect(picker).toHaveAttribute('data-sport',key);
    };
    await choose('yoga');
    await choosePeriod(page,'7');
    const card=controls.locator('section[aria-labelledby=sp_yoga]'),strip=card.locator('.ux-yoga-summary');
    const values=strip.locator('.ux-distance-value'),sr=strip.locator('dd .sr'),summaryTime=controls.locator('.pvo-metrics dd').nth(1);
    await expect(strip.locator('dt')).toHaveText(labels);
    await expect(values).toHaveText(['2',time,hold]);
    await expect(summaryTime).toHaveText(time);
    await expect(strip.locator('.ux-distance-unit')).toHaveText(unit);
    await expect(controls.locator('section[aria-labelledby=sp_swim]')).toHaveCount(0);
    expect(await strip.evaluate(el=>{
      const cells=[...el.children].map(x=>x.getBoundingClientRect());
      return cells.length===3 && cells.every((r,i)=>Math.abs(r.top-cells[0].top)<1&&(!i||r.left>=cells[i-1].right-1))
        && [...el.querySelectorAll('dt,dd')].every(node=>node.scrollWidth<=node.clientWidth+1)
        && document.documentElement.scrollWidth<=document.documentElement.clientWidth;
    })).toBe(true);
    if(width===320) expect(await strip.locator('dt').last().evaluate(label=>{
      const text=label.firstChild, word='удержании', i=text.textContent.indexOf(word);
      if(i<0) return false;
      const range=document.createRange();
      range.setStart(text,i); range.setEnd(text,i+word.length);
      return range.getClientRects().length===1;
    })).toBe(true);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('yoga-summary-filled.png'),scale:'css'});
    await choosePeriod(page,'custom');
    const from=page.locator('#op_f'),to=page.locator('#op_t');
    const setDate=async day=>{await from.fill(day); await to.fill(day);};
    await setDate('2026-11-11');
    await expect(values).toHaveText(['1','—','0:25']);
    // Нет длительности: прочерк на месте цифры, причина строкой ниже.
    await expect(summaryTime).toHaveText('—');
    await expect(controls.locator('.pvo-metrics dd.trs')).toHaveText(/not recorded|nicht erfasst|не записана/);
    await expect(sr).toHaveCount(1);
    await setDate('2026-11-12');
    await expect(values).toHaveText(['1','—','—']);
    await expect(sr).toHaveCount(2);
    await expect(strip.locator('.ux-distance-unit')).toHaveCount(0);
    await setDate('2026-11-13');
    await expect(strip).toHaveCount(0);
    await expect(card.getByText(empty,{exact:true})).toBeVisible();
    await choosePeriod(page,'7');
    await choose('all');
    await expect(card).toBeVisible(); await expect(strip).toHaveCount(0);
    expect(repo.puts).toEqual([]); expect(errors).toEqual([]);
  });
}
