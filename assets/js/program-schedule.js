// A planned date is presentation, never a workout or a durable slot identifier.
export function scheduleDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export const scheduleTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const savedTime = (profile, slot) => dates(profile).find(entry => sameEntry(entry, slot))?.time ?? null;
export const planTimeOf = savedTime;
const same = (a,b) => a.w === b.w && a.d === b.d;
const sameEntry = (a,b) => a.id === b.id && same(a,b);
export const scheduleKey = ({id,w,d}) => 'plan:' + JSON.stringify([id,w,d]);
export function validPlanSlot(p, {w,d}) {
  return Array.isArray(p?.days) && Number.isSafeInteger(w) && w >= 1 && w <= p.weeks &&
    Number.isSafeInteger(d) && d >= 0 && d < p.days.length;
}
export function pendingPlanSlot(p, slot) {
  return p?.status === 'active' && validPlanSlot(p, slot) && !(p.done || []).some(entry => same(entry, slot));
}
const dates = p => Array.isArray(p?.programDates) ? p.programDates : [];
export const planDateOf = (profile, slot) => dates(profile).find(entry => sameEntry(entry, slot))?.date ?? null;

export function movePlanDate(profile, op) {
  if (typeof op?.id !== 'string' || op.date !== null && !scheduleDate(op.date) ||
    op.from !== null && !scheduleDate(op.from) ||
    op.time != null && !scheduleTime(op.time) || op.fromTime != null && !scheduleTime(op.fromTime)) return profile;
  const p = profile?.programs?.find(pr => pr.id === op.id);
  if (!pendingPlanSlot(p, op) || planDateOf(profile, op) !== op.from ||
    (op.fromTime !== undefined && savedTime(profile, op) !== op.fromTime) ||
    (op.date === op.from && savedTime(profile,op) === (op.time ?? null))) return profile;
  const next = dates(profile).filter(entry => !sameEntry(entry, op));
  if (op.date !== null) next.push({id: op.id, w:op.w, d:op.d, date:op.date,...(op.time ? {time:op.time} : {})});
  return {...profile, programDates:next};
}

// Weekly assignment starts on the chosen civil date and only fills vacant future weeks.
// A moved occurrence has an explicit date and isn't shifted by subsequent assignments.
export function planDateChanges(profile, p, slot, date, weekly = false, time = null) {
  if (!pendingPlanSlot(p, slot) || date !== null && !scheduleDate(date) || time !== null && !scheduleTime(time)) return [];
  const first = {id:p.id, w:slot.w, d:slot.d};
  const from = planDateOf(profile, first);
  const fromTime = savedTime(profile,first);
  const changes = from === date && fromTime === time ? [] : [{t:'program-date', ...first, from, date, ...(time || fromTime ? {time,fromTime} : {})}];
  if (weekly && date !== null) {
    const cursor = new Date(date + 'T00:00:00Z');
    for (let w = slot.w + 1; w <= p.weeks; w++) {
      cursor.setUTCDate(cursor.getUTCDate()+7);
      const iso = cursor.toISOString();
      if (iso.length !== 24) break;
      const next = {...first, w};
      if (pendingPlanSlot(p, next) && planDateOf(profile, next) === null)
        changes.push({t:'program-date', ...next, from:null, date:iso.slice(0,10), ...(time ? {time,fromTime:null} : {})});
    }
  }
  return changes;
}

export function scheduledProgramEntries(profile) {
  const plans = new Map((profile?.programs || []).map(p => [p.id,p]));
  return dates(profile).filter(entry => entry && scheduleDate(entry.date) && pendingPlanSlot(plans.get(entry.id), entry))
    .sort((a,b) => a.date.localeCompare(b.date) || (a.time || '24:00').localeCompare(b.time || '24:00') || a.w-b.w || a.d-b.d)
    .map(entry => {
      const p = plans.get(entry.id);
      return {...entry, key:scheduleKey(entry), title:p.days[entry.d].name || '', program:p.name || ''};
    });
}

export function validScheduleEntries(entries) {
  if (!Array.isArray(entries) || entries.length > 100000) return false;
  const keys = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !entry.id || !Number.isSafeInteger(entry.w) ||
        entry.w < 1 || !Number.isSafeInteger(entry.d) || entry.d < 0 || !scheduleDate(entry.date) || ('time' in entry && !scheduleTime(entry.time))) return false;
    const key = JSON.stringify([entry.id,entry.w,entry.d]);
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}

// In a rebase, completing one workout must not replace other slots or a newer plan.
export function completeProgramSlot(profile, op) {
  if (typeof op?.id !== 'string' || typeof op.wid !== 'string' || !op.wid || !scheduleDate(op.date)) return profile;
  const programs = profile?.programs;
  const p = programs?.find(pr => pr.id === op.id);
  if (!validPlanSlot(p,op) || (p.done || []).some(entry => entry.wid === op.wid || same(entry,op) && !entry.skip)) return profile;
  const done = [...(p.done || []).filter(entry => !same(entry,op)), {w:op.w,d:op.d,wid:op.wid,date:op.date}];
  const fin = done.length >= p.weeks * p.days.length;
  return {...profile,programs:programs.map(x=>x === p ? {...p,done,...(fin ?
    {status:'done',finished:op.date,...(op.result ? {result:op.result} : {})} : {})} : x)};
}

// UX-03 · Q3: день отдыха — только явная отметка в расписании программы (решение владельца 19.12.2026).
// Отметка — дата и программа; тренировку, слот и факт она не создаёт и не меняет.
const rests = p => Array.isArray(p?.programRest) ? p.programRest : [];
export const MAX_REST_DAYS = 2000;
export function validRestDays(list) {
  if (!Array.isArray(list) || list.length > MAX_REST_DAYS) return false;
  const keys = new Set();
  for (const x of list) {
    if (!x || typeof x.id !== 'string' || !x.id || x.id.length > 200 || !scheduleDate(x.date) || Object.keys(x).some(k => k !== 'id' && k !== 'date')) return false;
    const key = x.id + ' ' + x.date;
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}
export const restDaysOf = (profile, id) => rests(profile).filter(x => x?.id === id && scheduleDate(x.date)).map(x => x.date).sort();
export const isRestDay = (profile, id, date) => rests(profile).some(x => x?.id === id && x.date === date);
export function setRestDay(profile, op) {
  if (typeof op?.id !== 'string' || !scheduleDate(op.date) || typeof op.on !== 'boolean') return profile;
  if (!(profile?.programs || []).some(p => p.id === op.id)) return profile;
  const list = rests(profile);
  if (!validRestDays(list) || isRestDay(profile, op.id, op.date) === op.on) return profile;
  const next = op.on ? [...list, {id: op.id, date: op.date}] : list.filter(x => !(x.id === op.id && x.date === op.date));
  return validRestDays(next) ? {...profile, programRest: next} : profile;
}
