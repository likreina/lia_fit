import {env} from 'node:process';
import {test,expect,withToken} from '../fixtures.js';

test.use({hasTouch:true});
const fixed=new Date('2026-12-13T13:00:00+03:00'); // воскресенье: вся календарная неделя уже позади
const locales={
  ru:{heading:'Вид спорта',cancel:'Отмена',all:'Все виды',run:'Бег'},
  en:{heading:'Sport',cancel:'Cancel',all:'All sports',run:'Running'},
  de:{heading:'Sportart',cancel:'Abbrechen',all:'Alle Sportarten',run:'Laufen'},
};
const cases=[
  [320,568,'ru','light'],[320,568,'de','dark'],
  [390,844,'en','light'],[390,844,'ru','dark'],
  [768,1024,'de','light'],[768,1024,'en','dark'],
];
async function openOverview(page,repo,lang='ru',theme='light'){
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=[{id:'qa-strength',date:'2026-12-13',dur:42,gym:'QA',items:[{ex:'Ягодичный мост',w:35,r:8,s:3}]}];
  repo.data.profile.sports=[{id:'strength'},{id:'run'},{id:'swim'}];
  repo.data.profile.acts=[{id:'qa-run',date:'2026-12-13',sec:900,type:'run',km:2,blocks:[{kind:'intervals',items:[{m:2000,s:900}]}]}];
  await withToken(page);
  await page.addInitScript(([l,t])=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_theme',t);localStorage.setItem('lia_disc','1');},[lang,theme]);
  await page.goto('/app/#sports');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
}
for(const [width,height,lang,theme] of cases){
  test(`UX‑11 sport choice · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await openOverview(page,repo,lang,theme);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const words=locales[lang],open=page.locator('#overview-sport-button');
    const sheet=page.getByRole('dialog',{name:words.heading,exact:true});
    const choice=key=>sheet.locator('[data-pvo-choice="'+key+'"]');
    const cancel=sheet.getByRole('button',{name:words.cancel,exact:true});
    const primary=page.locator('#overview-analytics .pvo-metrics dd'),range=page.locator('.pvo-metrics-range');
    const url=page.url(),entries=await page.evaluate(()=>history.length);

    await expect(open).toHaveAccessibleName(words.heading+': '+words.all);
    await expect(open).toHaveAttribute('aria-haspopup','dialog');
    await expect(open).toHaveAttribute('aria-expanded','false');
    await expect(page.locator('#overview-sport')).toHaveCount(0);
    await expect(page.locator('.pvo-scoreboard > div').first().locator('dd').first()).toHaveText(/^2 \/ \d+$/);
    await expect(range).toHaveAttribute('data-from','2026-12-07');

    await open.tap(); // exercises trusted touch input in Playwright (not hardware)
    await expect(sheet).toBeVisible();
    await expect(open).toHaveAttribute('aria-expanded','true');
    await expect(choice('all')).toHaveAccessibleName(words.all);
    await expect(choice('run')).toHaveAccessibleName(words.run);
    await expect(choice('all')).toHaveAttribute('aria-pressed','true');
    await expect(choice('all')).toBeFocused();
    await expect(sheet.locator('[data-pvo-choice]')).toHaveCount(4);
    const bounds=await sheet.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(width);
    if(width<600){
      expect(Math.abs(bounds.y+bounds.height-height)).toBeLessThanOrEqual(1);
      expect(bounds.width).toBe(width);
    }else{
      expect(Math.abs(bounds.x+(bounds.width-width)/2)).toBeLessThanOrEqual(1);
      expect(Math.abs(bounds.y+(bounds.height-height)/2)).toBeLessThanOrEqual(1);
      expect(bounds.width).toBeLessThanOrEqual(560);
    }
    for(const button of await sheet.getByRole('button').all()){
      const r=await button.boundingBox();
      expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);
      expect(await button.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })).toBe(true);
    }
    if(env.DOT_QA_CAPTURE) await page.screenshot({path:info.outputPath('overview-sport-sheet.png'),scale:'css'});

    await page.keyboard.press('Shift+Tab');await expect(cancel).toBeFocused();
    await page.keyboard.press('Shift+Tab');await expect(choice('swim')).toBeFocused();
    await page.keyboard.press('Tab');await expect(cancel).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();await expect(open).toBeFocused();
    await expect(open).toHaveAttribute('data-sport','all');

    await page.keyboard.press('Enter');
    await expect(choice('all')).toBeFocused();
    await cancel.tap();
    await expect(sheet).toBeHidden();await expect(open).toBeFocused();
    await expect(page.locator('.pvo-scoreboard > div').first().locator('dd').first()).toHaveText(/^2 \/ \d+$/);

    await open.tap();await choice('run').tap();
    await expect(sheet).toBeHidden();await expect(open).toBeFocused();
    await expect(open).toHaveAccessibleName(words.heading+': '+words.run);
    await expect(primary.nth(0)).toHaveText('1');
    await expect(primary.nth(1)).toContainText('15');
    await expect(range).toHaveAttribute('data-from','2026-12-07');
    await expect(page.locator('#ctxs')).toHaveValue('all');
    expect(page.url()).toBe(url);
    expect(await page.evaluate(()=>history.length)).toBe(entries);
    expect(await page.evaluate(()=>scrollX)).toBe(0);

    await page.keyboard.press('Enter');
    await expect(choice('run')).toBeFocused();
    await expect(choice('run')).toHaveAttribute('aria-pressed','true');
    await page.touchscreen.tap(8,8); // actual backdrop, outside either dialog presentation
    await expect(sheet).toBeHidden();await expect(open).toBeFocused();
    await expect(open).toHaveAttribute('data-sport','run');
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}
test('UX‑11 native sport picker fallback without showModal',async({page,repo,errors})=>{
  await page.addInitScript(()=>{HTMLDialogElement.prototype.showModal=undefined;});
  await openOverview(page,repo);
  const select=page.locator('#overview-sport');
  await expect(select).toBeVisible();
  await expect(page.locator('#overview-sport-button,#overviewSportSheet')).toHaveCount(0);
  await select.selectOption('run');
  await expect(select).toHaveValue('run');await expect(select).toBeFocused();
  await expect(page.locator('.pvo-metrics dd').first()).toHaveText('1');
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
