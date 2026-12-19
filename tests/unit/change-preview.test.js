import assert from 'node:assert/strict';
import test from 'node:test';
import {createChangePreview} from '../../assets/js/v2/change-preview.js';

function fixture(){
  const nodes=Object.fromEntries(['fixv','fixt','fixe','fixl','fixok','fixno'].map(k=>['#'+k,{}]));
  const events=[];
  nodes['#fixno'].focus=options=>events.push(['cancel-focus',options]);
  const open=createChangePreview({
    root:{querySelector:key=>nodes[key]},
    setHTML:(node,html)=>{node.html=html;},
    openOverlay:node=>events.push(['open',node]),
    dismissOverlay:node=>events.push(['dismiss',node]),
  });
  return {nodes,events,open};
}

test('change preview displays text and focuses cancel without applying',async()=>{
  const {nodes,events,open}=fixture();
  let writes=0;
  open({title:'<title>',effect:'<effect>',rows:[{date:'2026-12-18',gym:'<room>',sets:'<sets>',weight:'<weight>'}]},()=>writes++);
  assert.equal(nodes['#fixt'].textContent,'<title>');
  assert.equal(nodes['#fixe'].textContent,'<effect>');
  assert.match(nodes['#fixl'].html,/&lt;room&gt;.*&lt;sets&gt;.*&lt;weight&gt;/);
  await new Promise(resolve=>setTimeout(resolve,5));
  assert.deepEqual(events,[['open',nodes['#fixv']],['cancel-focus',{preventScroll:true}]]);
  assert.equal(writes,0);
});

test('change preview suppresses duplicate apply and stays open after rejected changes',async()=>{
  const {nodes,events,open}=fixture();
  let resolve, calls=0;
  open({title:'Preview',effect:'Effect',html:'<p>Details</p>'},()=>{calls++;return new Promise(done=>{resolve=done;});});
  const apply=nodes['#fixok'];
  const pending=apply.onclick();
  assert.equal(apply.disabled,true);
  await apply.onclick();
  assert.equal(calls,1);
  resolve(false);
  await pending;
  assert.equal(apply.disabled,false);
  assert.equal(events.filter(([name])=>name==='dismiss').length,0);
  const retry=apply.onclick();
  resolve(true);
  await retry;
  assert.equal(calls,2);
  assert.equal(events.filter(([name])=>name==='dismiss').length,1);
});
