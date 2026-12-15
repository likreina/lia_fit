// «Загрузить копию» заменяет данные через all. Импорт с добавлением в diary-ui.js независим.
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
function programOk(program) {
  if (!optionalDate(program.start)) return false;
  if ('done' in program && (!records(program.done) || program.done.some(entry=>!optionalDate(entry.date)))) return false;
  if (!records(program.days)) return false;
  for (const day of program.days) {
    if (!records(day.items)) return false;
    for (const item of day.items) {
      if (!records(item.plan) || !item.plan.every(setsOk)) return false;
      if (item.alt!=null && !strings(item.alt)) return false;
    }
  }
  return true;
}

export function parseBackup(text) {
  const raw = JSON.parse(text);
  const data = Array.isArray(raw) ? {workouts:raw} : raw;
  const invalid = () => { throw new Error('Invalid backup'); };
  if (!object(data) || ('v' in data && ![1,2].includes(data.v)) || ('version' in data && ![1,2].includes(data.version)) || !records(data.workouts)) invalid();
  for (const w of data.workouts) {
    if (!dated(w.date) || !records(w.items) || w.items.some(i=>typeof i.ex!=='string' || !i.ex.trim() || !setsOk(i))) invalid();
  }
  for (const key of ['body','machines','food']) {
    if (key in data && (!records(data[key]) || (key!=='machines' && data[key].some(x=>!dated(x.date))))) invalid();
  }
  for (const key of ['muscles','profile','water','local']) if (key in data && !object(data[key])) invalid();
  const {body,muscles,machines,profile,food,water,local={}}=data;
  for (const key of localKeys) if (key in local && !object(local[key])) invalid();
  if ((local.supps && !records(local.supps.list)) || (local.health && !Array.isArray(local.health.ids))) invalid();
  for (const key of ['well','cycle']) if (local[key]?.days && !object(local[key].days)) invalid();
  if (water && Object.entries(water).some(([day,ml])=>!dated(day) || !Number.isFinite(ml))) invalid();
  for (const key of ['acts','programs','templates','recipes','goals']) if (profile && key in profile && !records(profile[key])) invalid();
  if (profile?.sports!=null && !records(profile.sports)) invalid();
  if (profile?.favEx!=null && !strings(profile.favEx)) invalid();
  if (local.supps?.list.some(s=>s.times!=null && !strings(s.times))) invalid();
  if (profile?.steps && !object(profile.steps)) invalid();
  if (profile?.programs && !profile.programs.every(programOk)) invalid();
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
