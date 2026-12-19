import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newDeviceEraseJournal,transitionDeviceErase,Q16_COMPONENT_ORDER} from '../../assets/js/device-erase-journal.js';

const token='scope-fixture', source='revision-fixture';
const fresh=(queuedCount=0)=>newDeviceEraseJournal({scopeToken:token,sourceRevision:source,queuedCount});
const exclusive={fence:'fence-first',exclusive:true,legacyWritersExcluded:true,noOtherWriter:true};
const pause={pauseReadBack:true,pausePersistsOnRestart:true,cloudWritesBlocked:true};
const prove={...exclusive,...pause};
const event=(j,type,extra={})=>transitionDeviceErase(j,{scopeToken:token,expectedRevision:j.revision,type,...extra});
const go=(j,type,extra)=>{const r=event(j,type,extra);assert.equal(r.accepted,true,`${j.phase}/${type}`);return r.state};
const refuse=(j,type,extra)=>{const r=event(j,type,extra);assert.equal(r.accepted,false);assert.equal(r.state,j);};
const offer={localBackup:true,mediaSeparateNotice:true,pendingExportMentioned:true};
const authorize=(queuedCount=0)=>{
  let j=go(fresh(queuedCount),'show-backup-offer',offer);
  j=go(j,'record-backup-choice',{choice:'saved',exportSucceeded:true});
  if(queuedCount)j=go(j,'confirm-pending-loss',{queueCount:queuedCount,sourceRevision:source,explicitLoss:true});
  j=go(j,'confirm-scope',{text:'УДАЛИТЬ',sourceRevision:source,queueCount:queuedCount});
  j=go(j,'prove-fence',{...exclusive,sourceRevision:source,queueCount:queuedCount,noActiveWork:true});
  return go(j,'verify-persistent-pause',{...prove,sourceRevision:source,queueCount:queuedCount,noActiveWork:true});
};

test('backup offer, explicit queued-loss approval, and exact typed confirmation cannot be skipped',()=>{
  let j=fresh(3);
  refuse(j,'show-backup-offer',{...offer,mediaSeparateNotice:false});
  refuse(j,'record-backup-choice',{choice:'saved',exportSucceeded:true});
  j=go(j,'show-backup-offer',offer);
  refuse(j,'record-backup-choice',{choice:'saved',exportSucceeded:false});
  refuse(j,'record-backup-choice',{choice:'skip'});
  j=go(j,'record-backup-choice',{choice:'skip',explicitSkip:true});
  refuse(j,'confirm-scope',{text:'УДАЛИТЬ',sourceRevision:source,queueCount:3});
  refuse(j,'confirm-pending-loss',{queueCount:4,sourceRevision:source,explicitLoss:true});
  j=go(j,'confirm-pending-loss',{queueCount:3,sourceRevision:source,explicitLoss:true});
  refuse(j,'confirm-scope',{text:'удалить',sourceRevision:source,queueCount:3});
  refuse(j,'confirm-scope',{text:'УДАЛИТЬ',sourceRevision:'changed',queueCount:3});
  assert.ok(go(j,'confirm-scope',{text:'УДАЛИТЬ',sourceRevision:source,queueCount:3}).confirmed);
});

test('rejects stale transitions, wrong scope, legacy writer or unverified pause before any component',()=>{
  assert.equal(newDeviceEraseJournal({scopeToken:'not/valid',sourceRevision:source,queuedCount:0}),null);
  let j=go(fresh(),'show-backup-offer',offer);
  refuse(j,'record-backup-choice',{choice:'saved',exportSucceeded:true,expectedRevision:0});
  refuse(j,'record-backup-choice',{choice:'saved',exportSucceeded:true,scopeToken:'scope-other'});
  refuse(j,'prepare-component',{...prove,component:Q16_COMPONENT_ORDER[0]});
  j=go(j,'record-backup-choice',{choice:'saved',exportSucceeded:true});
  j=go(j,'confirm-scope',{text:'УДАЛИТЬ',sourceRevision:source,queueCount:0});
  refuse(j,'prove-fence',{...exclusive,legacyWritersExcluded:false,sourceRevision:source,queueCount:0,noActiveWork:true});
  j=go(j,'prove-fence',{...exclusive,sourceRevision:source,queueCount:0,noActiveWork:true});
  refuse(j,'verify-persistent-pause',{...prove,pauseReadBack:false,sourceRevision:source,queueCount:0,noActiveWork:true});
  refuse(j,'verify-persistent-pause',{...prove,sourceRevision:source,queueCount:1,noActiveWork:true});
  refuse(j,'verify-persistent-pause',{...prove,sourceRevision:source,queueCount:0,noActiveWork:false});
  assert.ok(go(j,'verify-persistent-pause',{...prove,sourceRevision:source,queueCount:0,noActiveWork:true}).paused);
});

test('persists prepare before each verification, keeps queue/recovery last, and retains pause on completion',()=>{
  let j=authorize(2);
  refuse(j,'prepare-component',{...prove,component:'queue-and-recovery'});
  for(const component of Q16_COMPONENT_ORDER){
    refuse(j,'verify-component',{...prove,component,allComponentTargetsAbsent:true,protectedIntact:true});
    j=go(j,'prepare-component',{...prove,component});
    refuse(j,'verify-component',{...prove,component,allComponentTargetsAbsent:true,protectedIntact:false});
    j=go(j,'verify-component',{...prove,component,allComponentTargetsAbsent:true,protectedIntact:true});
  }
  const done=go(j,'verify-all',{...prove,allScopedTargetsAbsent:true,protectedIntact:true});
  assert.equal(done.phase,'complete-paused');
  assert.equal(done.paused,true);
  assert.ok(done.unsyncedAccepted);
  const blocked=go(j,'verify-all',{...prove,allScopedTargetsAbsent:false,protectedIntact:true});
  assert.equal(blocked.phase,'verification-blocked');
  assert.equal(blocked.paused,true);
});

test('failed component or interrupted write recovers same step only after protected pause and fresh fence',()=>{
  const component=Q16_COMPONENT_ORDER[0], origin=go(authorize(),'prepare-component',{...prove,component});
  for(const [type,extra] of [['component-failed',{component}],['lost-fence',{}]]){
    let j=go(origin,type,{fence:prove.fence,...extra});
    assert.equal(j.paused,true);
    refuse(j,'recover-fence',{...prove,validJournalReadBack:true,siblingsIntact:true});
    refuse(j,'recover-fence',{...prove,fence:'reopened',validJournalReadBack:true,siblingsIntact:false});
    refuse(j,'recover-fence',{...prove,fence:'reopened',validJournalReadBack:true,siblingsIntact:true,cloudWritesBlocked:false});
    j=go(j,'recover-fence',{...prove,fence:'reopened',validJournalReadBack:true,siblingsIntact:true});
    refuse(j,'prepare-component',{...prove,component});
    j=go(j,'prepare-component',{...prove,fence:'reopened',component});
    assert.equal(j.step,0);
    assert.equal(j.phase,'component-in-progress');
  }
});


test('synthetic crash after a component change but before committed verification is idempotent',()=>{
  const component=Q16_COMPONENT_ORDER[0], fixture=new Set(['target-only','unrelated']);
  let j=go(authorize(),'prepare-component',{...prove,component});
  fixture.delete('target-only');
  // The last durable marker predates verification; preserve it across restart.
  j=JSON.parse(JSON.stringify(j));
  j=go(j,'lost-fence',{fence:prove.fence});
  const recovered={...prove,fence:'fresh-after-crash',validJournalReadBack:true,siblingsIntact:fixture.has('unrelated')};
  j=go(j,'recover-fence',recovered);
  j=go(j,'prepare-component',{...recovered,component});
  assert.equal(fixture.delete('target-only'),false); // Already absent, not an error.
  j=go(j,'verify-component',{...recovered,component,allComponentTargetsAbsent:!fixture.has('target-only'),protectedIntact:fixture.has('unrelated')});
  assert.equal(j.step,1);
  assert.equal(j.paused,true);
  assert.deepEqual([...fixture],['unrelated']);
});

test('confirmation vocabulary is bound to the language of the local offer',()=>{
  assert.equal(newDeviceEraseJournal({scopeToken:token,sourceRevision:source,queuedCount:0,locale:'toString'}),null);
  for (const [locale,text] of [['en','DELETE'],['de','LÖSCHEN']]){
    let j=newDeviceEraseJournal({scopeToken:token,sourceRevision:source,queuedCount:0,locale});
    j=go(j,'show-backup-offer',offer);
    j=go(j,'record-backup-choice',{choice:'skip',explicitSkip:true});
    const facts={sourceRevision:source,queueCount:0};
    refuse(j,'confirm-scope',{...facts,text:'УДАЛИТЬ'});
    assert.ok(go(j,'confirm-scope',{...facts,text}).confirmed);
  }
});
