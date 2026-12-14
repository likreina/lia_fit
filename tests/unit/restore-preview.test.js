import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBackup} from '../../assets/js/restore.js';
import {applyOps} from '../../assets/js/core.js';

const item={date:'2026-01-05',items:[{ex:'Жим',s:2,r:8,w:40}]};
const parse=x=>parseBackup(JSON.stringify(x));
test('UX-21 · старая копия сохраняет разделы вне файла и две отдельные тренировки одной даты',()=>{
  const {op,local}=parse([item,item]);
  assert.deepEqual(local,[]);
  const before={workouts:[{...item,id:'old'}],body:[{date:item.date,w:60}],profile:{wgoal:4},food:[]};
  const next=applyOps(before,[op]);
  assert.deepEqual(next,{...before,workouts:[{...item,id:'w-'+item.date},{...item,id:'w-'+item.date+'-2'}]});
  assert.equal(before.workouts[0].id,'old');
});
test('UX-21 · исторические идентификаторы не вытесняют ссылки и не смешивают тренировки',()=>{
  const oldId='w-'+item.date, explicit={...item,id:oldId};
  const list=parse([item,explicit,{...item,items:[{ex:'Тяга',s:3,r:8,w:32}]}]).op.list;
  assert.deepEqual(list.map(x=>x.id),[oldId+'-2',oldId,oldId+'-3']);
  const next=applyOps({workouts:list},[{t:'del',id:oldId+'-2'}]);
  assert.deepEqual(next.workouts.map(w=>w.id),[oldId,oldId+'-3']);
  assert.throws(()=>parse([explicit,explicit]),/Invalid backup/);
});

test('UX-21 · пустые разделы v2 заменяют соответствующие записи, ключи профиля не импортируются',()=>{
  const {op,local}=parse({v:2,workouts:[],body:[],water:{},local:{cycle:{days:{}},lia_tok:'stub',lia_profile:'other'}});
  assert.deepEqual(local,[['lia_cycle',{days:{}}]]);
  assert.deepEqual(applyOps({workouts:[item],body:[{date:item.date}],water:{[item.date]:10}},[op]),{workouts:[],body:[],water:{}});
});
test('UX-21 · повреждённые и неподдерживаемые данные отклоняются целиком',()=>{
  for(const part of [{v:99},{workouts:[null]},{workouts:[{...item,date:'2026-02-30'}]},
    {workouts:[{...item,items:[{}]}]},{profile:[]},{food:[null]},{body:{}},{local:{well:'bad'}},
    {local:{health:{}}},{water:{bad:'abc'}},{machines:1},{profile:{programs:[{}]}}]){
    assert.throws(()=>parse({workouts:[item],...part}));
  }
  for(const bad of [null,{},'text',23])assert.throws(()=>parse(bad));
});
test('UX-21 · проверка done во всех программах, включая старые копии без done',()=>{
  const program={status:'active',weeks:1,days:[{items:[{ex:'Жим',plan:[{s:2,r:8}]}]}]};
  const backup=p=>({v:2,workouts:[item],profile:{programs:[program,p]}});
  for(const done of [{},null,42,'done',[null],[[]],['bad']]){
    assert.throws(()=>parse(backup({...program,done})),/Invalid backup/);
  }
  for(const done of [[],[{w:1,d:0,wid:'w1',date:item.date}],[{w:1,d:0,skip:true}]]){
    const data=backup({...program,done});
    assert.deepEqual(parse(data).op.profile,data.profile);
  }
});
test('UX-21 · несовместимые коллекции расчётов и отображения',()=>{
  for(const part of [
    {profile:{sports:[null]}},{profile:{favEx:{}}},{local:{supps:{list:[{times:'am'}]}}},
    {workouts:[{...item,items:[{ex:'Жим',sets:[null]}]}]},
    {profile:{programs:[{weeks:1,days:[{items:[{ex:'Жим',plan:[{sets:{}}]}]}]}]}}
  ])assert.throws(()=>parse({workouts:[item],...part}),/Invalid backup/);
});
test('UX-21 · даты всех программ проверяются до восстановления без преобразования чисел',()=>{
  const program={status:'active',weeks:1,days:[{items:[]}],done:[]};
  const backup=fields=>({v:2,workouts:[item],profile:{programs:[program,{...program,status:'paused',...fields}]}});
  for(const value of [20261201,0,1764547200000,false,{},['2026-12-01'],'2026-02-29','20261201']){
    assert.throws(()=>parse(backup({start:value})),/Invalid backup/);
    assert.throws(()=>parse(backup({done:[{w:1,d:0,date:value}]})),/Invalid backup/);
  }
  for(const start of [undefined,null,'','2024-02-29']){
    assert.equal(parse(backup({start})).op.profile.programs[1].start,start);
  }
});

test('UX-21 · проверка всего контракта программы до формирования операции замены',()=>{
  const day={name:'День A',items:[{src:'Жим',plan:[{s:2,r:null,raw:'В комфортном темпе',sets:[{w:42.5,r:8},{w:45,r:6}]}],req:true}]};
  const recorded={w:1,d:0,wid:'w1',date:item.date};
  const skipped={w:2,d:0,wid:'',skip:true};
  const program={id:'valid',name:'План',status:'active',weeks:2,days:[day],done:[recorded,skipped]};
  const backup=(...programs)=>({v:2,workouts:[item],profile:{programs}});
  const variants=[
    ...[undefined,null,-1,0,1.5,'2',53,Number.MAX_SAFE_INTEGER].map(weeks=>({weeks})),
    {created:'2026-01-32'},{finished:20261201},{name:[]},{coach:10},{status:'unknown'},
    {days:{}},{days:[{items:null}]},{days:[{name:3,items:[]}]},
    ...[{w:0},{w:3},{d:-1},{d:1},{w:'1'},{date:null},{date:''},{skip:'true'},{wid:99}].map(diff=>({done:[{...recorded,...diff}]})),
    {done:[recorded,{...recorded,skip:true}]},
    ...[{src:'',ex:''},{plan:null},{plan:[{}],alt:[null]},{req:'yes'},
      {plan:[{s:1001}]},{plan:[{s:1.5}]},{plan:[{r:'12'}]},{plan:[{w:-2}]},{plan:[{raw:7}]},
      {plan:[{sets:[null]}]},{plan:[{sets:[{w:'40',r:8}]}]}].map(diff=>({days:[{items:[{...day.items[0],...diff}]}]})),
    {days:[{items:[{...day.items[0],id:'same'},{...day.items[0],id:'same'}]}]},
  ];
  for(const invalid of variants){
    assert.throws(()=>parse(backup({...program,id:'first'},{...program,...invalid})),/Invalid backup/,JSON.stringify(invalid));
  }
  assert.throws(()=>parse(backup(program,program)),/Invalid backup/);
  const legacy={weeks:1,days:[{items:[{ex:'Тяга',plan:[]}]}],extra:'preserved'};
  const cell={s:3,r:8,raw:'3×8'};
  const extended={...program,id:'spreadsheet-53',weeks:53,days:[{items:[{ex:'Жим',plan:Array.from({length:53},()=>cell)}]}]};
  const expected=backup(program,legacy,extended);
  assert.deepEqual(parse(expected).op.profile,expected.profile);
});

test('UX-21 · целая копия всех сохраняемых разделов проходит без очистки или подмены значений',()=>{
  const d='2026-01-05';
  const food={id:'food-test',date:d,name:'Тестовый продукт',meal:'breakfast',g:125,k100:100,p100:null};
  const profile={
    programs:[{id:'p-test',weeks:1,days:[{items:[{src:'Жим',plan:[]}]}]}],
    templates:[{id:'t-test',name:'Тестовый шаблон',items:item.items}],
    acts:[{id:'a-test',date:d,sport:'run',type:'run',blocks:[{kind:'intervals',items:[{m:400,s:120}]}]}],
    recipes:[{id:'r-test',name:'Тестовый рецепт',serv:1.5,yieldG:40,items:[food]}],
    goals:[{id:'g-test',ex:'Жим',w:42.5,r:8}],
    sports:[{id:'run',freq:3,coach:false,goal:'5 км'}],onb:d,bands:[{id:'b-test',n:'Тестовая',lo:7,hi:11}],favEx:['Жим'],steps:{[d]:4000},gymNames:{A:'Тестовый зал'},alias:{press:'Жим'},
    extraData:{legacy:[1,null,'x']},
  };
  const data={v:2,workouts:[{...item,id:'w-test',dur:42,items:[{...item.items[0],sd:1,sp:1,st:0,band:'b-test',pi:'pi-test'}]}],body:[{id:'m-test',date:d,w:60.7,waist:66}],profile,food:[food],water:{[d]:750},
    muscles:{'Жим':{m:{chest:50,triceps:50},bw:0}},machines:[{id:'machine-test',gym:'A',brand:'Тест',step:2.5}],
    local:{well:{days:{[d]:{mood:'4',sleep:3,note:'Тест'}}},cycle:{on:true,len:28,plen:5,periods:[{start:d,end:'2026-01-09'}],days:{[d]:{flow:'2',sym:['cramps']}}},
      supps:{list:[{id:'s-test',times:['am'],start:d}],log:{[d]:{'s-test':['am']}}},health:{ids:['test-unknown'],other:'Тест'}}};
  const {op,local}=parse(data);
  const {workouts,body,muscles,machines,food:entries,water}=data;
  assert.deepEqual(op,{t:'all',list:workouts,body,muscles,machines,profile,food:entries,water});
  for(const section of ['well','cycle','supps','health'])assert.deepEqual(local.find(([key])=>key==='lia_'+section)[1],data.local[section]);
});

test('UX-21 · вложенные значения всех потребительских разделов отвергаются без частичного импорта',()=>{
  const d='2026-01-05';
  for(const partial of [
    {workouts:[{...item,items:[{ex:'Жим',s:1001}]}]},
    {workouts:[{...item,items:[{ex:'Жим',sets:[{w:'40',r:8}]}]}]},
    {body:[{date:d,w:{kg:60}}]},
    {muscles:{'Жим':{m:[]}}},{machines:[{id:[]} ]},
    {food:[{date:d,name:{}}]},{food:[{date:d,kcal:'100'}]},{water:{[d]:-750}},
    {profile:{recipes:[{name:'Тест',items:{}}]}},{profile:{recipes:[{name:'Тест',items:[{g:'100'}]}]}},
    {profile:{templates:[{name:'Тест',items:[{ex:'Жим',sets:{}}]}]}},
    {profile:{steps:{[d]:{n:4000}}}},{profile:{gymNames:{A:{}}}},{profile:{alias:{press:[]}}},
    {profile:{acts:[{date:d,blocks:[{kind:'intervals',items:[{m:'400',s:120}]}]}]}},
    {profile:{acts:[{date:d,blocks:[{kind:'holds',items:[null]}]}]}},
    {profile:{goals:[{ex:'Жим',w:-1}]}},
    {local:{cycle:{periods:[{start:'2026-02-30'}]}}},{local:{cycle:{periods:[{start:d,end:'2026-01-01'}]}}},
    {local:{well:{days:{[d]:{stress:4}}}}},{local:{well:{days:{[d]:null}}}},
    {local:{supps:{list:[],log:null}}},{local:{supps:{list:[],log:{[d]:{test:{am:true}}}}}},
    {local:{supps:{list:[{start:20260105}]}}},{local:{health:{ids:[{}]}}},
  ])assert.throws(()=>parse({v:2,workouts:[item],...partial}),/Invalid backup/,JSON.stringify(partial));
});
