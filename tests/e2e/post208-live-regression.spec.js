import {test, expect, withToken} from './fixtures.js';
import {chooseWorkoutExercise} from './v2/ux04-test-tools.js';

const rows = (w, r) => Array.from({length: 3}, () => ({w, r}));
test('история 47×5 не подставляется к 20 повторениям в ранее начатой тренировке', async ({page, repo}) => {
  const ex = 'Верхний блок, обратный хват';
  repo.data.workouts = [{id: 'qa-rep-history', date: '2026-12-10', gym: 'A', items: [{ex, w: 47, r: 5, s: 3, sets: rows(47, 5)}]}];
  await page.addInitScript(ex => {
    const cur = {t0: Date.now(), gym: 'A', list: [{
      ex, plan: {s: 3, r: 20}, rec: {w: 47, r: 20},
      sets: Array.from({length: 3}, () => ({w: '', r: 20, k: 'n', done: false}))
    }]};
    localStorage.setItem('lia_live', JSON.stringify({ts: Date.now(), cur, drafts: []}));
  }, ex);
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  await expect(page.locator('#lv .lv-ref-past')).toContainText('47 кг × 5 повторов');
  await expect(page.locator('#lv .lv-ref-rec')).toHaveCount(0);
  const w = page.locator('#lv [data-f=w]').first();
  await expect(w).toHaveAttribute('placeholder', '');
  await page.locator('#lv_set_action').click();
  await expect(w).toBeFocused();
  await expect(page.locator('#lv .lvok').first()).toHaveAttribute('aria-pressed', 'false');
});

test('у последнего упражнения нет «Далее» к первому, но оно доступно в списке', async ({page, repo}) => {
  repo.data.workouts = [];
  await page.addInitScript(() => {
    const cur = {t0: Date.now(), gym: 'A', list: ['Присед в Смите глубокий', 'Сгибания голени лежа'].map(ex => ({
      ex, sets: [{w: '', r: '', k: 'n', done: false}]
    }))};
    localStorage.setItem('lia_live', JSON.stringify({ts: Date.now(), cur, drafts: []}));
  });
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  await expect(page.locator('#lv_next')).toContainText('Сгибания голени');
  await chooseWorkoutExercise(page, 1);
  await expect(page.locator('#lv_next button')).toHaveCount(0);
  await chooseWorkoutExercise(page, 0);
  await expect(page.locator('#lv_next')).toContainText('Сгибания голени');
});

test('использует следующий доступный вес на том же тренажёре, если план короче факта', async ({page, repo}) => {
  const ex = 'Жим одной ногой, тренажёр 45° с блинами';
  repo.data.workouts = [{id: 'qa-leg-history', date: '2026-12-10', gym: 'A', items: [{ex, wt:'leg', mc:'qa-leg', w:12.5, r:15, s:3, sets:rows(12.5,15)}]}];
  repo.data.profile.programs = [{id:'qa-plan',name:'QA plan',status:'active',weeks:1,start:'2026-12-08',days:[
    {name:'День 1',items:[{ex,mc:'qa-leg',plan:[{s:3,r:12,raw:'3×12'}]}]}
  ],done:[]}];
  await page.addInitScript(ex => localStorage.setItem('lia_steps',JSON.stringify({[ex+'|qa-leg']:2.5})), ex);
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-17T10:00:00+03:00'));
  await page.goto('/app/#program');
  await page.locator('[data-pgo]').first().click();
  const rec=page.locator('#lv .lv-ref-rec');
  await expect(page.locator('#lv .lv-ref-past')).toContainText(/12,5 кг(?: на ногу)? × 15 повторов/);
  await expect(rec).toContainText('15 кг');
  await rec.click();
  await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('15');
  expect(repo.puts).toHaveLength(0);
});

test('Программы: «Следующая» не называет прошедший вес советом для 20 повторений', async ({page,repo})=>{
  const upper='Верхний блок, обратный хват', leg='Жим одной ногой, тренажёр 45° с блинами';
  repo.data.workouts=[{id:'qa-load-history',date:'2026-12-10',gym:'A',items:[
    {ex:upper,mc:'qa-upper',w:47,s:3,r:5,sets:rows(47,5)},
    {ex:leg,mc:'qa-leg',wt:'leg',w:12.5,s:3,r:15,sets:rows(12.5,15)}
  ]}];
  repo.data.profile.programs=[{id:'qa-load-plan',name:'Synthetic load',status:'active',weeks:1,start:'2026-12-08',days:[
    {name:'День 1',items:[{ex:upper,mc:'qa-upper',plan:[{s:3,r:20,raw:'3×20'}]},{ex:leg,mc:'qa-leg',plan:[{s:3,r:12,raw:'3×12'}]}]}
  ],done:[]}];
  await page.addInitScript(ex=>localStorage.setItem('lia_steps',JSON.stringify({[ex+'|qa-leg']:2.5})),leg);
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-17T10:00:00+03:00'));
  await page.goto('/app/#program');
  const li=page.locator('.ux08-exercises > li');
  await expect(li.nth(0)).toContainText('3×20');
  await expect(li.nth(0).locator('.ux08-load-hint')).toHaveText('Совет (оценка): 22,5 кг · По записи от 10.12: 47 кг × 5 повт.');
  await expect(li.nth(1).locator('.ux08-load-hint')).toContainText('15 кг');
  expect(repo.puts).toHaveLength(0);
});

test('длинные названия не двигают счётчики и не создают ложную замену отведений', async ({page,repo,errors})=>{
  repo.data.workouts = [];
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(() => {
    const list=[
      {ex:'Короткое имя'},
      {ex:'Отведения вбок',was:'Отведения вбок в наклоне',v:'с гантелями в наклоне'},
      {ex:'Жим одной ногой, тестовое максимально длинное название без ложного переноса'},
    ].map(e=>({...e,sets:[{w:'',r:10,done:false,k:'n'},{w:'',r:10,done:false,k:'n'},{w:'',r:10,done:false,k:'n'}]}));
    localStorage.setItem('lia_live', JSON.stringify({ts:Date.now(),cur:{t0:Date.now(),gym:'A',list},drafts:[]}));
  });
  await withToken(page);await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  const nav=page.locator('#lv_exercises');
  await expect(nav.locator('.lv-strip-label')).toHaveText('Упражнения');
  const counters=nav.locator('.lv-exercise-progress');
  await expect(counters).toHaveText(['0 из 3','0 из 3','0 из 3']);
  const rects=await counters.evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().right,w:e.clientWidth,scroll:e.scrollWidth})));
  expect(Math.max(...rects.map(r=>r.x))-Math.min(...rects.map(r=>r.x))).toBeLessThan(1);
  expect(rects.every(r=>r.scroll<=r.w)).toBe(true);
  const selected=await chooseWorkoutExercise(page,1);
  await expect(selected.locator('.lvwas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('справочник не резервирует пустую правую колонку до выбора упражнения',async({page,repo})=>{
  repo.data.workouts=[];
  await page.setViewportSize({width:1440,height:900});
  await withToken(page);await page.goto('/app/#library');
  const workspace=page.locator('#libraryWorkspace'), master=page.locator('#libraryMaster');
  await expect(master).toBeVisible();
  await expect(page.locator('#libraryDetailDock')).toBeHidden();
  await expect.poll(async()=>Math.abs((await workspace.boundingBox()).width-(await master.boundingBox()).width)).toBeLessThan(2);
  await page.locator('#llist .ux19-family-open').first().click();
  await expect(page.locator('#libraryDetailDock #tqv.on')).toBeVisible();
  expect((await master.boundingBox()).width).toBeLessThan((await workspace.boundingBox()).width);
});

test('A1.1: активная тренировка различает вес гантели и повторы на ногу',async ({page,repo})=>{
  repo.data.workouts=[];
  await page.addInitScript(()=>{
    const cur={t0:Date.now(),gym:'QA',list:[{ex:'Болгарские выпады',wt:'arm',nd:2,sets:[{w:7.5,r:8,k:'n',done:false}]},
      {ex:'Боковые отведения',wt:'arm',sets:[{w:6,r:15,k:'n',done:false}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts:Date.now(),cur,drafts:[]}));
  });
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  const current=page.locator('#lv .lvx:not([hidden])');
  await expect(current.locator('.lvwc .lv-field-label')).toHaveText('Вес одной гантели, кг');
  await expect(current.locator('thead')).toContainText('Повторы на ногу');
  await current.locator('[data-var]').click();
  await expect(current.locator('[data-cond="nd"][data-cv="2"]')).toHaveAttribute('aria-pressed','true');
  await chooseWorkoutExercise(page,1);
  await current.locator('[data-var]').click();
  await expect(current.locator('[data-cond="nd"]')).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);
});

test('при плане тренера прошлый вес с тем же числом повторов подставлен серым', async ({page, repo}) => {
  const ex = 'Верхний блок, обратный хват';
  repo.data.workouts = [{id: 'qa-same-reps', date: '2026-12-10', gym: 'A', items: [{ex, w: 33, r: 20, s: 3, sets: rows(33, 20)}]}];
  await page.addInitScript(ex => {
    const cur = {t0: Date.now(), gym: 'A', list: [{
      ex, plan: {s: 3, r: 20},
      sets: Array.from({length: 3}, () => ({w: '', r: 20, k: 'n', done: false}))
    }]};
    localStorage.setItem('lia_live', JSON.stringify({ts: Date.now(), cur, drafts: []}));
  }, ex);
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  const w = page.locator('#lv [data-f=w]').first();
  await expect(w).toHaveValue('');
  await expect(w).toHaveAttribute('placeholder', '33');
  await expect(w).not.toHaveAttribute('data-weight-required', '');
});
