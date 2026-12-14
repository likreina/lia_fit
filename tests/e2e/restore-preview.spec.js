import {test,expect} from './fixtures.js';

const workout=i=>({id:'w'+i,date:'2026-12-0'+i,gym:'A',items:[{ex:'Test '+i,r:10,s:2,w:10}]});
const copy={v:2,workouts:[workout(3),workout(4)],body:[],food:[]};
const programCopy=(done,start='2026-12-01')=>({...copy,profile:{programs:[{
  id:'p',name:'Test',status:'active',weeks:2,start,done,
  days:[{name:'A',items:[{id:'a',ex:'Test 3',src:'Test 3',plan:[{s:2,r:10,raw:'2×10'}]}]}]
}]}});
const snapshot=page=>page.evaluate(()=>({...localStorage}));
const log=page=>page.evaluate(()=>window.changes);
async function setup(page,repo,{lang='ru',pending=false}={}){
  repo.data.workouts=[workout(1),workout(2)];
  await page.addInitScript(({lang,pending})=>{
    if(sessionStorage.getItem('started'))return;
    sessionStorage.setItem('started','yes');
    localStorage.setItem('lia_lang',lang);
    localStorage.setItem('t:lia_disc','1');
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem('lia_profile','p-other');
    localStorage.setItem('p-other:lia_fit_v1','[]');
    if(pending)localStorage.setItem('t:lia_pend',JSON.stringify([{t:'prof',p:{wgoal:4}}]));
    else localStorage.setItem('t:lia_tok','stub');
  },{lang,pending});
  await page.goto('/test/app/#journal');
  await expect(page.locator('#wk [data-id="w1"]')).toBeVisible({timeout:15000});
  await expect(page.locator('#st')).toHaveAttribute('data-s',pending?'bad':'ok');
  await page.evaluate(()=>{
    window.changes=[];
    const set=Storage.prototype.setItem,del=Storage.prototype.removeItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage){
        window.changes.push([key,key==='lia_pend'?JSON.parse(value).map(o=>o.t):null]);
        if(key===window.failKey)throw new DOMException('quota','QuotaExceededError');
      }
      return set.call(this,key,value);
    };
    Storage.prototype.removeItem=function(key){
      if(this===localStorage)window.changes.push([key,'removed']);
      return del.call(this,key);
    };
  });
}
async function selectFile(page,data=copy,again=false){
  const file={name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))};
  // Первое открытие через меню. Для повторов проверяем сброс input и подаём файл в тот же обработчик.
  if(again){
    await expect(page.locator('#imp')).toHaveValue('');
    return page.locator('#imp').setInputFiles(file);
  }
  const button=page.locator('#impl');
  if(!await button.isVisible())await page.locator('#mnb').click();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),button.click()]);
  await chooser.setFiles(file);
}
const full={...copy,profile:{wgoal:3,pseed:2},water:{},machines:[],muscles:{},local:{well:{days:{}},cycle:{days:{}},supps:{list:[]},health:{ids:[]}}};
for(const [width,lang,theme,label] of [[320,'ru','light','Заменить дневник'],[390,'en','dark','Replace diary'],[320,'de','dark','Tagebuch ersetzen']]){
  test('UX-21 · просмотр и отмена '+lang,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:width===320?568:844});
    await page.emulateMedia({colorScheme:theme});
    await setup(page,repo,{lang,pending:true});
    const before=await snapshot(page);
    for(const key of ['Escape','Enter','click','close']){
      await selectFile(page,full,key!=='Escape');
      const dialog=page.locator('#restore'),cancel=page.locator('#restoreCancel');
      await expect(cancel).toBeFocused();
      await expect(page.locator('#restoreApply')).toHaveText(label);
      await expect(page.locator('#restoreCount')).toContainText('2');
      if(lang!=='ru')await expect(dialog).not.toContainText(/[а-яё]/i);
      expect(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth)).toBe(true);
      for(const id of ['#restoreWarning','#restoreCancel','#restoreApply'])await expect(page.locator(id)).toBeInViewport({ratio:1});
      expect(await snapshot(page)).toEqual(before);
      if(key==='click')await cancel.click();
      else if(key==='close')await dialog.evaluate(d=>d.close());
      else await page.keyboard.press(key);
      await expect(dialog).toBeHidden();
      await expect(page.locator('#impl')).toBeFocused();
    }
    expect(await snapshot(page)).toEqual(before);
    expect(await log(page)).toEqual([]);
    expect(repo.puts).toHaveLength(0);
  });
}
test('UX-21 · неверный JSON и неизвестная версия',async({page,repo,errors})=>{
  await setup(page,repo);
  await page.setViewportSize({width:320,height:568});
  const before=await snapshot(page);
  for(const [i,data] of ['{',{...full,v:99}].entries()){
    await selectFile(page,data);
    await expect(page.locator('#msg .msg').filter({hasText:'Не удалось прочитать'})).toHaveCount(i+1);
    await expect(page.locator('#restore')).toBeHidden();
    await expect(page.locator('#mnp')).toBeHidden();
    await expect(page.locator('#msg')).not.toContainText('Копия загружена');
  }
  expect(await snapshot(page)).toEqual(before);
  expect(await log(page)).toEqual([]);
  expect(repo.puts).toHaveLength(0);
});
for(const withProgram of [false,true])test('UX-21 · одна замена, одна отправка, перезагрузка и изоляция профиля'+(withProgram?' с программой':''),async({page,repo,errors})=>{
  await setup(page,repo);
  await selectFile(page,withProgram?programCopy([]):copy);
  await expect(page.locator('#restoreCancel')).toBeFocused();
  expect(await log(page)).toEqual([]);
  await page.locator('#restoreApply').evaluate(button=>{button.click();button.click()});
  await expect.poll(()=>repo.data.workouts.map(w=>w.id)).toEqual(['w3','w4']);
  expect((await log(page)).filter(([,ops])=>Array.isArray(ops)&&ops.includes('all'))).toEqual([['lia_pend',['all']]]);
  expect(repo.puts).toHaveLength(1);
  if(withProgram)expect(repo.data.profile.programs[0]).toMatchObject({done:[],start:'2026-12-01'});
  await page.reload();
  await expect(page.locator('#wk [data-id="w3"]')).toBeVisible();
  await expect(page.locator('#wk [data-id="w1"]')).toHaveCount(0);
  expect(await snapshot(page)).toMatchObject({'lia_profile':'p-other','p-other:lia_fit_v1':'[]','t:lia_pend':'[]'});
});
test('UX-21 · отказ записи очереди возвращает снимок и не повторяет замену',async({page,repo,errors})=>{
  await setup(page,repo);
  const before=await snapshot(page);
  await selectFile(page,full);
  await page.evaluate(()=>{window.failKey='lia_pend'});
  await page.locator('#restoreApply').click();
  await expect(page.locator('#msg')).toContainText('Не удалось восстановить');
  expect(await snapshot(page)).toEqual(before);
  await page.evaluate(()=>{window.failKey=null;dispatchEvent(new Event('online'))});
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await page.waitForTimeout(1900); // интервалы записи очереди и личных данных
  expect(await snapshot(page)).toEqual(before);
  expect((await log(page)).filter(([,ops])=>Array.isArray(ops)&&ops.includes('all'))).toHaveLength(1);
  expect(repo.puts).toHaveLength(0);
  await expect(page.locator('#msg')).not.toContainText('Копия загружена');
  await expect(page.locator('#wk [data-id="w1"]')).toBeVisible();
});

for(const [scenario,invalidCopy] of [
  ['done — объект вместо массива',programCopy({})],
  ['start — число вместо даты',programCopy([],20261201)]
])for(const pending of [false,true]){
  test('UX-21 · P1 · '+scenario+', очередь '+(pending?'с правкой':'пустая'),async({page,repo,errors})=>{
    await page.setViewportSize({width:320,height:568});
    await setup(page,repo,{pending});
    const before=await snapshot(page);
    await selectFile(page,invalidCopy);
    await expect(page.locator('#msg')).toContainText('Не удалось прочитать');
    await expect(page.locator('#restore')).toBeHidden();
    await expect(page.locator('#msg')).not.toContainText('Копия загружена');
    expect(await log(page)).toEqual([]);
    expect(await snapshot(page)).toEqual(before);
    expect(repo.puts).toHaveLength(0);
    await page.reload();
    await expect(page.locator('#wk [data-id="w1"]')).toBeVisible();
    await expect(page.locator('#wk [data-id="w2"]')).toBeVisible();
    await expect(page.locator('#wk [data-id="w3"]')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-s',pending?'bad':'ok');
    expect(await snapshot(page)).toEqual(before);
    expect(repo.puts).toHaveLength(0);
  });
}
