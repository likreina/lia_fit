import {test, expect, withToken} from '../fixtures.js';

const iso = '2026-12-18';
const old = {w:1,d:1,wid:'already',date:'2026-12-17'};
const plan = ex => ({ex,src:ex,plan:[{s:1,r:8,w:15,raw:'1×8'}]});
function seed(repo) {
  repo.data.workouts = [{id:'already',date:old.date,gym:'BF',items:[{ex:'Тяга блока',w:10,s:1,r:8}]}];
  repo.data.profile={mode:'program',programs:[{id:'p-schedule',name:'Контрольный план',weeks:3,status:'active',start:old.date,
    days:[{name:'Первый день',items:[plan('Присед в Смите глубокий')]},
      {name:'Второй день',items:[plan('Верхний блок, обратный хват')]}],done:[old]}]};
}
const journal = day => '/app/#journal?view=calendar&month='+day.slice(0,7)+'&day='+day;

async function setup(page, repo) {
  seed(repo);
  await withToken(page);
  await page.clock.setFixedTime(new Date(iso+'T09:00:00Z'));
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#pg_body [data-pgtab="cal"]').click();
}

test('TR-09/10: назначить еженедельный день, перенести и снять дату, не изменяя другие слоты или журнал',async({page,repo,errors})=>{
  await setup(page,repo);
  const form=page.locator('#pg_schedule');
  await form.locator('[name="date"]').fill(iso);
  await form.locator('[name="weekly"]').check();
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.programDates?.map(x=>x.date)).toEqual([iso,'2026-12-25','2027-01-01']);
  await expect.poll(()=>repo.data.profile.programs[0].done).toEqual([old]);
  await page.goto(journal(iso));
  await expect(page.locator('#journalCalendarDay .journal-planned-item')).toContainText('Первый день');
  await expect(page.locator('#journalCalendar [data-planned]')).toHaveCount(2);
  await expect(page.locator('#journalCalendarDay [data-card]')).toHaveCount(0);

  await page.goto('/app/#program');
  await page.locator('#pg_body [data-pgtab="cal"]').click();
  await page.locator('[data-plan-edit="1:0"]').click();
  await expect(form.locator('[name="date"]')).toBeFocused();
  await form.locator('[name="date"]').fill('2026-12-20');
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.programDates.find(x=>x.w===1)?.date).toBe('2026-12-20');
  await page.goto(journal(iso));
  await expect(page.locator('#journalCalendarDay .journal-planned-item')).toHaveCount(0);
  await page.goto(journal('2026-12-20'));
  await expect(page.locator('#journalCalendarDay .journal-planned-item')).toHaveCount(1);

  await page.goto('/app/#program');
  await page.locator('#pg_body [data-pgtab="cal"]').click();
  await page.locator('[data-plan-edit="1:0"]').click();
  await form.locator('[value="clear"]').click();
  await expect.poll(()=>repo.data.profile.programDates.map(x=>x.date)).toEqual(['2026-12-25','2027-01-01']);
  expect(repo.data.workouts.map(w=>w.id)).toEqual(['already']);
  expect(repo.data.profile.programs[0].done).toEqual([old]);
});

test('TR-10: выполнение из календаря заменяет план фактом одной синхронизацией',async({page,repo,errors})=>{
  await setup(page,repo);
  const form=page.locator('#pg_schedule');
  await form.locator('[name="date"]').fill(iso);
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.programDates?.length).toBe(1);
  await page.goto(journal(iso));
  const row=page.locator('#journalCalendarDay .journal-planned-item');
  await expect(row).toContainText('Первый день');
  await row.getByRole('button',{name:'Начать по плану'}).click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv')).toContainText('Присед в Смите глубокий');
  await page.locator('#lv_set_action').click();
  await page.locator('#lv_set_action[data-live-action=finish]').click();
  await page.locator('#lve_asis').click();
  await expect(page.locator('#lv')).toBeHidden();
  await expect.poll(()=>repo.data.workouts.length).toBe(2);
  const synced = repo.puts.at(-1).content;
  const state = JSON.parse(Buffer.from(synced,'base64'));
  const fact=state.workouts.find(w=>w.date===iso);
  expect(state.profile.programs[0].done).toEqual([old,{w:1,d:0,wid:fact.id,date:iso}]);
  await page.goto(journal(iso));
  await expect(row).toHaveCount(0);
  await expect(page.locator('#journalCalendarDay [data-card]')).toHaveCount(1);
});

test('TR-09: при 409 независимая дата с другого устройства остаётся в расписании',async({page,repo,errors})=>{
  await setup(page,repo);
  let conflicts=0;
  await page.route('https://api.github.com/**',async route=>{
    if(route.request().method()!=='PUT'||conflicts)return route.fallback();
    conflicts++;
    repo.sha='schedule-remote';
    repo.data.profile.programDates=[{id:'p-schedule',w:2,d:1,date:'2026-12-26'}];
    return route.fulfill({status:409,json:{message:'Synthetic version conflict'}});
  });
  const form=page.locator('#pg_schedule');
  await form.locator('[name="date"]').fill(iso);
  await form.locator('[value="save"]').click();
  await expect.poll(()=>repo.data.profile.programDates?.map(x=>x.date)).toEqual(['2026-12-26',iso]);
  expect(conflicts).toBe(1);
  expect(repo.data.profile.programs[0].done).toEqual([old]);
  await expect(page.locator('.pg-schedule-list li')).toHaveCount(2);
});

test('TR-11: existing workout links once from program and remains a single journal fact',async({page,repo,errors})=>{
  seed(repo);
  repo.data.workouts.push({id:'historic',date:iso,gym:'BF',items:[{ex:'Присед в Смите глубокий',w:15,r:8,s:1}]});
  await withToken(page);
  await page.clock.setFixedTime(new Date(iso+'T09:00:00Z'));
  await page.goto('/app/#program');
  await page.locator('.pglinkd summary').click();
  await page.locator('#pg_linksel').selectOption('historic');
  await page.locator('[data-plink]').click();
  await expect.poll(()=>repo.data.profile.programs[0].done).toEqual([old,{w:1,d:0,wid:'historic',date:iso}]);
  await expect(page.locator('#pg_linksel option[value="historic"]')).toHaveCount(0);
  expect(repo.data.workouts.map(w=>w.id).sort()).toEqual(['already','historic']);
  await page.goto(journal(iso));
  await expect(page.locator('#journalCalendarDay [data-card]')).toHaveCount(1);
});

test('UX-03 · Q3: день отдыха только по явной отметке в расписании программы',async({page,repo,errors})=>{
  await setup(page,repo);
  const rest=page.locator('#pg_rest');
  await rest.locator('[name="restDate"]').fill(iso);
  await rest.getByRole('button',{name:'Отметить день отдыха'}).click();
  await expect.poll(()=>repo.data.profile.programRest).toEqual([{id:'p-schedule',date:iso}]);
  await expect(page.locator('[data-pg-rest] .pg-schedule-list')).toContainText('День отдыха');
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const today=page.locator('[data-today-rest]');
  await expect(today).toContainText('День отдыха');
  await expect(today.locator('[data-qa="live"]')).toBeVisible();
  expect(repo.data.workouts.map(w=>w.id)).toEqual(['already']);
  expect(repo.data.profile.programs[0].done).toEqual([old]);

  await page.goto('/app/#program');
  await page.locator('#pg_body [data-pgtab="cal"]').click();
  await page.locator(`[data-rest-clear="${iso}"]`).click();
  await expect.poll(()=>repo.data.profile.programRest).toEqual([]);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await expect(page.locator('[data-today-rest]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
