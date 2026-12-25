// UX-05/06. Real Journal routes in the normal app with the synthetic repository.
import {test,expect,withToken,pickJournalSport} from '../fixtures.js';

const today='2026-12-14', picked='2026-12-02';
const win={mobile:[320,568],wide:[1280,800]};
const strength=(id,date,title)=>({id,date,title,gym:'A',items:[{ex:'Присед со штангой',w:42,s:1,r:8}]});
const run={id:'qa-shared',name:'QA Run',type:'run',sport:'run',date:picked,sec:1200,min:20,lvl:'mid',n:'QA running note',
  blocks:[{kind:'intervals',items:[{m:1000,s:300},{m:3000,s:900}]}]};
const facts=()=>({
  workouts:[
    ...Array.from({length:12},(_,i)=>strength('qa-filler-'+i,'2026-12-'+String(26-i).padStart(2,'0'),'QA Filler '+i)),
    {...strength('qa-shared',picked,'QA Archived Lift'),arch:true},
    strength('qa-before','2026-11-30','QA Previous Month'),
    strength('qa-after','2027-01-02','QA Next Month'),
    strength('qa-leap','2028-02-29','QA Leap'),
  ],
  profile:{acts:[run],sports:[{id:'strength'},{id:'run'}]}
});
const grid=page=>page.locator('#journalCalendar');
const daily=page=>page.locator('#journalCalendarDay');
const record=(page,key)=>daily(page).locator(`button[data-card="${key}"]`);
const dateButton=(page,date)=>grid(page).locator(`button[data-date="${date}"]`);
const params=page=>page.evaluate(()=>Object.fromEntries(new URLSearchParams(location.hash.split('?')[1]||'')));
const historyInfo=page=>page.evaluate(()=>({length:history.length,step:history.state?.shellStep}));
const y=page=>page.evaluate(()=>innerWidth<600?document.querySelector('#appView').scrollTop:window.scrollY);
const titles=page=>daily(page).locator('button[data-card] b');
const detail=page=>page.locator('#workoutDetailBody');
const month=page=>grid(page).locator('.journal-calendar-heading h3');

async function openJournal(page,repo,isMobile,hash='#journal'){
  const [width,height]=isMobile?win.mobile:win.wide;
  await page.setViewportSize({width,height});
  await withToken(page);
  await page.addInitScript(mobile=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_theme',mobile?'dark':'light');
    localStorage.setItem('lia_disc','1');
  },isMobile);
  await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
  Object.assign(repo.data,facts());
  await page.goto('/app/'+hash);
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/\bboot\b/);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
}

test('Журнал · все факты до лимита, один переход в нужную карточку и возврат',async({page,repo,errors,isMobile})=>{
  await openJournal(page,repo,isMobile);
  await expect(page.locator('#wk .journal-row')).toHaveCount(2); // открыты две последние недели
  await expect(page.locator('#wk [data-card$="qa-shared"]')).toHaveCount(0);
  await expect(page.locator('#wk')).toBeVisible();
  const beforeView=await historyInfo(page);
  await page.getByRole('button',{name:'Календарь',exact:true}).click();
  await expect(grid(page)).toBeVisible();
  await expect(page.locator('#wk')).toBeHidden();
  await expect(page.locator('#jall')).toBeHidden();
  expect(await historyInfo(page)).toEqual(beforeView);
  await expect(grid(page).locator('[aria-current=date]')).toHaveAttribute('data-date',today);
  await expect(grid(page).locator('td.journal-calendar-padding .journal-calendar-record')).toHaveCount(0);
  const oldDay=dateButton(page,picked);
  await expect(oldDay.locator('.journal-calendar-record')).toHaveCount(2);
  const geometry=await oldDay.evaluate(node=>{
    const r=node.getBoundingClientRect();return {width:r.width,height:r.height,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
  });
  expect(geometry.width).toBeGreaterThanOrEqual(44);
  expect(geometry.height).toBeGreaterThanOrEqual(44);
  expect(geometry.overflow).toBeLessThanOrEqual(0);
  await oldDay.click();
  await expect(oldDay).toBeFocused();
  await expect(oldDay).toHaveAttribute('aria-pressed','true');
  await expect(titles(page)).toHaveText(['QA Archived Lift','QA Run']);
  expect(await historyInfo(page)).toEqual(beforeView);

  // Exercise the calendar keyboard without moving the selected date.
  await page.keyboard.press('ArrowRight');
  await expect(dateButton(page,'2026-12-03')).toBeFocused();
  await expect(oldDay).toHaveAttribute('aria-pressed','true');
  await expect(titles(page)).toHaveText(['QA Archived Lift','QA Run']);

  const opener=record(page,'activity:qa-shared');
  await opener.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300); // прокрутка успевает устояться до замера
  const previousScroll=await y(page);
  if(isMobile)expect(previousScroll).toBeGreaterThan(0);
  const calendarAddress=await params(page);
  await opener.click();
  await expect(detail(page)).toBeVisible();
  await expect(detail(page)).toContainText('QA running note');
  await expect(detail(page)).toContainText('4 км');
  expect(await params(page)).toMatchObject({...calendarAddress,workout:'activity:qa-shared'});
  expect((await historyInfo(page)).length).toBe(beforeView.length+1);

  await page.goBack();
  await expect(grid(page)).toBeVisible();
  await expect(daily(page)).toBeVisible();
  await expect(dateButton(page,picked)).toHaveAttribute('aria-pressed','true');
  await expect(opener).toBeFocused();
  expect(await params(page)).toEqual(calendarAddress);
  await expect.poll(async()=>Math.abs(await y(page)-previousScroll)).toBeLessThanOrEqual(4);

  await page.goForward();
  await expect(detail(page)).toContainText('QA running note');
  expect(await params(page)).toMatchObject({workout:'activity:qa-shared'});
  expect((await historyInfo(page)).length).toBe(beforeView.length+1);
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(daily(page)).toBeVisible();
  await record(page,'qa-shared').click();
  await expect(detail(page)).not.toContainText('QA running note');
  await expect(detail(page)).toContainText('42 кг');
  expect(await params(page)).toMatchObject({workout:'qa-shared'});
  await page.keyboard.press('Escape');
  await expect(oldDay).toHaveAttribute('aria-pressed','true');
  await grid(page).getByRole('button',{name:'Следующий месяц'}).click();
  await expect(month(page)).toContainText('Январь');
  await dateButton(page,'2027-01-02').click();
  await expect(titles(page)).toHaveText(['QA Next Month']);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Журнал · период/вид не теряются, пустой день и пустой месяц различимы',async({page,repo,errors,isMobile})=>{
  await openJournal(page,repo,isMobile,'#journal?view=calendar&month=2026-12&day='+picked+'&startDate=2026-12-01&endDate=2026-12-31&sport=run');
  const filterAddress=await params(page);
  await expect(dateButton(page,picked)).toHaveAttribute('aria-pressed','true');
  await expect(titles(page)).toHaveText(['QA Run']);
  await expect(dateButton(page,picked).locator('.journal-calendar-record')).toHaveCount(1);
  await expect(page.locator('#jsp [data-jsp=run]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#jf')).toHaveValue('2026-12-01');
  await expect(page.locator('#jt')).toHaveValue('2026-12-31');
  await pickJournalSport(page,'all');
  await expect(titles(page)).toHaveText(['QA Archived Lift','QA Run']);
  await pickJournalSport(page,'run');
  await expect(titles(page)).toHaveText(['QA Run']);
  expect(await params(page)).toEqual(filterAddress);
  const before=await historyInfo(page);
  const opener=record(page,'activity:qa-shared');
  await opener.click();
  await expect(detail(page)).toContainText('QA running note');
  await page.goBack();
  await expect(opener).toBeFocused();
  expect(await params(page)).toEqual(filterAddress);
  await page.goForward();
  await expect(detail(page)).toContainText('QA running note');
  await page.goBack();
  await expect(daily(page)).toBeVisible();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(titles(page)).toHaveText(['QA Run']);
  expect(await params(page)).toEqual(filterAddress);

  await dateButton(page,'2026-12-03').click();
  await expect(daily(page)).toContainText('В этот день тренировок нет');
  await expect(daily(page).locator('button[data-card]')).toHaveCount(0);
  await grid(page).getByRole('button',{name:'Следующий месяц'}).click();
  await expect(month(page)).toContainText('Январь');
  await expect(daily(page)).toContainText('Нет тренировок с этим фильтром');
  await expect(grid(page).locator('.journal-calendar-record')).toHaveCount(0);
  await daily(page).getByRole('button',{name:'К сегодня'}).click();
  await expect(dateButton(page,today)).toBeFocused();
  await expect(dateButton(page,today)).toHaveAttribute('aria-current','date');
  expect(await params(page)).toMatchObject({startDate:'2026-12-01',endDate:'2026-12-31',sport:'run'});
  expect((await historyInfo(page)).length).toBe(before.length+1);
  await page.getByRole('button',{name:'Список',exact:true}).click();
  await expect(page.locator('#wk')).toBeVisible();
  await expect(grid(page)).toBeHidden();
  await expect(page.locator('#wk button[data-card]')).toHaveCount(1);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
