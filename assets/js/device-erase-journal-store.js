// Protected control data, deliberately not a lia_* key. Operations must run
// under the shared origin writer barrier; do not use this as a lock.
const PREFIX='strebivo:device-erase-journal:v1:stable:';
const profileOK=p=>typeof p==='string'&&/^(?:main|test|p-[a-z0-9]+)$/.test(p);
const operationOK=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const same=(a,b)=>a!==undefined&&b!==undefined&&JSON.stringify(a)===JSON.stringify(b);

export function openDeviceEraseJournalStore({storage,profile,hasLease}={}){
  if(!profileOK(profile)||!storage||typeof hasLease!=='function')return null;
  const key=PREFIX+profile;
  const bound=(id,record)=>id.scopeToken===profile&&operationOK(id.operation)&&
    record?.operation===id.operation&&record.journal?.scopeToken===profile;
  function current(){
    const raw=storage.getItem(key);
    return raw===null?null:JSON.parse(raw);
  }
  function readJournal(id){
    if(id?.scopeToken!==profile||!operationOK(id?.operation))return {state:'blocked'};
    try{
      const value=current();
      // Keep corrupt/past/foreign records as evidence. Do not silently replace.
      if(value===null&&storage.getItem(key)===null)return {state:'absent'};
      return bound(id,value)?{state:'found',record:value}:{state:'blocked'};
    }catch{return {state:'blocked'};}
  }
  function compareAndSwap(id,lease,previous,next){
    try{
      if(!id||!bound(id,next)||hasLease(lease,id)!==true)return false;
      const observed=readJournal(id);
      if(previous===null?observed.state!=='absent':observed.state!=='found'||!same(observed.record,previous))return false;
      if(hasLease(lease,id)!==true)return false;
      storage.setItem(key,JSON.stringify(next));
      const after=readJournal(id);
      return after.state==='found'&&same(after.record,next);
    }catch{return false;}
  }
  return Object.freeze({readJournal,compareAndSwap});
}

// Чтение без знания номера операции — чтобы после перезапуска продолжить начатое.
export function peekDeviceEraseJournal(storage,profile){
  if(!profileOK(profile))return 'unreadable';
  try{
    const raw=storage.getItem(PREFIX+profile);
    if(raw===null)return null;
    const record=JSON.parse(raw);
    return operationOK(record?.operation)&&record.journal?.scopeToken===profile?record:'unreadable';
  }catch{return 'unreadable';}
}
export function dropDeviceEraseJournal(storage,profile){
  if(!profileOK(profile))return false;
  try{storage.removeItem(PREFIX+profile);return storage.getItem(PREFIX+profile)===null;}catch{return false;}
}
