import {test,expect,withToken} from '../fixtures.js';

const day='2026-12-15', now=new Date(day+'T12:00:00Z');
const fixture=repo=>{
  repo.data.workouts=[{id:'mode-strength',date:day,min:45,items:[{ex:'Жим',w:30,r:8,s:3}]}];
  repo.data.profile={wgoal:3,acts:[{id:'mode-run',type:'run',date:day,km:3,min:20}]};
  repo.data.body=[{id:'mode-body',date:day,w:62.5}];
  repo.data.food=[{id:'mode-food',date:day,n:'Test meal',meal:'breakfast',kcal:320}];
};
test('PS02 · explicit onboarding choice without sport; reversible setting preserves diary',async({page,repo,errors})=>{
  fixture(repo);
  const original=structuredClone(repo.data);
  await withToken(page);await page.clock.setFixedTime(now);
  await page.addInitScript(()=>{sessionStorage.setItem('onb_test','1');localStorage.removeItem('lia_onb')});
  await page.goto('/app/#progress');
  const hero=page.locator('#ovtoday'), reading=()=>hero.evaluate(el=>({
    state:el.dataset.todayState,context:document.body.dataset.ctx,
    links:[...el.querySelectorAll('.today-done a')].map(a=>a.getAttribute('href'))
  }));
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const before=await reading();expect(before.links).toContain('#journal?workout=mode-strength');
  const dialog=page.locator('#onbv');
  await expect(dialog).toBeVisible();
  for(const b of await dialog.locator('[data-osp][aria-pressed=true]').all())await b.click();
  await dialog.locator('#onb_diary_mode').selectOption('nutrition');
  await expect(dialog.locator('#onb_sp')).toBeHidden();
  await dialog.locator('#onb_next').click();
  await dialog.locator('[data-osex=f]').click();await dialog.locator('#onb_ok').check();
  await dialog.locator('button[type=submit]').click();await expect(dialog).toBeHidden();
  await expect(hero).toHaveAttribute('data-today-state','nutrition');
  await expect(hero.getByRole('link',{name:'Добавить еду'})).toHaveAttribute('href',/form=food/);
  await expect(page.locator('.today-done-row')).toHaveCount(2);
  await expect(page.locator('.today-body-weight')).toContainText('62,5');
  await page.goto('/app/#profile');
  const settings=page.locator('#settings_diary_mode');
  await expect(settings).toBeVisible();await expect(settings.locator('[value=nutrition]')).toBeChecked();
  await settings.locator('[value=training]').check();
  await page.goto('/app/#progress');await expect.poll(reading).toEqual(before);
  await page.goto('/app/#profile');await settings.locator('[value=nutrition]').check();await page.reload();
  await expect(settings.locator('[value=nutrition]')).toBeChecked();
  for(const k of ['body','food','workouts'])expect(repo.data[k]).toEqual(original[k]);
  expect(repo.data.profile.acts).toEqual(original.profile.acts);
  expect(repo.data.profile.sports).toBeUndefined();expect(repo.data.profile.diaryMode).toBeUndefined();
  expect(errors).toHaveLength(0);
});
test('PS02 · an active workout stays first in nutrition mode',async({page,repo,errors})=>{
  fixture(repo);await withToken(page);await page.clock.setFixedTime(now);
  await page.addInitScript(ts=>{
    localStorage.setItem('lia_diary_mode','nutrition');
    const cur={v:2,title:'QA live',day:'2026-12-15',t0:ts,gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts,cur,drafts:[]}));
  },now.getTime());
  await page.goto('/app/#progress');
  const first=page.locator('.today-main > section').first();
  await expect(first).toHaveAttribute('data-today-state','live');
  await expect(page.locator('.today-done-row')).toHaveCount(2);
  await first.getByRole('button',{name:'Продолжить тренировку'}).click();
  await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('40');
  expect(errors).toHaveLength(0);
});

for(const active of [false,true]){
  test(`PS01 · hide meals is reversible in nutrition mode (active live: ${active})`,async({page,repo,errors})=>{
    fixture(repo);
    const original=structuredClone(repo.data);
    await withToken(page);
    await page.clock.setFixedTime(now);
    await page.addInitScript(({active,ts})=>{
      localStorage.setItem('lia_diary_mode','nutrition');
      if(active){
        const cur={v:2,title:'QA live',day:'2026-12-15',t0:ts,gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
        localStorage.setItem('lia_live',JSON.stringify({ts,cur,drafts:[]}));
      }
    },{active,ts:now.getTime()});
    await page.goto('/app/#progress');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const hero=page.locator('#ovtoday'), meals=page.locator('#bento .today-meals');
    await expect(hero).toHaveAttribute('data-today-state',active?'live':'nutrition');
    await expect(meals).toContainText('320');
    const options=page.locator('#todayPrefs');
    const visibility=async mode=>{
      await page.locator('#todayMore').click();
      await options.locator('[name=food][value='+mode+']').check();
      await options.locator('button[type=submit]').click();
      await expect(options).toBeHidden();
    };
    await visibility('hide');
    await expect(meals).toHaveCount(0);
    await expect(hero).toHaveAttribute('data-today-state',active?'live':'nutrition');
    await visibility('show');
    await expect(meals).toContainText('320');
    if(active){
      await hero.getByRole('button',{name:'Продолжить тренировку'}).click();
      await expect(page.locator('#lv [data-f=w]').first()).toHaveValue('40');
    }
    expect(repo.data.food).toEqual(original.food);
    expect(repo.data.workouts).toEqual(original.workouts);
    expect(errors).toHaveLength(0);
  });
}
