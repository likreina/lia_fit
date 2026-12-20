import test from 'node:test';
import assert from 'node:assert/strict';
import {openDeviceEraseJournalStore} from '../../assets/js/device-erase-journal-store.js';
const id={scopeToken:'p-1',operation:'12345678-0000-0000-0000-000000000001'};
const second={...id,operation:'12345678-0000-0000-0000-000000000002'};
const first={operation:id.operation,journal:{scopeToken:id.scopeToken,revision:1}};
const later={...first,journal:{...first.journal,revision:2}};
const key='strebivo:device-erase-journal:v1:stable:p-1';
const storageFor=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
test('Q16 physical journal compares the full record, reads it back and never touches other profiles',()=>{
  const disk=new Map([['p-2:lia_pend','original']]);
  const lease={};const opts={storage:storageFor(disk),profile:'p-1',hasLease:(l,claim)=>l===lease&&claim.operation===id.operation};
  const a=openDeviceEraseJournalStore(opts);
  assert.equal(a.readJournal(id).state,'absent');
  assert.equal(a.compareAndSwap(id,{},null,first),false);
  assert.equal(a.compareAndSwap(id,lease,null,first),true);
  assert.equal(a.compareAndSwap(second,lease,null,{...first,operation:second.operation}),false);
  const b=openDeviceEraseJournalStore(opts);
  assert.deepEqual(b.readJournal(id),{state:'found',record:first});
  assert.equal(b.compareAndSwap(id,lease,{...first,journal:{...first.journal,detail:'unexpected'}},later),false);
  assert.equal(b.compareAndSwap(id,lease,first,later),true);
  assert.deepEqual(b.readJournal(id),{state:'found',record:later});
  assert.equal(disk.get('p-2:lia_pend'),'original');
});
test('Q16 physical journal neither overwrites corrupt intent nor reports success without readback',()=>{
  for(const value of ['null','corrupt','{}']){
    const disk=new Map([[key,value]]);
    const a=openDeviceEraseJournalStore({storage:storageFor(disk),profile:'p-1',hasLease:()=>true});
    assert.equal(a.readJournal(id).state,'blocked');
    assert.equal(a.compareAndSwap(id,{},null,first),false);
    assert.equal(disk.get(key),value);
  }
  const a=openDeviceEraseJournalStore({storage:{getItem:()=>null,setItem(){}},profile:'p-1',hasLease:()=>true});
  assert.equal(a.compareAndSwap(id,{},null,first),false);
  assert.equal(openDeviceEraseJournalStore({storage:{},profile:'demo',hasLease:()=>true}),null);
});
