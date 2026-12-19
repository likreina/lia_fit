// UX-05: native table date buttons, one date Tab stop; JS focus is not selection.
import {test,expect,withToken} from '../fixtures.js';

const iso='2026-12-02',now='2026-12-14';
const url='#journal?view=calendar&month=2026-12&day='+iso+'&startDate=2026-12-01&endDate=2026-12-31&sport=run';
const run={id:'qa-roving-run',name:'QA Calendar Run',type:'run',sport:'run',date:iso,sec:1200,min:20,
  blocks:[{kind:'intervals',items:[{m:4000,s:1200}]}]};
const lift={id:'qa-roving-lift',title:'QA Calendar Lift',date:iso,gym:'A',items:[{ex:'Присед',w:40,s:2,r:8}]};
const grid=p=>p.locator('#journalCalendar');
const date=(p,d)=>grid(p).locator('button[data-date="'+d+'"]');
const currentTab=p=>grid(p).locator('button[data-date][tabindex="0"]');
const current=p=>grid(p).locator('button[data-date][aria-pressed="true"]');
const openEntry=p=>p.locator('#journalCalendarDay [data-card="activity:qa-roving-run"]');
const detail=p=>p.locator('#workoutCard');
const params=p=>p.evaluate(()=>Object.fromEntries(new URLSearchParams(location.hash.split('?')[1]||'')));
const hist=p=>p.evaluate(()=>history.length);
const size=p=>grid(p).locator('button[data-date]').count();

async function prepare(page,repo,isMobile){
  Object.assign(repo.data,{workouts:[lift],profile:{sports:[{id:'strength'},{id:'run'}],acts:[run]}});
  await page.setViewportSize(isMobile?{width:320,height:568}:{width:1280,height:800});
  await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/'+url);
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await expect(openEntry(page)).toBeVisible();
}

async function assertStop(p,value,focused=true){
  await expect(currentTab(p)).toHaveCount(1);
  await expect(currentTab(p)).toHaveAttribute('data-date',value);
  if(focused)await expect(date(p,value)).toBeFocused();
  const hidden=grid(p).locator('button[data-date][tabindex="-1"]');
  await expect(hidden).toHaveCount((await size(p))-1);
}

test('Журнал · один Tab-вход, стрелки и Home/End не выбирают дату',async({page,repo,errors,isMobile})=>{
  await prepare(page,repo,isMobile);
  const initial=await params(page), steps=await hist(page);
  // Inspect actual browser Tab semantics, including native buttons with no tabindex attribute.
  expect(await grid(page).locator('button[data-date]').evaluateAll(cells=>cells.filter(cell=>cell.tabIndex===0).length)).toBe(1);
  await assertStop(page,iso,false);
  const next=grid(page).getByRole('button',{name:'Следующий месяц'});
  await next.press('Tab');
  await assertStop(page,iso);
  for(const [key,day] of [
    ['ArrowRight','03'],['ArrowDown','10'],['ArrowUp','03'],['ArrowLeft','02'],
    ['Home','01'],['ArrowLeft','01'],['ArrowUp','01'],['End','06'],['ArrowRight','07'],
  ]){
    await page.keyboard.press(key);
    await assertStop(page,'2026-12-'+day);
    await expect(current(page)).toHaveAttribute('data-date',iso);
  }
  expect(await params(page)).toEqual(initial);
  expect(await hist(page)).toBe(steps);
  await expect(openEntry(page)).toHaveCount(1);
  await page.keyboard.press('Shift+Tab');
  await expect(next).toBeFocused();
  await page.keyboard.press('Tab');
  await assertStop(page,'2026-12-07');
  await page.keyboard.press('Tab');
  await expect(openEntry(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await assertStop(page,'2026-12-07');
  await page.keyboard.press('Enter');
  await expect(current(page)).toHaveAttribute('data-date','2026-12-07');
  expect(await params(page)).toEqual({...initial,day:'2026-12-07'});
  expect(await hist(page)).toBe(steps);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Журнал · месяцы, фильтр, указатель и возврат из карточки сохраняют маршрут и фокус',async({page,repo,errors,isMobile})=>{
  await prepare(page,repo,isMobile);
  const initial=await params(page), before=await hist(page);
  const next=grid(page).getByRole('button',{name:'Следующий месяц'}),prev=grid(page).getByRole('button',{name:'Предыдущий месяц'});
  await next.press('Enter');
  await expect(grid(page).locator('h3')).toContainText('Январь');
  await expect(next).toBeFocused();
  await assertStop(page,'2027-01-01',false);
  await expect(current(page)).toHaveCount(0);
  await expect(grid(page).locator('.journal-calendar-padding button')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await assertStop(page,'2027-01-01');
  await page.keyboard.press('ArrowLeft');
  await assertStop(page,'2027-01-01');
  await expect(grid(page).locator('h3')).toContainText('Январь');
  await prev.click();
  await expect(grid(page).locator('h3')).toContainText('Декабрь');
  await expect(prev).toBeFocused();
  await assertStop(page,now,false);
  await date(page,iso).click();
  await assertStop(page,iso);
  await page.keyboard.press('ArrowRight');
  await assertStop(page,'2026-12-03');
  await page.locator('#jsp [data-jsp=all]').click();
  await assertStop(page,'2026-12-03',false);
  await page.locator('#jsp [data-jsp=run]').click();
  await assertStop(page,'2026-12-03',false);
  await expect(current(page)).toHaveAttribute('data-date',iso);
  expect(await params(page)).toEqual(initial);
  expect(await hist(page)).toBe(before);

  const row=openEntry(page);
  await row.press('Enter');
  await expect(detail(page)).toHaveAttribute('data-workout','activity:qa-roving-run');
  await page.goBack();
  await expect(detail(page)).toBeHidden();
  await expect(row).toBeFocused();
  await assertStop(page,'2026-12-03',false);
  expect(await params(page)).toEqual(initial);
  await page.goForward();
  await expect(detail(page)).toHaveAttribute('data-workout','activity:qa-roving-run');
  await page.keyboard.press('Escape');
  await expect(row).toBeFocused();
  expect(await hist(page)).toBe(before+1);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Calendar gives focus to the date grid when the month arrow becomes disabled',async({page,repo,errors})=>{
  repo.data.workouts=[];
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  const grid=page.locator('#journalCalendar');
  for(const [before,action,after,firstDay] of [
    ['0000-03','prev','0000-02','0000-02-01'],
    ['9999-10','next','9999-11','9999-11-01'],
  ]){
    await page.goto('/app/#journal?view=calendar&month='+before);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const arrow=grid.locator(`[data-calendar-action="${action}"]`);
    await expect(arrow).toBeEnabled();
    await arrow.press('Enter');
    await expect(page).toHaveURL(new RegExp('month='+after));
    await expect(arrow).toBeDisabled();
    await expect(grid.locator('button[data-date="'+firstDay+'"]')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(grid.locator('button[data-date="'+after+'-02"]')).toBeFocused();
  }
  expect(repo.puts).toEqual([]);
  expect(errors).toEqual([]);
});
