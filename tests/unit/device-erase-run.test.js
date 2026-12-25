import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {deviceStoreInventory} from '../../assets/js/device-store-inventory.js';
import {deviceEraseSupported,deviceQueue} from '../../assets/js/device-erase-run.js';

const files=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]);

test('каждый ключ localStorage из кода известен описи очистки (иначе очистка откажет)',()=>{
  const inventory=deviceStoreInventory({channel:'stable',profile:'main'});
  // имена баз IndexedDB и репозиториев, не ключи localStorage
  const other=/^lia_(photos.*|fit-.*data|sport_round_|hit_)?$/;
  for(const key of ['lia_hit_main_app','lia_hit_test_landing'])assert.equal(inventory.classifyLocalStorage(key),'protected',key);
  const unknown=new Set();
  for(const file of files('assets/js').filter(f=>f.endsWith('.js')&&!/device-|guide\//.test(f))){
    for(const [,key] of readFileSync(file,'utf8').matchAll(/['"`](lia_[a-z0-9_-]*)/g)){
      if(!other.test(key)&&inventory.classifyLocalStorage(key)==='unknown')unknown.add(key);
    }
  }
  assert.deepEqual([...unknown],[]);
});

test('очистка доступна только на новом адресе и в основной сборке',()=>{
  const ok={hostname:'strebivo.com',locks:{request(){}},indexedDB:{databases(){}},uuid(){}};
  assert.equal(deviceEraseSupported(ok),true);
  for(const change of [{hostname:'likreina.github.io'},{hostname:'test.strebivo.com'},{testBuild:true},{demo:true},{locks:undefined},{indexedDB:{}}])
    assert.equal(deviceEraseSupported({...ok,...change}),false,JSON.stringify(change));
});

test('неотправленная очередь: пустая, непустая и нечитаемая',()=>{
  const queue=value=>deviceQueue({getItem:()=>value});
  assert.equal(queue(null).count,0);
  assert.equal(queue('[{"t":"up"}]').count,1);
  assert.equal(queue('{сломано').count,1);
  assert.notEqual(queue('[{"t":"a"}]').revision,queue('[{"t":"b"}]').revision);
});
