import test from 'node:test';
import assert from 'node:assert/strict';
import {clearDevicePause,readDevicePause,writeDevicePause} from '../../assets/js/device-erase-pause.js';

const id='12345678-0000-0000-0000-000000000001';
const other='12345678-0000-0000-0000-000000000002';
const key='strebivo:device-pause:v1:stable:p-1';
const mapStore=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
test('Q16 pause survives reopen, stays scoped and cannot be overwritten or resumed by a stale operation',()=>{
  const disk=new Map([['p-1:lia_pend','unchanged'],['lia_tok','unchanged']]);
  const a=mapStore(disk);
  assert.equal(writeDevicePause(a,'p-1',id),true);
  const b=mapStore(disk);
  assert.deepEqual(readDevicePause(b,'p-1'),{state:'paused',operation:id});
  for(const p of ['main','test','p-2'])assert.deepEqual(readDevicePause(b,p),{state:'none'});
  assert.equal(writeDevicePause(b,'p-1',other),false);
  assert.equal(clearDevicePause(b,'p-1',other),false);
  assert.equal(clearDevicePause(b,'p-1',id),true);
  assert.deepEqual([...disk],[['p-1:lia_pend','unchanged'],['lia_tok','unchanged']]);
});
test('Q16 pause fails closed on malformed, wrong scope, missing proof or unreadable storage',()=>{
  const broken=mapStore(new Map([[key,'bad']]));
  assert.equal(readDevicePause(broken,'p-1').state,'blocked');
  assert.equal(writeDevicePause(broken,'p-1',id),false);
  const wrong=mapStore(new Map([[key,JSON.stringify({version:1,profile:'p-2',operation:id})]]));
  assert.equal(readDevicePause(wrong,'p-1').state,'blocked');
  assert.equal(writeDevicePause({getItem:()=>null,setItem(){}},'p-1',id),false);
  assert.equal(readDevicePause({getItem(){throw new Error('unavailable');}},'main').state,'blocked');
  assert.equal(readDevicePause(broken,'demo').state,'blocked');
});
