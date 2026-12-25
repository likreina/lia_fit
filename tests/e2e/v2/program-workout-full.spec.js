import {test,expect,withToken} from '../fixtures.js';

// Главный сценарий: тренировка по программе от «Начать» до журнала, без единого ввода с клавиатуры.
// «Гиперэкстензия» — упражнение со своим весом и прошлым весом: раньше «Готово» на ней не срабатывало.
const PLAN=[['Присед со штангой',2,8,60],['Гиперэкстензия',3,15,10],['Румынская тяга с гантелями',2,10,16],['Планка',2,45,0]];
const dumbbells=ex=>ex.includes('гантел')?{wt:'arm',nd:2}:{wt:'total'};
function seed(repo) {
  const items=PLAN.map(([ex,s,r])=>({src:ex,ex,plan:[1,2,3,4].map(()=>({s,r,raw:`${s}×${r}`}))}));
  const past=(id,date,minus)=>({id,date,gym:'Зал 1',start:'18:00',end:'19:05',prog:{id:'p1'},
    items:PLAN.map(([ex,s,r,w])=>({ex,m:false,s,r,w:w?w-minus:0,v:'',l:'',n:'',...dumbbells(ex)}))});
  repo.data={v:2,workouts:[past('w1','2026-12-15',2),past('w2','2026-12-22',0)],body:[{id:'m1',date:'2026-12-03',w:75}],food:[],water:{},
    profile:{wgoal:3,sex:'f',by:1990,h:170,w:75,act:1.375,goal:'keep',exp:'y1',mode:'program',onb:'2026-12-01',acts:[],
      sports:[{id:'strength',exp:'y1',freq:3}],programs:[{id:'p1',name:'Программа',src:'text',start:'2026-12-14',created:'2026-12-14',weeks:4,status:'active',
        days:[{name:'День 1',items}],done:[{w:1,d:0,wid:'w1',date:'2026-12-15'},{w:2,d:0,wid:'w2',date:'2026-12-22'}]}]}};
}

test('Тренировка по программе записывается целиком и видна в журнале',async({page,repo},info)=>{
  test.setTimeout(120_000);
  seed(repo);
  if(info.project.name!=='desktop')await page.setViewportSize({width:428,height:926});
  await page.clock.setFixedTime(new Date('2026-12-25T18:00:00+03:00'));
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/');
  await page.locator('.ovpgo').click();
  const action=page.locator('#lv_set_action');
  await expect(action).toBeVisible();
  for(const [ex,sets,,weight] of PLAN){
    await expect(page.locator('.lvx:visible').first()).toContainText(ex);
    if(weight){
      const fields=page.locator('.lvx:visible [data-f="w"]');
      await expect(fields.first(),`${ex}: поле веса видно`).toBeVisible();
      const fill=page.locator('.lvx:visible .lv-ref button, .lvx:visible button.lv-ref').first();
      await expect(fill,`${ex}: есть «Подставить»`).toBeVisible();
      await fill.click();
      // Одно нажатие заполняет все пустые подходы.
      for(let k=0;k<sets;k++)await expect(fields.nth(k),`${ex}: подход ${k+1}`).not.toHaveValue('');
    }
    for(let k=0;k<sets;k++){await expect(action).toHaveText(`Готово: подход ${k+1}`);await action.click();}
    if(ex!==PLAN.at(-1)[0]){await expect(action).toHaveText('Следующее упражнение');await action.click();}
  }
  await expect(action).toHaveText(/Заверш/);
  await action.click();
  const asIs=page.locator('#lve_asis');
  await expect(asIs.or(page.locator('#lv_min')).first()).toBeVisible();
  if(await asIs.isVisible())await asIs.click();
  await expect.poll(()=>repo.data.workouts.length).toBe(3);
  const saved=repo.data.workouts.find(w=>!['w1','w2'].includes(w.id));
  for(const [ex,sets,,weight] of PLAN){
    const rows=saved.items.filter(i=>i.ex===ex&&!i.m);
    expect(rows.reduce((n,i)=>n+(+i.s||1),0),`${ex}: подходы`).toBe(sets);
    if(weight)expect(rows.every(i=>i.w>0),`${ex}: вес`).toBe(true);
  }
  expect(repo.data.profile.programs[0].done).toHaveLength(3);
  await page.evaluate(()=>{location.hash='#journal';});
  await expect(page.locator('.journal-item').first()).toContainText('Присед со штангой');
});
