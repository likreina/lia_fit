import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readBackup,restorePreview} from '../../assets/js/backup-restore.js';
import {planRestore,commitRestore,recover,undoStore,noteAfter,planUndo,conflictOf,guarded,queueAfter,TX_KEY,UNDO_KEY,UNDO_TTL} from '../../assets/js/restore-tx.js';
import {applyOps} from '../../assets/js/core.js';

const w=(id,date,wt=20)=>({id,date,items:[{ex:'Жим',iid:id+'1',sets:[{w:wt,r:10}]}]});
const fill=(s,...a)=>s.replace(/\{(\d)\}/g,(_,i)=>a[+i]);
const state=()=>({workouts:[w('a','2026-01-01'),w('b','2026-01-02')],body:[{id:'m1',date:'2026-01-01',kg:60}],
  muscles:{Жим:{chest:1}},machines:[{id:'k',name:'Т'}],profile:{name:'Тест'},food:[{id:'f'}],water:{'2026-01-01':1000}});

// localStorage с возможностью отказа записи: fail(key, n) — n-я запись в ключ падает (квота, закрытая вкладка)
function mem(init={}){
  const m=new Map(Object.entries(init)),fails=new Map();let crash=null;
  return {m,
    get:k=>m.has(k)?m.get(k):null,
    set(k,v){if(crash&&crash(k))throw new Error('crash');const f=fails.get(k);if(f!=null){fails.set(k,f-1);if(f<=1){fails.delete(k);return false}}m.set(k,String(v));return true},
    del:k=>{m.delete(k)},
    fail(k,n=1){fails.set(k,n)},
    crashOn(fn){crash=fn},
  };
}
const backup=()=>({v:2,workouts:[w('z','2026-03-01',30)],body:[],food:[],local:{cycle:{len:28},well:{'2026-03-01':{s:3}}}});

test('F2 · файл копии: старый массив и полный формат, локальные разделы отдельно',()=>{
  const a=readBackup([w('x','2026-02-01')]);
  assert.equal(a.op.t,'all');assert.equal(a.op.list.length,1);assert.equal(a.op.body,null);assert.deepEqual(a.local,{});
  const b=readBackup({v:2,workouts:[{date:'2026-02-01',items:[]},{date:'2026-02-01',items:[]}],body:[],local:{cycle:{len:28}}});
  assert.equal(new Set(b.op.list.map(x=>x.id)).size,2,'две записи одной даты получают разные id');
  assert.deepEqual(b.op.body,[]);assert.deepEqual(b.local,{cycle:{len:28}});
  assert.throws(()=>readBackup({workouts:[],local:{well:null}}),'повреждённый раздел отклоняется до любых записей');
  for(const bad of [null,{},{workouts:[{items:[]}]},{workouts:[{date:'2026-01-01'}]},'x'])assert.throws(()=>readBackup(bad));
});

test('F2 · предпросмотр показывает, что сейчас и что будет, неотправленные правки и облако',()=>{
  const parsed=readBackup(backup());
  const p=restorePreview({state:state(),parsed,unsynced:3,connected:true},fill);
  assert.deepEqual(p.rows[0],['Тренировки',2,1]);
  assert.deepEqual(p.rows.find(r=>r[0]==='Замеры тела'),['Замеры тела',1,0]);
  assert.match(p.effect,/Ещё не отправлено изменений — 3/);
  assert.match(p.effect,/будут заменены разделы — 2/);
  assert.match(p.effect,/копия заменит дневник в облаке/);
  assert.match(p.effect,/в течение 24 часов/);
  const quiet=restorePreview({state:state(),parsed:readBackup([w('x','2026-02-01')]),unsynced:0,connected:false},fill);
  assert.doesNotMatch(quiet.effect,/облак/);
  assert.equal(quiet.rows.length,1,'разделов, которых нет в копии, в таблице нет: они не заменяются');
});

async function restored(ls,pend=[]){
  const parsed=readBackup(backup());
  const store=undoStore(ls,null);
  const tx=planRestore({ls,state:structuredClone(state()),op:parsed.op,local:parsed.local,base:'sha1'});
  const r=await commitRestore(ls,tx,pend,{saveUndo:u=>store.put(u)});
  return {tx,r,store};
}

test('F2 · замена — одна транзакция: точка отмены, очередь, локальные разделы; журнал удалён',async()=>{
  const ls=mem({lia_pend:JSON.stringify([{t:'del',id:'b'}]),lia_cycle:'{"len":30}'});
  const {tx,r,store}=await restored(ls,[{t:'del',id:'b'}]);
  assert.deepEqual(r,{ok:true});
  const pend=JSON.parse(ls.get('lia_pend'));
  assert.equal(pend.length,2,'неотправленная правка осталась в очереди перед заменой');
  assert.equal(pend[1].rid,tx.id);assert.equal(pend[1].base,'sha1');assert.ok(guarded(pend[1]));
  assert.equal(ls.get('lia_cycle'),'{"len":28}');
  assert.equal(ls.get(TX_KEY),null);
  const u=await store.get();
  assert.equal(u.state.workouts.length,2,'точка отмены — дневник с неотправленными правками');
  assert.equal(u.prev.lia_cycle,'{"len":30}');assert.equal(u.prev.lia_well,null);
});

test('F2 · отказ записи до точки фиксации ничего не меняет',async()=>{
  for(const key of [TX_KEY,UNDO_KEY,'lia_pend']){
    const ls=mem({lia_pend:'[]',lia_cycle:'{"len":30}'});ls.fail(key);
    const {r}=await restored(ls);
    assert.deepEqual(r,{ok:false,reason:'space'},key);
    assert.equal(ls.get('lia_pend'),'[]',key);assert.equal(ls.get('lia_cycle'),'{"len":30}',key);
    assert.equal(ls.get(TX_KEY),null,key);
  }
});

test('F2 · отказ локального раздела после фиксации откатывает и очередь, и разделы',async()=>{
  const ls=mem({lia_pend:'[]',lia_cycle:'{"len":30}'});ls.fail('lia_well');
  const {r}=await restored(ls);
  assert.deepEqual(r,{ok:false,reason:'local'});
  assert.equal(ls.get('lia_pend'),'[]');assert.equal(ls.get('lia_cycle'),'{"len":30}');assert.equal(ls.get('lia_well'),null);
  assert.equal(ls.get(TX_KEY),null);
});

test('F2 · другая вкладка или несохранённая очередь — замена не начинается',async()=>{
  const ls=mem({lia_pend:'[{"t":"del","id":"a"}]'});
  const {r}=await restored(ls,[]);
  assert.deepEqual(r,{ok:false,reason:'tab'});
  assert.equal(ls.get('lia_pend'),'[{"t":"del","id":"a"}]');
  const busy=mem({lia_pend:'[]',[TX_KEY]:'{"id":"x"}'});
  assert.equal((await restored(busy)).r.reason,'busy');
});

test('F2 · вкладка закрылась посреди записи: перезапуск доводит замену до конца или откатывает её',async()=>{
  // после фиксации, до локальных разделов
  const a=mem({lia_pend:'[]',lia_cycle:'{"len":30}'});
  a.crashOn(k=>k==='lia_cycle');
  await assert.rejects(restored(a));
  assert.ok(a.get(TX_KEY));a.crashOn(null);
  assert.equal(recover(a),'forward');
  assert.equal(a.get('lia_cycle'),'{"len":28}');assert.equal(a.get(TX_KEY),null);
  // до фиксации
  const b=mem({lia_pend:'[]',lia_cycle:'{"len":30}'});
  b.crashOn(k=>k==='lia_pend');
  await assert.rejects(restored(b));
  b.crashOn(null);
  assert.equal(recover(b),'back');
  assert.equal(b.get('lia_cycle'),'{"len":30}');assert.equal(b.get('lia_pend'),'[]');assert.equal(b.get(TX_KEY),null);
  assert.equal(recover(mem()),null);
  const junk=mem({[TX_KEY]:'{oops'});assert.equal(recover(junk),null);assert.equal(junk.get(TX_KEY),null);
});

test('F2 · отмена возвращает прежний дневник и не теряет правки, сделанные после замены',async()=>{
  const ls=mem({lia_pend:'[]',lia_cycle:'{"len":30}'});
  const {tx,store}=await restored(ls);
  let cur=applyOps(state(),[tx.op]);
  const later=[{t:'up',w:w('n','2026-03-05',40)},{t:'del',id:'z'}];
  for(const op of later){cur=applyOps(cur,[op]);await noteAfter(store,op)}
  ls.set('lia_well','{"edited":1}');// раздел изменён после замены — его отмена не трогает
  const u=await store.get();
  const {tx:back,kept,lost}=planUndo({ls,undo:u,applyOps,base:'sha2'});
  assert.deepEqual(kept,['lia_well']);assert.equal(lost,0);
  const pend=JSON.parse(ls.get('lia_pend'));
  assert.deepEqual(await commitRestore(ls,back,pend,{}),{ok:true});
  const res=applyOps(cur,[back.op]);
  assert.deepEqual(res.workouts.map(x=>x.id).sort(),['a','b','n']);
  assert.deepEqual(res.body,state().body);assert.deepEqual(res.food,state().food);assert.deepEqual(res.profile,state().profile);
  assert.equal(ls.get('lia_cycle'),'{"len":30}');assert.equal(ls.get('lia_well'),'{"edited":1}');
  assert.equal(back.op.base,'sha2');
});

test('F2 · отмена неотправленной замены убирает её из очереди и не пишет новую замену целиком',async()=>{
  const ls=mem({lia_pend:JSON.stringify([{t:'del',id:'b'}]),lia_cycle:'{"len":30}'});
  const {tx,store}=await restored(ls,[{t:'del',id:'b'}]);
  const later={t:'bup',m:{id:'m2',date:'2026-03-02',kg:59}};
  ls.set('lia_pend',JSON.stringify([...JSON.parse(ls.get('lia_pend')),later]));await noteAfter(store,later);
  const pend=JSON.parse(ls.get('lia_pend'));
  const {tx:back,state:st}=planUndo({ls,undo:await store.get(),applyOps,base:'s9',pend});
  assert.equal(back.drop,tx.id);assert.equal(back.op,null);
  let snap=null;
  assert.deepEqual(await commitRestore(ls,back,pend,{beforeCommit:()=>(snap=st,true)}),{ok:true});
  assert.deepEqual(JSON.parse(ls.get('lia_pend')),[{t:'del',id:'b'},later],'остались только свои правки — они сольются с облаком');
  assert.deepEqual(queueAfter(back,pend),JSON.parse(ls.get('lia_pend')));
  assert.equal(ls.get('lia_cycle'),'{"len":30}');
  assert.deepEqual(snap.body.map(m=>m.id),['m1','m2']);
  // сбой записи снимка — очередь не меняется
  const ls2=mem({lia_pend:'[]'});const r2=await restored(ls2);const p2=JSON.parse(ls2.get('lia_pend'));
  const plan2=planUndo({ls:ls2,undo:await r2.store.get(),applyOps,pend:p2});
  assert.deepEqual(await commitRestore(ls2,plan2.tx,p2,{beforeCommit:()=>false}),{ok:false,reason:'space'});
  assert.equal(ls2.get('lia_pend'),JSON.stringify(p2));assert.equal(ls2.get(TX_KEY),null);
  // прерванная отмена доводится по журналу в нужную сторону
  const ls3=mem({lia_pend:'[]',lia_cycle:'{"len":30}'});const r3=await restored(ls3);const p3=JSON.parse(ls3.get('lia_pend'));
  const plan3=planUndo({ls:ls3,undo:await r3.store.get(),applyOps,pend:p3});
  ls3.crashOn(k=>k==='lia_cycle');
  await assert.rejects(commitRestore(ls3,plan3.tx,p3,{}));
  ls3.crashOn(null);
  assert.equal(recover(ls3),'forward');assert.equal(ls3.get('lia_cycle'),'{"len":30}');assert.equal(ls3.get('lia_pend'),'[]');
});

test('F2 · уточнение записей, пришедших из копии, после отмены честно считается потерянным',async()=>{
  const ls=mem({lia_pend:'[]'});
  const {store}=await restored(ls);
  await noteAfter(store,{t:'nd',ch:[{wid:'z',ii:0,ex:'Жим',fp:'x',from:null,to:2}]});
  await noteAfter(store,{t:'all',rid:'other',list:[]});// собственные транзакции в «после» не попадают
  const u=await store.get();
  assert.equal(u.after.length,1);
  assert.equal(planUndo({ls,undo:u,applyOps}).lost,1);
});

test('F2 · точка отмены: IndexedDB, если в localStorage не помещается; срок — сутки',async()=>{
  let idbVal=null;const idb=async v=>{if(v!==undefined)idbVal=v;return idbVal};
  const ls=mem();ls.fail(UNDO_KEY);
  const st=undoStore(ls,idb);
  await st.put({id:'r',at:Date.now(),state:state(),after:[]});
  assert.equal(ls.get(UNDO_KEY),null);assert.equal(idbVal.id,'r');
  assert.equal((await st.get()).id,'r');
  assert.equal(await st.get(Date.now()+UNDO_TTL+1),null,'через сутки точка отмены удаляется');
  assert.deepEqual(idbVal,{gone:true});
  const none=undoStore(mem(),null);const full=mem();full.fail(UNDO_KEY);
  await assert.rejects(undoStore(full,null).put({id:'r',at:1,state:{},after:[]}));
  assert.equal(await none.get(),null);
});

test('F2 · конфликт устройств: замена не отправляется поверх изменённого облака без решения',()=>{
  const op={t:'all',rid:'r1',base:'s1',list:[]};
  assert.equal(conflictOf([op],'s1'),null);
  assert.equal(conflictOf([op],'s2'),op);
  assert.equal(conflictOf([{...op,force:true}],'s2'),null,'явное решение снимает проверку');
  assert.equal(conflictOf([{t:'all',list:[]}],'s2'),null,'старые операции без версии не блокируются');
  assert.equal(conflictOf([op],undefined),null);
});

test('F2 · приложение: проверка и предпросмотр до записи, замена — транзакцией, синхронизация проверяет версию облака',()=>{
  const app=readFileSync(new URL('../../assets/js/app.js',import.meta.url),'utf8');
  const src=readFileSync(new URL('../../assets/js/diary-persistence.js',import.meta.url),'utf8');
  assert.match(app,/bindDiaryFileActions\(\{/);
  const fileActions=readFileSync(new URL('../../assets/js/v2/diary-file-actions.js',import.meta.url),'utf8');
  const h=fileActions.slice(fileActions.indexOf("$('#imp').onchange"));
  const read=h.indexOf('readBackup('),prev=h.indexOf('restorePreview('),open=h.indexOf('openFix(P'),commit=h.indexOf('persistence.restoreBackup(');
  assert.ok(read>0&&prev>read&&open>prev&&commit>open,'порядок: проверка → предпросмотр → подтверждение → транзакция');
  const entry=src.slice(src.indexOf('function restoreBackup('),src.indexOf('function setToken('));
  assert.match(entry,/return restoreLock\(async\(\)=>\{/);
  assert.match(entry,/await commitLocalRestore\(tx,\{saveUndo:u=>undoSt\.put\(u\)\}\)/);
  assert.doesNotMatch(entry,/ls\.set\('lia_(cycle|well|supps)'/,'локальные разделы пишет только транзакция');
  assert.match(src,/await stageReplacement\(tx,largeKey,largeDiary\);\s*const previous=tx.undo\?await undoSt.get\(\):null;\s*const result=await commitRestore\(ls,tx,pend,options\)/);
  assert.doesNotMatch(h,/ls\.set\('lia_(cycle|well|supps)'/,'локальные разделы пишет только транзакция');
  const s=src.slice(src.indexOf('async function sync(){'),src.indexOf('function change('));
  assert.match(s,/!conflictOf\(pend,rem\.sha\)/,'быстрый путь не перезаписывает облако при конфликте');
  assert.match(s,/conflictOf\(pend,sha\)\)\{[^}]*held=true/,'обычный путь останавливается до записи');
  assert.ok(src.indexOf('recover(ls)')<src.indexOf("pend=JSON.parse(ls.get('lia_pend')"),'журнал доводится до чтения очереди');
});

test('F2 · копия, которую делает само приложение (пустые и заполненные локальные разделы), проходит проверку',async()=>{
  const {normCycle}=await import('../../assets/js/cycle.js');
  const {normWell}=await import('../../assets/js/wellness.js');
  const diary=JSON.parse(readFileSync(new URL('../fixtures/diary.json',import.meta.url),'utf8'));
  // та же форма, что пишет кнопка «Резервная копия» в app.js
  const empty={v:2,...diary,local:{cycle:normCycle(null),well:normWell(null),supps:{list:[],log:{}},health:{ids:[],other:''}}};
  assert.doesNotThrow(()=>readBackup(empty));
  const full={...empty,local:{...empty.local,well:{v:1,days:{'2026-03-01':{mood:'3',sleep:'2'}}},supps:{list:[{id:'s1',name:'Тест'}],log:{}}}};
  assert.equal(Object.keys(readBackup(full).local).length,4);
});

test('дни приёма добавки: номера 1–7 проходят, другое отклоняется',()=>{
  const supps=days=>({...backup(),local:{supps:{list:[{id:'s1',name:'Тест',days}],log:{}}}});
  assert.doesNotThrow(()=>readBackup({...supps([1,3,7]),v:2}));
  for(const bad of [[0],[8],['1'],'1'])assert.throws(()=>readBackup({...supps(bad),v:2}));
});

test('восстановление сохраняет даты программы и отклоняет недопустимую дату до записи',()=>{
  const schedule=[{id:'p',w:1,d:0,date:'2026-12-18'}];
  assert.deepEqual(readBackup({...backup(),profile:{programDates:schedule}}).op.profile.programDates,schedule);
  assert.throws(()=>readBackup({...backup(),profile:{programDates:[{...schedule[0],date:'2026-13-01'}]}}));
});
