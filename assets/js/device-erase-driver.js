import {newDeviceEraseJournal,Q16_COMPONENT_ORDER,transitionDeviceErase} from './device-erase-journal.js';

const token=value=>typeof value==='string'&&/^[a-z0-9-]{1,100}$/.test(value);
const operation=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const phases=new Set(['fence-required','pause-required','component-ready','component-in-progress','recovery-required','verify-complete','complete-paused','verification-blocked']);
const blocked=()=>({state:'blocked'});
function sameRecord(a,b){
  if(!a||!b||a.operation!==b.operation||!a.journal||!b.journal)return false;
  const ak=Object.keys(a.journal),bk=Object.keys(b.journal);
  return ak.length===bk.length&&ak.every(key=>Object.hasOwn(b.journal,key)&&a.journal[key]===b.journal[key]);
}

function trustedRecord(value,id){
  const j=value?.journal;
  const seed=j&&newDeviceEraseJournal(j);
  if(!seed||Object.keys(value).length!==2||value.operation!==id.operation||j.scopeToken!==id.scopeToken
    ||Object.keys(j).length!==Object.keys(seed).length||Object.keys(seed).some(key=>!Object.hasOwn(j,key))
    ||j.version!==1||!phases.has(j.phase)||j.confirmed!==true||!['skip','saved'].includes(j.backup)
    ||j.unsyncedAccepted!==!!j.queuedCount||!Number.isSafeInteger(j.revision)||j.revision<3
    ||!Number.isInteger(j.step)||j.step<0||j.step>Q16_COMPONENT_ORDER.length
    ||(j.fence!==null&&!token(j.fence))||(j.retiredFence!==null&&!token(j.retiredFence)))return false;
  const early=j.phase==='fence-required'||j.phase==='pause-required';
  if(early)return j.paused===false&&j.step===0&&j.resume===null&&(j.phase==='fence-required'?j.fence===null:token(j.fence));
  if(j.paused!==true)return false;
  const finished=j.step===Q16_COMPONENT_ORDER.length;
  if(j.phase==='recovery-required')return j.fence===null&&token(j.retiredFence)&&j.resume===(finished?'verify-complete':'component-ready');
  return j.resume===null&&
    (finished?['verify-complete','complete-paused','verification-blocked'].includes(j.phase)
      :['component-ready','component-in-progress'].includes(j.phase))&&
    (j.phase==='verification-blocked'?j.fence===null:token(j.fence));
}

// Pure orchestration around caller-provided adapters. The opaque lease must
// continuously exclude legacy/suspended/other writers until the call settles;
// adapters of mutating operations must themselves enforce that lease and bind
// both scope and operation. A last-minute status probe is not a writer lock.
// readJournal returns {state:'absent'} or {state:'found',record}; unreadable is
// neither. CAS compares the complete previous record (null means absent).
// eraseComponent is idempotent and may only erase its selected scope. Inspect
// methods return booleans, never record contents. No browser adapters live here.
export function createDeviceEraseDriver(adapter){
  const identity=value=>token(value?.scopeToken)&&operation(value?.operation)
    ?Object.freeze({scopeToken:value.scopeToken,operation:value.operation}):null;
  const event=(record,type,extra)=>transitionDeviceErase(record.journal,{
    ...extra,type,scopeToken:record.journal.scopeToken,expectedRevision:record.journal.revision
  });
  async function proof(id,lease){
    const p=await adapter.prove(id,lease);
    if(p?.scopeToken!==id.scopeToken||p.operation!==id.operation||!token(p.fence)
      ||p.exclusive!==true||p.legacyWritersExcluded!==true||p.noOtherWriter!==true)return null;
    return p;
  }
  const pauseProof=p=>p?.pauseReadBack===true&&p.pausePersistsOnRestart===true&&p.cloudWritesBlocked===true;
  const sourceProof=(p,j)=>p?.sourceRevision===j.sourceRevision&&p.queueCount===j.queuedCount&&p.noActiveWork===true;
  async function save(id,lease,previous,journal,guard,allowAbsent=false){
    const p=await proof(id,lease);
    if(!p||!guard(p))return false;
    const next=Object.freeze({operation:id.operation,journal});
    const observed=await adapter.readJournal(id);
    if(previous?observed?.state!=='found'||!sameRecord(observed.record,previous)
      :!allowAbsent||observed?.state!=='absent')return false;
    const refreshed=await proof(id,lease);
    if(!refreshed||refreshed.fence!==p.fence||!guard(refreshed))return false;
    if(await adapter.compareAndSwap(id,lease,previous,next)!==true)return false;
    const readBack=await adapter.readJournal(id);
    return readBack?.state==='found'&&sameRecord(readBack.record,next);
  }
  async function begin(request,lease){
    const id=identity(request);
    if(!id)return blocked();
    let journal=newDeviceEraseJournal(request);
    if(!journal)return blocked();
    const advance=(type,extra)=>{
      const next=event({journal},type,extra);
      if(next.accepted)journal=next.state;
      return next.accepted;
    };
    // The offer/choices and typed text are consumed in memory only. The first
    // durable entry has no user-entered text, target keys, or record contents.
    if(!advance('show-backup-offer',request.offer)||!advance('record-backup-choice',request.backup)
      ||(journal.queuedCount&&!advance('confirm-pending-loss',request.pending))
      ||!advance('confirm-scope',{text:request.typed,sourceRevision:request.sourceRevision,queueCount:request.queuedCount}))return blocked();
    try{
      return await save(id,lease,null,journal,p=>sourceProof(p,journal),true)?{state:'progress'}:blocked();
    }catch{return blocked();}
  }

  async function advance(input,lease){
    const id=identity(input);
    if(!id)return blocked();
    try{
      const current=await adapter.readJournal(id);
      if(current?.state!=='found'||!trustedRecord(current.record,id))return blocked();
      const record=Object.freeze({operation:id.operation,journal:Object.freeze({...current.record.journal})});
      const j=record.journal;
      if(j.phase==='verification-blocked')return blocked();
      const first=await proof(id,lease);
      if(!first)return blocked();
      const onThisLease=p=>p.fence===first.fence;
      const original=p=>onThisLease(p)&&sourceProof(p,j);
      const paused=p=>onThisLease(p)&&pauseProof(p);
      const persist=async(type,extra,guard)=>{
        const r=event(record,type,extra);
        if(!r.accepted||!await save(id,lease,record,r.state,guard))return blocked();
        if(r.state.phase==='verification-blocked')return blocked();
        return {state:r.state.phase==='complete-paused'?'complete-paused':'progress'};
      };
      if(j.phase==='fence-required')return original(first)?await persist('prove-fence',first,original):blocked();
      if(j.phase==='pause-required'){
        if(!original(first))return blocked();
        if(first.fence!==j.fence)return await persist('renew-before-pause',first,original);
        const persisted=await adapter.readJournal(id);
        const p=await proof(id,lease);
        if(!p||!original(p)||persisted?.state!=='found'||!sameRecord(record,persisted.record))return blocked();
        if(!pauseProof(p)&&await adapter.ensurePause(id,lease)!==true)return blocked();
        const verified=await proof(id,lease);
        return verified&&original(verified)&&pauseProof(verified)
          ?await persist('verify-persistent-pause',verified,now=>original(now)&&pauseProof(now)):blocked();
      }
      if(!paused(first))return blocked();
      if(j.phase==='complete-paused')return {state:'complete-paused'};
      if(j.phase==='recovery-required'){
        if(await adapter.protectedIntact(id,lease)!==true)return blocked();
        return await persist('recover-fence',{...first,validJournalReadBack:true,siblingsIntact:true},paused);
      }
      if(first.fence!==j.fence)return await persist('lost-fence',{fence:j.fence},paused);
      const component=Q16_COMPONENT_ORDER[j.step];
      if(j.phase==='component-ready')return await persist('prepare-component',{...first,component},paused);
      if(j.phase==='component-in-progress'){
        if(await adapter.protectedIntact(id,lease)!==true)return blocked();
        const persisted=await adapter.readJournal(id);
        const p=await proof(id,lease);
        if(!p||!paused(p)||persisted?.state!=='found'||!sameRecord(record,persisted.record))return blocked();
        if(await adapter.eraseComponent(id,lease,component)!==true)
          return await persist('component-failed',{...p,component},paused);
        if(await adapter.componentTargetsAbsent(id,lease,component)!==true||await adapter.protectedIntact(id,lease)!==true)
          return await persist('component-failed',{...p,component},paused);
        return await persist('verify-component',{...p,component,allComponentTargetsAbsent:true,protectedIntact:true},paused);
      }
      const allScopedTargetsAbsent=await adapter.allTargetsAbsent(id,lease)===true;
      const protectedIntact=await adapter.protectedIntact(id,lease)===true;
      return await persist('verify-all',{...first,allScopedTargetsAbsent,protectedIntact},paused);
    }catch{return blocked();}
  }
  return Object.freeze({begin,advance});
}
