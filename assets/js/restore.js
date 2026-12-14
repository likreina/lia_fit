// «Загрузить копию» заменяет данные через all. Импорт с добавлением в diary-ui.js независим.
import {MEAS_KEYS} from './core.js';
import {cleanActs} from './session.js';

const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const records = value => Array.isArray(value) && value.every(object);
const dated = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const localKeys = ['cycle','well','supps','health'];

// Эти поля читаются в расчётах и при отрисовке уже после записи all.
// Проверяем все программы, включая неактивные. В старой копии done может отсутствовать.
const strings = value => Array.isArray(value) && value.every(x=>typeof x==='string');
const setsOk = item => item.sets==null || records(item.sets);
// В старых программах дата может отсутствовать. Числа, включая 0, отклоняем.
const optionalDate = value => value==null || value==='' || dated(value);
const integer = (value,min,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value>=min && value<=max;
const optionalText = value => value==null || typeof value==='string';
const textFields = (value,keys) => keys.every(key=>optionalText(value[key]));
const nonnegative = value => value==null || (Number.isFinite(value) && value>=0);
const repetitions = value => value==null || integer(value,0);
// Запас для старых программ и пирамид, но не неконтролируемая длина Array.from в расчётах плана.
const maxPlannedSets = 1000;
const editorWeeks = 52;
// Старый импорт таблиц мог создать более длинный план. Сохраняем его, если недели подтверждены
// строками плана и календарь не разворачивает непропорционально большую таблицу.
const maxCalendarCells = 100_000;
const planSetOk = set => nonnegative(set.w) && repetitions(set.r);
function planOk(plan) {
  return (plan.s==null || integer(plan.s,0,maxPlannedSets)) && planSetOk(plan) && optionalText(plan.raw) &&
    (plan.sets==null || (records(plan.sets) && plan.sets.length<=maxPlannedSets && plan.sets.every(planSetOk)));
}
function programOk(program) {
  if (!integer(program.weeks,1) || !textFields(program,['id','name','coach','src']) ||
    (program.status!=null && !['active','paused','done'].includes(program.status)) ||
    ![program.start,program.created,program.finished].every(optionalDate)) return false;
  if (!records(program.days)) return false;
  if ('done' in program && !records(program.done)) return false;
  const slots = new Set();
  for (const entry of program.done || []) {
    if (!integer(entry.w,1,program.weeks) || !integer(entry.d,0,program.days.length-1) ||
      (entry.skip!=null && typeof entry.skip!=='boolean') || !optionalText(entry.wid) ||
      !(entry.skip ? optionalDate(entry.date) : dated(entry.date))) return false;
    const slot = `${entry.w}:${entry.d}`;
    if (slots.has(slot)) return false;
    slots.add(slot);
  }
  let longestPlan = 0, calendarRows = 0;
  for (const day of program.days) {
    if (!optionalText(day.name) || !records(day.items)) return false;
    calendarRows += day.items.length + 2; // Заголовок и отметки в календаре.
    if (program.weeks * calendarRows > maxCalendarCells) return false;
    const ids = new Set();
    for (const item of day.items) {
      if (!textFields(item,['id','ex','src','note','fid','vid']) || !(item.ex?.trim() || item.src?.trim()) ||
        !nonnegative(item.w) || (item.req!=null && typeof item.req!=='boolean' && !object(item.req)) ||
        !records(item.plan) || !item.plan.every(planOk)) return false;
      if (item.alt!=null && !strings(item.alt)) return false;
      longestPlan = Math.max(longestPlan,item.plan.length);
      if (item.id) {
        if (ids.has(item.id)) return false;
        ids.add(item.id);
      }
    }
  }
  return program.weeks<=editorWeeks || longestPlan>=program.weeks;
}

// Проверяем формы, которые приложение читает как массивы, словари, даты или числа.
// Не отбрасываем неизвестные поля и не подменяем старые отсутствующие разделы.
const fieldsNonnegative = (x,keys) => keys.every(k=>nonnegative(x[k]));
const dateMap = (x,valueOk) => object(x) && Object.entries(x).every(([day,value])=>dated(day)&&valueOk(value));
const optionalMap = (x,valueOk) => x==null || (object(x)&&Object.values(x).every(valueOk));
const describedItem = x => typeof x.ex==='string' && !!x.ex.trim() &&
  textFields(x,['n','l','v','fid','vid']) && repetitions(x.r) && nonnegative(x.w) &&
  (x.s==null || integer(x.s,0,maxPlannedSets)) && setsOk(x) &&
  (x.sets==null || (x.sets.length<=maxPlannedSets && x.sets.every(planSetOk)));
const workoutOk = w => dated(w.date) && textFields(w,['id','gym','title','n']) && records(w.items) && w.items.every(describedItem);
const foodNumbers = ['g','k100','p100','f100','c100','kcal','p','f','c'];
const foodEntryOk = e => textFields(e,['id','name','meal','n']) && fieldsNonnegative(e,foodNumbers);
const recipeOk = r => typeof r.name==='string' && !!r.name.trim() && textFields(r,['id','n']) &&
  fieldsNonnegative(r,['serv','yieldG']) && records(r.items) && r.items.every(foodEntryOk);
const measureOk = m => dated(m.date) && textFields(m,['id','n']) && fieldsNonnegative(m,MEAS_KEYS);
const machineOk = m => textFields(m,['id','gym','brand','model','mt','n']) && fieldsNonnegative(m,['step','min','max']);
const muscleMapOk = m => object(m) && nonnegative(m.bw) && optionalMap(m.m,nonnegative);
const stepsOk = x => dateMap(x,value=>integer(value,0));
function activityBlockOk(block) {
  if (!object(block) || !fieldsNonnegative(block,['dur','n','work','rest']) || !optionalText(block.ex)) return false;
  if (block.sets!=null && (!records(block.sets) || !block.sets.every(s=>planSetOk(s)&&nonnegative(s.k)))) return false;
  return block.items==null || (records(block.items) && block.items.every(i=>fieldsNonnegative(i,['m','s','w','hr','r']) &&
    (i.ok==null || typeof i.ok==='boolean')));
}
function profileOk(profile) {
  for (const key of ['acts','programs','templates','recipes','goals']) if (key in profile && !records(profile[key])) return false;
  if (profile.sports!=null && (!records(profile.sports) || !profile.sports.every(x=>textFields(x,['id','sport','name'])))) return false;
  if (profile.favEx!=null && !strings(profile.favEx)) return false;
  if (profile.steps!=null && !stepsOk(profile.steps)) return false;
  if (!optionalMap(profile.gymNames,optionalText) || !optionalMap(profile.alias,optionalText)) return false;
  if (profile.acts && (!profile.acts.every(a=>dated(a.date)&&textFields(a,['id','type','sport','place','src','n']) &&
    fieldsNonnegative(a,['min','sec','km','kcal','hr','rpe']) &&
    (a.blocks==null || (records(a.blocks) && a.blocks.every(activityBlockOk)))) || cleanActs(profile.acts).bad)) return false;
  if (profile.templates && !profile.templates.every(t=>textFields(t,['id','name','gym']) && records(t.items) && t.items.every(describedItem))) return false;
  if (profile.recipes && !profile.recipes.every(recipeOk)) return false;
  if (profile.goals && !profile.goals.every(g=>textFields(g,['id','ex','src']) && fieldsNonnegative(g,['w','r']))) return false;
  if (profile.programs) {
    const ids = new Set();
    for (const program of profile.programs) {
      if (!programOk(program) || (program.id && ids.has(program.id))) return false;
      if (program.id) ids.add(program.id);
    }
  }
  return true;
}
const optionalDays = (x,valueOk=object) => !('days' in x) || dateMap(x.days,valueOk);
const score = (value,max) => value==null || value==='' ||
  ((typeof value==='number' || typeof value==='string') && /^[1-4]$/.test(String(value)) && Number(value)<=max);
const wellDayOk = d => object(d) && score(d.mood,4) && ['sleep','energy','sore','stress'].every(k=>score(d[k],3)) && optionalText(d.note);
function localOk(local) {
  for (const key of localKeys) if (key in local && !object(local[key])) return false;
  const {well,cycle,supps,health}=local;
  if (well && !optionalDays(well,wellDayOk)) return false;
  if (cycle && (!optionalDays(cycle) || !optionalDate(cycle.start) || ('periods' in cycle && (!records(cycle.periods) ||
    !cycle.periods.every(p=>dated(p.start)&&optionalDate(p.end)&&(!p.end||p.end>=p.start)))))) return false;
  if (health && (!strings(health.ids) || !optionalText(health.other))) return false;
  if (supps && (!records(supps.list) || !supps.list.every(s=>textFields(s,['id','name','dose','food','note']) &&
    optionalDate(s.start) && optionalDate(s.end) && (s.times==null || strings(s.times))) ||
    ('log' in supps && !dateMap(supps.log,day=>object(day)&&Object.values(day).every(strings))))) return false;
  return true;
}

export function parseBackup(text) {
  const raw = JSON.parse(text);
  const data = Array.isArray(raw) ? {workouts:raw} : raw;
  const invalid = () => { throw new Error('Invalid backup'); };
  if (!object(data) || ('v' in data && ![1,2].includes(data.v)) || ('version' in data && ![1,2].includes(data.version)) || !records(data.workouts)) invalid();
  if (!data.workouts.every(workoutOk)) invalid();
  for (const key of ['muscles','profile','water','local']) if (key in data && !object(data[key])) invalid();
  const {body,muscles,machines,profile,food,water,local={}}=data;
  if ('body' in data && (!records(body) || !body.every(measureOk))) invalid();
  if ('machines' in data && (!records(machines) || !machines.every(machineOk))) invalid();
  if ('food' in data && (!records(food) || !food.every(e=>dated(e.date)&&foodEntryOk(e)))) invalid();
  if (water && !dateMap(water,ml=>Number.isFinite(ml)&&ml>=0)) invalid();
  if (muscles && !optionalMap(muscles,muscleMapOk)) invalid();
  if ((profile && !profileOk(profile)) || !localOk(local)) invalid();
  const list = data.workouts.map(w=>({...w,id:String(w.id || 'w-'+w.date)}));
  return {op:{t:'all',list,body,muscles,machines,profile,food,water},
    local:localKeys.filter(k=>local[k]).map(k=>['lia_'+k,local[k]])};
}

// Только для замены. Очередь пишется последней. При отказе возвращаем уже изменённые ключи.
// localStorage не даёт атомарности при аварийном закрытии страницы или сбое самого отката.
export function writeReplacement(entries) {
  const previous=[];
  try {
    for (const [key,value] of entries) {
      const old=localStorage.getItem(key);
      localStorage.setItem(key,JSON.stringify(value));
      previous.push([key,old]);
    }
  } catch (error) {
    for (const [key,old] of previous.reverse()) {
      try {
        if (old===null) localStorage.removeItem(key);
        else localStorage.setItem(key,old);
      } catch { /* продолжаем возвращать остальные ключи */ }
    }
    throw error;
  }
}
