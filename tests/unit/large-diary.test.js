import test from 'node:test';
import assert from 'node:assert/strict';
import {getRemote,putRemote,storageWarning,checkSize} from '../../assets/js/github.js';
import {backupWorkouts} from '../../assets/js/backup-ids.js';
import {applyOps,up} from '../../assets/js/core.js';

const MiB=1024**2,sha='a'.repeat(40), row={date:'2026-01-01',items:[]};
const response=x=>({ok:true,json:async()=>x});
test('F3 · восстановление двух записей одной даты, повтор и ссылки',()=>{
  const input=[row,{...row,gym:'B'},{...row,id:'w-'+row.date},{...row,id:'linked'}];
  const list=backupWorkouts(input);
  assert.equal(new Set(list.map(w=>w.id)).size,4);
  assert.deepEqual(backupWorkouts(input,list),list);
  assert.deepEqual(backupWorkouts(input),list);
  assert.equal(list[3].id,'linked');
  assert.equal(up(list,{...list[0],gym:'edit'}).length,4);
  assert.deepEqual(applyOps({workouts:list},[{t:'del',id:list[0].id}]).workouts,list.slice(1));
  assert.throws(()=>backupWorkouts([list[2],list[2]]));
});
for(const size of [4096,MiB,MiB+1,1_200_000,5*MiB,10*MiB,20*MiB]){
  test('F1 · read, edit, PUT, reload '+size,async t=>{
    const state={v:2,workouts:backupWorkouts([row,row]),body:[],profile:{pad:'',name:'Тест'}};
    state.profile.pad='x'.repeat(size-Buffer.byteLength(JSON.stringify(state)));
    let bytes=Buffer.from(JSON.stringify(state)),rev=sha,reads=0;
    assert.equal(bytes.length,size);
    t.mock.method(globalThis,'fetch',async(url,options)=>{
      if(options.method==='PUT'){
        const request=JSON.parse(options.body);
        assert.equal(request.sha,rev);
        bytes=Buffer.from(request.content,'base64');
        rev='b'.repeat(40);
        return response({content:{sha:rev}});
      }
      const meta={sha:rev,size:bytes.length};
      if(url.includes('/git/blobs/')){
        assert.ok(url.endsWith('/'+rev));reads++;
      }else if(bytes.length>MiB)return response({...meta,encoding:'none',content:''});
      return response({...meta,encoding:'base64',content:bytes.toString('base64')});
    });
    const first=await getRemote('stub');
    assert.equal(reads,Number(size>MiB));
    const next=applyOps(first.data,[{t:'up',w:{...state.workouts[1],gym:'B'}}]);
    assert.equal(await putRemote('stub',next,first.sha),'b'.repeat(40));
    const again=await getRemote('stub');
    assert.deepEqual(again.data.workouts,next.workouts);
    assert.deepEqual(again.data.profile,state.profile);
    assert.equal((await getRemote('stub',again.sha)).unchanged,true);
  });
}
test('F1 · incomplete responses, mismatched SHA, interruption, quota',async t=>{
  assert.equal(storageWarning(80*MiB),true);
  assert.throws(()=>checkSize(101*MiB));
  const meta={sha,encoding:'none',content:'',size:2};
  let result;
  t.mock.method(globalThis,'fetch',async url=>url.includes('/git/blobs/')?result:response(meta));
  for(result of [{ok:false,status:503},{ok:true,json:async()=>{throw new Error('interrupted')}},
    response({sha,encoding:'base64',content:''}),response({sha:'c'.repeat(40),encoding:'base64',content:'W10='}),
    response({sha,encoding:'base64',content:'Ww=='})]){
    await assert.rejects(getRemote('stub'));
  }
  await assert.rejects(putRemote('stub',{workouts:[]},sha));
});

test('F3 · правка приседа после all сохраняет бег за ту же дату',()=>{
  const list=backupWorkouts(['Присед','Бег'].map((ex,i)=>({
    date:'2026-01-10',items:[{ex,s:i?1:3,r:i?1:10,w:i?0:40}]
  })));
  const restored=applyOps({workouts:[],body:[]},[{t:'all',list}]);
  const w={...list[0],items:[{...list[0].items[0],w:42.5}]};
  const edited=applyOps(restored,[{t:'up',w}]);
  assert.equal(edited.workouts.length,2);
  assert.deepEqual(edited.workouts.find(x=>x.id===list[1].id),list[1]);
  assert.deepEqual(edited.workouts.find(x=>x.id===w.id),w);
});
