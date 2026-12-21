import {test,expect,withToken} from '../fixtures.js';
import {chooseWorkoutExercise,showWorkoutTable} from './ux04-test-tools.js';

const now=new Date('2026-12-13T12:00:00+03:00');
const day='2026-12-13';
const strength={id:'qa-history',date:'2026-12-09',gym:'A',dur:52,items:[{ex:'Жим',w:30,r:8,s:3}]};
function seed(repo){
  repo.data.workouts=[strength];
  repo.data.food=[{id:'qa-food',date:day,name:'QA Meal',meal:'breakfast',kcal:450}];
  repo.data.profile={wgoal:3,sex:'m',by:1994,h:175,w:75,act:'mid',goal:'keep'};
}
async function openToday(page,lang='ru'){
  await withToken(page);
  await page.clock.setFixedTime(now);
  await page.addInitScript(opts=>{
    localStorage.setItem('lia_lang',opts.lang);
    if(localStorage.getItem('lia_live'))return;
    localStorage.setItem('lia_live',JSON.stringify({ts:opts.ts,cur:{
      v:2,title:'QA Current',day:opts.day,t0:opts.ts-62_000,acc:0,gym:'A',restFor:60,restEnd:opts.ts+60_000,list:[
        {ex:'Жим',sets:[{w:40,r:8,k:'n',done:true},{w:42,r:8,k:'n',done:false}]},
        {ex:'Ягодичный мост',sets:[{w:50,r:10,k:'n',done:false}]}
      ]
    },drafts:[]}));
  },{ts:now.getTime(),day,lang});
  await page.goto('/app/#progress');
  await expect(page.locator('#ovtoday')).toHaveAttribute('data-today-state','live');
}
async function identity(page){
  return page.evaluate(()=>{
    const raw=JSON.parse(localStorage.getItem('lia_live')),s=raw.cur;
    return {t0:s.t0,restEnd:s.restEnd,restFor:s.restFor,sets:s.list.map(e=>e.sets.map(x=>[x.w,x.r,x.done]))};
  });
}

test('UX-03: одна карточка продолжения, явный выбор упражнения, сохранённые подходы и таймер',async({page,repo,errors})=>{
  seed(repo); await openToday(page);
  const go=page.locator('#ovtoday [data-qa=live]'), cursor=page.locator('#today-running-exercise');
  await expect(go).toHaveCount(1);
  await expect(go).toBeVisible();
  await expect(page.locator('#lvmini')).toBeHidden();
  await expect(cursor).toBeHidden();
  const hero=page.locator('#ovtoday');
  await expect(hero).toHaveClass(/today-livecard/);
  expect(await hero.locator('.today-running').evaluate(el=>getComputedStyle(el).borderTopWidth)).toBe('0px');
  const before=await identity(page);
  await go.click();
  await expect(page.locator('#lv_time')).toHaveText('1:02');
  await expect(page.locator('#lv_rv')).toHaveText('1:00');
  await expect(page.locator('#lv_list .lvx').first().locator('[data-f=w]').nth(1)).toHaveValue('42');
  await page.locator('#lv_list .lvx').first().locator('[data-f=w]').nth(1).focus();
  await page.locator('#lv_min').click();
  await expect(cursor).toContainText(/Сейчас:.*Жим/);
  await expect(go).toBeFocused();
  expect(await identity(page)).toEqual(before);
  await go.click();
  const second=await chooseWorkoutExercise(page,1);
  await second.locator('[data-f=r]').first().focus();
  await page.locator('#lv_min').click();
  await expect(cursor).toContainText(/Сейчас:.*Ягодичный мост/);
  await go.click();
  const table=await showWorkoutTable(page);
  await table.locator('[data-ok]').first().click();
  await page.locator('#lv_min').click();
  await expect(cursor).toBeHidden();
  await expect(page.locator('#today-running-sets')).toHaveText('Подходы · 2 из 3');
  const after=await identity(page);
  expect(after.t0).toBe(before.t0);
  expect(after.restEnd).toBe(before.restEnd);
  expect(after.sets).toEqual([[[40,8,true],[42,8,false]],[[50,10,true]]]);
  await page.reload();
  await expect(go).toBeVisible();
  await expect(cursor).toBeHidden();
  await expect(page.locator('#lvmini')).toBeHidden();
  expect(await identity(page)).toEqual(after);
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: размеры колец и направление быстрых действий по макету, две темы',async({page,repo,errors})=>{
  seed(repo); await openToday(page);
  const summary=page.locator('#bento .today-summary'), quick=page.locator('.today-quick a').first();
  const cta=page.locator('#ovtoday .today-day-action');
  const rings=summary.locator('.today-ring');
  await expect(rings).toHaveCount(2);
  for(const theme of ['light','dark']){
    await page.evaluate(v=>localStorage.setItem('lia_theme',v),theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:width===320?568:844});
      const card=await cta.boundingBox();
      expect(card.height).toBeGreaterThanOrEqual(52);
      expect(card.x+card.width).toBeLessThanOrEqual(width);
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const measures=await rings.evaluateAll(els=>els.map(e=>{
        const stat=e.closest('.today-stat'), name=stat.querySelector(':scope > span'), r=e.getBoundingClientRect();
        return {ring:[r.width,r.height],labelBelow:name.getBoundingClientRect().top>=r.bottom,labelID:stat.getAttribute('aria-labelledby'),nameID:name.id};
      }));
      for(const m of measures){
        expect(m.ring).toEqual(width<=360?[64,64]:[76,76]);
        expect(m.labelBelow).toBe(true);
        expect(m.labelID).toBe(m.nameID);
      }
      const expectedChip=width>=700?['row',64]:['column',72];
      const chip=await quick.evaluate(e=>[getComputedStyle(e).flexDirection,e.getBoundingClientRect().height]);
      expect(chip).toEqual(expectedChip);
    }
  }
  expect(repo.puts).toHaveLength(0);
});
