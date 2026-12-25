import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deviceStoreInventory} from '../../assets/js/device-store-inventory.js';
import {planDeviceErase} from '../../assets/js/device-erase-plan.js';

const current='current-profile-data', pref='current-profile-preference', other='other-profile-or-channel', unknown='unknown', protectedName='protected';
const id='00000000-0000-4000-8000-000000000000';
const configurations=[
  [{channel:'stable',profile:'main'},'', 'lia_fit-data/data.json','live:main','lia_photos'],
  [{channel:'stable',profile:'test'},'t:', 'lia_fit-data/data-test.json','live:test','lia_photos_test'],
  [{channel:'stable',profile:'p-fixture'},'p-fixture:', 'lia_fit-data/data-p-fixture.json','live:p-fixture','lia_photos_p-fixture'],
  [{channel:'test',profile:'test',testStorage:'isolated'},'tb:', 'lia_fit-qa-data/data.json','live:T:test','lia_photos_tbuild'],
  [{channel:'test',profile:'test',testStorage:'separate-origin'},'t:', 'lia_fit-qa-data/data.json','live:T:test','lia_photos_tbuild'],
];

test('allowlisted keys, snapshots, live and media are scoped without returning any identifiers',()=>{
  for(const [scope,prefix,diary,live,media] of configurations){
    const i=deviceStoreInventory(scope);
    assert.ok(i.supported);
    for(const key of ['lia_pend','lia_fit_v1_nut','lia_vts','lia_sport_round_'+id,'lia_actlive']) assert.equal(i.classifyLocalStorage(prefix+key),current);
    assert.equal(i.classifyLocalStorage(prefix+'lia_diary_mode'),pref);
    for(const name of [diary,'restore-undo:'+diary,'pending:'+diary+':r'+id])
      assert.equal(i.classifyIndexedDbKey('strebivo-diary','snapshots',name),current);
    assert.equal(i.classifyIndexedDbKey('lia','kv',live),current);
    for(const store of ['photos','videos']) assert.equal(i.classifyMediaStore(media,store),current);
  }
});

test('same-origin TEST and stable test use separate physical names; unrelated profiles do not match',()=>{
  const stable=deviceStoreInventory(configurations[1][0]), isolated=deviceStoreInventory(configurations[3][0]);
  assert.equal(stable.classifyLocalStorage('tb:lia_pend'),other);
  assert.equal(isolated.classifyLocalStorage('t:lia_pend'),other);
  assert.equal(stable.classifyIndexedDbKey('strebivo-diary','snapshots','lia_fit-qa-data/data.json'),other);
  assert.equal(isolated.classifyIndexedDbKey('lia','kv','live:test'),other);
  assert.equal(stable.classifyMediaStore('lia_photos_tbuild','photos'),other);
  assert.equal(stable.classifyLocalStorage('p-fixture:lia_name'),other);
});

test('account, server texts and admin draft keys are known and kept, so erase does not refuse on them',()=>{
  for(const [scope] of configurations){
    const i=deviceStoreInventory(scope);
    if(!i.supported)continue;
    for(const key of ['lia_account','lia_content','lia_admin_draft','t:lia_account','tb:lia_content','p-ab1:lia_admin_draft'])
      assert.equal(i.classifyLocalStorage(key),protectedName,key);
  }
  const plan=planDeviceErase({channel:'stable',profile:'main'},[['local','lia_account'],['local','lia_content'],['local','lia_admin_draft'],['local','lia_pend']]);
  assert.deepEqual(plan['queue-and-recovery'],[['local','lia_pend']]);
  assert.equal(Object.values(plan).flat().some(([,name])=>/lia_(account|content|admin_draft)$/.test(name)),false);
});

test('credentials, shared settings and infrastructure keys stay protected; unknowns are never classified as data',()=>{
  const i=deviceStoreInventory(configurations[0][0]);
  for(const key of ['lia_tok','t:lia_tok','tb:lia_tok','lia_lang','lia_theme','lia_profile','lia_profiles','lia_offcache','lia_room_probe'])
    assert.equal(i.classifyLocalStorage(key),protectedName);
  for(const key of ['lia_future_field','tb:lia_future_field','lia_fit_v1_other','lia_sport_round_bad','unrelated','other:lia_pend',null,{key:'lia_pend'}])
    assert.equal(i.classifyLocalStorage(key),unknown);
  assert.equal(i.classifyIndexedDbKey('strebivo-diary','snapshots','pending:lia_fit-data/data.json:rBAD'),unknown);
  assert.equal(i.classifyIndexedDbKey('strebivo-diary','future','lia_fit-data/data.json'),unknown);
  assert.equal(i.classifyIndexedDbKey('lia','kv','live:future'),unknown);
  assert.equal(i.classifyMediaStore('lia_photos','unknown'),unknown);
  assert.equal(i.classifyMediaStore('lia_photos_future','photos'),unknown);
});

test('invalid and ambiguous layouts fail closed, and value getters are not invoked',()=>{
  for(const scope of [undefined,{channel:'test',profile:'test'},{channel:'stable',profile:'demo'},{channel:'test',profile:'main',testStorage:'isolated'},
    {channel:'stable',profile:'p-../../fixture'}]){
    const i=deviceStoreInventory(scope);
    assert.equal(i.supported,false);
    assert.equal(i.classifyLocalStorage('lia_pend'),unknown);
  }
  const i=deviceStoreInventory(configurations[0][0]);
  const notAKey={get value(){throw new Error('no values should be read');},toString(){assert.fail('no coercion');}};
  assert.equal(i.classifyLocalStorage(notAKey),unknown);
  assert.equal(i.classifyIndexedDbKey('lia','kv',notAKey),unknown);
  assert.equal(i.classifyMediaStore(notAKey,'photos'),unknown);
});

test('erase inspection accepts the account, server texts and admin draft keys and still refuses a truly unknown one',async()=>{
  const {createDeviceEraseBrowserStore}=await import('../../assets/js/device-erase-browser-store.js');
  const make=names=>({length:names.length,key:i=>names[i]??null,getItem:()=>null,removeItem(){}});
  const indexedDB={databases:async()=>[]};
  const open=names=>createDeviceEraseBrowserStore({scope:{channel:'stable',profile:'main'},storage:make(names),indexedDB,verifyPermit:()=>true});
  const ok=await open(['lia_pend','lia_fit_v1','lia_account','lia_content','lia_admin_draft','lia_tok']).inspect();
  assert.equal(ok.ok,true);
  assert.equal(ok.remaining['queue-and-recovery'],1);
  assert.equal((await open(['lia_pend','lia_future_field']).inspect()).ok,false);
});
