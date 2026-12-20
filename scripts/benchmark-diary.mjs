import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {digest} from '../assets/js/summary.js';

const exerciseNames=['Присед','Жим ногами','Жим штанги лёжа','Тяга верхнего блока'];
const repetitions=[5,8,12,15];
const stamp=Date.UTC(2020,0,1);
function run(workouts){
  const diary=Array.from({length:workouts},(_,day)=>({
    id:'synthetic-'+day,date:new Date(stamp+86400000*day).toISOString().slice(0,10),
    items:Array.from({length:12},(_,i)=>({ex:exerciseNames[i%4],w:20+(i+day)%27,r:repetitions[i%4],s:3})),
  }));
  const encoded=JSON.stringify(diary);
  const measure=(fn)=>{
    const samples=[];
    let value;
    for(let i=0;i<7;i++){
      const start=performance.now();
      value=fn();
      if(i>=2)samples.push(performance.now()-start);
    }
    samples.sort((a,b)=>a-b);
    return {value, medianMs:Number(samples[2].toFixed(2))};
  };
  const serialized=measure(()=>JSON.stringify(diary));
  const parsed=measure(()=>JSON.parse(encoded));
  const period=measure(()=>digest(parsed.value,[],{},[],diary[0].date,diary.at(-1).date));
  assert.equal(serialized.value,encoded);
  assert.deepEqual(parsed.value,diary);
  assert.equal(period.value.workouts,workouts);
  assert.ok(period.value.tonnage>0);
  return {workouts,rows:workouts*12,bytes:Buffer.byteLength(encoded),
    serializeMs:serialized.medianMs,parseMs:parsed.medianMs,periodDigestMs:period.medianMs};
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,
  warmups:2,samples:5,results:[run(250),run(2500)]},null,2));
