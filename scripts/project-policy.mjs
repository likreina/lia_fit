// Dry-run planning only. No network access, GitHub writes or token reads.
const priority=/^P[0-3]$/;
const sha=/^[0-9a-f]{40}$/i;
const repoName=/^[a-z\d_.-]+\/[a-z\d_.-]+$/i;
const validStatus=new Set(['Backlog','Ready','In Progress','Review','QA','Owner Acceptance','Done','Blocked']);
const statusGraph={
  Backlog:['Ready','Blocked'],
  Ready:['In Progress','Backlog','Blocked'],
  'In Progress':['Review','Ready','Blocked'],
  Review:['QA','In Progress','Blocked'],
  QA:['Owner Acceptance','In Progress','Blocked'],
  'Owner Acceptance':['Done','In Progress','Blocked'],
  Blocked:['Ready','In Progress'],
};
const protect=new Set(['Owner Acceptance','Done']);

export function projectPriority(labels,current=null) {
  const names=[...new Set((Array.isArray(labels)?labels:[]).map(x=>typeof x==='string'?x:x?.name)
    .filter(x=>typeof x==='string'&&priority.test(x)))].sort();
  if (!names.length) return {decision:'no-op',reason:'no-priority-label'};
  if (names.length!==1) return {decision:'reject',reason:'conflicting-priority-labels',labels:names};
  return current===names[0]?{decision:'no-op',reason:'already-set'}:{decision:'propose',value:names[0]};
}

// The caller would need to attest the event was verified by the trusted runner.
// A user comment, free-text body or a dry-run fixture is not that attestation.
export function projectStatus(event,policy,ledger=new Set()) {
  const reject=reason=>({decision:'reject',reason});
  if (!event||!policy||!repoName.test(policy.repository||'')||
    event.repository!==policy.repository||event.source!=='verified-github-event') return reject('unverified-source');
  if (typeof event.deliveryId!=='string'||!event.deliveryId||event.deliveryId.length>120) return reject('invalid-delivery');
  if (ledger.has(event.deliveryId)) return {decision:'no-op',reason:'already-processed'};
  if (!validStatus.has(event.from)||!validStatus.has(event.to)) return reject('unknown-status');
  if (event.closed||event.from==='Done') return reject('closed-item');
  if (event.from===event.to) return {decision:'no-op',reason:'already-set'};
  if (!statusGraph[event.from]?.includes(event.to)) return reject('disallowed-transition');
  if (!Number.isSafeInteger(event.actorId) || event.actorId<=0) return reject('unverified-actor');
  const member=Array.isArray(policy.members)&&policy.members.includes(event.actorId);
  const editor=Array.isArray(policy.owners)&&policy.owners.includes(event.actorId);
  if (!editor&&(!member||protect.has(event.to)||protect.has(event.from))) return reject('actor-not-authorized');
  return {decision:'propose',operation:{from:event.from,to:event.to,deliveryId:event.deliveryId}};
}

export function releaseList({tag,entries=[]}) {
  if(typeof tag!=='string'||!/^[\w./-]{1,100}$/.test(tag)) throw new Error('Invalid tag');
  if(!Array.isArray(entries)) throw new Error('Invalid entries');
  const matched=new Map(),conflicts=new Set();
  for (const x of entries) {
    if (!x||x.tag!==tag||x.status!=='owner-accepted'||typeof x.sha!=='string'||!sha.test(x.sha)||
      !Number.isSafeInteger(x.pr)||x.pr<1||typeof x.acceptedBy!=='string'||!x.acceptedBy.trim()) continue;
    const normalized={pr:x.pr,sha:x.sha.toLowerCase(),acceptedBy:x.acceptedBy.trim(),
      limitations:[...new Set((Array.isArray(x.limitations)?x.limitations:[]).filter(y=>typeof y==='string'&&y.trim()).map(y=>y.trim()))].sort()};
    const before=matched.get(x.pr);
    if(before&&(before.sha!==normalized.sha||before.acceptedBy!==normalized.acceptedBy)) {conflicts.add(x.pr);continue;}
    if(before) normalized.limitations=[...new Set([...before.limitations,...normalized.limitations])].sort();
    matched.set(x.pr,normalized);
  }
  return {tag,included:[...matched.values()].filter(x=>!conflicts.has(x.pr)).sort((a,b)=>a.pr-b.pr),conflicts:[...conflicts].sort((a,b)=>a-b)};
}

export function recordDefect(index,entry) {
  const fields=['key','build','repro','expected','actual','regression','rechecked'];
  if (!entry||!fields.every(key=>typeof entry[key]==='string'&&entry[key].trim())) throw new Error('Incomplete defect evidence');
  const guard=/^[a-z0-9][a-z0-9_.-]{2,80}$/i;
  if (!guard.test(entry.key)) throw new Error('Invalid defect key');
  const current=index.find(x=>x.key===entry.key), observation=Object.fromEntries(fields.slice(1).map(k=>[k,entry[k].trim()]));
  const prior=current?.observations||[];
  if(prior.some(x=>JSON.stringify(x)===JSON.stringify(observation)))return index;
  const next={key:entry.key,observations:[...prior,observation]};
  return current?index.map(x=>x===current?next:x):[...index,next];
}

// Accept curated local observations, not the contents of a live issue or diary.
export function defectRegister({entries}={}) {
  if (!Array.isArray(entries) || entries.length>2000) throw new Error('Invalid defect observations');
  let index=[];
  for (const [i,entry] of entries.entries()) {
    try {
      if (!entry || typeof entry.key!=='string') throw new Error('Invalid defect key');
      index=recordDefect(index,{...entry,key:entry.key.trim().toLowerCase()});
    } catch (e) {
      throw new Error(`Observation ${i+1}: ${e.message}`,{cause:e});
    }
  }
  return {defects:index.sort((a,b)=>a.key.localeCompare(b.key))};
}
