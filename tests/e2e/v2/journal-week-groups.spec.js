import {test,expect,withToken} from '../fixtures.js';

const lift=(id,date,sec)=>({id,date,sec,title:id,gym:'A',items:[{ex:'Присед',w:42,s:1,r:8}]});
const run={id:'qa-run',date:'2027-01-02',name:'QA Run',type:'run',sport:'run',sec:1200,blocks:[]};
const group=(p,date)=>p.locator(`#wk [data-week-start="${date}"]`);
const cards=group=>group.locator('button[data-card]');

async function prepare(page,repo,width,lang='ru'){
  await page.setViewportSize({width,height:800});
  await page.clock.setFixedTime(new Date('2027-01-03T12:00:00Z'));
  await withToken(page);
  await page.addInitScript(language=>{
    localStorage.setItem('lia_lang',language);
    localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','test-token');
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem('t:lia_disc','1');
  },lang);
  repo.data.workouts=[
    ...Array.from({length:8},(_,i)=>lift('qa-jan-'+i,'2027-01-03',600)),
    lift('qa-jan-first','2027-01-01',600),lift('qa-dec-last','2026-12-31',600),
    lift('qa-prev','2026-12-27',null),
  ];
  repo.data.profile={sports:[{id:'strength'},{id:'run'}],acts:[run]};
}

test('Archive 04 week rollup survives the nine-row limit and crosses December–January',async({page,repo,errors})=>{
  await prepare(page,repo,320);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  const current=group(page,'2026-12-28'), previous=group(page,'2026-12-21');
  await expect(current).toHaveAttribute('data-week-end','2027-01-03',{timeout:2000});
  await expect(cards(current)).toHaveCount(9);
  await expect(current.locator('.journal-week-summary')).toHaveText('11 · 2 ч');
  await expect(previous).toHaveCount(0);
  await expect(current.locator('h3')).toContainText(/28.*2026.*3.*2027/);
  const more=page.locator('#jall');
  await expect(more).toHaveAttribute('aria-expanded','false');
  await more.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#wk [data-card]').nth(9)).toBeFocused();
  await expect(page.locator('#wk [data-card]').nth(9)).toBeInViewport();
  await expect(cards(current)).toHaveCount(11);
  await expect(cards(previous)).toHaveCount(1);
  await expect(current.locator('.journal-week-summary')).toHaveText('11 · 2 ч');
  await expect(previous.locator('.journal-week-summary')).toHaveText('1');
  await expect(cards(current).last()).toHaveAttribute('data-card','qa-dec-last');
  await more.press('Enter');
  await expect(more).toHaveAttribute('aria-expanded','false');
  await expect(more).toBeFocused();
  await expect(more).toBeInViewport();
  await expect(cards(current)).toHaveCount(9);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Archive 04 week totals honor date and sport URL filters through Back/Forward',async({page,repo,errors})=>{
  await prepare(page,repo,768);
  const url='#journal?startDate=2027-01-01&endDate=2027-01-03&sport=strength';
  await page.goto('/app/'+url);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  const current=group(page,'2026-12-28'), row=current.locator('button[data-card="qa-jan-first"]');
  await expect(cards(current)).toHaveCount(9,{timeout:2000});
  await expect(current.locator('.journal-week-summary')).toHaveText('9 · 1 ч 30 мин');
  await expect(current.locator('[data-card="qa-dec-last"], [data-card="activity:qa-run"]')).toHaveCount(0);
  const hash=()=>page.evaluate(()=>location.hash);
  const before=await hash(), steps=await page.evaluate(()=>history.length);
  await row.press('Enter');
  await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout','qa-jan-first');
  await page.goBack();
  await expect(row).toBeFocused();
  expect(await hash()).toBe(before);
  await page.goForward();
  await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout','qa-jan-first');
  await page.goBack();
  await expect(row).toBeFocused();
  await expect(current.locator('.journal-week-summary')).toHaveText('9 · 1 ч 30 мин');
  expect(await hash()).toBe(before);
  expect(await page.evaluate(()=>history.length)).toBe(steps+1);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('list shows exact saved exercise sets before opening a workout on phone and desktop',async({page,repo,errors})=>{
  await prepare(page,repo,320);
  repo.data.workouts[0].items=[
    {ex:'Жим штанги лёжа',sets:[{w:42.5,r:8},{w:35,r:11}]},
    {ex:'Гравитрон',w:30,s:3,r:7},
    {ex:'Нижний блок',w:20,s:3,r:6,wt:'arm'},
    {ex:'Отжимания',w:null,s:2,r:6},
  ];
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  const item=page.locator('#wk [data-id="qa-jan-0"]');
  const preview=item.locator('.journal-row-preview');
  await expect(preview).toBeVisible();
  await expect(item.locator('[data-card]')).toHaveAttribute('aria-expanded','false');
  await expect(preview.locator('strong')).toHaveText(['Жим штанги лёжа','Гравитрон','Нижний блок','Отжимания']);
  await expect(preview.locator('small')).toHaveText(['1×8 · 42,5 кг','1×11 · 35 кг','3×7 · Помощь: 30 кг','3×6 · 20 кг на руку','2×6']);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width:1280,height:800});
  await expect(preview).toBeVisible();
  await item.locator('[data-card]').click();
  await expect(item.locator('[data-card]')).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#workoutCard')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

for (const [lang,expected] of [
  ['ru',['3 × 1 мин 20 с','2 × 30 с','1 × 1 мин']],
  ['en',['3 × 1 min 20 s','2 × 30 s','1 × 1 min']],
  ['de',['3 × 1 Min. 20 s','2 × 30 s','1 × 1 Min.']],
]) {
  test(`Journal preview preserves held minutes and seconds · ${lang}`,async({page,repo,errors})=>{
    await prepare(page,repo,320,lang);
    repo.data.workouts[0].items=[{ex:'Планка',s:3,r:80},{ex:'Планка',s:2,r:30},{ex:'Планка',s:1,r:60}];
    await page.goto('/app/#journal');
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const preview=page.locator('#wk [data-id="qa-jan-0"] .journal-row-preview');
    await expect(preview.locator('small')).toHaveText(expected);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
