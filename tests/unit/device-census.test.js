import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {swSource} from '../../scripts/sw.mjs';

async function census(ids, source, reject=false){
  const handlers=new Map(), replies=[];
  let query, pending;
  const self={registration:{scope:'https://diary.example/'},
    addEventListener:(key,run)=>handlers.set(key,run),
    clients:{matchAll:async options=>{query={...options};if(reject)throw new Error('unavailable');return ids.map(id=>({id}));}}};
  vm.runInNewContext(swSource('test',[]),{self,URL});
  handlers.get('message')({data:{type:'device-census-v1'},source,
    ports:[{postMessage:reply=>replies.push({...reply})}],waitUntil:p=>{pending=p;}});
  await pending;
  return {query,replies};
}
test('Q16 census checks uncontrolled windows and returns only exclusivity for the exact caller',async()=>{
  assert.deepEqual(await census(['calling'],{type:'window',id:'calling'}),{
    query:{includeUncontrolled:true,type:'window'},replies:[{type:'device-census-v1',exclusive:true}]});
});
test('Q16 census fails closed for legacy sibling, stale caller, unavailable census and non-window sender',async()=>{
  for(const [ids,from,reject] of [
    [['calling','legacy'],{type:'window',id:'calling'},false],
    [['other'],{type:'window',id:'calling'},false],
    [['calling'],{type:'window',id:'calling'},true],
    [['calling'],{type:'worker',id:'calling'},false],
  ]){
    assert.deepEqual((await census(ids,from,reject)).replies,[{type:'device-census-v1',exclusive:false}]);
  }
});

test('Q16 client rejects missing or stale controller, incompatible response and timeout',async()=>{
  const {onlyDiaryWindow}=await import('../../assets/js/device-census.js');
  assert.equal(await onlyDiaryWindow({worker:{controller:null}}),false);
  const run=(payload,options={})=>{
    let port1;
    const worker={controller:{postMessage(){
      if(options.fail)throw new Error('blocked');
      if(options.change)worker.controller={};
      if(payload)queueMicrotask(()=>port1.onmessage({data:payload}));
    }}};
    const channel=()=>({port1:port1={close(){}},port2:{close(){}}});
    return onlyDiaryWindow({worker,channel,timeout:10});
  };
  const positive={type:'device-census-v1',exclusive:true};
  assert.equal(await run(positive),true);
  assert.equal(await run(positive,{change:true}),false);
  assert.equal(await run({type:'old',exclusive:true}),false);
  assert.equal(await run(null,{fail:true}),false);
  assert.equal(await run(null),false);
});
