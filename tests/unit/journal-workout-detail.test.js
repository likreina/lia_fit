import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journalExerciseGroups,renderJournalStrengthDetail} from '../../assets/js/v2/journal-workout-detail.js';

const lift=(ex,w,s,r,extra={})=>Object.freeze({ex,w,s,r,...extra});

test('exercise cards keep adjacent factual rows together, without merging variants, programs or nonadjacent rows',()=>{
  const a=lift('Присед',20,1,8,{rom:'deep',pi:'a',wu:true});
  const b=lift('Присед',30,2,8,{rom:'deep',pi:'a'});
  const c=lift('Присед',30,1,8,{rom:'partial',pi:'a'});
  const d=lift('Присед',35,1,8,{rom:'partial',pi:'b'});
  const e=lift('Жим ногами',30,1,8);
  const f=lift('Присед',20,1,8,{rom:'deep',pi:'a'});
  const items=Object.freeze([a,b,c,d,e,f]);
  assert.deepEqual(journalExerciseGroups(items).map(x=>x.rows),[[a,b],[c],[d],[e],[f]]);
});

test('render actual aggregates and individual saved sets, without a false calculation for assistance or hidden actions',()=>{
  const assist=lift('Гравитрон',30,1,8);
  const items=Object.freeze([assist,lift('Жим ногами',40,1,8)]);
  const structured=lift('Присед',null,2,0,{sets:Object.freeze([{w:40,r:8},{w:35,r:11}])});
  const raw={id:'x<y',date:'2026-12-03',gym:'g',items};
  const html=renderJournalStrengthDetail(raw,{},true,true);
  assert.match(html,/320 кг/);
  assert.match(html,/Помощь: 30 кг/);
  assert.match(html,/data-ed="x&lt;y"/);
  assert.doesNotMatch(renderJournalStrengthDetail({...raw,items:[assist]}, {},false,false),/Тоннаж|data-ed=/);
  assert.match(renderJournalStrengthDetail({...raw,items:[structured]}, {},false,false),/1×8 · 40 кг[\s\S]+1×11 · 35 кг/);
});

test('escape historical text and preserve archived, variant and per-row notes',()=>{
  const data={id:'qa',date:'2026-12-03',arch:true,preg:true,
    items:[lift('Присед <svg>',20,1,8,{was:'план <b>',v:'вариант <i>',n:'<script>'})]};
  const html=renderJournalStrengthDetail(data,{},false,true);
  assert.match(html,/tarch/);
  assert.match(html,/tpreg/);
  assert.match(html,/В плане было «план &lt;b&gt;»/);
  assert.match(html,/вариант &lt;i&gt;/);
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<(?:script|svg)\b|data-share\s*=/i);
});
