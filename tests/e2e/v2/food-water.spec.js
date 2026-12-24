import {test,expect} from '../fixtures.js';

const today='2026-12-10',zeroDay='2026-12-09',prior='2026-12-08';
const text={
  ru:['Вода не записана','0 из 1 800 мл','625 из 1 800 мл','Стакан 3','Неполный стакан'],
  en:['No water logged','0 of 1,800 ml','625 of 1,800 ml','Glass 3','Partial glass'],
  de:['Kein Wasser eingetragen','0 von 1.800 ml','625 von 1.800 ml','Glas 3','Teilweise gefülltes Glas'],
};
const queue=page=>page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'));
for(const [lang,theme,width,height] of [['ru','dark',320,568],['en','light',390,844],['de','dark',320,568]]){
  test('UX20 water glasses preserve exact amount and selected day '+lang,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    repo.data={workouts:[],food:[],body:[],muscles:{},machines:[],water:{[prior]:625,[zeroDay]:0},profile:{w:60}};
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
    });
    await page.addInitScript(({lang,theme})=>{
      for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
    },{lang,theme});
    await page.clock.setFixedTime(new Date(today+'T12:00:00Z'));
    await page.goto('/test/app/#food');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const card=page.locator('#fwater'),state=card.locator('[data-water-state]'),amount=card.getByRole('status');
    const day=iso=>page.locator('[data-food-date="'+iso+'"]'),glass=i=>card.locator('[data-water-glass="'+i+'"]');
    await expect(state).toHaveAttribute('data-water-state','missing');
    await expect(amount).toHaveText(text[lang][0]);
    if(lang==='ru')await card.screenshot({path:info.outputPath('water-missing.png')});
    await day(zeroDay).click();
    await expect(state).toHaveAttribute('data-water-state','zero');
    await expect(amount).toHaveText(text[lang][1]);
    if(lang==='ru')await card.screenshot({path:info.outputPath('water-actual-zero.png')});
    await day(prior).click();
    await expect(state).toHaveAttribute('data-water-state','logged');
    await expect(amount).toHaveText(text[lang][2]);
    await expect(glass(3)).toHaveAccessibleName(new RegExp(text[lang][3]+'.*'+text[lang][4]));
    await expect(glass(3)).toHaveAttribute('aria-pressed','mixed');
    await expect(card.locator('.ux-water-glasses button')).toHaveCount(8);
    expect(await card.locator('.ux-water-glasses button').evaluateAll(nodes=>nodes.every(b=>{
      const {width,height,left,right}=b.getBoundingClientRect();
      // По макету восемь стаканов стоят в один ряд: высота 44 px, ширина — сколько помещается.
      return width>=24&&height>=44&&left>=0&&right<=innerWidth;
    }))).toBe(true);
    await expect(card.locator('#ux-water-hint')).toContainText(text[lang][4]);
    const shortcuts=card.locator('.ux-water-shortcuts button');
    expect(await shortcuts.evaluateAll(nodes=>new Set(nodes.map(b=>b.getBoundingClientRect().top)).size)).toBe(1);
    await card.screenshot({path:info.outputPath('water-glasses.png')});
    await glass(3).press('Space');
    await expect(glass(3)).toBeFocused();
    await expect(glass(3)).toHaveAttribute('aria-pressed','true');
    await expect(glass(4)).toHaveAttribute('aria-pressed','mixed');
    await glass(3).click();
    await expect(glass(3)).toHaveAttribute('aria-pressed','mixed');
    expect(await queue(page)).toEqual([{t:'wat',date:prior,ml:875},{t:'wat',date:prior,ml:625}]);
    await page.reload();await expect(page.locator('#splash')).toHaveCount(0);
    await day(prior).click();await expect(amount).toHaveText(text[lang][2]);
    await day(zeroDay).click();await expect(state).toHaveAttribute('data-water-state','zero');
    await day(today).click();await expect(state).toHaveAttribute('data-water-state','missing');
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}

test('UX20 narrow German meal headings fit without covering the status or add action', async ({page,repo}) => {
  await page.setViewportSize({width:320,height:568});
  repo.data.food=[];
  await page.clock.setFixedTime(new Date(today+'T12:00:00Z'));
  await page.addInitScript(()=>{
    localStorage.setItem('lia_lang','de');
    localStorage.setItem('lia_disc','1');
  });
  await page.goto('/app/#food');
  await expect(page.locator('html')).toHaveAttribute('lang','de');
  const cells=page.locator('#fmeals .fmh');
  await expect(cells).toHaveCount(4);
  await expect(cells.nth(1).locator('h3')).toHaveText('Mittagessen');
  await expect(cells.nth(2).locator('h3')).toHaveText('Abendessen');
  for (const cell of await cells.all()) {
    const positions=await cell.evaluate(el=>{
      const h=el.querySelector('h3'), n=el.querySelector('.note'), b=el.querySelector('button');
      const label=document.createRange();
      label.selectNodeContents(h);
      const t=label.getBoundingClientRect(), title=h.getBoundingClientRect(), note=n.getBoundingClientRect(), action=b.getBoundingClientRect();
      return {fits:t.right<=title.right+1, separate:note.top>=title.bottom-1&&note.right<=action.left,
        large:action.width>=44&&action.height>=44};
    });
    expect(positions).toEqual({fits:true,separate:true,large:true});
  }
  expect(repo.puts).toHaveLength(0);
});
