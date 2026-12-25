import {test,expect,withToken} from '../fixtures.js';

const work={id:'qa-period-sheet',title:'QA Strength entry',date:'2026-12-12',gym:'A',dur:32,
  items:[{ex:'Присед',w:40,s:2,r:8}]};
const begin='2026-12-01',finish='2026-12-12';
const nav=page=>page.evaluate(()=>({length:history.length,params:Object.fromEntries(new URLSearchParams(location.hash.split('?')[1]||''))}));

for(const [width,height,lang,theme,label] of [
  [320,568,'ru','light','Период журнала'],
  [390,844,'de','dark','Filter'],
]){
  test('UX-05 · нижний лист периода: тап, фокус, сброс и настоящая сводка '+lang,async({page,repo,errors},info)=>{
    repo.data.workouts=[work];
    repo.data.profile={sports:[{id:'strength'},{id:'run'}]};
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+03:00'));
    await withToken(page);
    await page.addInitScript(({lang,theme})=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
    },{lang,theme});
    await page.goto('/app/#journal');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const opener=page.locator('.jfilt > summary'),sheet=page.locator('#journalPeriodSheet');
    const title=sheet.locator('#journalPeriodTitle'), close=sheet.locator('.journal-period-close');
    const start=sheet.locator('#jf'), end=sheet.locator('#jt'), apply=sheet.locator('#jsum'), reset=sheet.locator('#jr');
    const output=page.locator('#jsumout');
    const custom=sheet.locator('[data-jpm="custom"]');
    const original=await nav(page);
    const activate=control=>info.project.use.hasTouch?control.tap():control.click();

    await activate(opener);
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAccessibleName(label);
    await expect(title).toBeFocused();
    await expect(opener).toHaveAttribute('aria-expanded','true');
    const rect=await sheet.boundingBox();
    expect(Math.abs(rect.y+rect.height-height)).toBeLessThanOrEqual(1);
    expect(rect.width).toBe(width);
    expect(rect.y).toBeGreaterThan(0);
    await custom.click();
    await expect(sheet.locator('#jf,#jt,#jsum,#jr')).toHaveCount(4);
    for(const control of [close,start,end,apply,reset]){
      await control.scrollIntoViewIfNeeded();
      expect(await control.evaluate(el=>{
        const b=el.getBoundingClientRect();
        return Math.min(b.width,b.height)>=44&&el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
      })).toBe(true);
    }
    await title.focus();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(reset).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    // Виды спорта стоят чипами на экране: в листе только даты и итоги
    await expect(sheet.locator('#jsp')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(sheet.locator('[data-jpm="week"]')).toBeFocused();
    await start.fill(begin);
    await end.fill(finish);
    await expect(output.locator('.jres')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(opener).toHaveAttribute('aria-expanded','false');
    expect(await nav(page)).toEqual({...original,params:{startDate:begin,endDate:finish}});
    await expect(output.locator('.jres')).toHaveCount(0);

    await activate(opener);
    await expect(start).toHaveValue(begin);
    await expect(end).toHaveValue(finish);
    await activate(reset);
    await expect(start).toHaveValue('');
    await expect(end).toHaveValue('');
    expect(await nav(page)).toEqual(original);
    await expect(sheet).toBeVisible();
    await activate(close);
    await expect(opener).toBeFocused();
    await expect(sheet).toBeHidden();

    await activate(opener);
    await custom.click();
    await start.fill(begin);
    await end.fill(finish);
    await page.screenshot({path:info.outputPath('journal-period-sheet.png'),scale:'css'});
    await activate(apply);
    await expect(sheet).toBeHidden();
    const result=output.locator('.jres');
    await expect(result).toBeVisible();
    await expect(result).toContainText(/640\s*(кг|kg)/);
    await expect(result.locator('h3')).toBeFocused();
    expect(await nav(page)).toEqual({...original,params:{startDate:begin,endDate:finish}});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await activate(result.locator('[data-jsumx]'));
    await expect(result).toHaveCount(0);
    await expect(opener).toBeFocused();
    const row=page.locator('#wk [data-card="'+work.id+'"]');
    await activate(row);
    await expect(page.locator('#workoutCard')).toBeVisible();
    await page.goBack();
    await expect(row).toBeFocused();
    await expect(sheet).toBeHidden();
    expect((await nav(page)).params).toEqual({startDate:begin,endDate:finish});
    await page.goForward();
    await expect(page.locator('#workoutCard')).toBeVisible();
    await page.goBack();
    await expect(row).toBeFocused();
    await expect(sheet).toBeHidden();
    expect((await nav(page)).length).toBe(original.length+1);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
