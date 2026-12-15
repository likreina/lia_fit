import {test,expect,withToken} from '../fixtures.js';

const record=(id,date,gym,w,r)=>({id,date,gym,items:[{ex:'Жим ногами 45°',w,r,s:2}]});
const records=[
  record('north-max','2026-06-10','Север',80,10),
  record('north-last','2026-06-12','Север',40,10),
  record('south-old','2026-06-09','Юг',50,10),
  record('south-latest','2026-12-11','Юг',70,11),
];
const cases=[
  [320,'ru','dark','За выбранный период нет тренировок для этого варианта.',/^рабочий вес/],
  [768,'en','light','No workouts for this variant in the selected period.',/^working weight/],
  [1280,'de','dark','Für diese Variante gibt es im gewählten Zeitraum keine Trainingseinheiten.',/^Arbeitsgewicht/],
];
for(const [width,lang,theme,empty,weightMode] of cases){
  test(`Strength detail has no out-of-period fallback · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
    repo.data.workouts=structuredClone(records);
    repo.data.profile.acts=[];
    await withToken(page);
    await page.addInitScript(([lang,theme])=>{
      localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    },[lang,theme]);
    await page.goto('/app/#growth?exercise=leg_press');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const root=page.locator('#detail'), series=root.locator('[data-ser]');
    const north=series.filter({hasText:'Север'}), south=series.filter({hasText:'Юг'});
    const plotted=root.locator('#ch > g:not(.hov):has(> circle)');
    const period=page.locator('#gper [data-gp="91"]'), all=page.locator('#gper [data-gp=all]');
    const allHistory=root.locator('tbody tr:not(.yr) td.d');
    await north.click();
    await expect(north).toHaveAttribute('aria-pressed','true');
    await expect(north.locator('small')).toHaveText('2');
    await expect(plotted).toHaveCount(2);
    await expect(root.locator('.insight')).toBeVisible();
    const best=await root.locator('.recs').innerText();
    expect(best).toContain('80');
    await period.focus();await page.keyboard.press('Enter');
    await expect(period).toBeFocused();
    await expect(period).toHaveAttribute('aria-pressed','true');
    await expect(north).toHaveAttribute('aria-pressed','true');
    await expect(north.locator('small')).toHaveText('2');
    await expect(root.locator('.ux-strength-period-empty')).toHaveText(empty);
    await expect(root.locator('.insight,#ch,.legend')).toHaveCount(0);
    await expect(root.locator('.recs')).toHaveText(best,{useInnerText:true});
    await expect(allHistory).toHaveText(['11.12','12.06','10.06','09.06']);
    await expect(root.locator('tbody tr:not(.yr)').nth(1).locator('td').nth(3)).toContainText('40');
    await south.focus();await page.keyboard.press('Enter');
    await expect(south).toBeFocused();
    await expect(root.locator('.ux-strength-period-empty')).toHaveCount(0);
    await expect(root.locator('.legend > span').first()).toHaveText(weightMode);
    await expect(plotted).toHaveCount(1);
    const point=plotted.first().locator('circle');
    await point.scrollIntoViewIfNeeded();
    const r=await point.boundingBox();
    await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
    await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toContain('south-latest');
    await expect(page.locator('#workoutDetailBody')).toContainText('70');
    await page.goBack();await page.goBack();
    await all.click();
    await north.click();
    await expect(plotted).toHaveCount(2);
    await expect(root.locator('.recs')).toHaveText(best,{useInnerText:true});
    if(lang==='ru'){
      await page.locator('#gper [data-gp=custom]').click();
      const from=page.locator('#gp_f'), to=page.locator('#gp_t');
      await from.fill('2026-06-12');await to.fill('2026-06-12');
      await expect(to).toBeFocused();
      await expect(plotted).toHaveCount(1);
      await expect(root.locator('.recs')).toHaveText(best,{useInnerText:true});
      const june=plotted.first().locator('circle');
      await june.scrollIntoViewIfNeeded();
      const j=await june.boundingBox();
      await page.mouse.click(j.x+j.width/2,j.y+j.height/2);
      await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toContain('north-last');
    }
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
