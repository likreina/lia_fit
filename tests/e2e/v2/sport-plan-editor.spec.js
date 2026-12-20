import {test,expect,withToken} from '../fixtures.js';
import {readFileSync} from 'node:fs';

async function open(page) {
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const pane=page.locator('#pg_sport_plans');
  await pane.locator('summary').click();
  return pane;
}
test('SP-02: run and walk persist ordered metric intervals separately from diary facts',async({page,repo,errors})=>{
  await withToken(page);
  const before=structuredClone(repo.data.workouts);
  const panel=await open(page);
  const form=panel.locator('form');
  await panel.locator('[data-sp-new=run]').click();
  await form.locator('[name=title]').fill('Контрольный бег');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(form.getByRole('alert')).toContainText('для каждого отрезка');
  expect(repo.puts).toHaveLength(0);
  await form.locator('[name=distance]').fill('0.421');
  await form.locator('[name=time]').fill('123');
  await form.locator('[name=rest]').fill('45');
  await form.locator('[name=repeat]').fill('3');
  await form.locator('[data-sp-add]').click();
  await form.locator('[name=time]').last().fill('90');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan?.rows.length).toBe(2);
  const run=structuredClone(repo.data.profile.sportPlans[0]);
  expect(run.plan.rows[0]).toMatchObject({m:421,s:123,rest:45,repeat:3});
  expect(run.plan.rows[1]).toMatchObject({s:90,rest:0,repeat:1});
  await panel.locator('[data-sp-new=walk]').click();
  await form.locator('[name=title]').fill('Контрольная ходьба');
  await form.locator('[name=distance]').fill('2.3');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.map(p=>p.plan.sport)).toEqual(['run','walk']);
  expect(repo.data.profile.sportPlans[1].plan.rows[0].m).toBe(2300);
  expect(repo.data.workouts).toEqual(before);
  expect(repo.data.profile.acts??[]).toEqual([]);
  expect(repo.data.profile.programs??[]).toEqual([]);
});
test('SP-03: metres and pool length survive new page; edit retains ID and cancel discards a draft',async({page,repo,errors})=>{
  await withToken(page);
  let panel=await open(page);
  let form=panel.locator('form');
  await panel.locator('[data-sp-new=swim]').click();
  await form.locator('[name=title]').fill('Бассейн');
  await form.locator('[name=pool]').fill('25');
  await form.locator('[name=distance]').fill('50');
  await form.locator('[name=repeat]').fill('8');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan.poolM).toBe(25);
  const initial=structuredClone(repo.data.profile.sportPlans[0]);
  expect(initial.plan.rows[0].m).toBe(50);
  await expect(panel.locator(".pg-sport-list")).toContainText("400 м по плану");
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  panel=page.locator('#pg_sport_plans');
  form=panel.locator('form');
  await panel.locator('summary').click();
  await panel.locator('[data-sp-open]').click();
  await expect(form.locator('[name=pool]')).toHaveValue('25');
  await expect(form.locator('[name=distance]')).toHaveValue('50');
  await expect(form.locator('[name=repeat]')).toHaveValue('8');
  await form.locator('[name=distance]').fill('75');
  await form.locator('[data-sp-cancel]').click();
  expect(repo.data.profile.sportPlans[0]).toEqual(initial);
  await panel.locator('[data-sp-open]').click();
  await form.locator('[name=distance]').fill('100');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans[0].plan.rows[0].m).toBe(100);
  expect(repo.data.profile.sportPlans[0].plan.rows[0].id).toBe(initial.plan.rows[0].id);
  expect(repo.data.profile.sportPlans[0].id).toBe(initial.id);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

for (const sport of ['run','walk','swim','bike']) test(`SP-08: ${sport}: match recorded intervals without adding or editing a workout`,async({page,repo,errors})=>{
  const plan={id:'plan-c'+sport,rev:'r1',title:'Контрольный план',plan:{v:1,sport,rows:[
    {id:'work',kind:'intervals',s:80,m:100,repeat:3,rest:40},
    {id:'cool',kind:'intervals',s:60},
  ]}};
  const primary={id:'existing',date:'2026-12-10',type:sport,sport,sec:210,
    blocks:[{kind:'intervals',items:[{m:100,s:80},{m:75,s:80},{m:50,s:50}]}]};
  repo.data.profile.sportPlans=[plan];
  repo.data.profile.acts=[primary,{id:'summary-only',date:'2026-12-11',type:sport,sport,min:16,km:2}];
  const before=structuredClone(repo.data);
  await withToken(page);
  const panel=await open(page);
  await panel.locator('[data-sp-compare]').click();
  const review=panel.locator('#pg_sport_compare_form'), chooser=review.locator('[name=reviewAct]');
  await expect(chooser.locator('option')).toHaveCount(2);
  await chooser.selectOption(primary.id);
  const match=review.locator('[data-sp-match]');
  if (sport==='bike') {
    await expect(match.nth(0).locator('legend')).toContainText('Факт: 4,5 км/ч');
    await expect(match.nth(0).locator('select option[value="0"]')).not.toContainText('км/ч');
  }
  await match.nth(0).locator('select').selectOption('0');
  await match.nth(1).locator('select').selectOption('0');
  const stats=review.locator('[data-sp-stats]');
  await expect(stats).toContainText('учтён только один раз');
  await match.nth(1).locator('input').fill('2');
  await match.nth(2).locator('select').selectOption('extra');
  const skip=review.locator('[data-sp-skip]');
  await skip.locator('select').selectOption('0');
  await skip.locator('input').fill('3');
  await skip.locator('[data-sp-addskip]').click();
  const row = name=>stats.locator('dl > div').filter({has:page.getByText(name,{exact:true})}).locator('dd');
  for (const label of ['Выполнено','Частично','Пропущено','Не отмечено','Сверх плана']) await expect(row(label)).toHaveText('1');
  await expect(stats).not.toContainText('учтён только один раз');
  expect(repo.puts).toHaveLength(0);
  expect(repo.data).toEqual(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('SP-04: a bicycle stage reopens with time and distance, not a speed or a journal entry',async({page,repo,errors})=>{
  await withToken(page);
  const panel=await open(page);
  const form=panel.locator('form');
  await panel.locator('[data-sp-new=bike]').click();
  await form.locator('[name=title]').fill('Велоэтапы');
  await form.locator('[name=distance]').fill('4.2');
  await form.locator('[name=time]').fill('800');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan.rows[0].m).toBe(4200);
  expect(repo.data.profile.sportPlans[0].plan.rows[0]).toMatchObject({s:800,rest:0});
  expect(repo.data.profile.sportPlans[0].plan.rows[0]).not.toHaveProperty('speed');
  expect(repo.data.profile.acts??[]).toEqual([]);
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  await panel.locator('summary').click();
  await panel.locator('[data-sp-open]').click();
  await expect(form.locator('[name=distance]')).toHaveValue('4.2');
  await expect(form.locator('[name=time]')).toHaveValue('800');
});

for (const sport of ['yoga','pilates']) test(`SP-06: ordered ${sport} holds reopen without strength fields`,async({page,repo,errors})=>{
  await withToken(page);
  const panel=await open(page);
  await panel.locator(`[data-sp-new=${sport}]`).click();
  const form=panel.locator('form');
  const rows=form.locator('[data-row-id]');
  await form.locator('[name=title]').fill('Удержания');
  await rows.nth(0).locator('[name=label]').fill('Положение 1');
  await rows.nth(0).locator('[name=time]').fill('30');
  await rows.nth(0).locator('[name=rest]').fill('10');
  await form.locator('[data-sp-add]').click();
  await rows.nth(1).locator('[name=label]').fill('Положение 2');
  await rows.nth(1).locator('[name=time]').fill('45');
  await rows.nth(1).locator('[data-sp-move="-1"]').click();
  await expect(rows.nth(0).locator('[name=label]')).toHaveValue('Положение 2');
  await expect(form.locator('[name="repeat"], [name="weight"], [name="distance"]')).toHaveCount(0);
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan.rows.map(r=>[r.kind,r.label,r.s,r.rest])).toEqual([
    ['holds','Положение 2',45,0],['holds','Положение 1',30,10],
  ]);
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  await panel.locator('summary').click();
  await panel.locator('[data-sp-open]').click();
  await expect(rows.nth(1).locator('[name=time]')).toHaveValue('30');
  await expect(rows.nth(0).locator('[name=label]')).toHaveValue('Положение 2');
  expect(repo.data.profile.acts??[]).toEqual([]);
});

for (const sport of ['hiit','crossfit','combat']) test(`SP-05/07: ${sport} restores types and rounds; work, rest, partial and skip are distinct`,async({page,repo,errors})=>{
  await withToken(page);
  const panel=await open(page);
  await panel.locator(`[data-sp-new=${sport}]`).click();
  const form=panel.locator('form');
  const rows=form.locator('[data-row-id]');
  await form.locator('[name=title]').fill('Раунды');
  await rows.nth(0).locator('[name=label]').fill('Работа А');
  await rows.nth(0).locator('[name=work]').fill('5');
  await rows.nth(0).locator('[name=rest]').fill('7');
  await rows.nth(0).locator('[name=repeat]').fill('2');
  await form.locator('[data-sp-add]').click();
  await rows.nth(1).locator('[name=label]').fill('Работа Б');
  await rows.nth(1).locator('[name=work]').fill('20');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan.rows.map(r=>[r.kind,r.label,r.work,r.rest,r.repeat])).toEqual([
    ['rounds','Работа А',5,7,2],['rounds','Работа Б',20,0,1],
  ]);
  await expect(page.locator('#st')).toContainText('Сохранено');
  await panel.locator('[data-sp-rounds]').click();
  const review=panel.locator('[data-sp-review]');
  await expect(review.locator('[data-act=full]')).toBeDisabled();
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 1 из 3 · Нагрузка · Работа А');
  await page.clock.install();
  await review.locator('[data-act=start]').click();
  await page.clock.fastForward(5100);
  await review.locator('[data-act=full]').click();
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 1 из 3 · Отдых');
  await expect(review.locator('.pg-sport-clock')).toContainText('0:07');
  await page.reload();
  await expect(page.locator('#st')).toContainText('Сохранено');
  await panel.locator('summary').click();
  await panel.locator('[data-sp-rounds]').click();
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 1 из 3 · Отдых');
  await review.locator('[data-act=advance]').click();
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 2 из 3 · Нагрузка · Работа А');
  await review.locator('[data-act=partial]').click();
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 2 из 3 · Отдых');
  await review.locator('[data-act=advance]').click();
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 3 из 3 · Нагрузка · Работа Б');
  await review.locator('[data-act=skipped]').click();
  await expect(review.getByRole('status')).toContainText('Раунды закончились');
  await expect(review.locator('dl dd')).toHaveText(['1','1','1']);
  await review.locator('[data-act=compare]').click();
  const table=review.locator('[data-round-observed]');
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect(table.locator('tbody tr').nth(0).locator('td').nth(2)).toHaveText('5');
  await expect(table.locator('tbody tr').nth(1).locator('td').nth(2)).toHaveText('—');
  await expect(table.locator('tbody tr').nth(2).locator('td').nth(2)).toHaveText('—');
  await expect(table.locator('tbody tr').nth(2).locator('td').nth(4)).toHaveText('—');

  // SP-08: отметки раундов уходят в дневник и доступны другому устройству; тренировка в журнал не добавляется
  const planId=repo.data.profile.sportPlans[0].id;
  await expect.poll(()=>{const r=repo.data.profile.roundRuns?.[planId]?.run;return r&&[r.full,r.partial,r.skipped,r.phase];}).toEqual([1,1,1,'done']);
  expect(repo.data.profile.acts??[]).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('SP-09: workbook import creates an editable draft; an unsupported file does not overwrite it',async({page,repo,errors})=>{
  await withToken(page);
  const panel=await open(page);
  await panel.locator('[data-sp-new=run]').click();
  const form=panel.locator('form'), area=form.locator('.pg-sport-import'), file=area.locator('[data-sp-file]');
  await form.locator('[name=title]').fill('Импорт бега');
  await area.locator('summary').click();
  const {default:Excel}=await import('exceljs');
  const wb=new Excel.Workbook(), sheet=wb.addWorksheet('Plan');
  sheet.addRow(['Distance (km)','Work (min)','Rest (s)','Repeats']);
  sheet.addRow([0.4,1.5,45,3]);
  sheet.addRow([0.2,1,20,1]);
  const input={name:'training.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(await wb.xlsx.writeBuffer())};
  await file.setInputFiles(input);
  await expect(area.getByRole('status')).toContainText('Строки добавлены в черновик');
  await expect(form.locator('[name=distance]').first()).toHaveValue('0.4');
  await expect(form.locator('[name=time]').first()).toHaveValue('90');
  await expect(form.locator('[name=rest]').first()).toHaveValue('45');
  await expect(form.locator('[name=repeat]').first()).toHaveValue('3');
  expect(repo.puts).toHaveLength(0);
  await file.setInputFiles({name:'unknown.txt',mimeType:'text/plain',buffer:Buffer.from('400 90 45 3')});
  await expect(area.getByRole('status')).toContainText('План не изменён');
  await expect(form.locator('[name=distance]')).toHaveCount(2);
  await form.locator('[name=rest]').first().fill('50');
  await form.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>repo.data.profile.sportPlans?.[0]?.plan.rows[0].rest).toBe(50);
  expect(repo.puts).toHaveLength(1);
});
test('SP-09: browser OCR recognizes typed swim intervals from a real test image into a draft',async({page,repo,errors})=>{
  test.setTimeout(60000);
  await withToken(page);
  const panel=await open(page);
  const image=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=1300;c.height=250;
    const ctx=c.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.font='60px Arial';ctx.fillStyle='black';
    ctx.fillText('50 METERS  45 SEC  REST 15 SEC  8x',65,100);
    ctx.fillText('25 METERS  30 SEC  REST 10 SEC  4x',65,190);
    return c.toDataURL('image/png').split(',')[1];
  });
  await panel.locator('[data-sp-new=swim]').click();
  const form=panel.locator('form'), area=form.locator('.pg-sport-import');
  await area.locator('summary').click();
  await area.locator('[data-sp-file]').setInputFiles({name:'swim-plan.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});
  await expect(area.getByRole('status')).toContainText('Строки добавлены в черновик',{timeout:45000});
  await expect(form.locator('[name=distance]').first()).toHaveValue('50');
  await expect(form.locator('[name=time]').first()).toHaveValue('45');
  await expect(form.locator('[name=rest]').first()).toHaveValue('15');
  await expect(form.locator('[name=repeat]').first()).toHaveValue('8');
  expect(repo.puts).toHaveLength(0);
  await form.locator('[data-sp-cancel]').click();
  expect(repo.data.profile.sportPlans).toBeUndefined();
});

test('SP-15: print and XLSX match the on-screen swim review with exact units and blank skipped actuals',async({page,repo,errors})=>{
  repo.data.profile.sportPlans=[{id:'export',rev:'r1',title:'Сверка бассейна',plan:{v:1,sport:'swim',poolM:25,rows:[
    {id:'a',kind:'intervals',m:100,s:80,rest:40,repeat:3},
  ]}}];
  repo.data.profile.acts=[{id:'actual',date:'2026-12-10',type:'swim',sport:'swim',sec:170,
    blocks:[{kind:'intervals',items:[{m:100,s:80},{m:75,s:65},{m:25,s:25}]}]}];
  await withToken(page);
  const panel=await open(page);
  await panel.locator('[data-sp-compare]').click();
  const review=panel.locator('#pg_sport_compare_form');
  await review.locator('[name=reviewAct]').selectOption('actual');
  const match=review.locator('[data-sp-match]');
  await match.nth(0).locator('select').selectOption('0');
  await match.nth(1).locator('select').selectOption('0');
  await match.nth(1).locator('input').fill('2');
  await match.nth(2).locator('select').selectOption('extra');
  const skip=review.locator('[data-sp-skip]');
  await skip.locator('select').selectOption('0');
  await skip.locator('input').fill('3');
  await skip.locator('[data-sp-addskip]').click();
  const [popup]=await Promise.all([page.context().waitForEvent('page'),review.locator('[data-sp-print]').click()]);
  await expect(popup.locator('h1')).toHaveText('Сверка бассейна');
  await expect(popup.locator('tbody tr').nth(1).locator('td')).toHaveText(['Отрезок 1','2','1','100 м · 80 с · Отдых: 40 с','75 м · 65 с','Частично']);
  await expect(popup.locator('tbody tr').nth(2).locator('td').nth(4)).toBeEmpty();
  await popup.close();
  const [download]=await Promise.all([page.waitForEvent('download'),review.locator('[data-sp-excel]').click()]);
  const {default:Excel}=await import('exceljs');
  const wb=new Excel.Workbook();
  await wb.xlsx.load(readFileSync(await download.path()));
  const sheet=wb.getWorksheet('План и факт'), data=[];
  sheet.eachRow(r=>data.push(r.values.slice(1)));
  expect(data).toEqual(expect.arrayContaining([
    ['Отрезок по плану','Номер повтора','Количество','План, м','План, с','Отдых по плану, с','Факт, м','Факт, с','Статус'],
    ['Отрезок 1',1,1,100,80,40,100,80,'Выполнено'],
    ['Отрезок 1',2,1,100,80,40,75,65,'Частично'],
  ]));
  const skipped=data.find(r=>r[8]==='Пропущено');
  expect(skipped.slice(0,6)).toEqual(['Отрезок 1',3,1,100,80,40]);
  expect(skipped[6]).toBeUndefined();
  expect(skipped[7]).toBeUndefined();
  expect(repo.puts).toHaveLength(0);
});

test('a profile without strength can reach Programs from the training navigation',async({page,repo,errors})=>{
  repo.data.profile.sports=[{id:'run'}];
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const tab=page.locator('#subw a[href="#program"]');
  await expect(tab).toHaveCount(1);
  if (!(await tab.isVisible())) await page.locator('#subToggle').click();
  await tab.click();
  await expect(page.locator('#pg_sport_plans')).toBeVisible();
});

test('SP-08: round marks saved on another device continue here without doubling',async({page,repo,errors})=>{
  const rows=[{id:'a',kind:'rounds',label:'Работа А',work:5,rest:7,repeat:2},{id:'b',kind:'rounds',label:'Работа Б',work:20,rest:0,repeat:1}];
  repo.data.profile.sportPlans=[{id:'plan-sync',rev:'r1',title:'Раунды',plan:{v:1,sport:'hiit',rows}}];
  // на другом устройстве: раунд 1 выполнен, раунд 2 частично, идёт отдых
  repo.data.profile.roundRuns={'plan-sync':{rev:'r1',run:{index:1,phase:'rest',started:null,full:1,partial:1,skipped:0,
    observed:[{rowId:'a',occurrence:1,status:'full',work:5,rest:7},{rowId:'a',occurrence:2,status:'partial',work:3}]}}};
  await withToken(page);
  const panel=await open(page);
  await panel.locator('[data-sp-rounds]').click();
  const review=panel.locator('[data-sp-review]');
  await expect(review.locator('.pg-sport-row')).toContainText('Раунд 2 из 3 · Отдых');
  await expect(review.locator('dl dd')).toHaveText(['1','1','0']);
  await review.locator('[data-act=advance]').click();
  await review.locator('[data-act=skipped]').click();
  await expect(review.getByRole('status')).toContainText('Раунды закончились');
  await expect.poll(()=>{const r=repo.data.profile.roundRuns?.['plan-sync']?.run;return r&&[r.full,r.partial,r.skipped,r.phase];}).toEqual([1,1,1,'done']);
  expect(repo.data.profile.acts??[]).toEqual([]);
  expect(errors).toEqual([]);
});
