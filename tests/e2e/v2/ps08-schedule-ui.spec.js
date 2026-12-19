import {test, expect, withToken} from '../fixtures.js';

const iso = '2026-12-18';
const tomorrow = '2026-12-19';
const day = name => ({name,items:[{ex:'Присед в Смите глубокий',plan:[{s:1,r:8,w:15,raw:'1×8'}]}]});

async function setup(page,repo,lang='ru',program=false) {
  repo.data.workouts=[];
  repo.data.profile=program?{mode:'program',programs:[{id:'ps08-test',name:'Контрольный план',weeks:1,status:'active',start:iso,days:[day('A'),day('B')],done:[]}]}:{mode:'self'};
  await page.addInitScript(language=>{
    localStorage.setItem('lia_lang',language);
    localStorage.setItem('lia_disc','1');
    localStorage.setItem('lia_onb','later');
  },lang);
  await withToken(page);
  await page.clock.setFixedTime(new Date(iso+'T09:00:00Z'));
  await page.goto('/app/#program');
  await expect(page.locator('#st')).not.toBeEmpty();
  if(program) await page.locator('#pg_body [data-pgtab="cal"]').click();
}

test('PS08 · two timed strength slots on same date can be moved independently',async({page,repo})=>{
  await setup(page,repo,'ru',true);
  const form=page.locator('#pg_schedule');
  await form.locator('[name="date"]').fill(iso);
  await form.locator('[name="time"]').fill('09:15');
  await form.locator('[value="save"]').click();
  await form.locator('[name="slot"]').selectOption('1:1');
  await form.locator('[name="date"]').fill(iso);
  await form.locator('[name="time"]').fill('15:45');
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.programDates?.map(({d,date,time})=>[d,date,time])).toEqual([[0,iso,'09:15'],[1,iso,'15:45']]);
  await page.locator('[data-plan-edit="1:0"]').click();
  await expect(form.locator('[name="time"]')).toHaveValue('09:15');
  await form.locator('[name="date"]').fill(tomorrow);
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.programDates?.map(({d,date,time})=>[d,date,time]).sort()).toEqual([[0,tomorrow,'09:15'],[1,iso,'15:45']]);
  expect(repo.data.workouts).toEqual([]);
});

for (const [lang,title,save] of [
  ['ru','Расписание других видов спорта','Запланировать тренировку'],
  ['en','Other sports schedule','Schedule workout'],
  ['de','Zeitplan für andere Sportarten','Training planen']
]) test(`PS08 · same sport and date, separately edit and cancel two slots (${lang})`,async({page,repo})=>{
  await setup(page,repo,lang);
  const form=page.locator('#pg_sport_schedule'), section=page.locator('#pg_sport_schedule_section');
  await expect(section.locator('h3')).toHaveText(title);
  await expect(form.locator('[value="save"]')).toHaveText(save);
  await form.locator('[name="sport"]').selectOption('run');
  await form.locator('[name="sportDate"]').fill(iso);
  await form.locator('[name="sportTime"]').fill('09:15');
  await form.locator('[value="save"]').click();
  await form.locator('[name="sport"]').selectOption('run');
  await form.locator('[name="sportDate"]').fill(iso);
  await form.locator('[name="sportTime"]').fill('15:45');
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.sportSchedule?.map(({date,time})=>[date,time])).toEqual([[iso,'09:15'],[iso,'15:45']]);
  const [early,late]=repo.data.profile.sportSchedule;
  expect(early.id).not.toBe(late.id);
  const first=section.locator(`[data-sport-slot-edit="${early.id}"]`);
  const second=section.locator(`[data-sport-slot-edit="${late.id}"]`);
  await first.click();
  await expect(form.locator('[name="sportTime"]')).toHaveValue('09:15');
  await form.locator('[name="sportDate"]').fill(tomorrow);
  await form.locator('[value="save"]').click();
  await expect(first).toBeFocused();
  await expect.poll(()=>repo.data.profile.sportSchedule?.map(({id,date,time})=>[id,date,time]))
    .toEqual([[early.id,tomorrow,'09:15'],[late.id,iso,'15:45']]);
  await first.click();
  await form.locator('[value="clear"]').click();
  await expect(second).toBeVisible();
  await expect(first).toHaveCount(0);
  await expect.poll(()=>repo.data.profile.sportSchedule).toEqual([late]);
  await page.reload();
  await expect(second).toBeVisible();
  expect(repo.data.workouts).toEqual([]);
});
