import {test,expect,withToken} from './fixtures.js';
import {MUSCLES} from '../../assets/js/muscles.js';
import {suggestWorkout} from '../../assets/js/summary.js';
const old='QA-источник-присед',draftName='QA Незавершённый черновик';
const oldId='qa-today-source';
for(const seeded of [true,false]) test(`Today suggestion keeps the active draft safe · ${seeded}`,async({page,repo,errors})=>{
  const other=MUSCLES.filter(([k])=>k!=='quads').map(([k])=>k);
  repo.data.workouts=[{id:oldId,date:'2026-12-01',gym:'',items:[{ex:old,w:40,s:3,r:8,wt:'total'}]},
    {id:'qa-other',date:'2026-12-13',gym:'',items:other.map(k=>({ex:'QA-мышца-'+k,w:20,s:3,r:8,wt:'total'}))}];
  repo.data.muscles={[old]:{m:{quads:100}},...Object.fromEntries(other.map(k=>['QA-мышца-'+k,{m:{[k]:100}}]))};
  repo.data.profile.programs=[];
  expect(suggestWorkout(repo.data.workouts,repo.data.muscles,'2026-12-14')?.workout.id).toBe(oldId);
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_disc','1');localStorage.setItem('lia_lang','ru');});
  await page.goto('/app/#progress');
  await expect(page.locator('#splash')).toHaveCount(0);
  const button=page.locator('#ovtoday [data-ovform="qa-today-source"]');
  await expect(button).toBeVisible();
  const raw=seeded?await page.evaluate(draftName=>{
    const v=JSON.stringify({date:'2026-12-11',gym:'',rows:[{sel:'__new',exn:draftName,w:'11',s:'2',r:'8'}],t:Date.now()});
    localStorage.setItem('lia_draft',v);return v;
  },draftName):null;
  await button.click();
  if(seeded){
    await expect(page.locator('#ov')).toBeHidden();
    await page.getByRole('button',{name:'Продолжить черновик',exact:true}).click();
    await expect(page.locator('#dt')).toHaveText('Прошедшая тренировка');
    await expect(page.locator('#rows .exn').first()).toHaveValue(draftName);
    await expect(page.locator('#rows .fw').first()).toHaveValue('11');
    await expect(page.locator('#fd')).toHaveValue('2026-12-11');
  }else{
    await expect(page.locator('#dt')).toHaveText('Тренировка дня');
    await expect(page.locator('#rows .fw').first()).toHaveValue('40');
  }
  expect(await page.evaluate(()=>localStorage.getItem('lia_draft'))).toBe(raw);
  expect(repo.puts).toHaveLength(0);
});
