// Хранилище данных — файл data.json в ПРИВАТНОМ репозитории lia_fit-data (GitHub Contents API).
// Код сайта публичный, а дневник — нет: читать и писать его можно только с ключом владельца.
// Пока у ключа нет доступа к lia_fit-data, дневник открывается только для просмотра из старого места
// (публичный lia_fit), а изменения копятся на устройстве и уйдут, когда доступ появится.
import {b64e} from './core.js';

export const GH={o:'likreina',r:'lia_fit-data',p:'data.json',branch:'main'};
export const api=(r=GH.r)=>`https://api.github.com/repos/${GH.o}/${r}/contents/${GH.p}`;

const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:null;
const fail=r=>{const e=new Error('GitHub '+r.status);e.status=r.status;throw e};

function parse(bytes){const d=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(Array.isArray(d))return {workouts:d,body:null,muscles:null,machines:null,profile:null,food:null,water:null};
  if(!d||!Array.isArray(d.workouts)||[d.v,d.version].some(v=>v!=null&&![1,2].includes(v)))throw new Error('bad data');
  const mu=d.muscles&&typeof d.muscles==='object'&&!Array.isArray(d.muscles)?d.muscles:null;
  return {workouts:d.workouts,body:Array.isArray(d.body)?d.body:null,muscles:mu,machines:Array.isArray(d.machines)?d.machines:null,
    profile:obj(d.profile),food:Array.isArray(d.food)?d.food:null,water:obj(d.water)}}
// Contents object returns metadata only over 1 MiB. Read the immutable Git object,
// never the moving branch a second time. Size limits apply to decoded UTF-8.
const MiB=1024*1024;
export const storageWarning = bytes => bytes>=80*MiB;
export function checkSize(bytes){
  if(bytes>100*MiB)throw Object.assign(new Error('File too large'),{status:413});
}
function decode(j){
  if(!j.content || (j.encoding && j.encoding!=='base64'))throw new Error('Missing content');
  const encoded=j.content.replace(/\s/g,'');
  if(!encoded || encoded.length%4)throw new Error('Incomplete content');
  const size=encoded.length/4*3-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0);
  checkSize(size);
  if(j.size!=null && j.size!==size)throw new Error('Size mismatch');
  const bytes=new Uint8Array(size);
  for(let i=0;i<encoded.length;i+=65536){
    const chunk=atob(encoded.slice(i,i+65536));
    for(let k=0;k<chunk.length;k++)bytes[i*3/4+k]=chunk.charCodeAt(k);
  }
  return bytes;
}
export async function getRemote(tok,knownSha){
  if(GH.demo)return {data:structuredClone(GH.demo),sha:'demo',legacy:false};
  const headers={Accept:'application/vnd.github.object+json'};
  if(tok)headers.Authorization='Bearer '+tok;
  const r=await fetch(api()+'?ref='+GH.branch,{headers,cache:'no-store'});
  // Only a new secondary profile may create a previously absent file.
  if(r.status===404 && GH.p!=='data.json' && !knownSha)return {data:null,sha:null,legacy:false};
  if(!r.ok)fail(r);
  const meta=await r.json(),sha=meta.sha;
  if(typeof sha!=='string'||!sha.trim())throw new Error('Missing SHA');
  checkSize(meta.size);
  if(knownSha===sha)return {unchanged:true,sha};
  let payload=meta;
  if(meta.encoding==='none'){
    if(!/^[a-f0-9]{40}$/.test(sha))throw new Error('Invalid blob SHA');
    const blob=await fetch(`https://api.github.com/repos/${GH.o}/${GH.r}/git/blobs/${sha}`,{
      headers:{...headers,Accept:'application/vnd.github+json'},cache:'no-store'});
    if(!blob.ok)fail(blob);
    payload=await blob.json();
    if(payload.sha!==sha || payload.encoding!=='base64')throw new Error('Unexpected blob');
  }
  const bytes=decode(payload);
  if(meta.size!=null && meta.size!==bytes.length)throw new Error('Incomplete blob');
  return {data:parse(bytes),sha,bytes:bytes.length,legacy:false};
}

export async function putRemote(tok,st,sha){
  if(GH.demo)return;
  if(!sha && GH.p==='data.json')throw new Error('Missing base SHA');
  const json=JSON.stringify({v:2,workouts:st.workouts,body:st.body,muscles:st.muscles||{},machines:st.machines||[],profile:st.profile||{},food:st.food||[],water:st.water||{}});
  checkSize(new TextEncoder().encode(json).length);
  const body={message:'Дневник: обновление '+new Date().toLocaleString('ru-RU'),content:b64e(json),branch:GH.branch};
  if(sha)body.sha=sha;
  const r=await fetch(api(),{method:'PUT',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)fail(r);
  const updated=(await r.json())?.content?.sha;
  if(typeof updated!=='string'||!updated.trim())throw new Error('Unconfirmed write');
  return updated;
}
