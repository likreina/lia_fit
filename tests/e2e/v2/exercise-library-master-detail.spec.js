import {test,expect,withToken} from '../fixtures.js';

const hip='Ягодичный мост',machine='Ягодичный мост (тренажёр)';
const routeName=page=>new URL(page.url()).hash.split('?')[1]&&new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('exercise');
const openLibrary=page=>page.locator('#llist [data-library-open="Ягодичный мост"]');
const selectMachine=page=>page.locator('#tqv [data-library-variant="Ягодичный мост (тренажёр)"]');

async function boot(page,repo,width,height,lang,theme){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  repo.data.workouts=[{id:'qa-ux19-actual',date:'2026-12-10',gym:'A',items:[
    {ex:hip,s:1,r:11,w:55,wt:'total',fid:'hip_thrust',vid:'bb'},
    {ex:machine,s:1,r:11,w:80,wt:'total',fid:'hip_thrust',vid:'lever'},
  ]}];
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-ux19-mount');localStorage.setItem('t:lia_disc','1');localStorage.setItem('t:lia_onb','later');
  },{lang,theme});
  await page.goto('/app/#library');
  await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
}
for(const [width,height,lang,theme,keyword] of [
  [320,568,'ru','light','мост'],[768,1024,'de','dark','Hip Thrust'],[1280,800,'en','dark','Hip thrust'],[1920,1080,'ru','light','мост'],
]){
  test(`UX19 one routed exercise card in owned workspace · ${width} ${lang}`,async({page,repo,errors},info)=>{
    await boot(page,repo,width,height,lang,theme);
    const search=page.locator('#lq'), card=page.locator('#tqv'), title=card.locator('#tqvt');
    const wide=width>=1024, list=page.locator('#libraryMaster'), first=openLibrary(page);
    await search.fill(keyword);
    const record=await page.evaluate(()=>history.length);
    if(wide)await expect(page.locator('#libraryDetailDock')).toBeHidden();
    const before=wide?await list.boundingBox():null;
    await search.press('ArrowDown');await expect(first).toBeFocused();await first.press('Enter');
    await expect(title).toBeFocused();await expect.poll(()=>routeName(page)).toBe(hip);
    await expect(card).toHaveAttribute('aria-modal',wide?'false':'true');
    if(wide){
      await expect(page.locator('#libraryDetailDock > #tqv')).toBeVisible();
      await expect(page.locator('#libraryDetailEmpty')).toBeHidden();
      await expect(search).toBeVisible();
      const left=await list.boundingBox(),right=await card.boundingBox();
      expect(before.width).toBeGreaterThan(left.width);
      expect(Math.abs(before.width-(left.width+16+right.width))).toBeLessThanOrEqual(2);
      expect(right.x-left.x-left.width).toBeCloseTo(16,0);
      expect(Math.abs(left.y-right.y)).toBeLessThanOrEqual(1);
      expect(await card.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
      await expect(first.locator('xpath=ancestor::article').locator('details.lvars')).not.toHaveAttribute('open','');
      const hits = await search.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el});
      expect(hits).toBe(true);
      console.log(`[UX19 geometry] ${width} ${JSON.stringify({left,right,before})}`);
      if(process.env.DOT_UX19_EVIDENCE)await page.screenshot({path:info.outputPath(`workbench-${width}-${lang}.png`)});
    }else{
      await expect(page.locator('body > #tqv')).toBeVisible();
      expect(await page.locator('#main').evaluate(el=>!!el.closest('[inert]'))).toBe(true);
    }
    const next=selectMachine(page);
    await expect(next).toBeVisible();
    expect((await next.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await next.click();
    await expect.poll(()=>routeName(page)).toBe(machine);
    await expect(title).toBeFocused();
    await expect(next).toHaveAttribute('aria-current','true');
    expect(await page.evaluate(()=>history.length)).toBe(record+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(process.env.DOT_UX19_EVIDENCE)await page.screenshot({path:info.outputPath(`variant-${width}-${lang}.png`)});
    if(width===320){
      await page.reload();await expect(next).toHaveAttribute('aria-current','true');await expect.poll(()=>routeName(page)).toBe(machine);
    }
    await page.keyboard.press('Escape');await expect(card).toBeHidden();await expect(search).toHaveValue(keyword);await expect(first).toBeFocused();
    await page.goForward();await expect(next).toHaveAttribute('aria-current','true');await expect(card).toBeVisible();
    await page.goBack();await expect(card).toBeHidden();await expect(search).toHaveValue(keyword);
    await first.click();await expect.poll(()=>routeName(page)).toBe(hip);
    expect(await page.evaluate(()=>history.length)).toBe(record+1);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}

test('UX19 direct variant and adjacent Journal keep separate navigation entries',async({page,repo,errors})=>{
  await boot(page,repo,1280,800,'ru','light');
  await page.goto('/app/#library?'+new URLSearchParams({q:'мост',exercise:machine}));
  const card=page.locator('#tqv'),search=page.locator('#lq');
  await expect(selectMachine(page)).toHaveAttribute('aria-current','true');
  await search.fill('ягодичный мост');
  await expect(search).toBeFocused();
  await card.locator('.exercise-detail-back').click();await expect(card).toBeHidden();
  await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('q')).toBe('ягодичный мост');
  await expect(search).toHaveValue('ягодичный мост');
  await page.locator('#subw a[href="#journal"]').click();
  const row=page.locator('#wk [data-card="qa-ux19-actual"]');
  await row.click();await expect(page).toHaveURL(/#journal\?workout=qa-ux19-actual$/);
  await expect(page.locator('#workoutCard')).toBeVisible();await expect(card).toBeHidden();
  await page.goBack();await expect(page).toHaveURL(/#journal$/);await expect(row).toBeFocused();
  await page.goForward();await expect(page.locator('#workoutCard')).toBeVisible();await expect(card).toBeHidden();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});

test('UX19 keeps the same card across layout changes and a regular workout form',async({page,repo,errors})=>{
  await boot(page,repo,1280,800,'ru','light');
  await page.locator('#lq').fill('мост');
  await openLibrary(page).click();
  await selectMachine(page).click();
  const card=page.locator('#tqv'), title=card.locator('#tqvt');
  await expect(selectMachine(page)).toHaveAttribute('aria-current','true');
  await expect(title).toBeFocused();
  const state=await page.evaluate(()=>history.length);
  await page.setViewportSize({width:768,height:1024});
  await expect(page.locator('body > #tqv')).toBeVisible();
  await expect(card).toHaveAttribute('aria-modal','true');
  await expect(title).toBeFocused();
  await expect.poll(()=>routeName(page)).toBe(machine);
  await page.setViewportSize({width:1280,height:800});
  await expect(page.locator('#libraryDetailDock > #tqv')).toBeVisible();
  await expect(card).toHaveAttribute('aria-modal','false');
  await expect(title).toBeFocused();
  expect(await page.evaluate(()=>history.length)).toBe(state);
  const family=page.locator('#llist article[data-library-family="library-glute-bridge"]');
  await family.locator('summary').click();
  await family.locator(`[data-ladd="${machine}"]`).click();
  const workout=page.locator('#ov');
  await expect(workout).toBeVisible();
  const entry=workout.locator('#rows .row').first();
  await expect(entry.locator('select.exs')).toHaveValue(machine);
  await entry.locator('.fw').fill('41');
  await entry.locator('.fw').press('Enter');
  await expect(workout).toBeVisible();
  expect(repo.puts).toHaveLength(0);
  await page.keyboard.press('Escape');
  const confirmation=page.locator('#leave');
  await expect(confirmation).toBeVisible();
  await confirmation.locator('button[value="leave"]').click();
  await expect(workout).toBeHidden();
  await expect(card).toBeVisible();
  await expect(selectMachine(page)).toHaveAttribute('aria-current','true');
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
