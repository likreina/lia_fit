import {test,expect,withToken} from '../fixtures.js';

// Новичок в зале: программа есть, прошлых тренировок и залов нет. Вес вписывают один раз на упражнение.
const PLAN=[['Присед со штангой',3,8,40],['Румынская тяга с гантелями',3,10,16],['Планка',2,45,0]];
test('Первая тренировка по программе: вес переходит в следующие подходы, зал спрашивается при завершении',async({page,repo},info)=>{
  test.setTimeout(90_000);
  const items=PLAN.map(([ex,s,r])=>({src:ex,ex,plan:[1,2,3,4].map(()=>({s,r,raw:`${s}×${r}`}))}));
  repo.data={v:2,workouts:[],body:[],food:[],water:{},profile:{wgoal:3,sex:'f',by:1990,h:170,w:75,act:1.375,goal:'keep',exp:'new',mode:'program',onb:'2026-12-01',acts:[],
    sports:[{id:'strength',exp:'new',freq:3}],programs:[{id:'p1',name:'Программа',src:'text',start:'2026-12-21',created:'2026-12-21',weeks:4,status:'active',days:[{name:'День 1',items}],done:[]}]}};
  if(info.project.name!=='desktop')await page.setViewportSize({width:428,height:926});
  await page.clock.setFixedTime(new Date('2026-12-25T18:00:00+03:00'));
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  page.on('dialog',dialog=>dialog.accept('Зал 1'));
  await page.goto('/app/');
  await page.locator('.ovpgo').click();
  const action=page.locator('#lv_set_action');
  for(const [ex,sets,,weight] of PLAN){
    const card=page.locator('.lvx:visible').first();
    await expect(card).toContainText(ex);
    if(weight){
      const nd=card.locator('[data-cond="nd"][data-cv="2"]');
      if(await nd.count())await nd.click();
      await card.locator('[data-f="w"]:visible').first().fill(String(weight));
    } else await expect(card.locator('.lv-ref-plan')).toContainText('2 × 45 с');
    for(let k=0;k<sets;k++){
      await expect(action).toHaveText(`Готово: подход ${k+1}`);
      if(weight)await expect(card.locator(`[data-f="w"][data-k="${k}"]`)).toHaveValue(String(weight));
      await action.click();
    }
    if(ex!==PLAN.at(-1)[0])await action.click();
  }
  await action.click();
  // Зала ещё нет: шторка спрашивает только его, без «Отменить тренировку», и продолжает завершение сама.
  await expect(page.locator('.lv-gym-lock')).toHaveText('Выбери зал, и тренировка завершится');
  await expect(page.locator('#lv_cancel')).toBeHidden();
  await page.locator('#lv_gyms [data-gym="__new"]').click();
  await page.locator('#lve_asis').click();
  await expect.poll(()=>repo.data.workouts.length).toBe(1);
  const saved=repo.data.workouts[0];
  expect(saved.gym).toBe('Зал 1');
  for(const [ex,sets,,weight] of PLAN){
    const rows=saved.items.filter(i=>i.ex===ex);
    expect(rows.reduce((n,i)=>n+(+i.s||1),0),ex).toBe(sets);
    if(weight)expect(rows.every(i=>i.w===weight),`${ex}: вес каждого подхода`).toBe(true);
  }
  await page.evaluate(()=>{location.hash='#journal';});
  await expect(page.locator('.journal-item').first()).toContainText('3 упражнения');
});
