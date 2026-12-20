import {reconcile,setOnTouch} from '../vault.js';
export function createVaultSync({getPersistence,getVault,change,onPull}){
let vBusy=false,vTimer=0;
async function vaultSync(){const persistence=getPersistence();if(!persistence.token||vBusy||persistence.syncing)return;vBusy=true;
  try{const r=await reconcile(persistence.token,getVault());
    if(r?.pulled)onPull()
    else if(r?.push)change({t:'prof',p:{vault:r.push}});
    else if(r?.failed)console.warn('vault: не удалось расшифровать — другой ключ')}
  catch(e){console.warn('vault',e)}finally{vBusy=false}}
  function bindTouch(){setOnTouch(()=>{clearTimeout(vTimer);vTimer=setTimeout(vaultSync,1200)})}
  return {sync:vaultSync,bindTouch};
}
