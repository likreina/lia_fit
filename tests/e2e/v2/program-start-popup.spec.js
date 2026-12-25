import {test,expect} from '../fixtures.js';

// «Попап · По программе»: пустое состояние (без программы окна нет), выбор дня, «Посмотреть план», старт в выбранный день.
const day='2026-12-14';
const item=(ex,raw)=>({src:ex,ex,plan:[{s:2,r:8,raw}]});
const program={id:'qa',name:'QA Plan',coach:'Coach',status:'active',start:'2026-12-07',weeks:1,done:[],
  days:[{name:'День 1',items:[item('Присед со штангой','2×8'),item('Жим лёжа','2×8')]},{name:'День 2',items:[item('Подтягивания','2×8')]}]};
async function open(page,repo,{width,theme,withProgram}){
  await page.setViewportSize({width,height:width<600?720:900});
  repo.data={workouts:[],body:[],water:{},muscles:{},machines:[],food:[],profile:{onb:day,...(withProgram?{mode:'program',programs:[program]}:{})}};
  await page.addInitScript(theme=>{for(const [k,v] of Object.entries({lia_tok:'qa',lia_theme:theme,'t:lia_disc':'1'}))localStorage.setItem(k,v)},theme);
  await page.clock.setFixedTime(new Date(day+'T12:00:00'));
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.evaluate(()=>document.querySelector('#jlive').click());
}
for(const [width,theme] of [[320,'light'],[320,'dark'],[1440,'light'],[1440,'dark']]){
  test(`По программе · без программы сразу пустая тренировка · ${width} ${theme}`,async({page,repo,errors})=>{
    await open(page,repo,{width,theme,withProgram:false});
    await expect(page.locator('#lv')).toBeVisible();
    await expect(page.locator('#bypr')).toBeHidden();
  });
  test(`По программе · дни, план и старт выбранного дня · ${width} ${theme}`,async({page,repo,errors})=>{
    await open(page,repo,{width,theme,withProgram:true});
    const box=page.getByRole('dialog',{name:'По программе'});
    await expect(box).toBeVisible();
    await expect(box.locator('[data-byday]')).toHaveCount(2);
    await expect(box.locator('[data-byday="0"]')).toHaveAttribute('aria-pressed','true');
    await expect(box.locator('.bylist li')).toHaveCount(2);
    await box.locator('[data-byday="1"]').click();
    await expect(box.locator('.bycard b')).toContainText('День 2');
    await expect(box.locator('.bylist li')).toHaveCount(1);
    expect(await box.locator('.dlg').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await box.locator('#bypr_plan').click();
    const plan=page.locator('#byprPlanSheet');
    await expect(plan).toBeVisible();
    await plan.locator('.today-plan-start').click();
    await expect(page.locator('#lv_h')).toHaveText('Неделя 1 · День 2');
  });
}
