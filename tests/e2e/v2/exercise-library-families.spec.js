import {test,expect,withToken} from '../fixtures.js';

const main='Ягодичный мост';
const machine='Ягодичный мост (тренажёр)';
const allBridges=[main,machine,'Ягодичный мост в Смите','Ягодичный мост на одной ноге','Ягодичный мостик лёжа на полу'];
const list=page=>page.locator('#llist');
const bridge=page=>list(page).locator('[data-library-family="library-glute-bridge"]');

// оборудование: на телефоне — список рядом с «Фильтры», на широком экране — чипы
async function pickEquipment(page,value){
  if(await page.locator('#leqchips').isVisible())await page.locator(`#leqchips [data-v="${value}"]`).click();
  else await page.locator('#leq').selectOption(value);
}

async function boot(page,repo,{width,height,lang,theme}){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  const bar=(r,w)=>({ex:main,s:1,r,w,wt:'total',fid:'hip_thrust',vid:'bb'});
  repo.data.profile={wgoal:3,favEx:[]};
  repo.data.workouts=[
    {id:'qa-early-bridge',date:'2026-12-03',gym:'A',items:[bar(11,45)]},
    {id:'qa-new-bridge',date:'2026-12-10',gym:'A',items:[bar(11,55),bar(10,50)]},
    {id:'qa-machine-bridge',date:'2026-12-11',gym:'B',items:[{ex:machine,s:1,r:11,w:80,wt:'total',fid:'hip_thrust',vid:'lever'}]},
  ];
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-ux19');localStorage.setItem('t:lia_disc','1');localStorage.setItem('t:lia_onb','later');
  },{lang,theme});
  await page.goto('/app/#library');
  await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
}

for(const [width,height,lang,theme,keyword,count,equipment,family] of [
  [320,568,'ru','light','мост','5 вариантов','Штанга','Семейство'],
  [390,844,'de','dark','Hip Thrust','5 Varianten','Langhantel','Familie'],
  [768,1024,'en','light','Hip thrust','5 variants','Barbell','Family'],
  [1280,800,'ru','dark','хип-траст','5 вариантов','Штанга','Семейство'],
]){
  test(`UX19 catalog bridge family and keyboard search · ${width} ${lang}`,async({page,repo,errors},info)=>{
    await boot(page,repo,{width,height,lang,theme});
    const query=page.locator('#lq'), card=bridge(page);
    await query.fill(keyword);
    const found=await list(page).locator('.lcard h3').allTextContents();
    if(!await card.count())console.log(`Exact source-only result for ${keyword}: ${JSON.stringify(found)}`);
    await expect(list(page).locator('.lcard')).toHaveCount(1);
    await expect(card.locator('.ux19-variant-count')).toHaveText(count);
    await expect(card.locator('.ux19-family-equipment')).toContainText(equipment);
    const options=await card.locator('[data-ltq]').evaluateAll(items=>items.map(el=>el.dataset.ltq).sort());
    expect(options).toEqual([...allBridges].sort());
    const mainUse=card.locator('li').filter({has:page.locator(`[data-ltq="${main}"]`)}).locator('small');
    await expect(mainUse).toContainText(/\b2\b/);
    if(lang==='en')await expect(mainUse).toContainText('In the diary: 2 sessions');
    if(lang==='de'){
      await expect(mainUse).toContainText('Im Tagebuch: 2 Trainings');
      await expect(card.getByText('Hip Thrust am Gerät',{exact:true})).toBeVisible();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const open=card.locator(`[data-library-open="${main}"]`);
    await query.press('ArrowDown');await expect(open).toBeFocused();
    expect((await open.boundingBox()).height).toBeGreaterThanOrEqual(44);
    if(process.env.DOT_UX19_EVIDENCE)await page.screenshot({path:info.outputPath(`ux19-family-${width}-${lang}-${theme}.png`)});
    await page.keyboard.press('Enter');
    await expect(page.locator('#tqv')).toBeVisible();
    const path=page.locator('#tqv .ux19-path');
    await expect(path).toBeVisible();await expect(path.locator('dt').first()).toHaveText(family);
    await expect(path.locator('dd').nth(1)).toHaveText({ru:'Со штангой',de:'Mit der Langhantel',en:'With a barbell'}[lang]);
    if(process.env.DOT_UX19_EVIDENCE)await page.screenshot({path:info.outputPath(`ux19-detail-${width}-${lang}-${theme}.png`)});
    await page.keyboard.press('Escape');
    await expect(page.locator('#tqv')).toBeHidden();await expect(open).toBeFocused();await expect(query).toHaveValue(keyword);
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click();
    await pickEquipment(page,'pl');
    await expect(card.locator('[data-ltq]')).toHaveCount(1);
    await expect(card.locator(`[data-ltq="${machine}"]`)).toBeVisible();
    if(lang==='de'){
      // Equipment is an existing localized search term, unlike the shared English/German exercise alias.
      await query.fill('Hebelgerät');
      await expect(card.locator(`[data-ltq="${machine}"]`)).toBeVisible();
    }
    await pickEquipment(page,'');
    await query.fill('Фрогги');
    await expect(list(page).locator('.lcard')).toHaveCount(1);
    await expect(list(page).locator('[data-library-family="frog_pump"] [data-ltq]')).toBeVisible();
    await expect(bridge(page)).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}

test('UX19 opens actual same-variant working-weight records without strength at 11 reps',async({page,repo,errors})=>{
  await boot(page,repo,{width:1280,height:800,lang:'ru',theme:'light'});
  await page.locator('#lq').fill('Ягодичный мост со штангой');
  const hip=bridge(page).locator('li').filter({has:page.locator(`[data-ltq="${main}"]`)});
  await hip.locator(`[data-lgo="${main}"]`).click();
  await expect(page).toHaveURL(/#growth/);
  const detail=page.locator('#detail'), rows=detail.locator('.recs > div');
  const long=rows.filter({has:page.getByText('11 повт.',{exact:true})});
  const short=rows.filter({has:page.getByText('10 повт.',{exact:true})});
  await expect(long.locator('b')).toHaveText('55 кг');
  await expect(short.locator('b')).toHaveText('50 кг');
  await expect(detail.locator('.recs')).not.toContainText('80 кг');
  const hist=detail.locator('.tscroll tbody tr').filter({has:page.locator('td:nth-child(3)').filter({hasText:/^1×11$/})});
  // R-01 intentionally shows every variant in raw history, while records and estimates stay separate.
  await expect(hist).toHaveCount(3);
  await expect(hist.locator('td:nth-child(4)')).toHaveText(['80 кг','55 кг','45 кг']);
  await expect(hist.locator('td:nth-child(5)')).toHaveText(['—','—','—']);
  const ten=detail.locator('.tscroll tbody tr').filter({has:page.locator('td:nth-child(3)').filter({hasText:/^1×10$/})});
  await expect(ten.locator('td:nth-child(5)')).toHaveText(/66[,.]7/);
  await detail.locator('[data-ser]').filter({hasText:machine}).click();
  await expect(long.locator('b')).toHaveText('80 кг');
  await expect(short).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
