// Хранилище данных — файл data.json в ПРИВАТНОМ репозитории lia_fit-data (GitHub Contents API).
// Код сайта публичный, а дневник — нет: читать и писать его можно только с ключом владельца.
// Пока у ключа нет доступа к lia_fit-data, дневник открывается только для просмотра из старого места
// (публичный lia_fit), а изменения копятся на устройстве и уйдут, когда доступ появится.
import {b64e,b64d} from './core.js';

export const GH={o:'likreina',r:'lia_fit-data',p:'data.json',branch:'main',old:'lia_fit'};
export const api=(r=GH.r)=>`https://api.github.com/repos/${GH.o}/${r}/contents/${GH.p}`;

const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:null;
const fail=r=>{const e=new Error('GitHub '+r.status);e.status=r.status;throw e};

function parse(j){const d=JSON.parse(b64d(j.content));
  if(Array.isArray(d))return {workouts:d,body:null,muscles:null,machines:null,profile:null,food:null,water:null};
  if(!d||!Array.isArray(d.workouts))throw new Error('bad data');
  const mu=d.muscles&&typeof d.muscles==='object'&&!Array.isArray(d.muscles)?d.muscles:null;
  return {workouts:d.workouts,body:Array.isArray(d.body)?d.body:null,muscles:mu,machines:Array.isArray(d.machines)?d.machines:null,
    profile:obj(d.profile),food:Array.isArray(d.food)?d.food:null,water:obj(d.water)}}
// legacy:true — данные из старого публичного места: показать можно, записывать нельзя (у ключа нет доступа к lia_fit-data)
export async function getRemote(tok){if(GH.demo)return {data:structuredClone(GH.demo),sha:'demo',legacy:false};const h={Accept:'application/vnd.github+json'};if(tok)h.Authorization='Bearer '+tok;
  const r=await fetch(api()+'?ref='+GH.branch,{headers:h,cache:'no-store'});
  if(r.ok){const j=await r.json();return {data:parse(j),sha:j.sha,legacy:false}}
  if(r.status!==404&&r.status!==401&&r.status!==403)fail(r);
  const o=await fetch(api(GH.old)+'?ref='+GH.branch,{headers:{Accept:'application/vnd.github+json'},cache:'no-store'}).catch(()=>null);
  if(o&&o.ok)return {data:parse(await o.json()),sha:null,legacy:true};
  if(r.status!==404)fail(r);
  return {data:null,sha:null,legacy:false}}

export async function putRemote(tok,st,sha){if(GH.demo)return;const body={message:'Дневник: обновление '+new Date().toLocaleString('ru-RU'),content:b64e(JSON.stringify({v:2,workouts:st.workouts,body:st.body,muscles:st.muscles||{},machines:st.machines||[],profile:st.profile||{},food:st.food||[],water:st.water||{}})),branch:GH.branch};if(sha)body.sha=sha;
  const r=await fetch(api(),{method:'PUT',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)fail(r);
  // новый sha файла — следующее сохранение сразу пишет, без повторного скачивания дневника
  try{return (await r.json())?.content?.sha||null}catch(e){return null}}
