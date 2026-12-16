// Безопасный импорт исторических тренировок (прототип). Ничего не пишет сам: возвращает предпросмотр
// и операции в формате приложения ({t:'ups'}), которые применяются только после подтверждения.
// Правила: дубликаты пропускаются (повторный импорт того же файла ничего не добавляет); частичное совпадение
// по дате — конфликт, без автослияния; каждая партия получает id и отменяется целиком; отредактированные
// после импорта тренировки при отмене не удаляются молча, а показываются; неизвестные упражнения не
// отбрасываются, а попадают в вопросы. Импортированное помечается arch:true (исторический импорт: в рекордах
// «за всё время» — да, в текущем рабочем весе — нет) и imp:<id партии>.
import {h53} from './ids.js';
import {recsOf} from './adapter.js';
import {buildHistories} from './history.js';
import {detect} from './fixes.js';

const COLS = {date: ['дата', 'date'], gym: ['зал', 'gym'], ex: ['упражнение', 'exercise', 'ex'], s: ['подходы', 'sets', 's'], r: ['повторы', 'повторения', 'reps', 'r'], w: ['вес', 'weight', 'w'], wt: ['запись веса', 'wt'], n: ['заметка', 'note', 'n'],
  ses: ['тренировка', '№ тренировки', 'сессия', 'session', 'workout', 'время', 'time']};
const WT = {'всего': 'total', 'total': 'total', 'на руку': 'arm', 'arm': 'arm', 'на гантель': 'arm', 'на ногу': 'leg', 'leg': 'leg', 'сумма': 'sum', 'sum': 'sum'};
const norm = h => String(h ?? '').trim().toLowerCase();
const isHead = cells => { const c = cells.map(norm); return COLS.date.some(n => c.includes(n)) && COLS.ex.some(n => c.includes(n)); };
// 01.03.2024 → 2024-03-01 (таблицы с русской локалью); ISO остаётся как есть
const realDay = d => { const t = Date.parse(d + 'T00:00:00Z'); return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };
const isoDate = x => { const t = String(x ?? '').trim(), m = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : t; };

/**
 * Строки таблицы → строки импорта. Вход — то же, что отдаёт приложение: readXlsx(buf) из assets/js/readers.js
 * (массив строк по всем листам, пустая строка между листами) или разбор CSV. Заголовок ищется в каждом листе заново.
 * @param {string[][]} table @returns {{rows, errors}}
 */
export function parseRows(table) {
  const errors = [], rows = [];
  let idx = null, sheet = 0;
  table.forEach((cells, j) => {
    const line = j + 1;
    if (!cells || !cells.some(c => String(c ?? '').trim())) { if (idx) sheet++; idx = null; return; }
    if (isHead(cells)) {
      const head = cells.map(norm); idx = {};
      for (const [k, names] of Object.entries(COLS)) idx[k] = head.findIndex(h => names.includes(h));
      const miss = ['date', 'ex', 's', 'r'].filter(k => idx[k] < 0);
      if (miss.length) { for (const k of miss) errors.push({line, msg: `нет столбца «${COLS[k][0]}»`}); idx = null; }
      return;
    }
    if (!idx) { errors.push({line, msg: 'строка до заголовка (нужны столбцы «дата», «упражнение», «подходы», «повторы»)'}); return; }
    const c = cells.map(x => String(x ?? '').trim()), num = x => x === '' || x == null ? null : +String(x).replace(',', '.');
    const date = isoDate(c[idx.date]), ex = c[idx.ex], s = num(c[idx.s]), r = num(c[idx.r]), w = idx.w >= 0 ? num(c[idx.w]) : null;
    const e = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !realDay(date)) e.push('дата не в формате ГГГГ-ММ-ДД или ДД.ММ.ГГГГ (или такого дня нет)');
    if (!ex) e.push('нет названия упражнения');
    if (!(s >= 1 && s <= 20 && Number.isInteger(s))) e.push('подходы — целое число от 1 до 20');
    if (!(r >= 1 && r <= 200 && Number.isInteger(r))) e.push('повторы — целое число от 1 до 200');
    if (w != null && (isNaN(w) || w < 0 || w > 500)) e.push('вес — число от 0 до 500');
    const wt = idx.wt >= 0 && c[idx.wt] ? WT[c[idx.wt].toLowerCase()] : 'total';
    if (!wt) e.push(`запись веса «${c[idx.wt]}» не распознана (всего / на руку / на ногу / сумма)`);
    if (e.length) errors.push({line, msg: e.join('; ')});
    else rows.push({line, date, gym: idx.gym >= 0 ? c[idx.gym] || '' : '', ses: idx.ses >= 0 ? `${sheet}:${c[idx.ses]}` : '',
      item: {ex, s, r, w: w ?? 0, wt, l: '', v: '', n: idx.n >= 0 ? c[idx.n] || '' : ''}});
  });
  if (!rows.length && !errors.length) errors.push({line: 0, msg: 'файл пустой'});
  return {rows, errors};
}

/** CSV с ; или , ; кавычки; десятичная запятая. Номера строк — как в файле. */
export function parseCSV(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!lines.some(l => l.trim())) return {rows: [], errors: [{line: 0, msg: 'файл пустой'}]};
  const first = lines.find(l => l.trim());
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const split = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
  const P = parseRows(lines.map(l => l.trim() ? split(l) : []));
  if (!P.rows.length && !P.errors.some(e => /нет столбца/.test(e.msg)) && !isHead(split(first))) for (const k of ['date', 'ex', 's', 'r']) if (!split(first).map(norm).some(h => COLS[k].includes(h))) P.errors.unshift({line: 1, msg: `нет столбца «${COLS[k][0]}»`});
  return P;
}

/**
 * XLSX через существующий механизм приложения: readXlsx из assets/js/readers.js (ExcelJS из assets/vendor).
 * В приложении: parseXlsx(await file.arrayBuffer(), readXlsx). Новой библиотеки не нужно.
 */
export async function parseXlsx(buf, readXlsx) { return parseRows(await readXlsx(buf)); }

/** Тренировки из JSON: массив тренировок в формате приложения или объект {workouts}. */
export function parseJSON(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return {rows: [], errors: [{line: 0, msg: 'не JSON: ' + e.message}]}; }
  const W = Array.isArray(d) ? d : d?.workouts;
  if (!Array.isArray(W)) return {rows: [], errors: [{line: 0, msg: 'нет списка тренировок'}]};
  const rows = [], errors = [];
  W.forEach((w, k) => (w.items || []).forEach((it, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(w.date || '')) errors.push({line: k + 1, msg: `тренировка ${k + 1}: нет даты`});
    else if (!it.ex || !(it.s >= 1) || !(it.r >= 1)) errors.push({line: k + 1, msg: `тренировка ${k + 1}, строка ${i + 1}: нет названия, подходов или повторов`});
    else rows.push({line: k + 1, date: w.date, gym: w.gym || '', item: structuredClone(it)});
  }));
  return {rows, errors};
}

const itemSig = it => JSON.stringify([String(it.ex).trim().toLowerCase(), +it.s, +it.r, +(it.w || 0), it.wt || 'total']);
const wSig = w => JSON.stringify([w.date, (w.items || []).map(itemSig).sort()]);

/**
 * Предпросмотр импорта. Ничего не меняет.
 * @param {any} diary текущий дневник  @param {{rows, errors}} parsed  @param {{batch?: string}} [o]
 */
export function plan(diary, parsed, o = {}) {
  // тренировка = дата + зал + столбец «тренировка/время», если он есть; без него все строки дня в зале — одна тренировка
  const byKey = new Map();
  for (const r of parsed.rows) { const k = r.date + '|' + r.gym + '|' + (r.ses || ''); (byKey.get(k) || byKey.set(k, {date: r.date, gym: r.gym, ses: r.ses || '', items: [], lines: []}).get(k)).items.push(r.item); byKey.get(k).lines.push(r.line); }
  const batch = o.batch || 'imp-' + h53(JSON.stringify([...byKey.values()].map(w => [w.ses, wSig(w)])));
  // дубликаты считаются как мультимножество: две одинаковые тренировки за день — две, а не одна
  // зал сравнивается, если указан с обеих сторон
  const gymOk = (a, b) => !a || !b || a === b, taken = new Set();
  const byDate = new Map(); for (const w of diary.workouts) (byDate.get(w.date) || byDate.set(w.date, []).get(w.date)).push(w);
  const add = [], dup = [], conflict = [], hints = [], used = new Set(diary.workouts.map(w => w.id));
  for (const w of byKey.values()) {
    let id = 'w-' + w.date + '-' + h53(batch + w.ses + wSig(w)).slice(0, 8); for (let k = 2; used.has(id); k++) id = id.replace(/(-\d+)?$/, '-' + k); used.add(id);
    const nw = {id, date: w.date, gym: w.gym, items: w.items, arch: true, imp: batch};
    const sig = wSig(nw);
    const twin = (byDate.get(w.date) || []).find(x => !taken.has(x) && gymOk(x.gym, w.gym) && wSig(x) === sig);
    if (twin) { taken.add(twin); dup.push({date: w.date, lines: w.lines, existing: twin.id}); continue; }
    const same = (byDate.get(w.date) || []).filter(x => gymOk(x.gym, w.gym) && x.items?.some(a => nw.items.some(b => itemSig(a) === itemSig(b))));
    if (same.length) { const exact = same.some(x => wSig(x) === sig); conflict.push({date: w.date, lines: w.lines, existing: same.map(x => x.id),
      why: exact ? 'в этот день уже есть такая же тренировка: это вторая тренировка или та же самая? Не добавляю без ответа' : 'в этот день уже есть тренировка с частично совпадающими упражнениями — не сливаю автоматически'}); continue; }
    // без столбца «тренировка» одно и то же упражнение дважды за день в одном зале может означать две тренировки
    if (!w.ses) { const names = w.items.map(x => String(x.ex).trim().toLowerCase()); if (names.some((n, k) => names.indexOf(n) !== k)) hints.push({date: w.date, gym: w.gym, lines: w.lines, why: 'упражнение повторяется за день: если это были две тренировки, добавь столбец «тренировка» (1, 2…) или «время»'}); }
    add.push(nw);
  }
  const next = {...diary, workouts: [...diary.workouts, ...add]};
  const before = buildHistories(recsOf(diary), {scope: 'all'}), after = buildHistories(recsOf(next), {scope: 'all'});
  const newRecs = recsOf({workouts: add});
  const unknown = [...new Set(newRecs.filter(r => !r.known).map(r => r.name))];
  const questions = detect(newRecs.map(r => ({...r, arch: false}))).filter(q => q.kind !== 'weight-jump' || q.refs.length);
  return {batch, add, dup, conflict, hints, errors: parsed.errors, unknown, questions: questions.map(q => ({kind: q.kind, count: q.refs.length, text: q.explain})),
    effect: {histories: [before.size, after.size], newHistories: [...after.keys()].filter(k => !before.has(k)).length, workouts: add.length, items: add.reduce((t, w) => t + w.items.length, 0)},
    ops: add.length ? [{t: 'ups', list: add}] : []};
}

/** Отмена партии: удаляются только тренировки партии, не изменённые после импорта. */
export function undo(diary, batch, imported) {
  const orig = new Map((imported || []).map(w => [w.id, wSig(w)]));
  const mine = diary.workouts.filter(w => w.imp === batch), del = [], edited = [];
  for (const w of mine) (orig.size && orig.get(w.id) !== wSig(w) ? edited : del).push(w.id);
  return {ops: del.map(id => ({t: 'del', id})), del, edited};
}
