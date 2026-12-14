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
const optionalBoolean = value => value==null || typeof value==='boolean';
const fieldsNonnegative = (x,keys) => keys.every(k=>nonnegative(x[k]));
const flagsOk = (x,keys) => keys.every(k=>optionalBoolean(x[k])||x[k]===0||x[k]===1);
const uniqueIds = list => {
  const ids = new Set();
  return list.every(x=>{
    if (!x.id) return true;
    if (ids.has(x.id)) return false;
    ids.add(x.id);
    return true;
  });
};
const variantOk = v => textFields(v,['fid','vid','rom','grip']) &&
  ['sp','st'].every(k=>v[k]==null||integer(v[k],0,1)) &&
  (v.nd==null||integer(v.nd,0,2));
const requirementsOk = req => req==null || typeof req==='boolean' ||
  (object(req)&&variantOk(req)&&optionalText(req.mc));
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
        !nonnegative(item.w) || !variantOk(item) || !requirementsOk(item.req) ||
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
const dateMap = (x,valueOk) => object(x) && Object.entries(x).every(([day,value])=>dated(day)&&valueOk(value));
const optionalMap = (x,valueOk) => x==null || (object(x)&&Object.values(x).every(valueOk));
const describedItem = x => typeof x.ex==='string' && !!x.ex.trim() &&
  textFields(x,['n','l','v','wt','mc','band','pi','was','src']) && variantOk(x) &&
  (x.sd==null||integer(x.sd,0,2)) && flagsOk(x,['m','wu','dr']) && repetitions(x.r) && nonnegative(x.w) &&
  (x.s==null || integer(x.s,0,maxPlannedSets)) && setsOk(x) &&
  (x.sets==null || (x.sets.length<=maxPlannedSets && x.sets.every(planSetOk)));
const workoutOk = w => dated(w.date) && textFields(w,['id','gym','title','n','src']) &&
  fieldsNonnegative(w,['dur','sec','min','kcal','hr','hrmax','rpe']) && flagsOk(w,['arch','preg']) &&
  records(w.items) && w.items.every(describedItem);
const foodNumbers = ['g','k100','p100','f100','c100','kcal','p','f','c'];
const foodEntryOk = e => textFields(e,['id','name','meal','n']) && fieldsNonnegative(e,foodNumbers);
const recipeOk = r => typeof r.name==='string' && !!r.name.trim() && textFields(r,['id','n']) &&
  fieldsNonnegative(r,['serv','yieldG']) && records(r.items) && r.items.every(foodEntryOk);
const measureOk = m => dated(m.date) && textFields(m,['id','n']) && fieldsNonnegative(m,MEAS_KEYS);
const machineOk = m => textFields(m,['id','gym','brand','model','mt','n']) && fieldsNonnegative(m,['step','min','max','base','k']);
const muscleMapOk = m => object(m) && flagsOk(m,['uni']) && nonnegative(m.bw) && optionalMap(m.m,nonnegative);
const stepsOk = x => dateMap(x,value=>integer(value,0));
function activityBlockOk(block) {
  if (!object(block) || !fieldsNonnegative(block,['dur','n','work','rest']) || !textFields(block,['kind','mode','ex'])) return false;
  if (block.sets!=null && (!records(block.sets) || !block.sets.every(s=>planSetOk(s)&&nonnegative(s.k)))) return false;
  return block.items==null || (records(block.items) && block.items.every(i=>fieldsNonnegative(i,['m','s','w','hr','r']) && textFields(i,['name','style']) &&
    (i.ok==null || typeof i.ok==='boolean')));
}
// Profile UI, workout and reports all consume this array. A plain object is not an empty list.
const bandOk = b => textFields(b,['id','n','brand','color','use']) && fieldsNonnegative(b,['lo','hi']);
const sportOk = sport => textFields(sport,['id','sport','name','exp','goal']) &&
  nonnegative(sport.freq) && optionalBoolean(sport.coach);
// Imported vault content remains opaque and authenticated only by the existing vault reader.
const b64Size = text => {
  if (typeof text!=='string'||!text.length||text.length%4||/[^A-Za-z0-9+/=]/.test(text)) return -1;
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  if (text.indexOf('=')>=0 && text.indexOf('=')!==text.length-padding) return -1;
  return text.length/4*3-padding;
};
const vaultOk = vault => vault==null || (object(vault) && vault.v===1 && integer(vault.ts,0) &&
  b64Size(vault.s)===16 && b64Size(vault.i)===12 && b64Size(vault.c)>=16);
const profileNumber = x => x==null || ((typeof x==='number' || (typeof x==='string' && x.trim()!=='')) &&
  Number.isFinite(Number(x)) && Number(x)>=0);
function profileOk(profile) {
  if (!textFields(profile,['sex','goal','exp','mode','f']) || !optionalDate(profile.onb) ||
    !['by','h','w','bf','act','rate','wgoal','stepGoal'].every(key=>profileNumber(profile[key])) ||
    !vaultOk(profile.vault)) return false;
  for (const key of ['acts','programs','templates','recipes','goals','bands']) if (key in profile && (!records(profile[key])||!uniqueIds(profile[key]))) return false;
  if (profile.sports!=null && (!records(profile.sports) || !profile.sports.every(sportOk))) return false;
  if (profile.bands && !profile.bands.every(bandOk)) return false;
  if (profile.favEx!=null && !strings(profile.favEx)) return false;
  if (profile.steps!=null && !stepsOk(profile.steps)) return false;
  if (!optionalMap(profile.gymNames,optionalText) || !optionalMap(profile.alias,optionalText)) return false;
  if (profile.acts && (!profile.acts.every(a=>dated(a.date)&&textFields(a,['id','type','sport','place','src','n','lvl']) &&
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
const cycleDayOk = d => object(d) && score(d.mood,4) && optionalText(d.note) &&
  (d.flow==null||d.flow===''||(/^[0-3]$/.test(String(d.flow))&&(typeof d.flow==='number'||typeof d.flow==='string'))) &&
  (d.sym==null||strings(d.sym));
const supplementTimes = value => strings(value) && value.every(time=>['am','pm','ev'].includes(time));
const wellDayOk = d => object(d) && score(d.mood,4) && ['sleep','energy','sore','stress'].every(k=>score(d[k],3)) && optionalText(d.note);
function localOk(local) {
  for (const key of localKeys) if (key in local && !object(local[key])) return false;
  const {well,cycle,supps,health}=local;
  if (well && !optionalDays(well,wellDayOk)) return false;
  if (cycle && (!optionalDays(cycle,cycleDayOk) || !optionalDate(cycle.start) || !optionalBoolean(cycle.on) ||
    !profileNumber(cycle.len) || !profileNumber(cycle.plen) || ('periods' in cycle && (!records(cycle.periods) ||
    !cycle.periods.every(p=>dated(p.start)&&optionalDate(p.end)&&(!p.end||p.end>=p.start)))))) return false;
  if (health && (!strings(health.ids) || !optionalText(health.other))) return false;
  if (supps && (!records(supps.list) || !uniqueIds(supps.list) || !supps.list.every(s=>textFields(s,['id','name','dose','food','note']) &&
    optionalDate(s.start) && optionalDate(s.end) && (s.times==null || supplementTimes(s.times))) ||
    ('log' in supps && !dateMap(supps.log,day=>object(day)&&Object.values(day).every(supplementTimes))))) return false;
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
  if ('body' in data && (!records(body) || !body.every(measureOk) || !uniqueIds(body))) invalid();
  if ('machines' in data && (!records(machines) || !machines.every(machineOk) || !uniqueIds(machines))) invalid();
  if ('food' in data && (!records(food) || !food.every(e=>dated(e.date)&&foodEntryOk(e)) || !uniqueIds(food))) invalid();
  if (water && !dateMap(water,ml=>Number.isFinite(ml)&&ml>=0)) invalid();
  if (muscles && !optionalMap(muscles,muscleMapOk)) invalid();
  if ((profile && !profileOk(profile)) || !localOk(local)) invalid();
  // Existing IDs are referenced by plans. Keep them intact, but never import ambiguous IDs.
  // Id-less legacy rows can share a date; allocate a stable identifier without shadowing an explicit one.
  const ids = new Set();
  for (const w of data.workouts) if (w.id) {
    if (ids.has(w.id)) invalid();
    ids.add(w.id);
  }
  const nextByDate = new Map();
  const list = data.workouts.map(w=>{
    if (w.id) return w;
    const base='w-'+w.date;
    let next=nextByDate.get(base)||1, id=next===1?base:base+'-'+next;
    while (ids.has(id)) id=base+'-'+(++next);
    nextByDate.set(base,next+1);
    ids.add(id);
    return {...w,id};
  });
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
