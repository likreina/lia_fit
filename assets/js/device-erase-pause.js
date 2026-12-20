// Separate from profile-mapped lia_* keys and excluded from erase inventory.
// An untrusted or unreadable marker is a stop, not permission to resume sync.
const prefix='strebivo:device-pause:v1:stable:';
const profileId=value=>typeof value==='string'&&(/^(main|test|p-[a-z0-9]+)$/).test(value);
const operationId=value=>typeof value==='string'&&(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/).test(value);
export function readDevicePause(storage,profile){
  if(!profileId(profile))return {state:'blocked'};
  try{
    const raw=storage.getItem(prefix+profile);
    if(raw===null)return {state:'none'};
    const marker=JSON.parse(raw);
    if(marker?.version===1&&marker.profile===profile&&operationId(marker.operation))
      return {state:'paused',operation:marker.operation};
  }catch{ /* unknown storage is not safe to resume */ }
  return {state:'blocked'};
}

// These two mutations require the owning caller's exclusive startup/writer
// barrier. This module does not acquire a lock or permit any other mutations.
export function writeDevicePause(storage,profile,operation){
  if(!operationId(operation))return false;
  const before=readDevicePause(storage,profile);
  if(before.state==='paused')return before.operation===operation;
  if(before.state!=='none')return false;
  try{
    storage.setItem(prefix+profile,JSON.stringify({version:1,profile,operation}));
    const after=readDevicePause(storage,profile);
    return after.state==='paused'&&after.operation===operation;
  }catch{return false;}
}
export function clearDevicePause(storage,profile,operation){
  const before=readDevicePause(storage,profile);
  if(before.state!=='paused'||before.operation!==operation)return false;
  try{
    storage.removeItem(prefix+profile);
    return readDevicePause(storage,profile).state==='none';
  }catch{return false;}
}
