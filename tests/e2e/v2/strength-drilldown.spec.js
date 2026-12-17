import {test,expect,withToken} from '../fixtures.js';

const data=[
  {id:'north-old',date:'2026-06-12',gym:'Север',items:[{ex:'Жим ногами 45°',w:40,r:10,s:2}]},
  {id:'north-new',date:'2026-12-06',gym:'Север',items:[{ex:'Жим ногами 45°',w:60,r:10,s:3}]},
  {id:'south-old',date:'2026-06-10',gym:'Юг',items:[{ex:'Жим ногами 45°',w:50,r:10,s:2}]},
  {id:'south-new',date:'2026-12-11',gym:'Юг',items:[{ex:'Жим ногами 45°',w:70,r:10,s:3}]},
];
async function boot(page,repo,width,theme){
  await page.setViewportSize({width,height:width===320?568:850});
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  repo.data.workouts=structuredClone(data);
  repo.data.profile.acts=[];
  await withToken(page);
  await page.addInitScript(t=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_theme',t);
    localStorage.setItem('lia_disc','1');
  },theme);
  await page.goto('/app/#growth?exercise=leg_press');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
}
const series=(page,gym)=>page.locator('#detail [data-ser]').filter({hasText:gym});
const points=page=>page.locator('#detail #ch > g:not(.hov):has(> circle)');
async function openPoint(page,point){
  const circle=point.locator('circle');
  await expect(circle).toBeVisible();
  // The chart delegates its click by SVG x coordinate; click inside the real ball.
  await circle.scrollIntoViewIfNeeded();
  const r=await circle.boundingBox();
  await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
}
for(const [width,theme] of [[320,'dark'],[1280,'light']]){
  test(`Strength variant, range and exact Journal record · ${width}`,async({page,repo,errors})=>{
    await boot(page,repo,width,theme);
    const south=series(page,'Юг'), north=series(page,'Север');
    await expect(south).toHaveAttribute('aria-pressed','true');
    await north.focus();await page.keyboard.press('Enter');
    await expect(north).toHaveAttribute('aria-pressed','true');
    await expect(north).toBeFocused();
    await expect(page.locator('#detail .recs')).toContainText(/10.*60/);
    await expect(points(page)).toHaveCount(2);
    await openPoint(page,points(page).first());
    await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toContain('north-old');
    await expect(page.locator('#workoutDetailBody')).toContainText('40');
    await page.goBack(); // Journal card -> Journal
    await page.goBack(); // Journal -> selected exercise
    await expect(page.locator('#detail')).toBeVisible();
    await expect(north).toHaveAttribute('aria-pressed','true');
    const range=page.locator('#gper [data-gp="91"]');
    await range.focus();await page.keyboard.press('Enter');
    await expect(range).toBeFocused();
    await expect(range).toHaveAttribute('aria-pressed','true');
    await expect(north).toHaveAttribute('aria-pressed','true');
    await expect(points(page)).toHaveCount(1);
    await openPoint(page,points(page).first());
    await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toContain('north-new');
    await expect(page.locator('#workoutDetailBody')).toContainText('60');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
