import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectPriority,projectStatus,recordDefect,releaseList} from '../../scripts/project-policy.mjs';

test('PM-01: only one priority is proposed, repeated input and conflicting labels are safe',()=>{
  assert.deepEqual(projectPriority(['bug',{name:'P1'},'P1']),{decision:'propose',value:'P1'});
  assert.equal(projectPriority(['P1'],'P1').decision,'no-op');
  assert.equal(projectPriority(['P1','P2']).reason,'conflicting-priority-labels');
  assert.equal(projectPriority(['bug']).decision,'no-op');
});
test('PM-02/06: no inferred authentication or privileged change; repeat and closed items are safe',()=>{
  const settings={repository:'test/team',members:[100],owners:[200]};
  const event={repository:'test/team',deliveryId:'first',source:'verified-github-event',actorId:100,from:'Review',to:'QA'};
  assert.equal(projectStatus(event,settings).decision,'propose');
  assert.equal(projectStatus(event,settings,new Set(['first'])).decision,'no-op');
  assert.equal(projectStatus({...event,source:'comment'},settings).reason,'unverified-source');
  assert.equal(projectStatus({...event,repository:'outside/other'},settings).reason,'unverified-source');
  assert.equal(projectStatus({...event,from:'QA',to:'Owner Acceptance'},settings).reason,'actor-not-authorized');
  assert.equal(projectStatus({...event,from:'Owner Acceptance',to:'Done',actorId:200},settings).decision,'propose');
  assert.equal(projectStatus({...event,closed:true},settings).reason,'closed-item');
  assert.equal(projectStatus({...event,to:'Done',actorId:200},settings).reason,'disallowed-transition');
});
test('PM-04: release list includes only accepted commits once and separates disagreements',()=>{
  const tag='v0.1.0-qa.1',base={tag,status:'owner-accepted',acceptedBy:'QA owner',sha:'a'.repeat(40)};
  const entries=[{...base,pr:10},{...base,pr:10,limitations:['synthetic']},{...base,pr:11,status:'draft'},
    {...base,pr:12},{...base,pr:12,sha:'b'.repeat(40)},{...base,pr:13,sha:[base.sha]}];
  assert.deepEqual(releaseList({tag,entries}),{tag,included:[{pr:10,sha:'a'.repeat(40),acceptedBy:'QA owner',limitations:['synthetic']}],conflicts:[12]});
});
test('PM-05: repeat observations stay on one defect record, exact replays do not duplicate',()=>{
  const a={key:'report.squat.unmerged',build:'fixture-1',repro:'open comparisons',expected:'single comparable group',
    actual:'duplicate',regression:'PR-214-local-example',rechecked:'failed on fixture-1'};
  const r=recordDefect([],a);
  assert.equal(recordDefect(r,a),r);
  const again=recordDefect(r,{...a,build:'fixture-2',actual:'single group',rechecked:'passed on fixture-2'});
  assert.equal(again.length,1);
  assert.equal(again[0].observations.length,2);
  assert.throws(()=>recordDefect([],{key:'incomplete'}),/Incomplete/);
});

test('PM-04: conflicting acceptance evidence is never silently replaced by input order',()=>{
  const tag='v0.2.0',base={tag,pr:14,status:'owner-accepted',acceptedBy:'QA owner',sha:'a'.repeat(40)};
  const other={...base,acceptedBy:'another recorded approver'};
  const expected={tag,included:[],conflicts:[14]};
  assert.deepEqual(releaseList({tag,entries:[base,other]}),expected);
  assert.deepEqual(releaseList({tag,entries:[other,base]}),expected);
  assert.equal(releaseList({tag,entries:[base,{...base,acceptedBy:'  QA owner  '}]}).included.length,1);
});
