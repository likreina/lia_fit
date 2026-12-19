import test from 'node:test';
import assert from 'node:assert/strict';
import {DEVICE_ERASE_LOCK,withDeviceEraseFence} from '../../assets/js/device-erase-fence.js';
const mockLocks={request:async(name,options,next)=>{
  assert.equal(name,DEVICE_ERASE_LOCK);
  assert.deepEqual(options,{mode:'exclusive',ifAvailable:true});
  return next({name});
}};
const base={locks:mockLocks,census:async()=>true,currentScope:()=> 'stable:p-1',scope:'stable:p-1'};
test('Q16 scope fence stops before runtime or action when lock, sibling state or scope fails',async()=>{
  for(const overrides of [
    {locks:null},{locks:{request:(_,__,next)=>next(null)}},{census:()=>false},
    {currentScope:()=> 'stable:p-2'}
  ]){
    let touches=0;
    assert.equal(await withDeviceEraseFence({...base,quiesce:()=>{touches++;},run:()=>{touches++;},...overrides}),false);
    assert.equal(touches,0);
  }
});
test('Q16 scope fence requires usable runtime protection and invalidates a retained lease',async()=>{
  let releases=0, alone=true, scope=base.scope, verifier;
  const quiesce=()=>({verify:async()=>true,release:()=>{releases++;}});
  const result=await withDeviceEraseFence({...base,quiesce,census:()=>alone,currentScope:()=>scope,run:async({verify})=>{
    verifier=verify;
    assert.equal(await verify(),true);
    alone=false;
    assert.equal(await verify(),false);
    alone=true;scope='stable:p-2';
    assert.equal(await verify(),false);
    return 'done';
  }});
  assert.equal(result,'done');
  assert.equal(releases,1);
  scope=base.scope;
  assert.equal(await verifier(),false);
});
test('Q16 scope fence releases protection on operational failure',async()=>{
  let releases=0;
  const result=await withDeviceEraseFence({...base,
    quiesce:()=>({verify:()=>true,release:()=>{releases++;}}),
    run:()=>{throw new Error('synthetic');}
  });
  assert.equal(result,false);
  assert.equal(releases,1);
});
