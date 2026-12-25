import {test,expect,withToken} from '../fixtures.js';

const ex='Присед в Смите',hit='Болгарские выпады',date='2026-12-03',id='qa-ux07-detail';
const record={id,date,title:'QA Training detail',gym:'A',dur:52,items:[
  {ex,pi:'a',rom:'deep',w:20,s:1,r:12,wu:true},
  {ex,pi:'a',rom:'deep',w:37,s:2,r:8,n:'QA first note'},
  {ex,pi:'a',rom:'partial',w:45,s:1,r:8,src:ex},
  {ex:hit,pi:'b',was:'Выпады с гантелями',w:8,s:1,r:8,wt:'arm'},
  {ex:'Гравитрон',w:30,s:1,r:8},
]};
const assist={...record,id:'qa-ux07-assist',date:'2026-12-02',title:'QA Assistance only',items:[record.items.at(-1)]};
const workout=p=>p.locator('#workoutCard');
const list=p=>workout(p).locator('.journal-training-exercises');
const selectCard=(p,key)=>p.locator('#wk [data-card="'+key+'"]');
const f=p=>p.locator('#ov.on');

for(const [lang,theme,text] of [
  ['ru','light',{sub:'В плане было',var:'Другой вариант',help:'Помощь',rom:'неполная амплитуда',ton:'Тоннаж'}],
  ['de','dark',{sub:'Geplant war',var:'Andere Variante',help:'Unterstützung',rom:'verkürzter Bewegungsumfang',ton:'Tonnage'}],
  ['en','light',{sub:'Planned:',var:'Different variation',help:'Assistance',rom:'partial range of motion',ton:'Tonnage'}],
]){
  test('UX-07 · фактические строки, варианты и фокус '+lang,async({page,repo,errors,isMobile},testInfo)=>{
    const width=isMobile?320:1280;
    await page.setViewportSize({width,height:isMobile?568:800});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+03:00'));
    repo.data.workouts=structuredClone([record,assist]);
    await withToken(page);
    await page.addInitScript(({lang,theme})=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
    },{lang,theme});
    await page.goto('/app/#journal');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const row=selectCard(page,id);
    await row.press('Enter');
    await expect(workout(page)).toBeVisible();
    await expect(workout(page)).toHaveAttribute('data-workout',id);
    const heading=page.locator('#sectionTitle');
    await expect(heading).toHaveText(record.title);
    await expect(heading).toBeFocused();
    const cards=list(page).locator(':scope > li');
    await expect(cards).toHaveCount(4);
    await expect(cards.first().locator('tr')).toHaveCount(2);
    await expect(cards.first().locator('tr:last-child')).toContainText(/2\s*×\s*8/);
    await expect(cards.first()).toContainText('37');
    await expect(cards.first()).toContainText('QA first note');
    await expect(cards.nth(1)).not.toContainText(text.var);
    await expect(cards.nth(1)).toContainText(text.rom);
    await expect(cards.nth(1)).toContainText('45');
    await expect(cards.nth(2)).toContainText(text.sub);
    await expect(cards.nth(3)).toContainText(text.help);
    const body=workout(page).locator('#workoutDetailBody');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const widths=await body.evaluate(e=>[e.clientWidth,e.scrollWidth]);
    expect(widths[1]).toBeLessThanOrEqual(widths[0]);
    const geometry=await list(page).evaluate(e=>({
      list:e.getBoundingClientRect().width,
      cards:[...e.querySelectorAll('.journal-training-exercise')].map(c=>({
        width:c.getBoundingClientRect().width,pad:getComputedStyle(c).paddingInlineStart,
      })),
    }));
    for(const card of geometry.cards){
      expect(card.width).toBeCloseTo(geometry.list,0);
      expect(card.pad).toBe('0px');
    }
    await page.screenshot({path:testInfo.outputPath('archive-detail.png')});
    const edit=page.locator('[data-ed="'+id+'"]');
    await expect(edit).toHaveCount(1);
    const editBox=await edit.boundingBox();
    expect(Math.min(editBox.width,editBox.height)).toBeGreaterThanOrEqual(44);
    await edit.press('Enter');
    await expect(f(page)).toHaveAttribute('data-mode','edit');
    await expect(page.locator('#fd')).toHaveValue(date);
    await expect(page.locator('#rows .fw').nth(1)).toHaveValue('37');
    await page.keyboard.press('Escape');
    await expect(f(page)).toHaveCount(0);
    await expect(edit).toBeFocused();
    await expect(workout(page)).toHaveAttribute('data-workout',id);
    await page.goBack();
    await expect(workout(page)).toBeHidden();
    await expect(row).toBeFocused();

    await selectCard(page,assist.id).press('Enter');
    await expect(workout(page)).toHaveAttribute('data-workout',assist.id);
    await expect(list(page)).toContainText(text.help);
    await expect(body.locator('.journal-facts')).not.toContainText(text.ton);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}

test('UX-06 · условия и типы подходов сохраняются внутри сгруппированной записи',async({page,repo,errors})=>{
  repo.data.workouts=[{...record,items:[{ex,pi:'a',rom:'deep',w:40,s:3,r:8,sets:[
    {w:15,r:12,k:'w'},{w:42,r:8,rom:'partial'},{w:25,r:10,k:'d'},
  ]}]}];
  await withToken(page);
  await page.addInitScript(()=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_disc','1');
  });
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await selectCard(page,id).press('Enter');
  const card=list(page).locator('.journal-training-exercise');
  await expect(card).toHaveCount(1);
  const rows=card.locator('tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator('th')).toContainText('Разминка');
  await expect(rows.nth(1).locator('th')).toHaveText('1');
  await expect(rows.nth(1)).toContainText('42');
  await expect(rows.nth(1)).toContainText('неполная амплитуда');
  await expect(rows.nth(0)).not.toContainText('неполная амплитуда');
  await expect(rows.nth(2)).not.toContainText('неполная амплитуда');
  await expect(rows.nth(2).locator('th')).toContainText('Дроп-сет');
  await expect(rows.nth(2)).toContainText('25');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('UX-06 · ручная форма не смешивает залы и показывает прошлые рабочие подходы',async({page,repo,errors})=>{
  const item={ex:'Присед в Смите',wt:'total',w:17.5,s:1,r:8};
  const earlier={...record,id:'qa-preceding',date:'2026-12-01',gym:'BF',items:[{...item,sets:[
    {w:10,r:12,k:'w'},{w:15,r:8},{w:17.5,r:6},{w:17.5,r:6},
  ]}]};
  repo.data.workouts=[earlier,{...record,id:'qa-other-gym',gym:'HM',date:'2026-12-02',items:[{...item,w:95}]},{...record,gym:'BF',items:[item]}];
  await withToken(page);
  await page.addInitScript(()=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_disc','1');
  });
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await selectCard(page,id).press('Enter');
  await page.locator('[data-ed="'+id+'"]').press('Enter');
  const hint=page.locator('#rows .row .hint').first();
  await expect(hint).toContainText('15 кг × 8');
  await expect(hint).toContainText('2× (17,5 кг × 6');
  await expect(hint).not.toContainText('95');
  await expect(hint).not.toContainText('10 кг × 12');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
