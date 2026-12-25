import test from 'node:test';
import assert from 'node:assert/strict';
import {holdDiaryWriters} from '../../assets/js/diary-writer-gate.js';
import {DEVICE_WRITER_LOCK} from '../../assets/js/device-writer-barrier.js';

const op='12345678-0000-0000-0000-000000000001';
const mapStore=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
// Упрощённые Web Locks: общий замок совместим с общим, эксклюзивный с ifAvailable не ждёт.
function fakeLocks(){
  const held=new Map();
  return {held,
    request(name,{mode='exclusive',ifAvailable=false}={},callback){
      const others=held.get(name)||[];
      if(ifAvailable&&(mode==='exclusive'?others.length:others.some(m=>m==='exclusive')))return Promise.resolve(callback(null));
      others.push(mode);held.set(name,others);
      return Promise.resolve(callback({name,mode})).finally(()=>{others.splice(others.indexOf(mode),1)});
    }};
}

test('Q16 startup holds the shared writer lock until released, so an exclusive erase cannot start',async()=>{
  const locks=fakeLocks();
  const gate=await holdDiaryWriters({locks,storage:()=>mapStore(new Map()),profile:'main'});
  assert.equal(gate.state,'held');
  assert.deepEqual(locks.held.get(DEVICE_WRITER_LOCK),['shared']);
  const second=await holdDiaryWriters({locks,storage:()=>mapStore(new Map()),profile:'p-abc1'});
  assert.equal(second.state,'held','a second tab shares the lock');
  let exclusive=await locks.request(DEVICE_WRITER_LOCK,{mode:'exclusive',ifAvailable:true},lock=>lock);
  assert.equal(exclusive,null);
  gate.release();second.release();
  await new Promise(r=>setTimeout(r,0));
  exclusive=await locks.request(DEVICE_WRITER_LOCK,{mode:'exclusive',ifAvailable:true},lock=>lock);
  assert.equal(exclusive?.mode,'exclusive');
});

test('Q16 startup keeps a paused or unreadable profile closed and releases the lock',async()=>{
  const locks=fakeLocks();
  const key='strebivo:device-pause:v1:stable:main';
  const paused=mapStore(new Map([[key,JSON.stringify({version:1,profile:'main',operation:op})]]));
  assert.deepEqual(await holdDiaryWriters({locks,storage:()=>paused,profile:'main'}),{state:'paused'});
  assert.deepEqual(await holdDiaryWriters({locks,storage:()=>mapStore(new Map([[key,'bad']])),profile:'main'}),{state:'blocked'});
  assert.deepEqual(locks.held.get(DEVICE_WRITER_LOCK),[]);
  // пауза одного профиля не закрывает другой
  assert.equal((await holdDiaryWriters({locks,storage:()=>paused,profile:'test'})).state,'held');
});

test('Q16 startup never blocks the diary where erase is impossible',async()=>{
  assert.deepEqual(await holdDiaryWriters({locks:undefined,profile:'main'}),{state:'unsupported'});
  assert.deepEqual(await holdDiaryWriters({locks:{request:()=>Promise.reject(new Error('denied'))},profile:'main'}),{state:'unsupported'});
  assert.deepEqual(await holdDiaryWriters({locks:{request(){throw new Error('denied')}},profile:'main'}),{state:'unsupported'});
  assert.deepEqual(await holdDiaryWriters({locks:fakeLocks(),profile:'demo'}),{state:'demo'});
  const gate=await holdDiaryWriters({locks:fakeLocks(),storage:()=>{throw new Error('SecurityError')},profile:'main'});
  assert.equal(gate.state,'no-storage');
  const broken=await holdDiaryWriters({locks:fakeLocks(),storage:()=>({getItem(){throw new Error('denied')}}),profile:'main'});
  assert.equal(broken.state,'no-storage');
});
