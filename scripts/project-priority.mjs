import {fileURLToPath} from 'node:url';
import {projectPriority} from './project-policy.mjs';

const readPriority = `query($number:Int!) {
  user(login:"likreina") { projectV2(number:1) {
    id closed
    fields(first:100) {
      pageInfo { hasNextPage }
      nodes {
        ... on ProjectV2FieldCommon { name }
        ... on ProjectV2SingleSelectField { id options { id name } }
      }
    }
  } }
  repository(owner:"likreina",name:"lia_fit") { issue(number:$number) {
    closed
    labels(first:100) { pageInfo { hasNextPage } nodes { name } }
    projectItems(first:100) {
      pageInfo { hasNextPage }
      nodes {
        id isArchived project { id }
        fieldValueByName(name:"Priority") {
          ... on ProjectV2ItemFieldSingleSelectValue { name }
        }
      }
    }
  } }
}`;
const writePriority = `mutation($project:ID!,$item:ID!,$field:ID!,$option:String!) {
  updateProjectV2ItemFieldValue(input:{
    projectId:$project,itemId:$item,fieldId:$field,value:{singleSelectOptionId:$option}
  }) { projectV2Item { id } }
}`;

function nodes(connection) {
  if (connection?.pageInfo?.hasNextPage!==false || !Array.isArray(connection.nodes)) {
    throw new Error('Incomplete GitHub Projects data; refusing to update.');
  }
  return connection.nodes.filter(Boolean);
}

// Sync an existing card only. Never add cards or write Status, even on manual runs.
export async function syncProjectPriority({graphql,issueNumber,apply=false}) {
  if (!Number.isSafeInteger(issueNumber) || issueNumber<1 || issueNumber>2147483647) {
    throw new Error('Expected one repository issue number.');
  }
  const data=await graphql(readPriority,{number:issueNumber});
  const project=data?.user?.projectV2,issue=data?.repository?.issue;
  if (!project?.id || !issue || typeof project.closed!=='boolean' || typeof issue.closed!=='boolean') {
    throw new Error('Expected the existing project and repository issue.');
  }
  if (project.closed || issue.closed) return {decision:'no-op',reason:'closed'};
  const cards=nodes(issue.projectItems).filter(item=>item.project?.id===project.id);
  if (!cards.length) return {decision:'no-op',reason:'not-on-board'};
  if (cards.length!==1 || !cards[0].id || typeof cards[0].isArchived!=='boolean') {
    throw new Error('Could not identify a unique project card.');
  }
  const card=cards[0];
  if (card.isArchived) return {decision:'no-op',reason:'archived'};
  const plan=projectPriority(nodes(issue.labels),card.fieldValueByName?.name);
  if (plan.decision!=='propose') return plan;
  const fields=nodes(project.fields).filter(field=>field.name==='Priority');
  if (fields.length!==1 || !fields[0].id || !Array.isArray(fields[0].options)) {
    throw new Error('Expected one existing single-select Priority field.');
  }
  const field=fields[0], options=field.options.filter(option=>option.name===plan.value);
  if (options.length!==1 || !options[0].id) {
    throw new Error('Expected a unique matching priority option.');
  }
  if (!apply) return plan;
  const result=await graphql(writePriority,{project:project.id,item:card.id,field:field.id,option:options[0].id});
  if (result?.updateProjectV2ItemFieldValue?.projectV2Item?.id!==card.id) {
    throw new Error('GitHub did not confirm the priority update.');
  }
  return {decision:'updated',value:plan.value};
}

async function cli() {
  const [number,mode,...extra]=process.argv.slice(2);
  if (!/^\d+$/.test(number??'') || extra.length || (mode!==undefined && mode!=='--apply')) {
    throw new Error('Usage: node scripts/project-priority.mjs ISSUE [--apply]');
  }
  const token=process.env.STREBIVO_PROJECT_TOKEN;
  if (!token) throw new Error('A Projects credential must be configured before running.');
  const graphql=async(query,variables)=>{
    const response=await fetch('https://api.github.com/graphql',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{authorization:'Bearer '+token,'content-type':'application/json'},
      body:JSON.stringify({query,variables}),
    });
    if (!response.ok) throw new Error(`GitHub API rejected the request (HTTP ${response.status}).`);
    const body=await response.json();
    if (body.errors?.length || !body.data) throw new Error('GitHub GraphQL rejected the request.');
    return body.data;
  };
  const result=await syncProjectPriority({graphql,issueNumber:Number(number),apply:mode==='--apply'});
  console.log(JSON.stringify(result));
  if (result.decision==='reject') process.exitCode=1;
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  await cli().catch(error=>{console.error(error.message);process.exitCode=1;});
}
