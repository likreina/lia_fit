import {test} from 'node:test';
import assert from 'node:assert/strict';
import {syncProjectPriority} from '../../scripts/project-priority.mjs';

const connection = (...nodes) => ({pageInfo:{hasNextPage:false},nodes});
function fixture({labels=['P2'],priority='P1',closed=false,archived=false,onBoard=true}={}) {
  const card={id:'card',isArchived:archived,project:{id:onBoard?'board':'elsewhere'},fieldValueByName:{name:priority}};
  return {
    user:{projectV2:{id:'board',closed:false,fields:connection(
      {name:'Status',id:'dont-touch',options:[{name:'Done',id:'done'}]},
      {name:'Priority',id:'priority',options:[{name:'P1',id:'p1'},{name:'P2',id:'p2'}]},
    )}},
    repository:{issue:{closed,labels:connection(...labels.map(name=>({name}))),projectItems:connection(card)}},
  };
}
function runner(data,writeResponse={updateProjectV2ItemFieldValue:{projectV2Item:{id:'card'}}}) {
  const calls=[];
  const graphql=async (query,variables)=>{
    calls.push({query,variables});
    return query.startsWith('query') ? data : writeResponse;
  };
  return {calls,run:(apply)=>syncProjectPriority({graphql,issueNumber:159,apply})};
}

test('PM-01 live adapter: a dry run only reads; apply writes only existing Priority, replay does not write',async()=>{
  const data=fixture(),{calls,run}=runner(data);
  assert.deepEqual(await run(false),{decision:'propose',value:'P2'});
  assert.equal(calls.length,1);
  assert.deepEqual(await run(true),{decision:'updated',value:'P2'});
  const write=calls[2];
  assert.deepEqual(write.variables,{project:'board',item:'card',field:'priority',option:'p2'});
  assert.match(write.query,/updateProjectV2ItemFieldValue/);
  assert.doesNotMatch(write.query,/Status|addProject|deleteProject/);
  data.repository.issue.projectItems.nodes[0].fieldValueByName.name='P2';
  assert.deepEqual(await run(true),{decision:'no-op',reason:'already-set'});
  assert.equal(calls.filter(call=>call.query.startsWith('mutation')).length,1);
});
test('PM-01 live adapter: conflict, unlabelled, archived, closed, and unrelated cards are never written',async()=>{
  for (const [options,reason] of [
    [{labels:['P1','P2']},'conflicting-priority-labels'],
    [{labels:['bug']},'no-priority-label'],
    [{closed:true},'closed'],
    [{archived:true},'archived'],
    [{onBoard:false},'not-on-board'],
  ]) {
    const {calls,run}=runner(fixture(options));
    assert.equal((await run(true)).reason,reason);
    assert.equal(calls.length,1);
  }
});
test('PM-01 live adapter: refuses partial or ambiguous metadata and requires confirmed write',async()=>{
  for (const mutate of [
    d=>{d.repository.issue.labels.pageInfo.hasNextPage=true;},
    d=>{d.repository.issue.projectItems.nodes.push(d.repository.issue.projectItems.nodes[0]);},
    d=>{d.user.projectV2.fields.nodes[1].options=[];},
    d=>{d.user.projectV2.fields.nodes.push(d.user.projectV2.fields.nodes[1]);},
  ]) {
    const data=fixture();
    mutate(data);
    const {calls,run}=runner(data);
    await assert.rejects(run(true));
    assert.equal(calls.length,1);
  }
  await assert.rejects(runner(fixture(),{}).run(true),/did not confirm/);
});
