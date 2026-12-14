import {test,expect,withToken} from '../fixtures.js';

const dated=new Date('2026-12-15T12:00:00+03:00');
const plan={id:'ux03-fixture',name:'QA UX03',src:'manual',start:'2026-12-15',weeks:1,status:'active',
  days:[{name:'QA Day',items:[{ex:'Жим',plan:[{s:3,r:8,raw:'3×8'}]}]}],done:[]};
const hero=page=>page.locator('#ovtoday');

test('UX-03: текущая тренировка важнее плана и открывается без дубля',async({page,repo,errors})=>{
  repo.data.profile={mode:'program',programs:[plan]};
  await withToken(page);
  await page.clock.setFixedTime(dated);
  await page.addInitScript(()=>{
    if(localStorage.getItem('lia_live'))return;
    const cur={title:'QA UX03 Live',t0:Date.now(),gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts:Date.now(),cur,drafts:[]}));
  });
  await page.goto('/app/#progress');
  await expect(hero(page)).toHaveAttribute('data-today-state','live');
  await expect(hero(page).locator('.ovpt')).toHaveText('QA UX03 Live');
  await expect(hero(page).locator('#today-running-sets')).toHaveText('1 из 1 подходов');
  await expect(hero(page).locator('.primary')).toHaveCount(1);
  await expect(page.locator('[data-pgstart], .qacts [data-qa=live]')).toHaveCount(0);
  await expect(page.locator('#lvmini')).toBeHidden();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur.t0);
  await hero(page).locator('[data-qa=live]').click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('40');
  await expect(page.locator('#lvbusy')).toBeHidden();
  await page.locator('#lv_min').click();
  await expect(page.locator('#lv')).toBeHidden();
  await expect(hero(page).locator('[data-qa=live]')).toBeFocused();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')).cur.t0)).toBe(before);
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: план раскрывается, и у дня один старт',async({page,repo,errors})=>{
  repo.data.profile={mode:'program',programs:[plan]};
  await withToken(page);
  await page.clock.setFixedTime(dated);
  await page.goto('/app/#progress');
  await expect(hero(page)).toHaveAttribute('data-today-state','planned');
  await expect(hero(page).locator('.primary')).toHaveCount(1);
  const workout=hero(page).locator('.today-plan');
  await expect(workout.locator('li')).toBeHidden();
  await workout.locator('summary').click();
  await expect(workout.locator('li')).toContainText('3×8');
  await expect(workout.locator('summary')).toBeFocused();
  await hero(page).locator('[data-pgstart]').click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_list')).toContainText('Жим');
  expect(repo.puts).toHaveLength(0);
});

for(const [lang,label] of [['ru','Начать тренировку'],['en','Start workout'],['de','Training starten']]){
  test(`UX-03: новая карточка без плана, 4 размера и две темы · ${lang}`,async({page,repo,errors},info)=>{
    test.skip(info.project.name!=='desktop','CSS-размеры проверяются в том же Chromium');
    repo.data=null;
    await withToken(page);
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/#progress');
    for(const theme of ['light','dark']){
      await page.evaluate(t=>localStorage.setItem('lia_theme',t),theme);
      await page.reload();
      await expect(hero(page)).toHaveAttribute('data-today-state','new');
      await expect(page.locator('html')).toHaveAttribute('lang',lang);
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      const start=hero(page).locator('.primary');
      await expect(start).toHaveText(label);
      for(const width of [320,390,768,1280]){
        await page.setViewportSize({width,height:844});
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const box=await start.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x+box.width).toBeLessThanOrEqual(width);
        if(process.env.DOT_UX03_EVIDENCE) await page.screenshot({path:info.outputPath(`today-${lang}-${theme}-${width}.png`)});
      }
    }
  });
}
