import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {writeSnapshot,dropSnapshot,replayQueue,saveQueueOrMove,SNAPSHOT_PARTS} from '../../assets/js/local-snapshot.js';
import {applyOps} from '../../assets/js/core.js';

// Хранилище с квотой: как localStorage, но setItem может отказать.
function fakeLs(limit=Infinity){
  const m=new Map(), size=()=>[...m].reduce((n,[k,v])=>n+k.length+v.length,0);
  return {
    m,
    get:k=>m.has(k)?m.get(k):null,
    set:(k,v)=>{const was=m.get(k);m.set(k,v);if(size()>limit){if(was==null)m.delete(k);else m.set(k,was);return false}return true},
    del:k=>{m.delete(k)},
  };
}
const KEY='lia_fit_v1';
const w=(id,date,extra={})=>({id,date,items:[{ex:'Жим',sets:[{w:20,r:10}]}],...extra});
const base=()=>({workouts:[w('a','2026-01-01'),w('b','2026-01-02')],body:[{id:'m1',date:'2026-01-01',kg:60}],
  muscles:{},machines:[],profile:{name:'Тест'},food:[],water:{}});
const read=ls=>({workouts:JSON.parse(ls.get(KEY)),body:JSON.parse(ls.get(KEY+'_body')),muscles:JSON.parse(ls.get(KEY+'_mus')),
  machines:JSON.parse(ls.get(KEY+'_mc')),...JSON.parse(ls.get(KEY+'_nut'))});

// Очередь со всеми видами операций, которые пишет приложение.
const queue=[
  {t:'up',w:w('a','2026-01-01',{note:'правка'})},{t:'up',w:w('c','2026-01-03')},{t:'del',id:'b'},
  {t:'ups',list:[w('d','2026-01-04')],del:['c']},{t:'bup',m:{id:'m2',date:'2026-01-02',kg:59.5}},
  {t:'bups',list:[{id:'m3',date:'2026-01-03',kg:59}]},{t:'bdel',id:'m1'},{t:'mc',m:{id:'k1',name:'Тренажёр'}},
  {t:'prof',p:{goal:'сила'}},{t:'fup',e:{id:'f1',date:'2026-01-02',kcal:300}},{t:'fdel',id:'f0'},
  {t:'wat',date:'2026-01-02',ml:1500},{t:'stp',date:'2026-01-02',n:8000},{t:'aup',a:{id:'r1',date:'2026-01-02',t:'run'}},
  {t:'aups',list:[{id:'r2',date:'2026-01-03',t:'yoga'}]},{t:'adel',id:'r1'},{t:'mus',ex:'Жим',map:{chest:1}},
  {t:'up',w:w('a','2026-01-01',{note:'вторая правка'})},
];

test('F5 · повтор очереди поверх уже обновлённого снимка ничего не меняет (все виды операций)',()=>{
  const once=applyOps(base(),queue);
  assert.deepEqual(replayQueue(once,queue,applyOps),once);
  for(let i=0;i<=queue.length;i++){
    // снимок отстал на любом шаге: повтор всей очереди даёт то же состояние
    const partial=applyOps(base(),queue.slice(0,i));
    assert.deepEqual(replayQueue(partial,queue,applyOps),once,'шаг '+i);
  }
});

test('F5 · снимок пишется целиком; при нехватке места возвращается false и старые части не теряются',()=>{
  const ls=fakeLs();
  assert.equal(writeSnapshot(ls,KEY,base()),true);
  assert.deepEqual(read(ls),base());
  const quota=fakeLs([...ls.m].reduce((n,[k,v])=>n+k.length+v.length,0)+50);
  writeSnapshot(quota,KEY,base());
  const big={...base(),workouts:[...base().workouts,w('x','2026-02-01',{note:'x'.repeat(5000)})]};
  assert.equal(writeSnapshot(quota,KEY,big),false);
  for(const s of SNAPSHOT_PARTS)assert.notEqual(quota.get(KEY+s),null,'часть '+s+' на месте');
  assert.deepEqual(read(quota).workouts,base().workouts);
});

test('F5 · перезапуск без сети после переполнения: правки из очереди видны, ничего не потеряно',()=>{
  const ls=fakeLs();writeSnapshot(ls,KEY,base());
  const full=fakeLs([...ls.m].reduce((n,[k,v])=>n+k.length+v.length,0)+200);writeSnapshot(full,KEY,base());
  // правки сделаны, очередь сохранена, а снимок обновить не удалось
  const pend=[{t:'up',w:w('a','2026-01-01',{note:'y'.repeat(4000)})},{t:'up',w:w('n','2026-01-05')}];
  assert.equal(writeSnapshot(full,KEY,applyOps(base(),pend)),false);
  const restored=replayQueue(read(full),pend,applyOps);
  assert.deepEqual(restored.workouts,applyOps(base(),pend).workouts);
});

test('F5 · после переноса в IndexedDB старый снимок удаляется',()=>{
  const ls=fakeLs();writeSnapshot(ls,KEY,base());ls.set('lia_pend','[]');
  dropSnapshot(ls,KEY);
  for(const s of SNAPSHOT_PARTS)assert.equal(ls.get(KEY+s),null);
  assert.equal(ls.get('lia_pend'),'[]');
});

test('F5 · приложение очищает очередь только после записи подтверждённого состояния',()=>{
  const src=readFileSync(new URL('../../assets/js/diary-persistence.js',import.meta.url),'utf8');
  // оба пути синхронизации: быстрый и с загрузкой файла
  const acks=[...src.matchAll(/ack\(n0\)/g)];
  assert.equal(acks.length,2);
  for(const m of acks){
    const before=src.slice(Math.max(0,m.index-120),m.index);
    assert.match(before,/await keepConfirmed\(next\);$/,'перед ack нет keepConfirmed');
  }
  assert.doesNotMatch(src,/ack\(n0\);cache\(\)/);
  assert.match(src,/keepConfirmed=async base=>\{if\(!cache\(\)\)await persistBase\(base,undefined,true\)\}/);
  assert.match(src,/if\(!large&&!force&&bytes<1024\*1024\)return;/);
  assert.match(src,/if\(!large&&!needsPayload&&pend\.length\)\{\s*try\{const r=replayQueue\(/);
});

test('F5 · очередь не помещается в localStorage: база переезжает в IndexedDB, очередь записывается',async()=>{
  const ls=fakeLs();writeSnapshot(ls,KEY,base());
  const used=[...ls.m].reduce((n,[k,v])=>n+k.length+v.length,0);
  const q=[...queue],need='lia_pend'.length+JSON.stringify(q).length;
  // место есть под снимок или под очередь, но не под оба сразу
  const full=fakeLs(need+Math.floor(used/2));for(const [k,v] of ls.m)assert.ok(full.set(k,v));
  let moved=null;
  const ok=await saveQueueOrMove(full,()=>q,async()=>{moved=read(full);dropSnapshot(full,KEY)});
  assert.equal(ok,true);
  assert.deepEqual(JSON.parse(full.get('lia_pend')),q,'очередь целиком на устройстве');
  assert.deepEqual(moved,base(),'в IndexedDB ушло состояние, которое было на устройстве');
  // перезапуск: база из IndexedDB + очередь — все правки видны
  assert.deepEqual(applyOps(moved,JSON.parse(full.get('lia_pend'))),applyOps(base(),queue));
});

test('F5 · IndexedDB тоже отказал: очередь не считается сохранённой, правки остаются в памяти для отправки',async()=>{
  const full=fakeLs(10);
  assert.equal(await saveQueueOrMove(full,()=>queue,async()=>{throw new Error('idb')}),false);
  assert.equal(full.get('lia_pend'),null);
  // повтор берёт очередь на момент повтора, а не на момент первой попытки
  const ls=fakeLs(5000),q=[];let n=0;
  const ok=await saveQueueOrMove({set:(k,v)=>n++===0?false:ls.set(k,v)},()=>q,async()=>{q.push({t:'del',id:'x'})});
  assert.equal(ok,true);assert.deepEqual(JSON.parse(ls.get('lia_pend')),[{t:'del',id:'x'}]);
});

test('F5 · приложение освобождает место, если очереди не хватило места, и не применяет правку формы до записи',()=>{
  const src=readFileSync(new URL('../../assets/js/diary-persistence.js',import.meta.url),'utf8');
  const app=readFileSync(new URL('../../assets/js/app.js',import.meta.url),'utf8');
  const wiring=app.slice(app.indexOf('const persistence=createDiaryPersistence('),app.indexOf('function change(op)'));
  assert.match(wiring,/getState:\(\)=>\(\{workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA\}\)/);
  assert.match(src,/const moveBase=\(\)=>persistBase\(getState\(\),undefined,true\);/);
  assert.match(src,/if\(queueBlocked\|\|restoring\|\|prior!==encodeQueue\(pend\)\|\|!ls\.set\('lia_pend',raw\)\)\{/);
  // отказ формы переносит базу только при нехватке места (пробная запись того же размера не проходит), иначе ничего не меняет (UX-07)
  assert.match(src,/const noRoom=n=>\{const k='lia_room_probe',ok=ls\.set\(k,'x'\.repeat\(n\)\);ls\.del\(k\);return !ok\};/);
  assert.match(src,/if\(!queueBlocked&&!restoring&&!large&&!isDemo&&prior===encodeQueue\(pend\)&&noRoom\(raw\.length\)\)moveBase\(\)\.catch/);
  const gate=src.slice(src.indexOf('function changeBatch('),src.indexOf('function adopt('));
  assert.ok(gate.indexOf('return false;')>gate.indexOf("ls.set('lia_pend',raw)")&&gate.indexOf('return false;')<gate.indexOf('applyOps('));
  // отметка «база в IndexedDB» не помещается — место освобождает снимок, при неудаче снимок возвращается
  assert.match(src,/if\(!ls\.set\('lia_large',largeKey\)\)\{\s*const snap=SNAPSHOT_PARTS\.map\(x=>\[x,ls\.get\(KEY\+x\)\]\);\s*dropSnapshot\(ls,KEY\);\s*if\(!ls\.set\('lia_large',largeKey\)\)\{for\(const \[x,v\] of snap\)if\(v!=null\)ls\.set\(KEY\+x,v\);throw new Error\('cache'\)\}/);
});
