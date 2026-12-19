import {test,expect,withToken} from '../fixtures.js';
const iso='2026-12-18', runId='sp-slot-run', planId='p-timed';
const where=date=>'/app/#journal?view=calendar&month='+date.slice(0,7)+'&day='+date;
const seed=repo=>{
  repo.data.workouts=[{id:'prior',date:'2026-12-17',gym:'BF',items:[{ex:'Тяга',s:1,r:8,w:10}]}];
  repo.data.profile={mode:'program',sports:['strength','run'],programs:[{id:planId,name:'План',weeks:2,status:'active',start:iso,done:[],days:[
    {name:'Утренняя силовая',items:[{ex:'Присед в Смите глубокий',src:'Присед в Смите глубокий',plan:[{s:1,r:8,w:15,raw:'1×8'}]}]}
  ]}],programDates:[{id:planId,w:1,d:0,date:iso,time:'08:00'}],
  sportSchedule:[{id:runId,sport:'run',date:iso,time:'18:00'}]};
};

test('PS08 strength and run appear in time order and completion consumes each slot independently',async({page,repo,errors})=>{
  test.setTimeout(70000);
  seed(repo);
  await withToken(page);
  await page.clock.setFixedTime(new Date(iso+'T04:55:00Z'));
  await page.goto(where(iso));
  await expect(page.locator('#st')).toContainText('Сохранено');
  const rows=page.locator('#journalCalendarDay .journal-planned-item');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('08:00');
  await expect(rows.nth(1)).toContainText('18:00');
  await page.goto('/app/#program');
  await page.locator('#pg_body [data-pgtab="cal"]').click();
  const move=page.locator('[data-sport-slot-edit="'+runId+'"]');
  const form=page.locator('#pg_sport_schedule');
  const shift=async(date)=>{
    await move.click();
    await form.locator('[name="sportDate"]').fill(date);
    await form.locator('[value="save"]').click();
    await expect.poll(()=>repo.data.profile.sportSchedule[0].date).toBe(date);
    expect(repo.data.profile.programDates).toEqual([{id:planId,w:1,d:0,date:iso,time:'08:00'}]);
  };
  await shift('2026-12-19');
  await page.goto(where(iso));
  await expect(rows).toHaveCount(1);
  await page.goto(where('2026-12-19'));
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('18:00');
  await page.goto('/app/#program');
  if(!(await move.isVisible()))await page.locator('#pg_body [data-pgtab="cal"]').click();
  await shift(iso);
  await page.goto('/app/#progress');
  await expect(page.locator('[data-pgstart]')).toHaveAttribute('data-pgstart','1:0');
  await page.locator('[data-pgstart]').click();
  await expect(page.locator('#lv')).toContainText('Присед в Смите глубокий');
  await page.locator('#lv_set_action').click();
  await page.locator('#lv_set_action[data-live-action=finish]').click();
  await page.locator('#lve_asis').click();
  await expect.poll(()=>repo.data.workouts.length).toBe(2);
  await page.goto('/app/#progress');
  await expect(page.locator('[data-qa=scheduled-sport]')).toBeVisible();
  await page.locator('[data-qa=scheduled-sport]').click();
  await expect(page.locator('#a_d')).toHaveValue(iso);
  await page.locator('#a_min').fill('20');
  await page.locator('#a_save').click();
  await expect.poll(()=>repo.data.profile.acts?.length).toBe(1);
  expect(repo.data.profile.sportSchedule[0].fact).toBe(repo.data.profile.acts[0].id);
  expect(repo.data.profile.programs[0].done[0].wid).toBe(repo.data.workouts.find(w=>w.date===iso).id);
  await page.goto(where(iso));
  await expect(rows).toHaveCount(0);
  await expect(page.locator('#journalCalendarDay [data-card]')).toHaveCount(2);
});

test('PS08 · third timed slot coexists and each sport slot is changed independently',async({page,repo})=>{
  const tomorrow='2026-12-19';
  seed(repo);
  await withToken(page);
  // 12:25 in the diary timezone: a new 12:30 slot is nearer than 08:00 or 18:00.
  await page.clock.setFixedTime(new Date(iso+'T09:25:00Z'));
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#pg_body [data-pgtab="cal"]').click();
  const form=page.locator('#pg_sport_schedule');
  await form.locator('[name="sport"]').selectOption('walk');
  await form.locator('[name="sportDate"]').fill(iso);
  await form.locator('[name="sportTime"]').fill('12:30');
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.sportSchedule.length).toBe(2);
  const walk=repo.data.profile.sportSchedule.find(row=>row.sport==='walk');
  expect(walk.id).not.toBe(runId);
  const strength=[{id:planId,w:1,d:0,date:iso,time:'08:00'}];
  expect(repo.data.profile.programDates).toEqual(strength);

  await page.goto(where(iso));
  const rows=page.locator('#journalCalendarDay .journal-planned-item');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('08:00');
  await expect(rows.nth(1)).toContainText('12:30');
  await expect(rows.nth(2)).toContainText('18:00');
  await page.goto('/app/#progress');
  await expect(page.locator('[data-qa="scheduled-sport"]')).toHaveAttribute('data-slot',walk.id);

  await page.goto('/app/#program');
  const move=page.locator('[data-sport-slot-edit="'+runId+'"]');
  if(!(await move.isVisible()))await page.locator('#pg_body [data-pgtab="cal"]').click();
  await move.click();
  await form.locator('[name="sportDate"]').fill(tomorrow);
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.sportSchedule.find(row=>row.id===runId)?.date).toBe(tomorrow);
  expect(repo.data.profile.sportSchedule.find(row=>row.id===walk.id)).toEqual(walk);
  expect(repo.data.profile.programDates).toEqual(strength);

  await page.locator('[data-sport-slot-edit="'+walk.id+'"]').click();
  await form.locator('[value="clear"]').click();
  await expect.poll(()=>repo.data.profile.sportSchedule).toEqual([{id:runId,sport:'run',date:tomorrow,time:'18:00'}]);
  expect(repo.data.profile.programDates).toEqual(strength);
  expect(repo.data.workouts).toHaveLength(1);

  await page.goto(where(iso));
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('08:00');
  await page.goto(where(tomorrow));
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('18:00');
});
