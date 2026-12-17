import {test,expect,withToken} from '../fixtures.js';

const gymA='Север', gymB='Юг';
const press=(w,r)=>({ex:'Жим ногами 45°',w,r,s:3});
const split=(w,nd,sp)=>({ex:'Болгарские выпады',w,r:8,s:2,nd,sp,wt:'arm'});
const workouts=[
  {id:'north-11',date:'2026-12-13',gym:gymA,items:[press(81,11),split(20,1,1)]},
  {id:'old',date:'2025-12-08',gym:gymA,arch:true,items:[press(99,10)]},
  {id:'north-10',date:'2026-12-09',gym:gymA,items:[press(60,10),split(8,2,0)]},
  {id:'south-10',date:'2026-12-12',gym:gymB,items:[press(70,10)]},
];

async function boot(page,repo,hash='#growth',theme='light',data=workouts){
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  repo.data.workouts=structuredClone(data);
  repo.data.profile.acts=[];
  await withToken(page);
  await page.addInitScript(t=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_theme',t);
    localStorage.setItem('lia_disc','1');
  },theme);
  await page.goto('/app/'+hash);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
}
for(const [width,theme] of [[320,'dark'],[1280,'light']]){
  test(`Strength card has distinct gyms, complete grouped history and per-rep records · ${width}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    await boot(page,repo,'#growth?exercise=leg_press',theme);
    const card=page.locator('#detail'), records=card.locator('.recs > div');
    const heads=card.locator('tbody tr.yr');
    const rows=card.locator('tbody tr:not(.yr)');
    await expect(card.getByRole('heading',{name:/Жим ногами/})).toBeVisible();
    await expect(heads).toHaveText(['2026','2025']);
    await expect(rows.locator('td.d')).toHaveText(['13.12','12.12','09.12','08.12']);
    await expect(rows.nth(1).locator('td').nth(4)).toHaveText(/93[,.]3/);
    await expect(rows.nth(2).locator('td').nth(4)).toHaveText('80');
    await expect(rows.nth(0).locator('td').nth(4)).toHaveText('—');
    await expect(rows.last()).toHaveClass('arch');
    const north=card.getByRole('button',{name:/Север/}), south=card.getByRole('button',{name:/Юг/});
    await expect(north).toHaveAttribute('aria-pressed','true');
    await expect(records).toHaveCount(2);
    await expect(records.nth(0)).toContainText(/10.*60/);
    await expect(records.nth(1)).toContainText(/11.*81/);
    await south.click();
    await expect(south).toHaveAttribute('aria-pressed','true');
    await expect(north).toHaveAttribute('aria-pressed','false');
    await expect(records).toHaveCount(1);
    await expect(records.first()).toContainText(/10.*70/);
    await expect(rows.locator('td.d')).toHaveText(['13.12','12.12','09.12','08.12']);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
test('Strength address preserves query and gym across card Back, and split variants keep separate records',async({page,repo,errors})=>{
  await page.setViewportSize({width:320,height:800});
  await boot(page,repo);
  const list=page.locator('#list'), card=page.locator('#detail');
  expect(await list.locator('button.ex').evaluateAll(items=>items.map(item=>item.dataset.k))).toEqual(['bulgarian','leg_press']);
  await page.locator('#gyms').selectOption(gymA);
  await page.locator('#q').fill('Болгарские');
  await expect(list.locator('button.ex')).toHaveCount(1);
  await list.locator('[data-k=bulgarian]').click();
  await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('exercise')).toBe('bulgarian');
  const one=card.getByRole('button',{name:/одна гантель.*с опорой рукой/}),two=card.getByRole('button',{name:/две гантели.*без опоры/});
  await expect(one).toHaveAttribute('aria-pressed','true');
  await expect(card.locator('.recs > div')).toHaveCount(1);
  await expect(card.locator('.recs > div')).toContainText('20');
  await two.click();
  await expect(two).toHaveAttribute('aria-pressed','true');
  await expect(card.locator('.recs > div')).toHaveCount(1);
  await expect(card.locator('.recs > div')).toContainText(/8.*16/);
  await expect(card.locator('tbody tr:not(.yr)')).toHaveCount(2);
  await page.goBack();
  await expect(page.locator('#q')).toHaveValue('Болгарские');
  await expect(page.locator('#gyms')).toHaveValue(gymA);
  await expect(list.locator('[data-k=bulgarian]')).toBeFocused();
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

for(const [width,theme] of [[320,'dark'],[1280,'light']]){
  test(`Strength gym filter scopes current facts, comparison and default conditions · ${width}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    const south=new URLSearchParams({gym:gymB});
    const prior={id:'north-prior',date:'2026-12-06',gym:gymA,items:[press(50,10)]};
    await boot(page,repo,'#growth?'+south,theme,[...workouts,prior]);
    const list=page.locator('#list'), leg=list.locator('[data-k=leg_press]'), card=page.locator('#detail');
    await expect(page.locator('#gyms')).toHaveValue(gymB);
    await expect(list.locator('button.ex')).toHaveCount(1);
    await expect(leg.locator('.ux-strength-conditions')).toContainText(gymB);
    await expect(leg.locator('.ux-strength-fact')).toContainText(/3\s*×\s*10.*70/);
    await expect(leg.locator('.ux-strength-delta')).not.toContainText('%');
    await leg.click();
    const assertSouth=async()=>{
      await expect(card.locator('.recs > div')).toHaveCount(1);
      await expect(card.locator('.recs > div')).toContainText(/10.*70/);
      await expect(card.locator('tbody tr:not(.yr) td.d')).toHaveText(['13.12','12.12','09.12','06.12','08.12']);
    };
    await assertSouth();
    await page.goBack();
    await expect(page.locator('#gyms')).toHaveValue(gymB);
    await expect(leg).toBeFocused();
    // A fresh route, not an in-memory condition selected by the previous click.
    south.set('exercise','leg_press');
    await page.goto('/app/?qa-gym-filter#growth?'+south);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
    await assertSouth();
    await page.goto('/app/#growth');
    await page.locator('#gyms').selectOption(gymA);
    await expect(leg.locator('.ux-strength-fact')).toContainText(/3\s*×\s*11.*81/);
    await expect(leg.locator('.ux-strength-delta')).toContainText(/20\s*%/);
    await page.goto('/app/#journal');
    await expect(page.locator('#wk [data-id="south-10"]')).toBeVisible();
    await expect(page.locator('#wk [data-id="north-11"]')).toBeVisible();
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
