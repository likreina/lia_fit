import {deviceStoreInventory} from './device-store-inventory.js';

// A plan enumerates only already present names, not values. No I/O. TEST build
// storage has a shared IndexedDB legacy identity and is not safe for this path.
export function planDeviceErase(scope, present){
  const check=deviceStoreInventory(scope);
  if(scope?.channel!=='stable'||!check.supported||!Array.isArray(present))return null;
  const match=(kind,...args)=>kind==='local'?check.classifyLocalStorage(args[0])
    :kind==='record'?check.classifyIndexedDbKey(...args)
    :kind==='media'?check.classifyMediaStore(...args):'unknown';
  const out={snapshots:[], 'live-drafts':[], media:[], 'profile-state':[], 'queue-and-recovery':[]};
  const seen=new Set();
  for(const entry of present){
    if(!entry||!Array.isArray(entry)||entry.some(part=>typeof part!=='string'))return null;
    const [kind,first,second,key]=entry;
    const correctLength=kind==='local'?2:kind==='record'?4:kind==='media'?3:0;
    if(entry.length!==correctLength)return null;
    const ownership=match(...entry);
    if(ownership!=='current-profile-data'&&ownership!=='current-profile-preference')continue;
    const identity=JSON.stringify(entry);
    if(seen.has(identity))continue;
    seen.add(identity);
    const plain=first.split(':').at(-1);
    const group=kind==='media'?'media':kind==='record'?first==='lia'?'live-drafts'
      :key.startsWith('pending:')||key.startsWith('restore-undo:')?'queue-and-recovery':'snapshots'
      :['lia_draft','lia_live','lia_actlive'].includes(plain)||plain.startsWith('lia_sport_round_')?'live-drafts'
      :['lia_pend','lia_restore_tx','lia_restore_undo'].includes(plain)?'queue-and-recovery':'profile-state';
    out[group].push(Object.freeze(kind==='local'?[kind,first]:kind==='media'?[kind,first,second]:[kind,first,second,key]));
  }
  for(const group of Object.values(out))Object.freeze(group);
  return Object.freeze(out);
}
