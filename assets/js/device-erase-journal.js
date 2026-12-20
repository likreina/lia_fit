// Q16 protocol model ONLY. No adapter, storage, runtime wiring or deletion.
// The caller would have to persist each accepted transition with compare-and-swap,
// then separately prove an enforceable exclusive writer fence across app versions.
export const Q16_COMPONENT_ORDER=Object.freeze(['snapshots','live-drafts','media','profile-state','queue-and-recovery']);
const WORDS=Object.freeze({ru:'УДАЛИТЬ',en:'DELETE',de:'LÖSCHEN'});
export const deviceEraseWord=locale=>Object.hasOwn(WORDS,locale)?WORDS[locale]:null;
const token=x=>typeof x==='string'&&/^[a-z0-9-]{1,100}$/.test(x);
const paused=e=>e.pauseReadBack===true&&e.pausePersistsOnRestart===true&&e.cloudWritesBlocked===true;
const exclusive=e=>token(e.fence)&&e.exclusive===true&&e.legacyWritersExcluded===true&&e.noOtherWriter===true;

export function newDeviceEraseJournal({scopeToken,sourceRevision,queuedCount,locale='ru'}={}){
  if(!deviceEraseWord(locale)||!token(scopeToken)||!token(sourceRevision)||!Number.isSafeInteger(queuedCount)||queuedCount<0) return null;
  // Opaque tokens come from a future authoritative scope resolver, not a user ID.
  return Object.freeze({version:1,revision:0,phase:'offer-required',scopeToken,sourceRevision,queuedCount,locale,step:0,
    backup:null, unsyncedAccepted:false, confirmed:false, paused:false, fence:null, retiredFence:null, resume:null});
}

export function transitionDeviceErase(j,e){
  const unchanged=reason=>({accepted:false, reason, state:j});
  if(j?.version!==1||!e||e.expectedRevision!==j.revision||e.scopeToken!==j.scopeToken) return unchanged('stale-or-outside-scope');
  const next=patch=>({accepted:true, state:Object.freeze({...j,...patch,revision:j.revision+1})});
  const stillFenced=()=>e.fence===j.fence&&exclusive(e)&&paused(e);
  const stepMatches=()=>e.component===Q16_COMPONENT_ORDER[j.step];
  switch(j.phase){
  case 'offer-required':
    if(e.type==='show-backup-offer'&&e.localBackup===true&&e.mediaSeparateNotice===true&&e.pendingExportMentioned===true)
      return next({phase:'backup-decision'});
    break;
  case 'backup-decision':
    if(e.type==='record-backup-choice'&&(e.choice==='saved'&&e.exportSucceeded===true||e.choice==='skip'&&e.explicitSkip===true))
      return next({backup:e.choice,phase:j.queuedCount?'queue-confirmation':'typed-confirmation'});
    break;
  case 'queue-confirmation':
    if(e.type==='confirm-pending-loss'&&e.queueCount===j.queuedCount&&e.sourceRevision===j.sourceRevision&&e.explicitLoss===true)
      return next({unsyncedAccepted:true,phase:'typed-confirmation'});
    break;
  case 'typed-confirmation':
    if(e.type==='confirm-scope'&&e.text===deviceEraseWord(j.locale??'ru')&&e.sourceRevision===j.sourceRevision&&e.queueCount===j.queuedCount)
      return next({confirmed:true,phase:'fence-required'});
    break;
  case 'fence-required':
    if(e.type==='prove-fence'&&exclusive(e)&&e.sourceRevision===j.sourceRevision&&e.queueCount===j.queuedCount&&e.noActiveWork===true)
      return next({fence:e.fence,phase:'pause-required'});
    break;
  case 'pause-required':
    // A restart can happen after the pause marker is written but before the
    // journal can record it. No target has been touched in this phase.
    if(e.type==='renew-before-pause'&&exclusive(e)&&e.fence!==j.fence&&e.sourceRevision===j.sourceRevision
      &&e.queueCount===j.queuedCount&&e.noActiveWork===true)
      return next({fence:e.fence,retiredFence:j.fence});
    if(e.type==='verify-persistent-pause'&&stillFenced()&&e.sourceRevision===j.sourceRevision&&e.queueCount===j.queuedCount&&e.noActiveWork===true)
      return next({paused:true,phase:'component-ready'});
    // No component started. Recheck the original scope/revision on a fresh run.
    break;
  case 'component-ready':
    // Persist this marker before a future adapter runs a component.
    if(e.type==='prepare-component'&&stillFenced()&&stepMatches())
      return next({phase:'component-in-progress'});
    break;
  case 'component-in-progress':
    if(e.type==='verify-component'&&stillFenced()&&stepMatches()&&e.allComponentTargetsAbsent===true&&e.protectedIntact===true)
      return next({step:j.step+1,phase:j.step+1===Q16_COMPONENT_ORDER.length?'verify-complete':'component-ready'});
    if(e.type==='component-failed'&&e.fence===j.fence&&stepMatches())
      return next({phase:'recovery-required',retiredFence:j.fence,fence:null,resume:'component-ready'});
    break;
  case 'verify-complete':
    if(e.type==='verify-all'&&stillFenced()){
      if(e.allScopedTargetsAbsent===true&&e.protectedIntact===true)
        return next({phase:'complete-paused'});
      // Missing/unknown checks after partial completion do not imply success.
      return next({phase:'verification-blocked',fence:null});
    }
    break;
  case 'recovery-required':
    if(e.type==='recover-fence'&&exclusive(e)&&e.fence!==j.retiredFence&&paused(e)&&e.validJournalReadBack===true&&e.siblingsIntact===true)
      return next({fence:e.fence,phase:j.resume,resume:null});
    break;
  default:
    break;
  }
  if(e.type==='lost-fence'&&j.paused&&['component-ready','component-in-progress','verify-complete'].includes(j.phase)&&e.fence===j.fence)
    return next({phase:'recovery-required',retiredFence:j.fence,fence:null,resume:j.phase==='verify-complete'?'verify-complete':'component-ready'});
  return unchanged('prerequisite-not-proven');
}
