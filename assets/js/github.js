// Хранилище данных — файл data.json в репозитории на GitHub (Contents API).
// Сайт читает его без ключа, а записывает с персональным токеном пользователя.
// Данные всегда пишутся в продакшен-ветку main, независимо от ветки разработки.
import {b64e,b64d} from './core.js';

export const GH={o:'likreina',r:'lia_fit',p:'data.json',branch:'main'};
export const api=()=>`https://api.github.com/repos/${GH.o}/${GH.r}/contents/${GH.p}`;

const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:null;
const fail=r=>{const e=new Error('GitHub '+r.status);e.status=r.status;throw e};

export async function getRemote(tok){const h={Accept:'application/vnd.github+json'};if(tok)h.Authorization='Bearer '+tok;
  const r=await fetch(api()+'?ref='+GH.branch,{headers:h,cache:'no-store'});
  if(r.status===404)return {data:null,sha:null};
  if(!r.ok)fail(r);
  const j=await r.json();const d=JSON.parse(b64d(j.content));
  if(Array.isArray(d))return {data:{workouts:d,body:null,muscles:null,machines:null,profile:null,food:null,water:null},sha:j.sha};
  if(!d||!Array.isArray(d.workouts))throw new Error('bad data');
  const mu=d.muscles&&typeof d.muscles==='object'&&!Array.isArray(d.muscles)?d.muscles:null;
  return {data:{workouts:d.workouts,body:Array.isArray(d.body)?d.body:null,muscles:mu,machines:Array.isArray(d.machines)?d.machines:null,
    profile:obj(d.profile),food:Array.isArray(d.food)?d.food:null,water:obj(d.water)},sha:j.sha}}

export async function putRemote(tok,st,sha){const body={message:'Дневник: обновление '+new Date().toLocaleString('ru-RU'),content:b64e(JSON.stringify({v:2,workouts:st.workouts,body:st.body,muscles:st.muscles||{},machines:st.machines||[],profile:st.profile||{},food:st.food||[],water:st.water||{}})),branch:GH.branch};if(sha)body.sha=sha;
  const r=await fetch(api(),{method:'PUT',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok)fail(r)}
