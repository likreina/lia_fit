// Device-local, isolated per profile by profiles.js. Never infer this preference from history or sports.
import {tr} from './i18n.js';

const key='lia_diary_mode';
export const modeLabels=()=>['Режим дневника','Тренировки, питание и замеры','Только питание и замеры','Не удалось сохранить на устройстве'].map(tr);
export function getDiaryMode(){try{return localStorage.getItem(key)==='nutrition'?'nutrition':'training'}catch{return 'training'}}
export function setDiaryMode(mode){try{
  if(mode==='nutrition')localStorage.setItem(key,'nutrition');else localStorage.removeItem(key);
  return getDiaryMode()===mode;
}catch{return false}}
export function modeControl(id){
  const label=document.createElement('label'),caption=document.createElement('span'),select=document.createElement('select');
  const [title,full,food]=modeLabels();
  label.className='f';caption.textContent=title;label.append(caption,select);select.id=id;
  select.add(new Option(full,'training'));select.add(new Option(food,'nutrition'));select.value=getDiaryMode();
  return {label,select};
}
