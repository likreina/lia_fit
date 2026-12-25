import {test,expect} from '../fixtures.js';

// «Добавить упражнение»: пустое состояние без истории и программы, два списка, поиск их скрывает, «+» добавляет.
const day='2026-12-14';
const item=(ex,raw)=>({src:ex,ex,plan:[{s:2,r:8,raw}]});
const program={id:'qa',name:'QA Plan',status:'active',start:'2026-12-07',weeks:1,done:[],days:[{name:'День 1',items:[item('Присед со штангой','2×8')]}]};
async function open(page,repo,{width,theme,withData}){
  await page.setViewportSize({width,height:width<600?720:900});
  const old={id:'w1',date:'2026-12-01',gym:'QA',items:[{ex:'Жим лёжа',w:40,r:8,s:2},{ex:'Подтягивания',w:0,r:6,s:2}]};
  repo.data={workouts:withData?[old]:[],body:[],water:{},muscles:{},machines:[],food:[],profile:{onb:day,...(withData?{programs:[program]}:{})}};
  await page.addInitScript(theme=>{for(const [k,v] of Object.entries({lia_tok:'qa',lia_theme:theme,'t:lia_disc':'1'}))localStorage.setItem(k,v)},theme);
  await page.clock.setFixedTime(new Date(day+'T12:00:00'));
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.evaluate(()=>document.querySelector('#jlive').click());
  // С активной программой старт сначала предлагает день программы; здесь проверяется свободная тренировка.
  if(withData){
    await expect(page.locator('#bypr')).toBeVisible();
    await page.locator('#bypr_free').click();
  }
  await expect(page.locator('#lv_q')).toBeVisible();
}
for(const [width,theme] of [[320,'light'],[320,'dark'],[1440,'light'],[1440,'dark']]){
  test(`Добавить упражнение · без истории и программы списков нет · ${width} ${theme}`,async({page,repo,errors})=>{
    await open(page,repo,{width,theme,withData:false});
    await expect(page.locator('#lv_picks li')).toHaveCount(0);
  });
  test(`Добавить упражнение · программа и недавние, поиск и «+» · ${width} ${theme}`,async({page,repo,errors})=>{
    await open(page,repo,{width,theme,withData:true});
    const picks=page.locator('#lv_picks');
    await expect(picks.locator('h3')).toHaveText(['Из программы на сегодня','Недавние']);
    await expect(picks.locator('li')).toHaveCount(3);
    for(const b of await picks.locator('button').all()){const box=await b.boundingBox();expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44)}
    expect(await page.locator('#lv .lv-content').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await page.locator('#lv_q').fill('жим');
    await expect(picks).toBeHidden();
    await page.locator('#lv_q').fill('');
    await picks.getByRole('button',{name:'Добавить: Жим лёжа'}).click();
    await expect(page.locator('#lv_list .lvx')).toHaveCount(1);
    await expect(page.locator('#lv_list h3').first()).toContainText('Жим лёжа');
  });
}
