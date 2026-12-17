import {workoutBase} from '../../assets/js/core.js';
import {test,expect} from './fixtures.js';

const id='qa-ux07-metadata';
const apiPath='/repos/likreina/lia_fit-qa-data/contents/data.json';
const date='2026-12-12';
const changedDate='2026-12-11';
const workout={
  id,title:'QA: metadata-only change',date,gym:'QA Hall',dur:0,kcal:null,hr:126,
  futureWorkout:{flags:[false,0,null],payload:{note:'QA extension',checked:false}},
  items:[
    {ex:'Присед в Смите глубокий',m:true,w:30,r:8,s:1,wt:'total',fid:'squat',vid:'sm',rom:'deep',pi:'qa-plan-line-1',wu:true,v:'Глубокий вариант',l:'',n:'QA-1'},
    {ex:'Подтягивания обратным хватом',m:false,w:0,r:7,s:1,wt:'total',fid:'pullup',vid:'bw',grip:'rev',src:'Подтягивания обычным хватом',n:'QA-2'},
    {ex:'Болгарские выпады',m:false,w:10,r:10,s:3,wt:'arm',nd:2,st:1,sp:0,sd:2,was:'Выпады с гантелями',pi:'qa-plan-line-3',n:'QA-3',futureItem:{rest:[0,false,null]}},
    {ex:'Болгарские выпады',m:false,w:20,r:10,s:3,wt:'arm',nd:1,st:0,sp:1,pi:'qa-plan-line-3',v:'С опорой',n:'QA-duplicate',futureItem:{flag:false,number:0}},
    {ex:'Подтягивания с резинкой',m:false,w:0,r:8,s:1,wt:'total',band:'purple',dr:true,l:'Фиолетовая резинка',n:'QA-4'},
    {ex:'Ягодичный мост',m:false,w:40,r:10,s:2,wt:'total',pi:'qa-plan-pyramid',
      sets:[{w:40,r:10,source:{valid:false}},{w:45,r:6,extension:[null,0]}],n:'QA grouped facts'},
  ],
};
const storageWorkout=page=>page.evaluate(id=>{
  const key=document.documentElement.dataset.channel==='test'?'t:lia_fit_v1':'lia_fit_v1';
  return JSON.parse(localStorage.getItem(key)||'[]').find(w=>w.id===id);
},id);
async function openWorkout(page,repo,lang='ru',initial=workout) {
  repo.data.workouts=[structuredClone(initial)];
  repo.data.profile={sports:[{id:'strength'}]};
  await page.clock.setFixedTime(new Date('2026-12-13T12:00:00+03:00'));
  await page.addInitScript(lang=>{
    localStorage.setItem('t:lia_tok','qa-local-metadata-fixture');
    localStorage.setItem('lia_lang',lang);
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem('t:lia_disc','1');
  },lang);
  // Keep every request here or in the existing in-memory Contents API mock.
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='127.0.0.1'||u.hostname==='localhost'||(u.origin==='https://api.github.com'&&u.pathname===apiPath))return route.fallback();
    return route.abort();
  });
  await page.goto('/test/app/#journal');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect.poll(()=>storageWorkout(page)).toEqual(initial);
  await expect(page.locator('#st')).toContainText({ru:'Сохранено',en:'Saved',de:'Gespeichert'}[lang]);
  await page.locator('#wk [data-card="'+id+'"]').press('Enter');
  const desktop=await page.locator('#workoutDetailActions #routeMore').isVisible();
  const opener=desktop?page.locator('#workoutDetailActions #routeMore'):page.locator('#workoutDetailBody [data-ed="'+id+'"]');
  if(desktop){
    await opener.press('Enter');
    const edit=page.locator('#routeMenu [data-ed="'+id+'"]');
    await expect(edit).toBeVisible();
    await expect(edit).toBeFocused();
    await page.keyboard.press('Enter');
  }else await opener.press('Enter');
  await expect(page.locator('#ov.on')).toHaveAttribute('data-mode','edit');
  return opener;
}

async function assertExactlyStored(page,repo,expected) {
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts).toHaveLength(1);
  await expect.poll(()=>storageWorkout(page)).toEqual(repo.data.workouts[0]);
  await expect(page.locator('#ov')).toBeHidden();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await expect.poll(()=>storageWorkout(page)).toEqual(expected);
  expect(repo.puts).toHaveLength(1);
  // Strictly preserve the serialized record except the specified edits.
  expect(repo.data.workouts[0]).toEqual(expected);
  expect(JSON.stringify(repo.data.workouts[0])).toBe(JSON.stringify(expected));
}

test('UX-07 · changing only the date preserves the previous workout payload',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  const next=structuredClone(workout);
  next.date=changedDate;
  await page.locator('#fd').fill(changedDate);
  await page.locator('#form button[type=submit]').click();
  await assertExactlyStored(page,repo,next);
});

const save=page=>page.locator('#form button[type=submit]').click();
const changeInMock=async(page,repo,update)=>{
  repo.data.workouts=[update];
  repo.sha='qa-after-open';
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(()=>storageWorkout(page)).toEqual(update);
};

test('UX-07 · change a note in only the second of two same-name same-plan rows',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  const rows=page.locator('#rows .row'), note=rows.nth(3).locator('.fn');
  await expect(rows.nth(2).locator('.fn')).toHaveValue('QA-3');
  await expect(note).toHaveValue('QA-duplicate');
  await note.fill('QA replacement note');
  const next=structuredClone(workout);
  next.items[3].n='QA replacement note';
  await save(page);
  await assertExactlyStored(page,repo,next);
});

test('UX-07 · clear a note and change the date without touching a separate draft',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  const draftKey=await page.evaluate(()=>{
    const key=document.documentElement.dataset.channel==='test'?'t:lia_draft':'lia_draft';
    localStorage.setItem(key,'QA independent draft');
    return key;
  });
  await page.locator('#fd').fill(changedDate);
  const note=page.locator('#rows .row').first().locator('.fn');
  await expect(note).toHaveValue('QA-1');
  await note.fill('');
  const next=structuredClone(workout);
  next.items[0].n='';
  next.date=changedDate;
  await save(page);
  await assertExactlyStored(page,repo,next);
  expect(await page.evaluate(k=>localStorage.getItem(k),draftKey)).toBe('QA independent draft');
});

test('UX-07 · date-only edit preserves newly read local fields at submission',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  const refreshed=structuredClone(workout);
  refreshed.items[3].futureItem={otherClient:[0,null,false]};
  refreshed.futureWorkout.payload.checked=true;
  await changeInMock(page,repo,refreshed);
  await page.locator('#fd').fill(changedDate);
  const next=structuredClone(refreshed);
  next.date=changedDate;
  await save(page);
  await assertExactlyStored(page,repo,next);
});

for(const [lang,message] of [
  ['ru','Запись изменилась. Закрой форму и открой тренировку заново.'],
  ['en','This entry has changed. Close the form and reopen the workout.'],
  ['de','Der Eintrag wurde geändert. Schließe das Formular und öffne das Training erneut.'],
])test('UX-07 · hold the note instead of guessing after a known local reorder · '+lang,async({page,repo,errors})=>{
  await openWorkout(page,repo,lang);
  const note=page.locator('#rows .row').nth(3).locator('.fn');
  await note.fill('QA unsaved note');
  const refreshed=structuredClone(workout);
  [refreshed.items[2],refreshed.items[3]]=[refreshed.items[3],refreshed.items[2]];
  await changeInMock(page,repo,refreshed);
  await save(page);
  await expect(page.locator('#ov')).toBeVisible();
  await expect(page.locator('#ferr')).toHaveText(message);
  await expect(note).toHaveValue('QA unsaved note');
  expect(repo.data.workouts).toEqual([refreshed]);
  expect(repo.puts).toHaveLength(0);
});

test('UX-07 · explicit weight editing still records an intentional change',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  await page.locator('#rows .row').first().locator('.fw').fill('32.5');
  await save(page);
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts).toHaveLength(1);
  expect(repo.data.workouts[0].date).toBe(date);
  expect(repo.data.workouts[0].items[0].w).toBe(32.5);
  expect(repo.data.workouts[0].futureWorkout).toEqual(workout.futureWorkout);
  const next=structuredClone(workout);
  next.items[0].w=32.5;
  await assertExactlyStored(page,repo,next);
});

test('UX-07 · numeric correction changes only the second same-name row',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  const rows=page.locator('#rows .row'), selected=rows.nth(3);
  await expect(rows.nth(2).locator('.fn')).toHaveValue('QA-3');
  await expect(selected.locator('.fn')).toHaveValue('QA-duplicate');
  await selected.locator('.fw').fill('0');
  await selected.locator('.fr').fill('11');
  const next=structuredClone(workout);
  next.items[3].w=0;
  next.items[3].r=11;
  await save(page);
  await assertExactlyStored(page,repo,next);
});

for(const [lang,selector,value,message] of [
  ['ru','.fw','47,5','Вес и повторы здесь нельзя изменить: у упражнения сохранены отдельные подходы.'],
  ['de','.fr','11','Gewicht und Wiederholungen lassen sich hier nicht ändern, weil für diese Übung einzelne Sätze erfasst wurden.'],
])test('UX-07 · numeric correction refuses to overwrite stored individual sets · '+lang,async({page,repo,errors})=>{
  await openWorkout(page,repo,lang);
  const before=await localState(page), field=page.locator('#rows .row').last().locator(selector);
  await field.fill(value);
  await save(page);
  await expect(page.locator('#ferr')).toHaveText(message);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(value);
  expect(await localState(page)).toEqual(before);
  expect(await storageWorkout(page)).toEqual(workout);
  expect(repo.data.workouts).toEqual([workout]);
  expect(repo.puts).toHaveLength(0);
});

test('UX-07 · numeric correction never changes an inferred weight type implicitly',async({page,repo,errors})=>{
  const old=structuredClone(workout);
  delete old.items[3].wt;
  await openWorkout(page,repo,'ru',old);
  const before=await localState(page), field=page.locator('#rows .row').nth(3).locator('.fw');
  await field.fill('0');
  await save(page);
  await expect(page.locator('#ferr')).toHaveText('Вес здесь нельзя изменить: в старой записи не указан способ его учёта.');
  await expect(field).toBeFocused();
  expect(await localState(page)).toEqual(before);
  expect(await storageWorkout(page)).toEqual(old);
  expect(repo.data.workouts).toEqual([old]);
  expect(repo.puts).toHaveLength(0);
});

test('UX-07 · numeric correction can be cancelled without writing',async({page,repo,errors})=>{
  const opener=await openWorkout(page,repo), before=await localState(page);
  const row=page.locator('#rows .row').nth(3), reps=row.locator('.fr');
  await row.locator('.fw').fill('41,5');
  await reps.fill('9');
  await reps.press('Escape');
  const leave=page.locator('#leave');
  await expect(leave).toBeVisible();
  await leave.locator('[value=stay]').press('Enter');
  await expect(reps).toBeFocused();
  await expect(reps).toHaveValue('9');
  await expect(row.locator('.fw')).toHaveValue('41,5');
  await reps.press('Escape');
  await leave.locator('[value=leave]').press('Enter');
  await expect(page.locator('#ov')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await localState(page)).toEqual(before);
  expect(repo.data.workouts).toEqual([workout]);
  expect(repo.puts).toHaveLength(0);
});


test('UX-07 · saving the form without changes does not enqueue a full rewrite',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  await save(page);
  await expect(page.locator('#ov')).toBeHidden();
  await expect(page.locator('#leave')).toBeHidden();
  const pending=await page.evaluate(()=>{
    const key=document.documentElement.dataset.channel==='test'?'t:lia_pend':'lia_pend';
    return JSON.parse(localStorage.getItem(key)||'[]');
  });
  expect(pending).toEqual([]);
  expect(repo.puts).toHaveLength(0);
  expect(await storageWorkout(page)).toEqual(workout);
});

test('UX-07 · rapid re-submit during the close animation never rewrites the rows',async({page,repo,errors})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await openWorkout(page,repo);
  await page.locator('#fd').fill(changedDate);
  // Submit twice in the same task before the animated dialog leaves the page.
  await page.locator('#form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
  const next=structuredClone(workout);
  next.date=changedDate;
  await assertExactlyStored(page,repo,next);
});

const localState=page=>page.evaluate(()=>{
  const prefix=document.documentElement.dataset.channel==='test'?'t:':'';
  const keys=['lia_pend','lia_fit_v1','lia_fit_v1_body','lia_fit_v1_mus','lia_fit_v1_mc','lia_fit_v1_nut','lia_draft'];
  return Object.fromEntries(keys.map(key=>[key,localStorage.getItem(prefix+key)]));
});

async function failNonemptyQueue(page) {
  await page.evaluate(()=>{
    window.qaRejectQueue=true;window.qaRejectedQueueWrites=0;
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(window.qaRejectQueue&&/^(?:t:)?lia_pend$/.test(String(key))&&JSON.parse(value).length){
        window.qaRejectedQueueWrites++;
        throw new DOMException('Synthetic quota failure','QuotaExceededError');
      }
      return original.call(this,key,value);
    };
  });
}

for(const action of ['discard','retry'])test('UX-07 · nonempty local queue quota error: '+action,async({page,repo,errors})=>{
  const opener=await openWorkout(page,repo);
  const beforeCache=await localState(page), beforeServer=JSON.stringify(repo.data), beforeSha=repo.sha;
  const dateInput=page.locator('#fd'), note=page.locator('#rows .row').nth(3).locator('.fn');
  await dateInput.fill(changedDate);
  await note.fill('QA kept after quota');
  await failNonemptyQueue(page);
  await page.locator('#form button[type=submit]').press('Enter');
  // The real header gives the browser two frames before the local write.
  await expect(page.locator('#ferr')).toHaveText('Не удалось сохранить на устройстве');
  expect(await page.evaluate(()=>window.qaRejectedQueueWrites)).toBe(1);
  await expect(page.locator('#ov')).toBeVisible();
  await expect(page.locator('#form button[type=submit]')).toBeFocused();
  await expect(page.locator('#st')).toHaveAttribute('data-s','bad');
  await expect(dateInput).toHaveValue(changedDate);
  await expect(note).toHaveValue('QA kept after quota');
  expect(await localState(page)).toEqual(beforeCache);
  expect(repo.puts).toHaveLength(0);
  expect(JSON.stringify(repo.data)).toBe(beforeServer);
  expect(repo.sha).toBe(beforeSha);
  // A synthetic wake also must not find the rejected operation in memory.
  const fetched=page.waitForResponse(r=>new URL(r.url()).hostname==='api.github.com'&&r.request().method()==='GET'&&r.url().includes('/contents/data.json'));
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await fetched;
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(await localState(page)).toEqual(beforeCache);
  expect(repo.puts).toHaveLength(0);
  expect(JSON.stringify(repo.data)).toBe(beforeServer);

  if(action==='discard'){
    await note.press('Escape');
    const leave=page.locator('#leave');
    await expect(leave).toBeVisible();
    await leave.locator('[value=stay]').press('Enter');
    await expect(leave).toBeHidden();
    await expect(note).toBeFocused();
    await expect(note).toHaveValue('QA kept after quota');
    await note.press('Escape');
    await leave.locator('[value=leave]').press('Enter');
    await expect(page.locator('#ov')).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await localState(page)).toEqual(beforeCache);
    expect(JSON.stringify(repo.data)).toBe(beforeServer);
    expect(repo.puts).toHaveLength(0);
  }else{
    await page.evaluate(()=>{window.qaRejectQueue=false;});
    const next=structuredClone(workout);
    next.date=changedDate;
    next.items[3].n='QA kept after quota';
    await save(page);
    await assertExactlyStored(page,repo,next);
    await expect(page.locator('#ferr')).toBeEmpty();
    await expect(page.locator('#st')).toContainText('Сохранено');
  }
});


test('UX-07 · numeric correction retries one exact queue operation after refusal',async({page,repo,errors})=>{
  await openWorkout(page,repo);
  const before=await localState(page), row=page.locator('#rows .row').nth(3), reps=row.locator('.fr');
  await row.locator('.fw').fill('21,5');
  await reps.fill('9');
  await failNonemptyQueue(page);
  await page.locator('#form button[type=submit]').press('Enter');
  await expect(page.locator('#ferr')).toHaveText('Не удалось сохранить на устройстве');
  expect(await page.evaluate(()=>window.qaRejectedQueueWrites)).toBe(1);
  await expect(reps).toHaveValue('9');
  await expect(row.locator('.fw')).toHaveValue('21,5');
  expect(await localState(page)).toEqual(before);
  expect(await storageWorkout(page)).toEqual(workout);
  expect(repo.puts).toHaveLength(0);
  const next=structuredClone(workout);
  next.items[3].w=21.5;
  next.items[3].r=9;
  let finish;
  const release=new Promise(resolve=>{finish=resolve});
  // Hold only the matched synthetic write until its durable queue has been observed.
  await page.route('https://api.github.com'+apiPath, async route=>{
    if(route.request().method()==='PUT')await release;
    await route.fallback();
  });
  try{
    await page.evaluate(()=>{window.qaRejectQueue=false;});
    await save(page);
    await expect.poll(async()=>JSON.parse((await localState(page)).lia_pend||'[]')).toEqual([{t:'up',w:next,before:workoutBase(workout,next)}]);
    expect(await storageWorkout(page)).toEqual(next);
    expect(repo.puts).toHaveLength(0);
  }finally{finish();}
  await assertExactlyStored(page,repo,next);
  expect(JSON.parse((await localState(page)).lia_pend||'[]')).toEqual([]);
});

for(const action of ['combined','pyramid','remove','add','replace'])test('F4 · '+action,async({page,repo})=>{
  const initial=structuredClone(workout);
  Object.assign(initial.items[3],{iid:'line',src:'Назначение',was:'Выпады',vid:'v',fid:'f',sd:2,rom:'deep',grip:'rev',band:'red',wu:true});
  initial.items[5].sets.forEach((s,i)=>s.id='set'+i);
  const expected=structuredClone(initial);
  await openWorkout(page,repo,'ru',initial);
  const row=page.locator('#rows .row').nth(3),sets=page.locator('#rows .row').nth(5);
  if(action==='combined'){
    await row.locator('.fw').fill('21');
    await row.locator('.fr').fill('9');
    await row.locator('.fs').fill('4');
    Object.assign(expected.items[3],{s:4,r:9,w:21});
  }else if(action==='pyramid'){
    await sets.locator('.set-w').last().fill('47.5');
    expected.items[5].sets[1].w=47.5;
  }else if(action==='remove'){
    await sets.locator('[aria-label="Удалить · Подход 2"]').click();
    expected.items[5].sets.pop();expected.items[5].s=1;
  }else if(action==='add'){
    await sets.getByText('+ Подход',{exact:true}).click();
    await sets.locator('.set-w').last().fill('50');
    await sets.locator('.set-r').last().fill('4');
    expected.items[5].sets.push({w:50,r:4,id:expect.any(String)});
    expected.items[5].s=3;
  }else{
    await row.locator('.exs').selectOption('Ягодичный мост');
    const confirmReplacement=async accept=>{
      const handled=page.waitForEvent('dialog').then(async dialog=>{
        expect(dialog.type()).toBe('confirm');
        if(accept)await dialog.accept();else await dialog.dismiss();
      });
      await Promise.all([handled,save(page)]);
    };
    await confirmReplacement(false);
    expect(await storageWorkout(page)).toEqual(initial);
    expect(repo.puts).toHaveLength(0);
    await confirmReplacement(true);
    await expect.poll(()=>repo.puts.length).toBe(1);
    const changed=repo.data.workouts[0].items[3];
    expect(changed).toMatchObject({iid:'line',pi:'qa-plan-line-3',ex:'Ягодичный мост',src:'Назначение'});
    for(const key of ['nd','grip','rom','fid','vid','band','sd','sp','st'])expect(changed).not.toHaveProperty(key);
    expected.items[3]=changed;
    expect(repo.data.workouts[0]).toEqual(expected);return;
  }
  await save(page);
  if(action==='add'){
    await expect.poll(()=>repo.puts.length).toBe(1);
    expect(repo.data.workouts[0]).toEqual(expected);
    expected.items[5].sets[2].id=repo.data.workouts[0].items[5].sets[2].id;
  }
  await assertExactlyStored(page,repo,expected);
});

test('F4 · быстрый редактор после сохранения и перезагрузки',async({page,repo})=>{
  await openWorkout(page,repo);
  const expected=structuredClone(workout);
  await page.locator('#rows .row').nth(3).locator('.fr').fill('12');
  expected.items[3].r=12;
  await save(page);
  await assertExactlyStored(page,repo,expected);
  // Reproduce the history button contract without depending on chart filters.
  await page.evaluate(({id,ex})=>{
    const button=document.createElement('button');
    Object.assign(button.dataset,{ie:id,ii:'3',iex:ex});
    document.body.append(button);button.click();button.remove();
  },{id,ex:expected.items[3].ex});
  await expect(page.locator('#ie_n')).toHaveValue('QA-duplicate');
  await page.locator('#ie_w').fill('21');
  await page.locator('#ieform').evaluate(form=>form.requestSubmit());
  expected.items[3].w=21;
  await expect.poll(()=>repo.puts.length).toBe(2);
  expect(repo.data.workouts).toEqual([expected]);
  expect(await storageWorkout(page)).toEqual(expected);
});

test('D01 · добавление строки и подхода к старой тренировке без ID',async({page,repo})=>{
  const expected=structuredClone(workout);
  await openWorkout(page,repo,'ru',workout);
  const sets=page.locator('#rows .row').nth(5);
  await sets.getByText('+ Подход',{exact:true}).click();
  await sets.locator('.set-w').last().fill('50');
  await sets.locator('.set-r').last().fill('4');
  await page.locator('#addrow').click();
  const row=page.locator('#rows .row').last();
  await row.locator('.exs').selectOption('Ягодичный мост');
  for(const [k,v] of [['fw','20'],['fs','2'],['fr','8']])await row.locator('.'+k).fill(v);
  await save(page);
  await expect.poll(()=>repo.puts.length).toBe(1);
  const items=repo.data.workouts[0].items,added=items.at(-1);
  const sid=items[5].sets[2].sid;
  expect(sid).toBeTruthy();
  expect(added).toMatchObject({iid:expect.any(String),ex:'Ягодичный мост',s:2,r:8,w:20});
  expect(added.iid).not.toBe(sid);
  expected.items[5].s=3;
  expected.items[5].sets.push({w:50,r:4,sid});
  expected.items.push(structuredClone(added));
  await assertExactlyStored(page,repo,expected);
});
