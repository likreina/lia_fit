import test from 'node:test';
import assert from 'node:assert/strict';
import {renderDiaryCatalogControls,renderDiaryHeader} from '../../assets/js/v2/diary-shell-controls.js';

const controls=()=>{
  const nodes=new Map(['#sub','#sectionSport','#gyms','#gymlist','#exlist'].map(key=>[key,{}]));
  return {nodes,query:key=>nodes.get(key),setHTML:(node,html)=>node.innerHTML=html};
};

test('diary controls keep valid selections and normalize a missing gym only with recorded workouts',()=>{
  const view=controls();
  const workouts=[
    {date:'2026-12-10',gym:'A & B',items:[{ex:'Степ < 2',m:true},{ex:'Мост',m:false}]},
    {date:'2026-12-11',gym:'A & B',items:[{ex:'Степ < 2',m:false}]},
    {date:'2026-12-12',gym:'Юг',items:[]},
  ];
  const chosen=renderDiaryCatalogControls({...view,workouts,gymF:'A & B'});
  assert.equal(chosen.gymF,'A & B');
  assert.equal(view.nodes.get('#gyms').hidden,false);
  assert.equal(view.nodes.get('#gyms').value,'A & B');
  assert.equal(chosen.knownM.size,2);
  assert.equal(chosen.knownM.get('Степ < 2'),false);
  assert.match(view.nodes.get('#gymlist').innerHTML,/A &amp; B/);
  assert.match(view.nodes.get('#exlist').innerHTML,/Степ &lt; 2/);

  assert.equal(renderDiaryCatalogControls({...view,workouts,gymF:'старый зал'}).gymF,'Все');
  assert.equal(renderDiaryCatalogControls({...view,workouts:[],gymF:'старый зал'}).gymF,'старый зал');
  assert.equal(view.nodes.get('#gyms').hidden,true);
});

test('diary header consults the earliest date and treats the profile name as text',()=>{
  const view=controls(), sportSwitch='<select id="ctxs"></select>';
  renderDiaryHeader({...view,workouts:[{date:'2026-02-01'},{date:'2024-03-01'}],profileName:'<Лия>',sportSwitch:()=>sportSwitch});
  assert.match(view.nodes.get('#sub').innerHTML,/&lt;Лия&gt;/);
  assert.match(view.nodes.get('#sub').innerHTML,/2 тренировки/);
  assert.match(view.nodes.get('#sub').innerHTML,/2024/);
  assert.equal(view.nodes.get('#sectionSport').innerHTML,sportSwitch);
});
