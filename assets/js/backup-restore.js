// F2 · Замена дневника резервной копией.
// Раньше копия применялась сразу: без вопроса заменяла дневник, в том числе правки,
// которые ещё не ушли в облако, а локальные разделы перезаписывались даже если сама
// замена не сохранилась. Здесь — разбор файла и вопрос перед заменой; полная атомарная
// схема восстановления (#176/#178) по-прежнему вне этой сборки.
import {backupWorkouts} from './backup-ids.js';

const LOCAL=['cycle','well','supps','health'];

/** Разбирает файл копии. Бросает ошибку, если это не копия дневника. */
export function readBackup(raw,existing=[]){
  const d=Array.isArray(raw)?raw:raw&&raw.workouts;
  if(!Array.isArray(d)||!d.every(w=>w&&typeof w.date==='string'&&Array.isArray(w.items)))throw new Error('Not a backup');
  const obj=raw&&!Array.isArray(raw)?raw:{};
  const op={t:'all',list:backupWorkouts(d,existing),
    body:Array.isArray(obj.body)?obj.body:null,
    muscles:obj.muscles&&typeof obj.muscles==='object'?obj.muscles:null,
    machines:Array.isArray(obj.machines)?obj.machines:null,
    profile:obj.profile,food:Array.isArray(obj.food)?obj.food:undefined,water:obj.water};
  const lc=obj.local&&typeof obj.local==='object'?obj.local:{};
  const local=Object.fromEntries(LOCAL.filter(k=>lc[k]).map(k=>[k,lc[k]]));
  return {op,local};
}

/** Операция, которая вернёт дневник к состоянию до замены. */
export function undoOp(state){
  return {t:'all',list:state.workouts,body:state.body,muscles:state.muscles||{},machines:state.machines||[],
    profile:state.profile||{},food:state.food||[],water:state.water||{}};
}

/** Вопрос перед заменой: что будет заменено и что пропадёт. t — функция перевода с подстановками. */
export function restoreQuestion({current,next,unsynced,connected},t){
  const parts=[t('Заменить дневник копией? Сейчас тренировок: {0}, в копии: {1}.',current,next)];
  if(unsynced)parts.push(t('Изменений, ещё не отправленных в облако: {0}. Копия заменит и их.',unsynced));
  if(connected)parts.push(t('Дневник в облаке заменится при следующей синхронизации.'));
  parts.push(t('Сразу после загрузки замену можно отменить.'));
  return parts.join(' ');
}
