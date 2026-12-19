import {onlyDiaryWindow} from './device-census.js';
import {readDevicePause} from './device-erase-pause.js';

// All startup and mutation paths on one origin MUST share this version-stable
// lock name, across profiles, app channels and builds. A per-profile or per-
// release name lets unrecognized writers bypass an exclusive operation.
export const DEVICE_WRITER_LOCK='strebivo:origin:diary-writers';
const blocked=()=>({state:'blocked'});
const allowedProfile=value=>typeof value==='string'&&/^(main|test|p-[a-z0-9]+)$/.test(value);
const buildId=value=>typeof value==='string'&&/^[a-f0-9]{10}$/.test(value);

// Feature integration contract (not a promise about existing deployments):
// * before *any* diary reads/replay/network/writes, participating pages acquire
//   startup's shared lock, then check the selected persistent pause marker;
// * the startup callback holds that lock for the full lifetime of every one of
//   its pending writers; it does not spawn detached work past callback return;
// * before exclusive use, this window has stopped its writers and must report
//   idle independently (queued data can remain, no in-flight/hydrating writer);
// * compatibleOrigin is a trusted deployment assertion, not a UI setting or a
//   statement inferred from census. It must rule out legacy documents served
//   by cached/pending navigation, BFCache or rollback and off-protocol workers.
// No current STREBIVO deployment has been wired or asserted compatible here.
export function createDeviceWriterBarrier({
  locks=globalThis.navigator?.locks, worker=globalThis.navigator?.serviceWorker,
  storage=()=>globalThis.localStorage, nonce=()=>globalThis.crypto.randomUUID(),
  scope, build, compatibleOrigin=()=>false, runtimeIdle=()=>false, census=onlyDiaryWindow
}={}){
  const hold=(mode,callback)=>locks.request(DEVICE_WRITER_LOCK,
    mode==='exclusive'?{mode,ifAvailable:true}:{mode},callback);
  let localStartup=false;

  async function startup(profile,writer){
    if(!allowedProfile(profile)||typeof writer!=='function'||typeof locks?.request!=='function')return blocked();
    try{
      return await hold('shared',async lock=>{
        if(lock?.name!==DEVICE_WRITER_LOCK||lock.mode!=='shared'||localStartup)return blocked();
        const pause=readDevicePause(storage(),profile);
        if(pause.state==='paused')return {state:'paused'};
        if(pause.state!=='none')return blocked();
        localStartup=true;
        try{await writer();return {state:'returned'};}finally{localStartup=false;}
      });
    }catch{return blocked();}
  }

  async function withExclusive(work){
    if(typeof work!=='function'||!buildId(build)||typeof scope!=='string'||!scope.endsWith('/')||
      typeof locks?.request!=='function'||typeof worker?.getRegistration!=='function'||
      typeof worker.addEventListener!=='function'||typeof worker.removeEventListener!=='function')return blocked();
    try{
      return await hold('exclusive',async lock=>{
        if(lock?.name!==DEVICE_WRITER_LOCK||lock.mode!=='exclusive'||localStartup||!worker.controller)return blocked();
        const pinned=worker.controller;
        let held=true;
        const changed=()=>{held=false;};
        worker.addEventListener('controllerchange',changed);
        try{
          const fence=nonce();
          if(typeof fence!=='string'||!/^[a-f0-9-]{36}$/.test(fence))return blocked();
          const verify=async()=>{
            if(!held)return false;
            try{
              if(worker.controller!==pinned||await compatibleOrigin({scope,build})!==true||
                localStartup||await runtimeIdle()!==true)return changed(),false;
              const reg=await worker.getRegistration(scope+'app/');
              if(reg?.scope!==scope||reg.active!==pinned||reg.installing||reg.waiting||
                !held||worker.controller!==pinned)return changed(),false;
              if(await census({worker,build,nonce:nonce()})!==true||!held||worker.controller!==pinned||
                await runtimeIdle()!==true||!held||worker.controller!==pinned)return changed(),false;
              return true;
            }catch{changed();return false;}
          };
          if(!await verify())return blocked();
          // Do not expose a stable 'safe' boolean: adapters must keep this
          // callback/lock alive and re-check immediately at each mutation.
          const lease=Object.freeze({fence,verify});
          const value=await work(lease);
          return held?{state:'returned',value}:blocked();
        }finally{held=false;worker.removeEventListener('controllerchange',changed);}
      });
    }catch{return blocked();}
  }
  return Object.freeze({startup,withExclusive});
}
