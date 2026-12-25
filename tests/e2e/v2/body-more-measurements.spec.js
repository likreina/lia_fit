import {test,expect, chooseBodyPeriod} from '../fixtures.js';

const day='2026-12-14',old='2026-10-22',recent='2026-12-12';
const cases=[
  [320,568,'ru','light','Ещё замеры','Закрыть','Неделя','Записать замер','Живот','нет замера','70,25 см','Живот'],
  [768,920,'de','dark','Weitere Messungen','Schließen','Woche','Messung erfassen','Bauch','keine Messung','70,25 cm','Bauch'],
];

async function setup(page,repo,{width,height,lang,theme,body}){
  repo.data={workouts:[],body,muscles:{},machines:[],profile:{wgoal:3},food:[],water:{}};
  await page.setViewportSize({width,height});
  await page.route('**/*',r=>['localhost','127.0.0.1','api.github.com'].includes(new URL(r.request().url()).hostname)?r.fallback():r.abort());
  await page.addInitScript(({lang,theme})=>{
    if(sessionStorage.getItem('body-more-test-ready'))return;
    sessionStorage.setItem('body-more-test-ready','1');
    Object.assign(localStorage,{lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'});
  },{lang,theme});
  await page.clock.setFixedTime(new Date(day+'T12:00:00Z'));
  await page.goto('/test/app/#body');
  await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
}

for(const [width,height,lang,theme,title,closeName,_week,,belly,missing,value] of cases){
  test(`UX15 · read-only more measurements in the selected period · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await setup(page,repo,{width,height,lang,theme,body:[
      {id:'qa-old-extra',date:old,w:63,neck:30.5,n:''},
      {id:'qa-recent-extra',date:recent,w:62,belly:70.25,n:''},
      {id:'qa-recent-waist',date:day,waist:68,n:''},
    ]});
    const tab=page.locator('#tab-body'),trigger=tab.getByRole('button',{name:title+' · 9',exact:true}),
      sheet=page.getByRole('dialog',{name:title,exact:true});
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('dl > div')).toHaveCount(9);
    const row=k=>sheet.locator(`[data-measurement="${k}"]`),close=sheet.getByRole('button',{name:closeName,exact:true});
    await expect(close).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(sheet.locator('dl')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(close).toBeFocused();
    expect(await sheet.evaluate(el=>getComputedStyle(el,'::backdrop').backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    await expect(row('belly').locator('dt')).toHaveText(belly);
    await expect(row('belly').locator('b')).toHaveText(value);
    await expect(row('belly').locator('small')).toContainText('12');
    await expect(row('neck').locator('b')).toContainText('30,5');
    await expect(row('arm').locator('dd > [aria-hidden]')).toHaveText('—');
    await expect(row('arm').locator('dd .sr')).toHaveText(missing);
    expect(await sheet.evaluate(el=>{
      const r=el.getBoundingClientRect(),body=el.querySelector('dl');
      return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&body.scrollWidth<=body.clientWidth+1;
    })).toBe(true);
    await page.screenshot({path:info.outputPath('more-measurements.png'),scale:'css'});
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();

    await chooseBodyPeriod(page,'7');
    await trigger.press('Enter');
    await expect(row('belly').locator('b')).toHaveText(value);
    await expect(row('neck').locator('dd .sr')).toHaveText(missing);
    await expect(row('neck')).not.toContainText('30,5');
    await close.click();
    await expect(sheet).toBeHidden();await expect(trigger).toBeFocused();
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('t:lia_pend')||'[]'))).toEqual([]);
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}

test('UX15 · empty diary retains the editor and new extra measurement appears after save',async({page,repo,errors})=>{
  await setup(page,repo,{width:320,height:568,lang:'ru',theme:'light',body:[]});
  const trigger=page.locator('#uxBodyMore'),tab=page.locator('#tab-body'),form=page.locator('#bform');
  await expect(trigger).toBeHidden();
  await tab.locator('#uxBodyEmpty').getByRole('button',{name:'Записать замер'}).click();
  await form.locator('#bmore summary').click();
  await form.locator('#bx_belly').fill('71,25');
  await form.locator('button[type="submit"]').click();
  await expect(form).toBeHidden();
  await expect(trigger).toBeVisible();
  await trigger.click();
  const sheet=page.getByRole('dialog',{name:'Ещё замеры',exact:true});
  await expect(sheet.locator('[data-measurement=belly] b')).toHaveText('71,25 см');
  await expect(sheet.locator('[data-measurement=neck] dd .sr')).toHaveText('нет замера');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('t:lia_pend')||'[]').filter(op=>op.t==='bup').length)).toBe(1);
  expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
});

test('UX15 · chart line joins measured dates, points stay only on them',async({page,repo,errors})=>{
  await setup(page,repo,{width:390,height:844,lang:'ru',theme:'dark',body:[
    {id:'one',date:'2026-12-10',w:51.5,waist:66.5},
    {id:'two',date:'2026-12-11',w:51.25,waist:66.25},
    {id:'missing',date:'2026-12-12',hips:92},
    {id:'three',date:'2026-12-14',w:51,waist:66},
  ]});
  const weight=page.locator('#bw path[pathLength]'),waist=page.locator('.mcard[data-mk="waist"] .mspark');
  await expect(weight).toHaveAttribute('d',/^M[^ML]+L[^ML]+L[^ML]+$/);
  await expect(page.locator('#bw g > circle')).toHaveCount(3);
  await expect(waist.locator('path[fill="none"]')).toHaveCount(1);
  await expect(waist.locator('circle')).toHaveCount(0); // отдельная точка рисуется только у единственного замера
  const single=page.locator('.mcard[data-mk="hips"] .mspark');
  await expect(single.locator('path,line')).toHaveCount(0);
  await expect(single.locator('circle')).toHaveCount(1);
  expect(repo.puts).toHaveLength(0);
});
