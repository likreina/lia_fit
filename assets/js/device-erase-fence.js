// One origin-wide lock for erase and startup coordination. A Web Lock does not
// keep an older build out by itself: depend on an independently established
// startup barrier and verify the worker's uncontrolled-window census again.
import {onlyDiaryWindow} from './device-census.js';

export const DEVICE_ERASE_LOCK='strebivo:device-erase:v1';

export async function withDeviceEraseFence({
  locks=globalThis.navigator?.locks,
  census=onlyDiaryWindow,
  currentScope,
  scope,
  quiesce,
  run,
}={}){
  if(!locks?.request||typeof currentScope!=='function'||typeof scope!=='string'||!scope||
     typeof quiesce!=='function'||typeof run!=='function')return false;
  try{
    return await locks.request(DEVICE_ERASE_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock||currentScope()!==scope||await census()!==true)return false;
      // Adapter may enter a runtime guard only when the active workout, form
      // draft, sync and media writers cannot race; no lazy fallback is allowed.
      const paused=await quiesce(scope);
      if(!paused||typeof paused.verify!=='function'||typeof paused.release!=='function')return false;
      let ended=false;
      const verify=async()=>!ended&&currentScope()===scope&&await paused.verify()===true&&
        await census()===true&&!ended&&currentScope()===scope;
      try{
        if(!await verify())return false;
        return await run({scope,verify});
      }finally{
        ended=true;
        await paused.release();
      }
    });
  }catch{return false;}
}
