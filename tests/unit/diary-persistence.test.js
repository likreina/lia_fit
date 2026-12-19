import test from 'node:test';
import assert from 'node:assert/strict';
import {createDiaryPersistence} from '../../assets/js/diary-persistence.js';
import {writeSnapshot} from '../../assets/js/local-snapshot.js';

const key='lia_fit_v1';
const sample={workouts:[],body:[],muscles:{},machines:[],profile:{},food:[],water:{}};
const noop=()=>{};
function harness(overrides={}){
  const values=new Map(), writes=[], statuses=[];
  const ls={get:k=>values.get(k)??null,set:(k,v)=>{writes.push(k);values.set(k,v);return true},del:k=>values.delete(k)};
  writeSnapshot(ls,key,sample);
  ls.set('lia_tok','fake-key');
  let state;
  const service=createDiaryPersistence({
    ls,isDemo:false,repo:'synthetic',path:'data.json',largeDiary:async()=>undefined,releaseReplacement:async()=>{},
    getRemote:async()=>({data:structuredClone(sample),sha:'one'}),putRemote:async()=>{throw new Error('unexpected upload')},
    getState:()=>state,setInitialState:n=>{state=n},setState:n=>{state=n},
    setSt:(text,bad)=>statuses.push({text,bad}),showRestoreActions:noop,flash:noop,tr:s=>s,t:s=>s,locale:()=>'ru',
    render:noop,renderWellness:noop,openActions:noop,vaultSync:noop,maybeOnboard:noop,exportPending:noop,touchLocal:noop,online:()=>true,
    ...overrides,
  });
  return {service,ls,writes,statuses,state:()=>state};
}

test('durable queue precedes render, conflicting fast PUT merges remote fields, and cache precedes acknowledgement',async()=>{
  const remote=structuredClone(sample);
  let sha='one',puts=0,snapshotOnPut;
  const record=harness({
    getRemote:async()=>({data:structuredClone(remote),sha}),
    putRemote:async(_tok,next,expected)=>{
      puts++;
      if(expected!==sha)throw Object.assign(new Error('conflict'),{status:409});
      snapshotOnPut=structuredClone(next);sha='three';return sha;
    },
  });
  const {service,ls,writes}=record;
  await service.sync();
  remote.profile={remoteField:true};sha='two';
  assert.equal(service.change({t:'prof',p:{localField:true}}),true);
  assert.equal(JSON.parse(ls.get('lia_pend')).length,1);
  assert.deepEqual(record.state().profile,{localField:true});
  writes.length=0;
  await service.sync();
  assert.equal(puts,2);
  assert.deepEqual(snapshotOnPut.profile,{remoteField:true,localField:true});
  assert.equal(ls.get('lia_pend'),'[]');
  assert.deepEqual(JSON.parse(ls.get(key+'_nut')).profile,snapshotOnPut.profile);
  assert.ok(writes.indexOf(key+'_nut')>=0 && writes.indexOf(key+'_nut')<writes.indexOf('lia_pend'));
});

test('changed queue fails closed for sync and local edits without writing remote or replacing the other queue',async()=>{
  let remoteCalls=0;
  const {service,ls,statuses}=harness({getRemote:async()=>{remoteCalls++;throw new Error('unexpected request')}});
  const otherQueue=JSON.stringify([{t:'prof',p:{otherTab:true}}]);
  ls.set('lia_pend',otherQueue);
  assert.equal(service.change({t:'prof',p:{unsaved:true}}),false);
  await service.sync();
  assert.equal(remoteCalls,0);
  assert.equal(ls.get('lia_pend'),otherQueue);
  assert.equal(service.localFailed,true);
  assert.equal(statuses.at(-1).bad,true);
});

test('restore confirmation rejects a stale preview without touching the staged cache or queue',async()=>{
  let staged=0;
  const {service,writes,state}=harness({largeDiary:async()=>{staged++;return undefined}});
  const snapshot=structuredClone(state());
  writes.length=0;
  const ok=await service.restoreBackup({state:snapshot,parsed:{},previewBase:'no-longer-current'});
  assert.equal(ok,false);
  assert.equal(staged,0);
  assert.deepEqual(writes,[]);
});
