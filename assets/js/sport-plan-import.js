// Typed, conservative extraction. No unit guessing, no fallback to strength sets.
import {sportPlanContract,validateSportPlan} from './sport-plan.js';

const decimal=/^\d+(?:[.,]\d+)?$/u;
const magnitude=s=>decimal.test(String(s??''))?Number(String(s).replace(',','.')):NaN;
const normalize=s=>String(s??'').normalize('NFKC').replace(/\s+/gu,' ').trim();
const sec=unit=>/^(?:minutes?|минут(?:а|ы)?|min|мин)$/iu.test(unit)?60:1;
const meter=unit=>/^(?:kilomet(?:er|re)s?|километр(?:а|ов)?|km|км)$/iu.test(unit)?1000:1;
const scaled=(value,mult)=>{const x=magnitude(value)*mult,n=Math.round(x);return Math.abs(n-x)<1e-8?n:NaN;};
const timeUnits='seconds?|minutes?|секунд(?:а|ы)?|минут(?:а|ы)?|sec|min|сек|мин|s|с';
const distUnits='kilomet(?:er|re)s?|met(?:er|re)s?|километр(?:а|ов)?|метр(?:а|ов)?|km|км|m|м';
const number='[0-9]+(?:[.,][0-9]+)?';
const time=new RegExp(`^(?<n>${number})\\s*(?<unit>${timeUnits})$`,'iu');
const rest=new RegExp(`^(?:rest|отдых)\\s+(?<n>${number})\\s*(?<unit>${timeUnits})$`,'iu');
const repeats=/^(?:([1-9]\d*)\s*[xх×]|[xх×]\s*([1-9]\d*))$/iu;
const interval=new RegExp(`^(?:(?<distance>${number})\\s*(?<du>${distUnits}))?\\s*(?:(?<work>${number})\\s*(?<wu>${timeUnits}))?\\s*(?:(?:rest|отдых)\\s+(?<rest>${number})\\s*(?<ru>${timeUnits}))?\\s*(?:(?<rep>[1-9]\\d*)\\s*[xх×]|[xх×]\\s*(?<alt>[1-9]\\d*))?$`,'iu');

function intervalLine(line) {
  const m=interval.exec(line)?.groups;
  if (!m || !m.distance && !m.work) return null;
  return {...(m.distance?{m:scaled(m.distance,meter(m.du))}:{}),
    ...(m.work?{s:scaled(m.work,sec(m.wu))}:{}),...(m.rest?{rest:scaled(m.rest,sec(m.ru))}:{}),
    ...(m.rep||m.alt?{repeat:Number(m.rep||m.alt)}:{})};
}
function localLine(line,kind) {
  if (kind==='intervals') return intervalLine(line);
  const [label,duration,pause,repeat,...more]=line.split('|').map(normalize);
  const w=time.exec(duration||'')?.groups, r=rest.exec(pause||'')?.groups, n=repeats.exec(repeat||'');
  if (more.length || !label || !w || pause && !r || repeat && (!n || kind==='holds')) return null;
  return {label,[kind==='holds'?'s':'work']:scaled(w.n,sec(w.unit)),
    ...(r?{rest:scaled(r.n,sec(r.unit))}:{}),...(n?{repeat:Number(n[1]||n[2])}:{})};
}
const unitsAtEnd = new RegExp(`[ (,]+(?<unit>${timeUnits}|${distUnits})\\)?$`,'iu');
function column(cell,kind) {
  const s=normalize(cell).toLowerCase();
  if (/^(?:name|label|type|movement|название|тип работы|движение)$/u.test(s)) return ['label',0];
  if (/^(?:repeat|repeats|повторы|повторения)$/u.test(s) && kind!=='holds') return ['repeat',1];
  const m=unitsAtEnd.exec(s), n=m?s.slice(0,m.index).trim():'', unit=m?.groups.unit;
  if (!unit) return null;
  if (kind==='intervals' && /^(?:distance|дистанция)$/u.test(n) && new RegExp(`^(?:${distUnits})$`,'iu').test(unit)) return ['m',meter(unit)];
  if (!new RegExp(`^(?:${timeUnits})$`,'iu').test(unit)) return null;
  if (/^(?:rest|отдых|pause|пауза)$/u.test(n)) return ['rest',sec(unit)];
  if (/^(?:work|time|duration|нагрузка|время|длительность|hold|удержание)$/u.test(n))
    return [kind==='rounds'?'work':'s',sec(unit)];
  return null;
}
function table(rows,kind) {
  for (let h=0;h<Math.min(5,rows.length);h++) {
    const cols=rows[h].map(c=>column(c,kind)), keys=cols.filter(Boolean).map(c=>c[0]);
    if (keys.length!==rows[h].length || keys.length!==new Set(keys).size ||
        !keys.some(x=>x==='m'||x==='s'||x==='work') || kind==='holds'&&!keys.includes('label')) continue;
    return rows.slice(h+1).map(r=>{
      if (r.slice(cols.length).some(c=>normalize(c))) return null;
      const value={};
      for (const [i,[key,mult]] of cols.entries()) {
        if (!normalize(r[i])) continue;
        value[key]=mult===0?normalize(r[i]):scaled(normalize(r[i]),mult);
      }
      return value;
    });
  }
  return undefined;
}

export function parseSportImport(sport,{rows=[],text}={}) {
  const kind=sportPlanContract(sport)?.rows[0];
  if (!['intervals','rounds','holds'].includes(kind)) return null;
  const raw=Array.isArray(rows)?rows.filter(r=>Array.isArray(r)&&r.some(c=>normalize(c))):[];
  if (raw.length>1005 || typeof text==='string'&&text.length>120000) return null;
  const asTable=table(raw,kind);
  const parsed=asTable??(typeof text==='string'?text.split(/\r?\n/u):raw.map(r=>r.join(' ')))
    .map(normalize).filter(Boolean).map(line=>localLine(line,kind));
  if (!parsed.length || parsed.length>1000 || parsed.some(r=>!r)) return null;
  const plan={v:1,sport,rows:parsed.map((r,i)=>({...r,id:`import-${i+1}`,kind}))};
  return validateSportPlan(plan).length ? null : plan.rows;
}
