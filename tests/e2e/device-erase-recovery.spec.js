import {readFile} from 'node:fs/promises';
import {test, expect} from '@playwright/test';

const synthetic = 'https://q16-recovery.test';
const modules = ['device-census', 'device-erase-browser-store', 'device-erase-driver', 'device-erase-fence',
  'device-erase-journal', 'device-erase-journal-store', 'device-erase-pause', 'device-erase-plan', 'device-store-inventory'];

async function mount(page) {
  const outbound = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== synthetic) {
      outbound.push(url.origin);
      return route.abort();
    }
    if (url.pathname === '/') return route.fulfill({contentType:'text/html', body:'<!doctype html><html lang="ru"><title>Q16 isolated recovery</title>'});
    const name = modules.find(module => url.pathname === '/' + module + '.js');
    if (!name) return route.abort();
    const contents = await readFile(new URL('../../assets/js/' + name + '.js', import.meta.url), 'utf8');
    return route.fulfill({contentType:'text/javascript', body:contents});
  });
  await page.goto(synthetic);
  return outbound;
}

// Real localStorage/IDB, real Web Lock, real reload. The runtime state and the
// worker census assertion are deliberately injected, not proof of an app fence.
async function harness(page, {seed = false, generation = 'first', interrupt = null, legacy = false} = {}) {
  await page.evaluate(async ({seed,generation,interrupt,legacy}) => {
    const {createDeviceEraseDriver} = await import('/device-erase-driver.js');
    const {createDeviceEraseBrowserStore} = await import('/device-erase-browser-store.js');
    const {openDeviceEraseJournalStore} = await import('/device-erase-journal-store.js');
    const {withDeviceEraseFence} = await import('/device-erase-fence.js');
    const {readDevicePause,writeDevicePause} = await import('/device-erase-pause.js');
    const scope = Object.freeze({channel:'stable', profile:'p-chosen'});
    const selected = Object.freeze({scopeToken:'p-chosen', operation:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'});
    const journalKey = 'strebivo:device-erase-journal:v1:stable:' + selected.scopeToken;
    const diary = 'lia_fit-data/data-p-chosen.json';
    const sibling = 'lia_fit-data/data-p-sibling.json';
    const draft = 'live:p-chosen';
    const siblingLocal = 'p-sibling:lia_pend';
    const siblingRaw = '[ {"privateFixture":"untouched"} ]';
    const siblingValue = {bytes: [0, 255, 13], marker:'identical'};
    const queueKey = 'p-chosen:lia_pend';
    const witness = [];
    let held = false, accepted = null;
    const eligible = typeof indexedDB.databases === 'function' && typeof navigator.locks?.request === 'function';
    const pause = () => readDevicePause(localStorage, scope.profile);
    const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
    const owned = (id,lease) => held && !legacy && accepted===lease
      && id.scopeToken===selected.scopeToken && id.operation===selected.operation;
    const paused = () => pause().state==='paused' && pause().operation===selected.operation;
    const journal = openDeviceEraseJournalStore({storage:localStorage,profile:scope.profile,hasLease:(lease,id)=>owned(id,lease)});
    const readJournal=()=>journal.readJournal(selected);

    const existing = (dbName,version,schema) => new Promise((resolve,reject)=>{
      const request=indexedDB.open(dbName,version);
      request.onupgradeneeded=()=>Object.entries(schema).forEach(([store,options])=>request.result.createObjectStore(store,options));
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    async function putMany(dbName,version,storeName,schema,entries) {
      const db = await existing(dbName,version,schema);
      try {
        await new Promise((resolve,reject)=>{
          const t=db.transaction(storeName,'readwrite'),store=t.objectStore(storeName);
          t.oncomplete=resolve;t.onabort=()=>reject(t.error);
          for (const entry of entries)store.put(...entry);
        });
      } finally { db.close(); }
    }
    async function read(dbName,version,storeName,key) {
      const db = await existing(dbName,version,{});
      try {
        return await new Promise((resolve,reject)=>{
          const request=db.transaction(storeName).objectStore(storeName).get(key);
          request.onsuccess=()=>resolve(request.result??null);request.onerror=()=>reject(request.error);
        });
      } finally { db.close(); }
    }
    if (seed && eligible) {
      localStorage.setItem(siblingLocal,siblingRaw);
      localStorage.setItem(queueKey,'[{"synthetic":true}]');
      localStorage.setItem('p-chosen:lia_name','chosen');
      await putMany('strebivo-diary',1,'snapshots',{snapshots:{}},[[{records:[]},diary],[siblingValue,sibling]]);
      await putMany('lia',1,'kv',{kv:{}},[[{draft:42},draft],[siblingValue,'live:p-sibling']]);
      await putMany('lia_photos_p-chosen',2,'photos',{photos:{keyPath:'id'},videos:{keyPath:'id'}},[[{id:'same',blob:[7]}]]);
      await putMany('lia_photos_p-sibling',2,'photos',{photos:{keyPath:'id'},videos:{keyPath:'id'}},[[{id:'same',...siblingValue}]]);
    }
    const protectedIntact = async () => localStorage.getItem(siblingLocal)===siblingRaw
      && same(await read('strebivo-diary',1,'snapshots',sibling),siblingValue)
      && same(await read('lia',1,'kv','live:p-sibling'),siblingValue)
      && same(await read('lia_photos_p-sibling',2,'photos','same'),{id:'same',...siblingValue});
    const store = createDeviceEraseBrowserStore({
      scope, storage:localStorage,indexedDB,
      verifyPermit: ({scope:candidate,component,permit}) => same(candidate,scope) && permit.component===component
        && owned(permit.id,permit.lease) && paused()
        && readJournal().record?.journal.phase==='component-in-progress',
    });
    const driver = createDeviceEraseDriver({
      ...journal,
      async prove(id,lease) {
        if(!owned(id,lease)||!await lease.verify())return null;
        const isPaused=paused();
        return {...id,fence:generation,exclusive:true,legacyWritersExcluded:true,noOtherWriter:true,
          pauseReadBack:isPaused,pausePersistsOnRestart:isPaused,cloudWritesBlocked:isPaused,sourceRevision:'fixture',
          queueCount:localStorage.getItem(queueKey)===null?0:1,noActiveWork:true};
      },
      ensurePause(id,lease) {
        return owned(id,lease)&&writeDevicePause(localStorage,scope.profile,id.operation);
      },
      protectedIntact,
      async eraseComponent(id,lease,component) {
        const result=await store.eraseComponent({component,permit:Object.freeze({id,lease,component})});
        witness.push([component,result.ok]);
        if(interrupt===component&&result.ok)throw new Error('synthetic interruption before journal advance');
        return result.ok;
      },
      async componentTargetsAbsent(id,lease,component) {
        const state=await store.inspect();
        return owned(id,lease)&&state.ok&&state.remaining[component]===0;
      },
      async allTargetsAbsent(id,lease) {
        const state=await store.inspect();
        return owned(id,lease)&&state.ok&&Object.values(state.remaining).every(count=>count===0);
      },
    });
    const run=kind=>withDeviceEraseFence({
      scope:selected.scopeToken,currentScope:()=>selected.scopeToken,census:async()=>!legacy,
      quiesce:async()=>{
        held=true;
        return {verify:async()=>held,release:async()=>{held=false;accepted=null;}};
      },
      run:lease=>{
        accepted=lease;
        return kind==='begin'?driver.begin({...selected,sourceRevision:'fixture',queuedCount:1,locale:'ru',
          offer:{localBackup:true,mediaSeparateNotice:true,pendingExportMentioned:true},
          backup:{choice:'skip',explicitSkip:true},pending:{queueCount:1,sourceRevision:'fixture',explicitLoss:true},typed:'УДАЛИТЬ',
        },lease):driver.advance(selected,lease);
      },
    });
    window.fixture=Object.freeze({eligible,run,readJournal,pause,witness,protectedIntact,
      inspect:store.inspect,corruptJournal:()=>localStorage.setItem(journalKey,'{corrupt-synthetic-journal')});
  }, {seed,generation,interrupt,legacy});
}

test('real selected storage resumes after a physical middle-step erase and real page restart', async ({page}) => {
  const outbound = await mount(page);
  await harness(page,{seed:true,interrupt:'media'});
  const stopped = await page.evaluate(async()=>{
    const f=window.fixture;
    if(!f.eligible)return {unavailable:await f.run('begin')};
    const begun=await f.run('begin');
    let outcome;
    for(let i=0;i<20;i++){
      outcome=await f.run('advance');
      if(outcome?.state!=='progress')break;
    }
    return {begun,outcome,journal:f.readJournal().record?.journal,pause:f.pause(),inspect:await f.inspect(),
      witness:f.witness,siblings:await f.protectedIntact()};
  });
  if (Object.hasOwn(stopped,'unavailable')) {
    expect([false,{state:'blocked'}]).toContainEqual(stopped.unavailable);
    expect(outbound).toEqual([]);
    return;
  }
  expect(stopped.begun).toEqual({state:'progress'});
  expect(stopped.outcome).toEqual({state:'blocked'});
  expect(stopped.journal).toMatchObject({phase:'component-in-progress',step:2,fence:'first'});
  expect(stopped.pause.state).toBe('paused');
  expect(stopped.inspect.remaining).toMatchObject({snapshots:0,'live-drafts':0,media:0,'profile-state':1,'queue-and-recovery':1});
  expect(stopped.witness).toEqual([['snapshots',true],['live-drafts',true],['media',true]]);
  expect(stopped.siblings).toBe(true);

  await page.reload();
  await harness(page,{generation:'restart',legacy:true});
  const rejected=await page.evaluate(async()=>{
    const f=window.fixture;
    return {outcome:await f.run('advance'),journal:f.readJournal().record?.journal,inspect:await f.inspect(),witness:f.witness};
  });
  expect(rejected).toEqual({outcome:false,journal:stopped.journal,inspect:stopped.inspect,witness:[]});

  await page.reload();
  await harness(page,{generation:'restart'});
  const completed=await page.evaluate(async()=>{
    const f=window.fixture;
    const first=await f.run('advance');
    const recovery=f.readJournal().record?.journal;
    let outcome;
    for(let i=0;i<20;i++){
      outcome=await f.run('advance');
      if(outcome?.state!=='progress')break;
    }
    return {first,recovery,outcome,pause:f.pause(),inspect:await f.inspect(),witness:f.witness,siblings:await f.protectedIntact()};
  });
  expect(completed.first).toEqual({state:'progress'});
  expect(completed.recovery).toMatchObject({phase:'recovery-required',step:2,retiredFence:'first'});
  expect(completed.outcome).toEqual({state:'complete-paused'});
  expect(completed.pause).toEqual(stopped.pause);
  expect(completed.inspect).toEqual({ok:true,remaining:{snapshots:0,'live-drafts':0,media:0,'profile-state':0,'queue-and-recovery':0}});
  expect(completed.witness).toEqual([['media',true],['profile-state',true],['queue-and-recovery',true]]);
  expect(completed.siblings).toBe(true);
  expect(outbound).toEqual([]);
});

test('corrupt durable journal after pause refuses every physical mutation', async ({page}) => {
  const outbound=await mount(page);
  await harness(page,{seed:true});
  const result=await page.evaluate(async()=>{
    const f=window.fixture;
    if(!f.eligible)return {unavailable:await f.run('begin')};
    await f.run('begin');
    for(let i=0;i<3;i++)await f.run('advance');
    const phase=f.readJournal().record?.journal.phase;
    const before=await f.inspect();
    f.corruptJournal();
    return {phase,before,after:await f.inspect(),outcome:await f.run('advance'),pause:f.pause(),witness:f.witness,siblings:await f.protectedIntact()};
  });
  if (Object.hasOwn(result,'unavailable')) {
    expect([false,{state:'blocked'}]).toContainEqual(result.unavailable);
    expect(outbound).toEqual([]);
    return;
  }
  expect(result.phase).toBe('component-in-progress');
  expect(result.outcome).toEqual({state:'blocked'});
  expect(result.pause.state).toBe('paused');
  expect(result.after).toEqual(result.before);
  expect(result.witness).toEqual([]);
  expect(result.siblings).toBe(true);
  expect(outbound).toEqual([]);
});
