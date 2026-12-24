import {test,expect,withToken} from '../fixtures.js';

test('Programs and exercise search align with their route title at narrow and wide widths',async({page,repo},info)=>{
  repo.data.profile.mode='program';
  repo.data.profile.programs=[{id:'qa-layout',name:'Тестовая программа',status:'active',weeks:2,start:'2026-12-01',
    days:[{items:[{id:'qa',ex:'Жим ногами',plan:[{s:3,r:12}]}]}],done:[]}];
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_theme','dark');localStorage.setItem('lia_disc','1');});
  await page.setViewportSize({width:1680,height:900});
  await page.goto('/app/#program');
  await page.locator('[data-pgtab=res]').click();
  for(const width of [1680,2800,390]){
    await page.setViewportSize({width,height:900});
    const title=await page.locator('#sectionTitle').boundingBox();
    const mode=await page.locator('#pg_mode').boundingBox();
    const card=await page.locator('#pg_body .pghead').boundingBox(); // на компьютере карточка стоит в левой колонке
    await expect(page.locator('#pg_body')).not.toContainText('undefined');
    expect(Math.abs(mode.x-card.x)).toBeLessThanOrEqual(2);
    if(width>=1024) expect(Math.abs(title.x-card.x)).toBeLessThanOrEqual(2);
    expect(card.x+card.width).toBeLessThanOrEqual(width);
    const tops=await page.locator('#pg_body .pgkpi > div').evaluateAll(els=>els.map(e=>Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(width>=1024?1:2);
    if(width===1680)await page.screenshot({path:info.outputPath('program-results-aligned.png')});
  }
  await page.setViewportSize({width:1680,height:900});
  await page.evaluate(()=>location.hash='#library');
  await expect(page.locator('#lq')).toBeVisible();
  // по макету поиск стоит внутри белой панели фильтров — по краю заголовка выровнена панель
  const [title,search]=await Promise.all([page.locator('#sectionTitle').boundingBox(),page.locator('#tab-library .lfilters').boundingBox()]);
  expect(Math.abs(title.x-search.x)).toBeLessThanOrEqual(2);
  expect(search.x+search.width).toBeLessThanOrEqual(1680);
  await page.screenshot({path:info.outputPath('catalog-aligned.png')});
  expect(repo.puts).toHaveLength(0);
});

for(const width of [390,1680,2800]){
  test(`Main sections share one content edge, one heading style and no horizontal overflow · ${width}px`,async({page,repo})=>{
    await page.setViewportSize({width,height:900});
    await withToken(page);
    await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
    await page.goto('/app/#progress');
    const routes=['progress','journal','program','library','growth','muscles','recovery','steps','food','profile','sports','body','cycle','supps','health','recipes'];
    const values=[];
    for(const tag of routes){
      await page.evaluate(t=>{location.hash='#'+t;},tag);
      await expect(page.locator('html')).toHaveAttribute('data-tab',tag);
      await expect(page.locator('#tab-'+tag+' > .wrap')).toBeVisible();
      const data=await page.evaluate(t=>{
        const title=document.querySelector('#sectionTitle'), wrap=document.querySelector(t==='library'?'#tab-library .lfilters':'#tab-'+t+' > .wrap');
        const r=wrap.getBoundingClientRect(), h=title.getBoundingClientRect(), style=getComputedStyle(title);
        return {left:Math.round(r.left),right:Math.round(r.right),offset:Math.round(r.left-h.left),
          font:[style.fontFamily,style.fontSize,style.fontWeight],overflow:document.documentElement.scrollWidth-innerWidth};
      },tag);
      expect(data.offset,tag).toBe(0);
      expect(data.overflow,tag).toBe(0);
      values.push(data);
    }
    for (const x of values) expect(x).toEqual(values[0]);
    expect(repo.puts).toHaveLength(0);
  });
}
