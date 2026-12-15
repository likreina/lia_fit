import {test,expect} from '../fixtures.js';

const range={startDate:'2026-12-08',endDate:'2026-12-18'};
const selected='2026-12-12';
const apiPath='/repos/likreina/lia_fit-qa-data/contents/data.json';
const work=(id,date,title)=>({id,date,title,gym:'A',items:[{ex:'Присед',w:40,s:2,r:8}]});
const rows=[
  work('qa-period-before','2026-12-05','QA Outside Before'),
  work('qa-period-in',selected,'QA Inside Range'),
  work('qa-period-after','2026-12-20','QA Outside After'),
];
const address=(extra={})=>'/test/app/#journal?'+new URLSearchParams({...extra,...range});
const nav=page=>page.evaluate(()=>({length:history.length,hash:Object.fromEntries(new URLSearchParams(location.hash.split('?')[1]||''))}));
const sheet=page=>page.locator('#journalPeriodSheet');
const period=page=>page.locator('.journalToolbar .jfilt');
const row=(page,calendar)=>page.locator((calendar?'#journalCalendarDay':'#wk')+' [data-card="qa-period-in"]');
const cell=(page,date)=>page.locator('#journalCalendar button[data-date="'+date+'"]');
const activate=(control,info)=>info.project.use.hasTouch?control.tap():control.click();

async function openDiary(page,repo,lang,width,height,url){
  repo.data.workouts=structuredClone(rows);
  repo.data.profile={sports:[{id:'strength'}]};
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+03:00'));
  await page.addInitScript(l=>{
    localStorage.setItem('t:lia_tok','qa-period-range-synthetic');
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem('t:lia_disc','1');
    localStorage.setItem('lia_lang',l);
    localStorage.setItem('lia_theme',l==='de'?'dark':'light');
  },lang);
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='127.0.0.1'||u.hostname==='localhost'||(u.origin==='https://api.github.com'&&u.pathname===apiPath))return route.fallback();
    return route.abort();
  });
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
}
async function assertDates(page){
  await expect(page.locator('#jf')).toHaveValue(range.startDate);
  await expect(page.locator('#jt')).toHaveValue(range.endDate);
}

for(const [width,height,lang,label] of [
  [320,568,'ru','Период и сводка'],
  [390,844,'de','Zeitraum und Übersicht'],
]){
  test('UX-05 · filtered deep links leave list and calendar interactive · '+lang,async({page,repo,errors},info)=>{
    await openDiary(page,repo,lang,width,height,address());
    for(const calendar of [false,true]){
      const extra=calendar?{view:'calendar',month:'2026-12',day:selected}:{};
      if(calendar){
        await page.goto(address(extra));
        // Force a real document boot, not just an in-page hash change.
        await page.reload();
        await expect(page.locator('#splash')).toHaveCount(0);
        await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
        await expect(cell(page,selected)).toHaveAttribute('aria-pressed','true');
        for(const outside of ['2026-12-05','2026-12-20'])
          await expect(cell(page,outside).locator('.journal-calendar-record')).toHaveCount(0);
        await expect(cell(page,selected).locator('.journal-calendar-record')).toHaveCount(1);
      }else await expect(page.locator('#wk [data-card]')).toHaveCount(1);
      await assertDates(page);
      const initial=await nav(page), opener=row(page,calendar);
      expect(initial.hash).toEqual({...extra,...range});
      await expect(sheet(page)).toHaveJSProperty('open',false);
      await activate(opener,info);
      await expect(page.locator('#workoutCard')).toBeVisible();
      await expect(page.locator('#sectionTitle')).toHaveText('QA Inside Range');
      await expect(sheet(page)).toHaveJSProperty('open',false);
      expect(await nav(page)).toEqual({length:initial.length+1,hash:{...initial.hash,workout:'qa-period-in'}});
      await page.goBack();
      await expect(opener).toBeFocused();
      await expect(sheet(page)).toHaveJSProperty('open',false);
      await assertDates(page);
      expect(await nav(page)).toEqual({...initial,length:initial.length+1});
      await page.goForward();
      await expect(page.locator('#workoutCard')).toBeVisible();
      await expect(sheet(page)).toHaveJSProperty('open',false);
      await page.goBack();
      await expect(opener).toBeFocused();
      if(calendar)await expect(cell(page,selected)).toHaveAttribute('aria-pressed','true');
      const trigger=period(page).locator('summary');
      await activate(trigger,info);
      await expect(sheet(page)).toHaveAccessibleName(label);
      await expect(sheet(page)).toHaveJSProperty('open',true);
      await assertDates(page);
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await expect(sheet(page)).toHaveJSProperty('open',false);
      expect(await nav(page)).toEqual({...initial,length:initial.length+1});
    }
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}

test('UX-05 · width changes carry only an intentionally open period dialog',async({page,repo,errors},info)=>{
  await openDiary(page,repo,'ru',1280,800,address());
  await expect(period(page)).toHaveJSProperty('open',true);
  await expect(period(page).locator('#jf')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  const trigger=period(page).locator('summary');
  await expect(trigger).toHaveAttribute('aria-haspopup','dialog');
  await expect(sheet(page)).toHaveJSProperty('open',false);
  await expect(period(page)).toHaveJSProperty('open',false);
  await expect(row(page,false)).toBeVisible();
  await assertDates(page);

  await activate(trigger,info);
  await expect(sheet(page)).toHaveJSProperty('open',true);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(sheet(page).locator('#jf')).toBeFocused();
  await page.setViewportSize({width:1280,height:800});
  await expect(sheet(page)).toHaveJSProperty('open',false);
  await expect(period(page)).toHaveJSProperty('open',true);
  await expect(period(page).locator('#jf')).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await expect(sheet(page)).toHaveJSProperty('open',true);
  await expect(sheet(page).locator('#jf')).toBeFocused();
  await assertDates(page);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(sheet(page)).toHaveJSProperty('open',false);
  expect((await nav(page)).hash).toEqual(range);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
