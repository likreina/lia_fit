import {test,expect} from '../fixtures.js';

// Эталон — кадры Figma «Сегодня» (46:2, 46:357) и «Журнал» (5:2): общая сетка, ровный низ колонок, порядок блоков.
const box=(page,css)=>page.locator(css).first().evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};});
async function open(page,hash,size) {
  await page.setViewportSize(size);
  await page.clock.setFixedTime(new Date('2026-12-25T11:00:00+03:00'));
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/?demo'+hash);
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await page.evaluate(()=>document.fonts.ready);
}

test('«Сегодня» на компьютере: колонки кончаются вровень, пустот внутри карточек нет',async({page},info)=>{
  test.skip(info.project.name!=='desktop','две колонки есть только на широком экране');
  for(const width of [1280,1440,1920]) {
    await open(page,'#progress',{width,height:900});
    await expect(page.locator('#bento .today-week')).toBeVisible();
    await expect.poll(async()=>Math.abs((await box(page,'#bento .today-main > :last-child')).bottom-(await box(page,'#bento .today-aside > :last-child')).bottom)).toBeLessThanOrEqual(1);
    const gaps=await page.locator('#bento > div > .panel').evaluateAll(list=>list.map(card=>{
      const rows=[...card.children].filter(e=>e.checkVisibility()&&!e.classList.contains('sr')).map(e=>e.getBoundingClientRect()).sort((a,b)=>a.top-b.top);
      const end=card.getBoundingClientRect().bottom;let bottom=0,gap=0;
      rows.forEach(r=>{if(bottom)gap=Math.max(gap,r.top-bottom);bottom=Math.max(bottom,r.bottom);});
      return {card:card.className,gap:Math.round(Math.max(gap,end-bottom))};
    }).filter(x=>x.gap>48));
    expect(gaps,`${width}: пустоты больше 48 px`).toEqual([]);
  }
});

test('«Сегодня» на телефоне: порядок карточек по макету',async({page},info)=>{
  test.skip(info.project.name!=='mobile','порядок одной колонки');
  await open(page,'#progress',{width:393,height:852});
  const order=await page.locator('#bento > div > .panel').evaluateAll(list=>list.map(e=>['btoday','today-quickbox','wmood','today-week','today-water','today-meals','today-clarify'].find(c=>e.classList.contains(c))));
  expect(order).toEqual(['btoday','today-quickbox','wmood','today-week','today-water','today-meals','today-clarify']);
});

test('Календарь «Журнала» стоит в сетке списка',async({page},info)=>{
  test.skip(info.project.name!=='desktop','сетка широкого экрана');
  for(const width of [1280,1440]) {
    await open(page,'#journal',{width,height:900});
    const program=await box(page,'#journalProgram');
    await page.locator('#journalView button').nth(1).click();
    await expect(page.locator('#journalCalendar')).toBeVisible();
    const [calendar,day,card]=[await box(page,'#journalCalendar'),await box(page,'#journalCalendarDay'),await box(page,'#journalProgram')];
    expect(card.left).toBeCloseTo(program.left,0);expect(card.right).toBeCloseTo(program.right,0);
    expect(day.left).toBeCloseTo(card.left,0);expect(day.top).toBeCloseTo(calendar.top,0);
    expect(card.left-calendar.right).toBeCloseTo(24,0);
    expect(Math.abs(card.bottom-calendar.bottom)).toBeLessThanOrEqual(1);
    const cut=await page.locator('#journalCalendar td *').evaluateAll(list=>list.filter(e=>!e.children.length&&e.checkVisibility()&&e.getBoundingClientRect().width>1&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent));
    expect(cut,'обрезанные подписи').toEqual([]);
  }
});
