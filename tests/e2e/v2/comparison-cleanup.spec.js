import {test,expect,withToken} from '../fixtures.js';

test('Strength shows separate comparable first-to-last percentages',async({page,repo})=>{
  repo.data.workouts=[
    {id:'score-before',date:'2026-12-01',gym:'QA',items:[{ex:'Жим лёжа',w:40,r:8,s:3}]},
    {id:'score-after',date:'2026-12-08',gym:'QA',items:[{ex:'Жим лёжа',w:50,r:8,s:2}]},
  ];
  await withToken(page);await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'));
  await page.goto('/app/#growth');
  await page.locator('#list .ex').first().click();
  const cmp=page.locator('#detail .ux-strength-comparison');
  await expect(cmp.locator('[data-metric=max]')).toContainText('+25 %');
  await expect(cmp.locator('[data-metric=work]')).toContainText('40 → 50 кг');
  await expect(cmp.locator('[data-metric=work]')).toContainText('+25 %');
  await expect(cmp.locator('[data-metric=volume]')).toContainText('960 → 800 кг');
  await expect(cmp.locator('[data-metric=volume]')).toContainText('−17 %');
});

test('Muscle balance follows its own period and a bodyweight exercise counts as activity',async({page,repo})=>{
  await page.setViewportSize({width:1680,height:900});
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
  repo.data.workouts=[
    {id:'muscle-abs',date:'2026-12-10',items:[{ex:'QA abs',w:0,r:15,s:3}]},
    {id:'muscle-chest',date:'2026-12-16',items:[{ex:'Жим лёжа',w:30,r:10,s:3}]},
  ];
  repo.data.muscles={'QA abs':{m:{abs:100},bw:0}};
  await withToken(page);await page.goto('/app/#muscles');
  const missed=page.locator('#mhint [data-muscle-missed]');
  await expect(page.locator('#mhint')).toContainText('Баланс за 4 недели');
  await expect(missed).not.toContainText(/пресс/u);
  const panel=page.locator('#mdetail'), grid=page.locator('.mgrid');
  // По макету: на широком экране деталь стоит справа от списка, на узком — под ним во всю ширину.
  const pb=await panel.boundingBox(), gb=await grid.boundingBox();
  if(page.viewportSize().width>=1024)expect(pb.x).toBeGreaterThan(gb.x+gb.width/3);
  else expect(Math.abs(pb.width-gb.width)).toBeLessThanOrEqual(1);
  await page.locator('#mper [data-per="7"]').click();
  await expect(page.locator('#mhint')).toContainText('Баланс за неделю');
  await expect(missed).toContainText('пресс');
});

test('Sparse Recovery does not reserve a second column or show a filler method card',async({page})=>{
  await page.setViewportSize({width:1680,height:900});
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
  await page.addInitScript(()=>{
    localStorage.setItem('lia_well',JSON.stringify({v:1,days:{'2026-12-17':{mood:'3'}}}));
  });
  await page.goto('/app/#recovery');
  const cards=page.locator('#recoveryView .rx-grid > section');
  await expect(cards).toHaveCount(2);
  // Снимаем обе карточки в одном кадре, чтобы смена высоты шапки между запросами не смещала только одну.
  await expect(cards.first()).toBeVisible();
  await expect(cards.last()).toBeVisible();
  const [a,b]=await cards.evaluateAll(nodes=>nodes.map(node=>{
    const {top,bottom,width}=node.getBoundingClientRect();
    return {top,bottom,width};
  }));
  // По макету: «Настроение» и колонка выводов сверху, шкалы сна и энергии — ниже во всю ширину.
  const [mood,scales]=a.width<b.width?[a,b]:[b,a];
  expect(scales.top).toBeGreaterThanOrEqual(mood.bottom);
  await expect(page.locator('#recoveryView .rx-method')).toHaveCount(0);
});

test('Step summary aligns values on desktop',async({page})=>{
  await page.setViewportSize({width:1680,height:900}); await page.goto('/app/?demo#steps');
  const cells=page.locator('#s_kpi dd:not(.skpi-sub)');await expect(cells).toHaveCount(3);
  const boxes=await cells.evaluateAll(x=>x.map(el=>el.getBoundingClientRect().top));
  expect(Math.max(...boxes)-Math.min(...boxes)).toBeLessThanOrEqual(1);
});

test('Nutrition diary keeps two ordered columns at desktop width',async({page})=>{
  await page.setViewportSize({width:1680,height:900});
  await page.goto('/app/?demo#food');
  const wrap=page.locator('#tab-food .ux-nutrition');await expect(wrap).toBeVisible();
  const [date,summary,log,water,goal,totals]=await wrap.evaluate(el=>['.fdcard','.fcard','.ux-food-log','#fwater','#fgoal','.fper']
    .map(q=>{const r=el.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
  expect(summary.x).toBeCloseTo(date.x,0);expect(totals.right).toBeCloseTo(date.right,0);
  for(const [above,below] of [[date,summary],[summary,log],[date,water],[water,goal],[goal,totals]])expect(below.y).toBeGreaterThanOrEqual(above.bottom);
  expect(water.x).toBeGreaterThan(summary.right);
});
