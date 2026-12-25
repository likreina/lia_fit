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
  [320,568,'ru','light','Фильтры'],
  [390,844,'de','dark','Filter'],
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
    // Макет «Журнал»: виды спорта чипами, под ними «Список / Календарь», «Фильтры» и «⋯» в одном ряду
    const phoneOrder=['jselect','jselect','journal-view-switch ds','jfilt','jhead','sport','note journal-active-filters'];
    expect(await order(page)).toEqual(phoneOrder);
    await expect(all(page)).toBeVisible();
    await expect(page.locator('#journalActiveFilters')).toBeHidden();
    const [segment,period,more]=await Promise.all([calendar,summary(page),menu(page)].map(l=>l.boundingBox()));
    // «Фильтры» справа от переключателя в том же ряду, а на самом узком экране — сразу под ним
    expect(period.x>=segment.x+segment.width-1||period.y>=segment.y+segment.height-1).toBe(true);
    expect(more.x).toBeGreaterThanOrEqual(period.x+period.width-1);
    for(const r of [segment,period,more])expect(Math.min(r.width,r.height)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // первая запись журнала начинается выше, чем раньше: на 360×640 — не ниже 300 px (критерий D21)
    if(width===320){
      await page.setViewportSize({width:360,height:640});
      // меряем обычный вид: даты и действия спрятаны за «⋯» в шапке
      await page.locator('#journalMore').click();
      const first=await page.locator('#wk [data-card]').first().boundingBox();
      await page.locator('#journalMore').click();
      // По макету «Журнал» над списком стоят чипы видов спорта (6 видов — в три ряда), поэтому порог выше прежних 300 px (D21).
      expect(first.y).toBeLessThanOrEqual(400);
      await page.setViewportSize({width,height});
    }

    await calendar.press('Tab');
    await expect(summary(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(menu(page)).toBeFocused();
    await summary(page).press('Enter');
    const sheet=page.locator('#journalPeriodSheet');
    await expect(sheet).toHaveJSProperty('open',true);
    await page.keyboard.press('Tab');
    await expect(sheet.locator('.journal-period-close')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(sheet.locator('[data-jpm="week"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveJSProperty('open',false);
    const last=page.locator('#jsp [data-jsp=yoga]');
    await last.focus();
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
    await summary(page).press('Enter');
    await sheet.locator('[data-jpm="custom"]').click();
    await page.locator('#jf').focus();
    await page.locator('#jf').fill(from);
    await page.locator('#jt').fill(date);
    expect(await hash(page)).toMatchObject({startDate:from,endDate:date});
    // Окно одно на всех ширинах: смена ширины его не закрывает и не уводит фокус.
    await expect(page.locator('#jt')).toBeFocused();
    await page.setViewportSize({width:1280,height:800});
    await expect.poll(()=>order(page)).toEqual(['jselect','jselect','sport','jhead','jfilt','note journal-active-filters']);
    await expect(sheet).toHaveJSProperty('open',true);
    await expect(page.locator('#jt')).toBeFocused();
    expect(await hash(page)).toMatchObject({startDate:from,endDate:date});
    await page.setViewportSize({width,height});
    await expect.poll(()=>order(page)).toEqual(phoneOrder);
    await expect(sheet).toHaveJSProperty('open',true);
    await expect(page.locator('#jt')).toBeFocused();
    await expect(page.locator('#jf')).toHaveValue(from);
    await expect(page.locator('#jt')).toHaveValue(date);
    await page.locator('#jsum').click();
    await expect(sheet).toHaveJSProperty('open',false);
    await expect.poll(()=>order(page)).toEqual(phoneOrder);
    await expect(summary(page)).toHaveText(lang==='de'?'Filter · 1':'Фильтры · 1');
    await expect(page.locator('#journalActiveFilters')).toBeVisible();
    await expect(page.locator('#jsumout .jres')).toContainText(/640\s*(кг|kg)/);
    await page.locator('#jsumout [data-jsumx]').click();
    await expect(summary(page)).toBeFocused();
    await page.locator('#jsp [data-jsp=strength]').click();
    await summary(page).press('Enter');
    await expect(sheet).toHaveJSProperty('open',true);
    expect(await hash(page)).toMatchObject({startDate:from,endDate:date,sport:'strength'});
    await page.locator('#jr').click();
    await expect(page.locator('#jf')).toHaveValue('');
    await expect(page.locator('#jt')).toHaveValue('');
    expect(await hash(page)).toEqual({sport:'strength'});
    await expect(page.locator('#jr')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveJSProperty('open',false);
    await expect(summary(page)).toBeFocused();
    await expect(summary(page)).toHaveText(lang==='de'?'Filter · 1':'Фильтры · 1');
    await page.screenshot({path:testInfo.outputPath('mobile-journal-control-order.png'),scale:'css'});
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
