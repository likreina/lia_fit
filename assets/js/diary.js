// Загрузка дневника тренировок из таблицы (Excel/CSV, в т. ч. выгрузки этого сайта) или текста:
// «12.09 HM / Присед 3х10 40 / Мост 3*12 60кг». Без DOM — покрыто модульными тестами.
import {parseSet} from './quick.js';

const MONTHS = {янв: 1, фев: 2, мар: 3, апр: 4, мая: 5, май: 5, июн: 6, июл: 7, авг: 8, сен: 9, окт: 10, ноя: 11, дек: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12};
const pad = n => String(n).padStart(2, '0');
const clean = s => String(s ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

// Дата в начале строки → {date: 'YYYY-MM-DD' | '????-MM-DD', rest, noYear}
export function dateAt(text) {
  const t = clean(text);
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:T[\d:.]+Z?)?\b\s*[,.;:–—-]?\s*(.*)$/);
  if (m) return {date: `${m[1]}-${m[2]}-${m[3]}`, rest: m[4], noYear: false};
  m = t.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?!\d)\s*[,.;:–—-]?\s*(.*)$/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) {
    const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : '????';
    return {date: `${y}-${pad(m[2])}-${pad(m[1])}`, rest: m[4], noYear: !m[3]};
  }
  m = t.match(/^(\d{1,2})\s+([а-яa-z]{3,})\.?(?:\s+(\d{4}))?\s*[,.;:–—-]?\s*(.*)$/i);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase().slice(0, 3)];
    if (mo && +m[1] <= 31) return {date: `${m[3] || '????'}-${pad(mo)}-${pad(m[1])}`, rest: m[4], noYear: !m[3]};
  }
  return null;
}

const HEAD = {
  date: /^(дата|date|день тренировки)$/i, ex: /упражнени|exercise|название|движение/i, s: /^(подход|sets?)/i, r: /^(повтор|reps?|раз$)/i,
  w: /^(вес|weight|кг|kg|нагрузка)/i, gym: /^(зал|gym|место)/i, wk: /^(тренировка|workout|session)$/i, wt: /вес считается|тип веса/i, kind: /^(тип подхода|set type|satztyp)$/i, n: /заметк|note|коммент|примечан/i, l: /уровень|резинк|level/i,
};
function headerOf(cells) {
  const map = {};
  cells.forEach((c, i) => {
    const t = clean(c);
    if (!t) return;
    if (HEAD.wt.test(t)) { map.wt = map.wt ?? i; return; }
    if (HEAD.kind.test(t)) { map.kind = map.kind ?? i; return; }
    for (const k of ['date', 'ex', 's', 'r', 'w', 'gym', 'wk', 'n', 'l']) if (map[k] == null && HEAD[k].test(t)) { map[k] = i; return; }
  });
  return map.date != null && map.ex != null ? map : null;
}
const numv = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
// Реестр A20: тип подхода из выгрузки — разминка и дроп-сет возвращаются флагами записи, неизвестное значение не угадываем
const KIND = v => /^(разминка|warm-?up|aufwärmen)$/i.test(String(v || '').trim()) ? {wu: true} : /^(дроп-?сет|drop ?set|dropsatz)$/i.test(String(v || '').trim()) ? {dr: true} : {};
const ND = v => /(?:^|\s)(1|2)\s+гантел/i.exec(v)?.[1] ?? null;
const WT = v => /общ|total/i.test(v) ? 'total' : /ног|leg/i.test(v) ? 'leg' : /рук|arm|за гантель/i.test(v) || ND(v) ? 'arm' : null;

// rows — строки таблицы (массивы ячеек) или строки текста. Возвращает тренировки с «сырыми» названиями.
export function parseDiary(rows) {
  const out = [], bad = [], byDay = new Map();
  let head = null, cur = null, noYear = false;
  // «Тренировка» в листе «Журнал» — номер тренировки за день: две тренировки одного дня в одном зале не склеиваются
  const day = (date, gym, wk = '') => {
    const key = JSON.stringify([date,gym || '',wk || '']);
    let w = byDay.get(key);
    if (!w) { w = {date, gym: gym || '', items: []}; byDay.set(key,w); out.push(w); }
    return w;
  };
  for (const raw of rows) {
    const cells = (Array.isArray(raw) ? raw : [raw]).map(clean);
    if (!cells.some(Boolean)) { if (!head) cur = null; continue; }
    const h = headerOf(cells);
    if (h) { if (head && out.length) break; head = h; continue; }
    if (head) {
      const d = dateAt(cells[head.date]) || (cur && !cells[head.date] ? {date: cur.date, noYear: false} : null);
      const name = cells[head.ex];
      if (!d || !name) { if (cells.join('').length > 3) bad.push(cells.filter(Boolean).join(' · ')); continue; }
      if (d.noYear) noYear = true;
      let s = numv(cells[head.s]), r = numv(cells[head.r]);
      const sr = String(cells[head.s] || '').match(/(\d+)\s*[x×х*]\s*(\d+)/);
      if (sr) { s = +sr[1]; r = +sr[2]; }
      if (!s || !r) { bad.push(cells.filter(Boolean).join(' · ')); continue; }
      cur = day(d.date, head.gym != null ? cells[head.gym] : '', head.wk != null ? cells[head.wk] : '');
      const notation=head.wt!=null?cells[head.wt]||'':'', nd=Number(ND(notation));
      cur.items.push({name, s: Math.round(s), r: Math.round(r), w: head.w != null ? numv(cells[head.w]) : null,
        wt: WT(notation), ...(nd?{nd}:{}), ...KIND(head.kind != null ? cells[head.kind] : ''), l: head.l != null ? cells[head.l] : '', n: head.n != null ? cells[head.n] : ''});
      continue;
    }
    // текст: строка с датой открывает тренировку, остальное после даты — зал
    const line = cells.filter(Boolean).join(' ');
    const d = dateAt(line);
    if (d) {
      if (d.noYear) noYear = true;
      const restSets = d.rest && /\d\s*[x×х*]\s*\d|\d\s+по\s+\d/.test(d.rest);
      cur = day(d.date, restSets ? '' : d.rest.replace(/^(зал|gym)\s*/i, '').slice(0, 40));
      if (!restSets) continue;
    }
    if (!cur) { bad.push(line); continue; }
    for (const seg of (d && d.rest ? d.rest : line).split(/;|\s+\|\s+/)) {
      const p = parseSet(seg);
      if (p.s && p.r && p.name) cur.items.push({name: seg.trim().length ? restoreName(seg, p.name) : p.name, s: p.s, r: p.r, w: p.w, wt: p.wt !== 'total' ? p.wt : null, l: '', n: ''});
      else if (seg.trim()) bad.push(seg.trim());
    }
  }
  const workouts = out.filter(w => w.items.length).sort((a, b) => (a.date < b.date ? -1 : 1));
  return {workouts, bad, noYear};
}

// parseSet приводит название к нижнему регистру — берём исходный текст до подходов
function restoreName(seg, low) {
  const at = seg.search(/\d+\s*(?:подход[а-я]*\s*)?(?:x|х|×|\*|по)\s*\d/i);
  const before = at > 0 ? seg.slice(0, at).replace(/[\s:,.–—-]+$/, '').trim() : '';
  if (before.length >= 2 && /[a-zа-яё]{2}/i.test(before)) return before.charAt(0).toUpperCase() + before.slice(1);
  const words = low.split(' ');
  const m = seg.match(new RegExp(words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^a-zA-Zа-яА-ЯёЁ0-9]+'), 'i'));
  const s = m ? m[0] : low;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Подставить год в даты без года: если дата получилась в будущем — прошлый год
export function fixYear(workouts, year, today) {
  return workouts.map(w => {
    if (!w.date.startsWith('????')) return w;
    let d = w.date.replace('????', String(year));
    if (today && d > today && !String(year).length) d = d.replace(String(year), String(year - 1));
    return {...w, date: d};
  });
}

/**
 * Что делать с загружаемыми тренировками, если на ту же дату уже есть записи (окно «Загрузить дневник»).
 * skip — пропустить такую дату, add — добавить рядом, replace — заменить записанные этой даты (каждую один раз).
 * @returns {{add: object[], del: object[], skipped: object[]}}
 */
export function importPlan(existing, incoming, dup) {
  const add = [], del = [], skipped = [];
  for (const w of incoming) {
    const same = existing.filter(x => x.date === w.date);
    if (same.length && dup === 'skip') { skipped.push(w); continue; }
    if (same.length && dup === 'replace') for (const x of same) if (!del.includes(x)) del.push(x);
    add.push(w);
  }
  return {add, del, skipped};
}
