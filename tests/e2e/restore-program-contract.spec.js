import {test,expect} from './fixtures.js';

const qaApi='https://api.github.com/repos/likreina/lia_fit-qa-data/contents/data.json';
const exercise='Жим штанги лёжа';
const old={id:'qa-contract-existing',date:'2026-12-08',gym:'A',items:[{ex:exercise,w:21,r:8,s:2}]};
const replacement={id:'qa-contract-replacement',date:'2026-12-12',gym:'A',items:[{ex:exercise,w:37,r:8,s:2}]};
const pendingEdit={t:'prof',p:{wgoal:4}};
const otherKey='p-contract-other:lia_fit_v1';
const otherValue=JSON.stringify([{...old,id:'qa-contract-other-only'}]);
const program={
  id:'qa-contract-plan',name:'Тестовая программа',status:'active',src:'manual',start:'2026-12-01',weeks:2,
  days:[{name:'День A',items:[{
    id:'qa-contract-item',src:exercise,ex:exercise,plan:[{s:2,r:8,raw:'2×8'},{s:3,r:10,raw:'3×10'}]
  }]}],
  done:[{w:1,d:0,date:'2026-12-12',wid:replacement.id}]
};
const copyOf=(overrides={})=>({v:2,workouts:[replacement],profile:{mode:'program',programs:[{...program,...overrides}]}});
const snapshot=page=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>key!=='t:lia_tok')));
const calls=page=>page.evaluate(()=>window.restoreContractCalls);
const journal=(page,id)=>page.locator(`#wk [data-id="${id}"]`);

async function isolatedSetup(page,repo,baseURL,{pending=false}={}){
  const {origin,protocol,hostname}=new URL(baseURL);
  expect(protocol).toBe('http:');
  expect(['localhost','127.0.0.1']).toContain(hostname);
  let allowReplacement=false;
  let allowVault=false;
  const network={readMocks:0,replacements:0,vaultUpdates:0,blockedWrites:[]};
  // This route runs first. Only loopback GET and the existing in-memory
  // GitHub fixture are reachable. No live origin or authentication is used.
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url()),method=req.method();
    if(url.origin===origin&&method==='GET')return route.continue();
    if(url.origin+url.pathname===qaApi){
      if(method==='GET'){network.readMocks++;return route.fallback();}
      if(method==='PUT'&&allowReplacement&&network.replacements===0){
        network.replacements++;
        return route.fallback();
      }
      if(method==='PUT'&&allowVault&&network.replacements===1&&network.vaultUpdates===0){
        const sent=JSON.parse(Buffer.from(req.postDataJSON().content,'base64').toString('utf8'));
        const vault=sent.profile?.vault;
        // A restore of personal notes may upload a separate encrypted vault;
        // it must not replace any diary section a second time.
        if(vault?.v===1&&typeof vault.c==='string'&&vault.c&&typeof vault.i==='string'&&typeof vault.s==='string'){
          const plain=structuredClone(sent),current=structuredClone(repo.data);
          delete plain.profile.vault;
          if(current.profile)delete current.profile.vault;
          expect(plain).toEqual(current);
          network.vaultUpdates++;
          return route.fallback();
        }
      }
    }
    if(!['GET','HEAD','OPTIONS'].includes(method))network.blockedWrites.push({method,url:url.origin+url.pathname});
    return route.abort();
  });
  repo.data={v:2,workouts:[old],body:[],muscles:{},machines:[],profile:{mode:'self',wgoal:3},food:[],water:{}};
  const originalRemote=structuredClone(repo.data);
  await page.setViewportSize({width:320,height:568});
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+03:00'));
  await page.addInitScript(({pendingEdit,pending,otherKey,otherValue})=>{
    if(sessionStorage.getItem('restore-contract-started'))return;
    sessionStorage.setItem('restore-contract-started','1');
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_theme','light');
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem('t:lia_disc','1');
    localStorage.setItem(otherKey,otherValue);
    if(pending)localStorage.setItem('t:lia_pend',JSON.stringify([pendingEdit]));
    else localStorage.setItem('t:lia_tok','qa-mock-only');
  },{pending,pendingEdit,otherKey,otherValue});
  await page.goto('/test/app/#journal');
  await checkBoot(page,old.id,pending?'bad':'ok');
  await expect(journal(page,replacement.id)).toHaveCount(0);
  expect(network.readMocks).toBe(1);
  expect(repo.puts).toHaveLength(0);
  expect(await snapshot(page)).toMatchObject({[otherKey]:otherValue,'t:lia_pend':JSON.stringify(pending?[pendingEdit]:[])});
  if(pending)expect(JSON.parse((await snapshot(page))['t:lia_fit_v1_nut']).profile.wgoal).toBe(4);
  await page.evaluate(()=>{
    window.restoreContractCalls={writes:[],dialogOpens:0,readErrors:0};
    const state=window.restoreContractCalls, set=Storage.prototype.setItem,remove=Storage.prototype.removeItem,clear=Storage.prototype.clear;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage)state.writes.push({kind:'set',key,...(key==='lia_pend'?{ops:JSON.parse(value).map(x=>x.t)}:{})});
      return set.call(this,key,value);
    };
    Storage.prototype.removeItem=function(key){
      if(this===localStorage)state.writes.push({kind:'remove',key});
      return remove.call(this,key);
    };
    Storage.prototype.clear=function(){
      if(this===localStorage)state.writes.push({kind:'clear'});
      return clear.call(this);
    };
    new MutationObserver(records=>{
      // Even a dialog opened and immediately closed is a failed pre-preview rejection.
      state.dialogOpens+=records.filter(record=>record.oldValue===null).length;
    }).observe(document.querySelector('#restore'),{attributeFilter:['open'],attributeOldValue:true});
    new MutationObserver(records=>{
      for(const record of records)for(const node of record.addedNodes){
        if(node.textContent.includes('Не удалось прочитать'))state.readErrors++;
      }
    }).observe(document.querySelector('#msg'),{childList:true});
  });
  return {network,originalRemote,allowReplacement:({vault=false}={})=>{allowReplacement=true;allowVault=vault;}};
}

async function checkBoot(page,id,syncState){
  await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/\bboot\b/);
  await expect(journal(page,id)).toBeVisible();
  await expect(page.locator('#st')).toHaveAttribute('data-s',syncState);
}

async function choose(page,copy){
  const upload=page.locator('#impl');
  await expect(page.locator('#imp')).toHaveValue('');
  if(!await upload.isVisible())await page.locator('#mnb').click();
  await expect(upload).toBeVisible();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),upload.click()]);
  await chooser.setFiles({name:'qa-program-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))});
}

for(const [group,examples] of [
  ['недели вне поля редактора',[
    ['отрицательное',copyOf({weeks:-1})],['ноль',copyOf({weeks:0})],
    ['дробь',copyOf({weeks:1.5})],['строка',copyOf({weeks:'2'})],['после 52-й',copyOf({weeks:53})]
  ]],
  ['тип и дата плана или выполненной тренировки',[
    ['начало — число',copyOf({start:46001})],['начало — несуществующая дата',copyOf({start:'2026-02-30'})],
    ['done — объект',copyOf({done:{}})],['дата done — число',copyOf({done:[{...program.done[0],date:46001}]})],
    ['дата done — несуществующий день',copyOf({done:[{...program.done[0],date:'2026-02-30'}]})]
  ]],
  ['вложенные разделы полной копии',[
    ['неверный подход',{...copyOf(),workouts:[{...replacement,items:[{ex:exercise,sets:[null]}]}]}],
    ['неверный замер',{...copyOf(),body:[{date:replacement.date,w:{value:64}}]}],
    ['рецепт без списка ингредиентов',{...copyOf(),profile:{recipes:[{name:'Тест',items:{}}]}}],
    ['неверная структура шагов',{...copyOf(),profile:{steps:{[replacement.date]:{n:2400}}}}],
    ['повреждённый блок другой тренировки',{...copyOf(),profile:{acts:[{date:replacement.date,blocks:[{kind:'holds',items:[null]}]}]}}],
    ['неверный день цикла',{...copyOf(),local:{cycle:{periods:[{start:'2026-02-30'}]}}}],
    ['пустой объект журнала добавок',{...copyOf(),local:{supps:{list:[],log:null}}}],
    ['неверная шкала самочувствия',{...copyOf(),local:{well:{days:{[replacement.date]:{stress:4}}}}}]
  ]],
  ['поля потребителей профиля, упражнений и локальных записей',[
    ['резинки не список',{...copyOf(),profile:{bands:{length:1}}}],
    ['анкета не дата',{...copyOf(),profile:{onb:20261201}}],
    ['симптомы не список',{...copyOf(),local:{cycle:{days:{[replacement.date]:{sym:{}}}}}}],
    ['нераспознанное время приёма',{...copyOf(),local:{supps:{list:[{id:'stub',times:['no-such-time']}]}}}],
    ['дублирующийся ID',{...copyOf(),workouts:[replacement,{...replacement,date:'2026-12-13'}]}],
    ['неверные условия варианта',{...copyOf(),workouts:[{...replacement,items:[{...replacement.items[0],sp:'1'}]}]}],
    ['неверные метаданные замера',{...copyOf(),machines:[{id:'stub',base:{kg:40}}]}],
    ['неверные метаданные профиля',{...copyOf(),profile:{sports:[{id:'run',coach:'yes'}]}}]
  ]]
]){
  test('UX-21 · восстановление программы отклонено до предпросмотра: '+group,async({page,repo,baseURL,errors})=>{
    const {network,originalRemote}=await isolatedSetup(page,repo,baseURL,{pending:true});
    const before=await snapshot(page);
    for(const [i,[label,invalid]] of examples.entries())await test.step(label,async()=>{
      await choose(page,invalid);
      await expect.poll(async()=> (await calls(page)).readErrors).toBe(i+1);
      await expect(page.locator('#msg .msg').filter({hasText:'Не удалось прочитать'}).last()).toBeVisible();
      await expect(page.locator('#restore')).not.toHaveAttribute('open','');
      await expect(page.locator('#restore')).toBeHidden();
      await expect(page.locator('#imp')).toHaveValue('');
      await expect(page.locator('#msg')).not.toContainText('Копия загружена');
      expect(await calls(page)).toEqual({writes:[],dialogOpens:0,readErrors:i+1});
      expect(await snapshot(page)).toEqual(before);
      expect(repo.data).toEqual(originalRemote);
      expect(repo.puts).toHaveLength(0);
      expect(network.replacements).toBe(0);
      expect(network.blockedWrites).toEqual([]);
    });
    await page.reload();
    await checkBoot(page,old.id,'bad');
    await expect(journal(page,replacement.id)).toHaveCount(0);
    expect(await snapshot(page)).toEqual(before);
    expect(JSON.parse((await snapshot(page))['t:lia_pend'])).toEqual([pendingEdit]);
    expect(repo.data).toEqual(originalRemote);
    expect(network.readMocks).toBe(2);
    expect(repo.puts).toHaveLength(0);
    expect(network.blockedWrites).toEqual([]);
    expect(errors).toEqual([]);
  });
}

async function checkCalendar(page){
  await page.getByRole('link',{name:'Планы',exact:true}).filter({visible:true}).click();
  await expect(page.locator('#pghh')).toHaveText(program.name);
  await page.getByRole('tab',{name:'Календарь'}).click();
  const table=page.locator('#tab-program .pgplanw .pgplan');
  await expect(table).toBeVisible();
  await expect(table.locator('thead tr').first().locator('th')).toHaveText(['Упражнение','1','2']);
  await expect(table.locator('tbody tr td')).toHaveText([exercise,'2×8','3×10']);
  await expect(table.locator('.pgdone td.n').first()).toContainText('✓');
}

test('UX-21 · корректная программа: одна замена и рабочий календарь после перезагрузки',async({page,repo,baseURL,errors})=>{
  const {network,allowReplacement}=await isolatedSetup(page,repo,baseURL);
  const before=await snapshot(page);
  const backup=copyOf();
  backup.body=[{id:'qa-contract-measure',date:replacement.date,w:63.5}];
  backup.food=[{id:'qa-contract-food',date:replacement.date,name:'Тестовое блюдо',meal:'breakfast',g:100,k100:200}];
  backup.water={[replacement.date]:450};
  backup.profile.steps={[replacement.date]:3200};
  backup.profile.bands=[{id:'qa-band',n:'Тестовая резинка',brand:'Тест',color:'зелёная',lo:7,hi:11,use:'foot'}];
  backup.profile.onb='2026-12-01';
  backup.profile.recipes=[{id:'qa-contract-recipe',name:'Тестовый рецепт',serv:2,items:[{name:'Тестовый ингредиент',g:100,k100:200}]}];
  backup.local={well:{days:{[replacement.date]:{mood:'4',stress:'2'}}},cycle:{periods:[],days:{}},supps:{list:[],log:{}},health:{ids:[]}};
  await choose(page,backup);
  await expect(page.locator('#restore')).toBeVisible();
  await expect(page.locator('#restoreCancel')).toBeFocused();
  await expect(page.locator('#restoreParts')).toContainText('Данные профиля');
  await expect(page.locator('#restoreCount')).toContainText('1');
  await page.keyboard.press('Tab');
  await expect(page.locator('#restoreApply')).toBeFocused();
  expect(await calls(page)).toEqual({writes:[],dialogOpens:1,readErrors:0});
  expect(await snapshot(page)).toEqual(before);
  expect(repo.puts).toHaveLength(0);
  expect(network.blockedWrites).toEqual([]);
  allowReplacement({vault:true});
  await page.keyboard.press('Enter');
  await expect(page.locator('#restore')).toBeHidden();
  await checkBoot(page,replacement.id,'ok');
  await expect(journal(page,old.id)).toHaveCount(0);
  await expect.poll(()=>repo.puts.length).toBe(2);
  const operations=(await calls(page)).writes.filter(row=>row.ops?.includes('all'));
  expect(operations).toEqual([{kind:'set',key:'lia_pend',ops:['all']}]);
  expect(repo.data.profile.programs).toEqual([program]);
  expect(repo.data.profile.recipes).toEqual(backup.profile.recipes);
  expect(repo.data.profile.steps).toEqual(backup.profile.steps);
  expect(repo.data.body).toEqual(backup.body);
  expect(repo.data.food).toEqual(backup.food);
  expect(repo.data.water).toEqual(backup.water);
  expect(repo.data.workouts.map(w=>w.id)).toEqual([replacement.id]);
  expect(await snapshot(page)).toMatchObject({[otherKey]:otherValue,'t:lia_pend':'[]'});
  await checkCalendar(page);
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  // Either Calendar remains selected or it is restored with the actual tab click.
  const calendar=page.getByRole('tab',{name:'Календарь'});
  await expect(calendar).toBeVisible();
  if(await calendar.getAttribute('aria-selected')!=='true')await calendar.click();
  await expect(page.locator('#tab-program .pgplanw .pgplan tbody tr td')).toHaveText([exercise,'2×8','3×10']);
  expect(await snapshot(page)).toMatchObject({[otherKey]:otherValue,'t:lia_pend':'[]'});
  expect(repo.puts).toHaveLength(2);
  expect(network.replacements).toBe(1);
  expect(network.vaultUpdates).toBe(1);
  expect(network.blockedWrites).toEqual([]);
  expect(errors).toEqual([]);
});
