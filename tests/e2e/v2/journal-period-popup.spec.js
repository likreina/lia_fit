import {test,expect} from '../fixtures.js';

// «Попап · Период журнала»: выбор периода, сетка месяцев, пустые месяцы не нажимаются.
const workout=date=>({id:'w'+date,date,gym:'QA',items:[{ex:'Жим лёжа',w:40,r:8,s:2}]});
const OLD=['2025-03-02'].map(workout); // в этом году записей нет
const DATA=['2026-10-05','2026-12-01','2026-12-21'].map(workout);

for(const width of [320,1440])for(const theme of ['light','dark'])for(const [name,records] of [['пусто',OLD],['с данными',DATA]]){
  test(`период журнала · ${name} · ${width} · ${theme}`,async({page,repo,errors},info)=>{
    test.skip(info.project.name!=='desktop','ширины задаёт сам тест');
    await page.setViewportSize({width,height:800});
    await page.clock.setFixedTime(new Date('2026-12-23T12:00:00'));
    repo.data={workouts:records,body:[],water:{},muscles:{},machines:[],food:[],profile:{onb:'2026-12-23',sports:[{id:'strength'}]}};
    await page.addInitScript(th=>{for(const [k,v] of Object.entries({lia_tok:'qa',lia_theme:th,'t:lia_disc':'1'}))localStorage.setItem(k,v)},theme);
    await page.goto('/app/#journal');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const summary=page.locator('.jfilt > summary');
    if(!(await summary.isVisible()))await page.locator('#journalMore').click();
    await summary.click();
    const box=page.locator('#jpick');
    await expect(page.locator('#journalPeriodSheet')).toHaveAccessibleName('Период журнала');
    await expect(box.locator('.jpmode button')).toHaveText(['Неделя','Месяц','Год','Свой']);
    await expect(box.locator('.jpgrid button')).toHaveCount(12);
    await expect(box.locator('.jpgrid button:enabled')).toHaveCount(records===DATA?2:0);
    if(records===DATA){
      await box.locator('[data-jpmonth="2026-10"]').click();
      await expect(box.locator('[data-jpmonth="2026-10"]')).toHaveAttribute('aria-pressed','true');
      await expect(box.locator('[data-jpm="month"]')).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#jf')).toHaveValue('2026-10-01');
      await expect(page.locator('#jt')).toHaveValue('2026-10-31');
      await box.locator('[data-jpm="week"]').click();
      await expect(page.locator('#jf')).toHaveValue('2026-12-21');
      await expect(page.locator('#jt')).toHaveValue('2026-12-27');
      await box.locator('[data-jpm="year"]').click();
      await expect(page.locator('#jf')).toHaveValue('2026-01-01');
      await expect(page.locator('#jt')).toHaveValue('2026-12-31');
      await box.locator('[data-jpm="month"]').click();
      await expect(page.locator('#jf')).toHaveValue('2026-12-01');
    }
    await page.screenshot({path:`/tmp/cur/per-${width}-${theme}-${records===DATA?'data':'empty'}-month.png`});
    await box.locator('[data-jpm="custom"]').click();
    await expect(page.locator('#jf')).toBeVisible();
    await expect(page.locator('#jt')).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await expect(page.locator('#journalPeriodSheet')).toBeVisible();
    await page.screenshot({path:`/tmp/cur/per-${width}-${theme}-${records===DATA?'data':'empty'}.png`});
  });
}
