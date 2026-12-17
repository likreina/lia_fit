import {test,expect,withToken} from '../fixtures.js';

const date='2026-12-12',from='2026-12-01';
const fixture={id:'qa-journal-controls-lift',title:'QA Training',date,gym:'A',dur:32,
  items:[{ex:'Присед',w:40,s:2,r:8}]};
const sports=['strength','run','bike','swim','walk','yoga'].map(id=>({id}));
const order=page=>page.locator('.journalToolbar').evaluate(node=>[...node.children].map(item=>item.id==='jsp'?'sport':item.className));
const hash=page=>page.evaluate(()=>Object.fromEntries(new URLSearchParams(location.hash.split('?')[1]||'')));
const summary=page=>page.locator('.jfilt > summary');
const menu=page=>page.locator('.jhead summary');
const all=page=>page.locator('#jsp [data-jsp=all]');

for(const [width,height,lang,theme,caption] of [
  [320,568,'ru','light','Период и сводка'],
  [390,844,'de','dark','Zeitraum und Übersicht'],
]){
  test('UX-05 · порядок фильтра на телефоне, клавиатура и диапазон '+lang,async({page,repo,errors},testInfo)=>{
    Object.assign(repo.data,{workouts:[fixture],profile:{sports}});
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
    const calendar=page.locator('#journalView [data-journal-view=calendar]');
    await expect(summary(page)).toHaveText(caption);
    expect(await order(page)).toEqual(['jfilt','jhead','sport']);
    const structure=await summary(page).evaluate(n=>{
      const a=document.querySelector('#journalView'), b=document.querySelector('#jsp');
      return [Boolean(a.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING),
        Boolean(n.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)];
    });
    expect(structure).toEqual([true,true]);
    const [segment,period,more,sport]=await Promise.all([calendar,summary(page),menu(page),all(page)].map(l=>l.boundingBox()));
    expect(segment.y+segment.height).toBeLessThanOrEqual(period.y);
    expect(period.x+period.width).toBeLessThanOrEqual(more.x);
    expect(period.y+period.height).toBeLessThanOrEqual(sport.y);
    for(const r of [segment,period,more,sport])expect(Math.min(r.width,r.height)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);

    await calendar.press('Tab');
    await expect(summary(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(menu(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(all(page)).toBeFocused();
    const last=page.locator('#jsp [data-jsp=yoga]');
    for(let i=0;i<sports.length;i++)await page.keyboard.press('Tab');
    await expect(last).toBeFocused();
    expect(await last.evaluate(b=>{
      const r=b.getBoundingClientRect(),strip=b.closest('#jsp');
      // U02: all labels fit on wrapped lines, including the last keyboard target.
      const bounds=strip.getBoundingClientRect();
      const visible=[...strip.querySelectorAll('[data-jsp]')].every(chip=>{
        const box=chip.getBoundingClientRect();
        return box.width>=44&&box.height>=44&&box.left>=bounds.left&&box.right<=bounds.right&&
          box.top>=bounds.top&&box.bottom<=bounds.bottom&&chip.scrollWidth<=chip.clientWidth&&chip.scrollHeight<=chip.clientHeight;
      });
      return visible&&strip.scrollWidth<=strip.clientWidth&&strip.scrollLeft===0&&
        b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })).toBe(true);

    await calendar.press('Tab');
    await expect(summary(page)).toBeFocused();
    await page.keyboard.press('Enter');
    const sheet=page.locator('#journalPeriodSheet');
    await expect(sheet).toHaveJSProperty('open',true);
    await page.keyboard.press('Tab');
    await expect(sheet.locator('.journal-period-close')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#jf')).toBeFocused();
    await page.locator('#jf').fill(from);
    await page.locator('#jt').fill(date);
    expect(await hash(page)).toMatchObject({startDate:from,endDate:date});
    await page.setViewportSize({width:1280,height:800});
    await expect.poll(()=>order(page)).toEqual(['sport','jhead','jfilt']);
    await expect(sheet).toHaveJSProperty('open',false);
    await expect(page.locator('.jfilt')).toHaveJSProperty('open',true);
    await expect(page.locator('#jt')).toBeFocused();
    expect(await hash(page)).toMatchObject({startDate:from,endDate:date});
    await page.setViewportSize({width,height});
    await expect.poll(()=>order(page)).toEqual(['jfilt','jhead','sport']);
    await expect(sheet).toHaveJSProperty('open',true);
    await expect(page.locator('#jt')).toBeFocused();
    await expect(page.locator('#jf')).toHaveValue(from);
    await expect(page.locator('#jt')).toHaveValue(date);
    await page.locator('#jsum').click();
    await expect(sheet).toHaveJSProperty('open',false);
    await expect(page.locator('#jsumout .jres')).toContainText(/640\s*(кг|kg)/);
    await page.locator('#jsumout [data-jsumx]').click();
    await expect(summary(page)).toBeFocused();
    await page.locator('#jsp [data-jsp=strength]').click();
    expect(await hash(page)).toMatchObject({startDate:from,endDate:date,sport:'strength'});
    await summary(page).press('Enter');
    await expect(sheet).toHaveJSProperty('open',true);
    await page.locator('#jr').click();
    await expect(page.locator('#jf')).toHaveValue('');
    await expect(page.locator('#jt')).toHaveValue('');
    expect(await hash(page)).toEqual({sport:'strength'});
    await expect(page.locator('#jr')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveJSProperty('open',false);
    await expect(summary(page)).toBeFocused();
    await page.screenshot({path:testInfo.outputPath('mobile-journal-control-order.png'),scale:'css'});
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
