import {test, expect, withToken, startJournalWorkout, workoutAction} from './fixtures.js';
import {confirmLiveWorkout} from './v2/ux04-test-tools.js';
import {extW, tonOf} from '../../assets/js/core.js';

const ex='Жим гантелей лёжа';
const ready=page=>expect(page.locator('#st')).toContainText('Сохранено');
const done=async(page,repo,nd,weight)=>{
  await expect.poll(()=>repo.data.workouts.find(w=>w.items[0]?.ex===ex)?.items[0].nd).toBe(nd);
  const saved=repo.data.workouts.find(w=>w.items[0]?.ex===ex).items[0];expect(saved).toMatchObject({ex,nd});
  expect(extW(saved)).toBe(14*nd);expect(tonOf(saved)).toBe(weight);
  await page.reload();await ready(page);
  const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_fit_v1')));
  expect(rows.find(w=>w.items[0]?.ex===ex).items[0]).toEqual(saved);
};
for(const nd of [2,1]){
  test('D03 · ручная форма и сохранённая запись ('+nd+')',async({page,repo,errors})=>{
    repo.data.workouts=[];await withToken(page);
    await page.goto('/app/#journal');await ready(page);
    await page.locator('#add:visible').click();
    if(await page.locator('#spkv.on').isVisible()){
      await page.locator('#spk_list [data-spk=strength]').click();
      await page.locator('#spk_past').click();
    }
    await page.locator('#fgp .add').click();await page.locator('#fg').fill('QA');
    const row=page.locator('#rows .row').first();
    await row.locator('.exs').selectOption({label:ex});
    await expect(row.locator('[data-fnd="2"]')).toHaveAttribute('aria-pressed','true');
    if(nd===1)await row.locator('[data-fnd="1"]').click();
    for(const [f,v] of [['fw','14'],['fs','3'],['fr','10']])await row.locator('.'+f).fill(v);
    await page.locator('#form button[type=submit]').click();
    await done(page,repo,nd,840);
  });

  test('D03 · активная тренировка и сохранённая запись ('+nd+')',async({page,repo,errors})=>{
    repo.data.workouts=[{id:'qa-gym-d03',date:'2020-01-01',gym:'QA',items:[{ex:'Ягодичный мост',s:1,r:10,w:20}]}];await withToken(page);
    await page.goto('/app/#journal');await ready(page);
    await startJournalWorkout(page);
    if(await page.locator('#spkv.on').isVisible()){
      await page.locator('#spk_list [data-spk=strength]').click();
      await page.locator('#spk_start').click();
    }
    await page.locator('#lv_q').fill(ex);await page.locator('#lv_q').press('Enter');
    const row=page.locator('#lv_list .lvx:visible');
    await row.locator('[data-var]').click();
    await expect(row.locator('[data-cond=nd][data-cv="2"]')).toHaveAttribute('aria-pressed','true');
    if(nd===1)await row.locator('[data-cond=nd][data-cv="1"]').click();
    await row.locator('[data-f=w]').first().fill('14');
    await row.locator('[data-f=r]').first().fill('10');
    await page.locator('#lv_set_action').click();
    await confirmLiveWorkout(page);
    await done(page,repo,nd,280);
  });
}

test('D03 · редактирование заметки не назначает число гантелей старой строке',async({page,repo,errors})=>{
  const original={ex,iid:'qa-legacy-row',wt:'arm',w:14,s:3,r:10,extra:{keep:[false,0,null]}};
  repo.data.workouts=[{id:'qa-old-d03',date:'2026-12-16',gym:'QA',items:[original]}];
  await withToken(page);await page.goto('/app/#journal');await ready(page);
  await page.locator('#wk [data-card="qa-old-d03"]').click();
  await (await workoutAction(page,'[data-ed="qa-old-d03"]')).click();
  const row=page.locator('#rows .row').first();
  await expect(row.locator('[data-fnd][aria-pressed="true"]')).toHaveCount(0);
  await row.locator('.fn').fill('QA note only');
  await page.locator('#form button[type=submit]').click();await ready(page);
  await expect.poll(()=>repo.data.workouts[0].items[0]).toEqual({...original,n:'QA note only'});
  expect(tonOf(repo.data.workouts[0].items[0])).toBeNull();
});
