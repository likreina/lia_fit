import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDeviceEraseDriver} from '../../assets/js/device-erase-driver.js';
import {Q16_COMPONENT_ORDER} from '../../assets/js/device-erase-journal.js';

const local={scopeToken:'selected',operation:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'};
const other={scopeToken:'other',operation:'11111111-2222-3333-4444-555555555555'};
const request={...local,sourceRevision:'fixture-revision',queuedCount:2,
  offer:{localBackup:true,mediaSeparateNotice:true,pendingExportMentioned:true},
  backup:{choice:'skip',explicitSkip:true},
  pending:{queueCount:2,sourceRevision:'fixture-revision',explicitLoss:true},typed:'УДАЛИТЬ'};

function fixture(){
  const journals=new Map(),paused=new Map(),calls=[],data=new Map([
    [local.scopeToken,new Set(Q16_COMPONENT_ORDER)],[other.scopeToken,new Set(Q16_COMPONENT_ORDER)]
  ]);
  const sharedSentinel='unchanged';
  const f={active:'first-fence',source:request.sourceRevision,queueCount:request.queuedCount,
    protected:true,noActiveWork:true,noOtherWriter:true,journals,paused,calls,data};
  const owns=(id,lease)=>id.scopeToken===local.scopeToken&&id.operation===local.operation&&lease===f.active&&f.noOtherWriter;
  const requireLease=(id,lease)=>{if(!owns(id,lease))throw new Error('stale lease');};
  f.adapter={
    async readJournal(id){const record=journals.get(id.scopeToken);return record?{state:'found',record:structuredClone(record)}:{state:'absent'};},
    async prove(id,lease){
      const isPaused=paused.get(id.scopeToken)===id.operation;
      if(!owns(id,lease))return null;
      return {...id,fence:lease,exclusive:true,legacyWritersExcluded:true,noOtherWriter:true,
        pauseReadBack:isPaused,pausePersistsOnRestart:isPaused,cloudWritesBlocked:isPaused,
        sourceRevision:f.source,queueCount:f.queueCount,noActiveWork:f.noActiveWork};
    },
    async compareAndSwap(id,lease,previous,next){
      requireLease(id,lease);
      assert.deepEqual(journals.get(id.scopeToken)??null,previous);
      calls.push(['save',id.scopeToken,next.journal.phase]);
      journals.set(id.scopeToken,structuredClone(next));return true;
    },
    async ensurePause(id,lease){
      requireLease(id,lease);
      calls.push(['pause',id.scopeToken]);
      paused.set(id.scopeToken,id.operation);return true;
    },
    async protectedIntact(id,lease){
      requireLease(id,lease);
      return f.protected&&sharedSentinel==='unchanged'&&data.get(other.scopeToken).size===Q16_COMPONENT_ORDER.length;
    },
    async eraseComponent(id,lease,component){
      requireLease(id,lease);
      assert.equal(journals.get(id.scopeToken).journal.phase,'component-in-progress');
      assert.equal(paused.get(id.scopeToken),id.operation);
      calls.push(['erase',id.scopeToken,component]);data.get(id.scopeToken).delete(component);
      return true;
    },
    async componentTargetsAbsent(id,lease,component){requireLease(id,lease);return !data.get(id.scopeToken).has(component);},
    async allTargetsAbsent(id,lease){requireLease(id,lease);return data.get(id.scopeToken).size===0;}
  };
  return f;
}
const progress={state:'progress'},blocked={state:'blocked'},done={state:'complete-paused'};
const drive=f=>createDeviceEraseDriver(f.adapter);
async function through(f,d,phase){
  for(let i=0;i<18;i++){
    if(f.journals.get(local.scopeToken)?.journal.phase===phase)return;
    assert.deepEqual(await d.advance(local,f.active),progress);
  }
  assert.fail('phase not reached');
}

test('no persistent destructive intent before exact typed confirmation and accepted backup/queue',async()=>{
  const f=fixture(),d=drive(f);
  for(const change of [{typed:'удалить'},{offer:{...request.offer,mediaSeparateNotice:false}},
    {backup:{choice:'saved',exportSucceeded:false}},{pending:{...request.pending,explicitLoss:false}}]){
    assert.deepEqual(await d.begin({...request,...change},f.active),blocked);
  }
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.deepEqual(f.calls,[]);
  assert.deepEqual(await d.begin(request,f.active),progress);
  assert.equal(JSON.stringify(f.journals.get(local.scopeToken)).includes(request.typed),false);
  assert.equal(f.calls.length,1);
  assert.deepEqual(await d.begin(request,f.active),blocked);
});

test('cannot use another operation, diary, or stale source; only scoped components are cleared and pause remains',async()=>{
  const f=fixture(),d=drive(f);
  f.source='changed';
  assert.deepEqual(await d.begin(request,f.active),blocked);
  f.source=request.sourceRevision;
  assert.deepEqual(await d.begin(request,f.active),progress);
  assert.deepEqual(await d.advance(other,f.active),blocked);
  assert.deepEqual(await d.advance({...local,operation:other.operation},f.active),blocked);
  f.noOtherWriter=false;
  assert.deepEqual(await d.advance(local,f.active),blocked);
  f.noOtherWriter=true;
  await through(f,d,'verify-complete');
  assert.deepEqual(await d.advance(local,f.active),done);
  const actions=f.calls.filter(x=>x[0]==='erase');
  assert.deepEqual(actions,Q16_COMPONENT_ORDER.map(c=>['erase',local.scopeToken,c]));
  assert.equal(f.data.get(other.scopeToken).size,Q16_COMPONENT_ORDER.length);
  assert.equal(f.paused.get(local.scopeToken),local.operation);
  assert.deepEqual(await d.advance(local,f.active),done);
  assert.deepEqual(f.calls.filter(x=>x[0]==='erase'),actions);
});

test('restart after actual mutation, before verification, repeats the same component idempotently',async()=>{
  const f=fixture();let d=drive(f);
  assert.deepEqual(await d.begin(request,f.active),progress);
  await through(f,d,'component-in-progress');
  const erase=f.adapter.eraseComponent;
  f.adapter.eraseComponent=async(...args)=>{await erase(...args);throw new Error('secret must not escape');};
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.data.get(local.scopeToken).has('snapshots'),false);
  assert.equal(f.journals.get(local.scopeToken).journal.step,0);
  f.adapter.eraseComponent=erase;
  f.active='renewed-fence';
  d=drive(f);
  assert.deepEqual(await d.advance(local,f.active),progress);
  assert.equal(f.journals.get(local.scopeToken).journal.phase,'recovery-required');
  await through(f,d,'verify-complete');
  assert.deepEqual(await d.advance(local,f.active),done);
  assert.deepEqual(f.calls.filter(x=>x[0]==='erase').map(x=>x[2]),['snapshots',...Q16_COMPONENT_ORDER]);
});

test('restart after writing pause but before journal CAS renews only with unchanged queued facts',async()=>{
  const f=fixture();let d=drive(f);
  assert.deepEqual(await d.begin(request,f.active),progress);
  await through(f,d,'pause-required');
  const ensure=f.adapter.ensurePause;
  f.adapter.ensurePause=async(...args)=>{await ensure(...args);throw new Error('interrupted');};
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.ok(f.paused.has(local.scopeToken));
  f.adapter.ensurePause=ensure;f.active='new-fence';d=drive(f);
  f.queueCount++;
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.data.get(local.scopeToken).size,Q16_COMPONENT_ORDER.length);
  f.queueCount--;
  await through(f,d,'component-ready');
  assert.equal(f.calls.filter(x=>x[0]==='pause').length,1);
});

test('failed CAS readback and lost proof do not start a component',async()=>{
  const f=fixture(),d=drive(f);
  assert.deepEqual(await d.begin(request,f.active),progress);
  await through(f,d,'component-ready');
  const read=f.adapter.readJournal;
  f.adapter.readJournal=async id=>{
    const r=await read(id);
    return r.record?.journal.phase==='component-in-progress'?{state:'unreadable'}:r;
  };
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.data.get(local.scopeToken).size,Q16_COMPONENT_ORDER.length);
  f.adapter.readJournal=read;
  const protectedIntact=f.adapter.protectedIntact;
  f.adapter.protectedIntact=async(...args)=>{
    const ok=await protectedIntact(...args);
    f.noOtherWriter=false;return ok;
  };
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.calls.filter(x=>x[0]==='erase').length,0);
});

test('adapter success without a verified pause cannot enter the erase phase',async()=>{
  const f=fixture(),d=drive(f);
  assert.deepEqual(await d.begin(request,f.active),progress);
  await through(f,d,'pause-required');
  f.adapter.ensurePause=async()=>true;
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.journals.get(local.scopeToken).journal.phase,'pause-required');
  assert.equal(f.calls.filter(x=>x[0]==='erase').length,0);
});

test('failed final verification is never reported as complete and pause remains',async()=>{
  const f=fixture(),d=drive(f);
  assert.deepEqual(await d.begin(request,f.active),progress);
  await through(f,d,'verify-complete');
  f.adapter.allTargetsAbsent=async()=>false;
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.journals.get(local.scopeToken).journal.phase,'verification-blocked');
  assert.deepEqual(await d.advance(local,f.active),blocked);
  assert.equal(f.paused.get(local.scopeToken),local.operation);
});
