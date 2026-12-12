// Программа от тренера: разбор таблицы или текста в план (недели × дни × упражнения),
// сопоставление названий с упражнениями дневника, очередь тренировок и итоги.
// Без DOM — покрыто модульными тестами. Чтение файлов (Excel, PDF, фото) — в program-ui.js:
// оно превращает любой источник в строки таблицы (массив ячеек), а дальше всё одинаково.
import {e1, e1k, e1s, extW, ndOf, tonOf} from './core.js';
import {CATALOG} from './catalog.js';

// «3*8», «3х12», «4x15», «3'8» (так часто читается звёздочка на фото), «2:8», «3 по 12», «3×10-12»
const SEP = "[*xхХX×'’`\"°:]";
const SET_RE = new RegExp(`(?<![\\d.,])([1-9])\\s*(?:${SEP}|по)\\s*(\\d{1,3}(?:\\s*[-–]\\s*\\d{1,3})?)(?![\\d.,])`, 'g');
// повторы, которые реально встречаются в программах — по ним расшифровываются ошибки распознавания фото
const OCR_REPS = new Set([6, 8, 10, 12, 15, 20, 25, 30]);

const clean = s => String(s ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const reps = raw => { const m = String(raw).match(/\d+/); return m ? +m[0] : null; };

// Ячейка с фото: «312» → 3×12, «442» → 4×12 (звёздочка прочиталась как «4»), «2112» → 2×12,
// «3%» → 3×8 под вопросом. Возвращает {s, r, raw, u} — u: распознано неуверенно, проверить.
export function decodeOcrCell(c) {
  let t = clean(c).replace(/^[|[\]_(){}]+|[|[\]_(){}.,]+$/g, '').replace(/^#/, '4*').replace(/^[зЗ]/, '3');
  if (!t) return null;
  const m = t.match(new RegExp(`^([1-6])\\s*${SEP}\\s*(\\d{1,2})$`));
  if (m && OCR_REPS.has(+m[2])) return {s: +m[1], r: +m[2], raw: `${m[1]}×${m[2]}`, u: false};
  const pm = t.match(/^([1-6])\s*[*'"°:]?\s*%\s*(\d{0,2})$/);
  if (pm) { const r = pm[2] && OCR_REPS.has(+pm[2]) ? +pm[2] : 8; return {s: +pm[1], r, raw: `${pm[1]}×${r}`, u: true}; }
  if (m) { const r = +m[2]; return {s: +m[1], r, raw: `${m[1]}×${r}`, u: !OCR_REPS.has(r)}; }
  if (!/^[1-6]\d{1,3}$/.test(t)) return null;
  const s = +t[0], rest = t.slice(1);
  const tries = [[rest, false], [rest.slice(1), true], ['1' + rest.slice(1), true]];
  for (const [x, u] of tries) if (x && OCR_REPS.has(+x)) return {s, r: +x, raw: `${s}×${+x}`, u};
  if (rest.length === 1) { const r = +('1' + rest); if (OCR_REPS.has(r)) return {s, r, raw: `${s}×${r}`, u: true}; }
  return null;
}

// Подходы в строке: обычные «3*8» из текста/PDF/Excel и (для фото) расшифрованные ячейки
// Пирамида в одной ячейке: «40×12, 50×10, 60×8» или «40кг×12 / 50кг×10» — вес и повторы каждого подхода
const PYR_RE = /(?<![\d.,])(\d{2,3}(?:[.,]\d{1,3})?)\s*(?:кг|kg)?\s*[*xхХX×]\s*(\d{1,2})(?!\d)/gi;
export function pyramidOf(t) {
  const m = [...String(t).matchAll(PYR_RE)].map(x => ({w: parseFloat(x[1].replace(',', '.')), r: +x[2]})).filter(x => x.w >= 10 && x.r > 0);
  return m.length >= 2 ? m : null;
}
function setsOf(cells, ocr) {
  const out = [];
  let firstAt = -1, pre = '';
  cells.forEach((c, i) => {
    const t = clean(c);
    let found = false;
    const pyr = pyramidOf(t);
    if (pyr) {
      out.push({s: pyr.length, r: pyr[0].r, raw: pyr.map(x => `${String(x.w).replace('.', ',')}×${x.r}`).join(' · '), u: false, sets: pyr});
      if (firstAt < 0) { firstAt = i; pre = t.slice(0, t.search(/\d/)); }
      return;
    }
    for (const m of t.matchAll(SET_RE)) {
      const r = m[2].replace(/\s/g, '').replace('–', '-');
      out.push({s: +m[1], r: reps(r), raw: `${m[1]}×${r}`, u: false});
      if (firstAt < 0) { firstAt = i; pre = t.slice(0, m.index); }
      found = true;
    }
    if (!found && ocr) {
      const d = decodeOcrCell(t);
      if (d && (out.length || i > 0)) { out.push(d); if (firstAt < 0) firstAt = i; }
    }
  });
  return {sets: out, firstAt, pre};
}

const DAY_RE = /^(?:тренировка|занятие|день|day|workout|session|training)(?![а-яёa-z])[^\d\n]{0,24}(\d{1,2})(?!\d)/i;
const WEEKDAYS = /^(понедельник|вторник|среда|четверг|пятница|суббота|воскресенье|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?![а-яёa-z])/i;

// Номера недель «1 2 3 … 8» в строке (заголовок блока)
function weekHeader(cells) {
  const ints = cells.flatMap(c => (clean(c).match(/\d+/g) || []).map(Number));
  const words = cells.join(' ').match(/[а-яa-z]{4,}/gi) || [];
  if (ints.length < 3 || words.some(w => !/^(недел|week|день|day|упражн|exerc)/i.test(w))) return 0;
  if (ints[0] !== 1) return 0;
  let n = 1;
  for (const x of ints.slice(1)) if (x === n + 1) n = x; else if (x > n + 1 && x <= n + 2) n = x; else return 0;
  return n >= 3 ? n : 0;
}

function nameFrom(cells, firstAt, pre = '') {
  // название — ячейки до первого подхода и текст перед ним в той же ячейке
  let parts = [...cells.slice(0, firstAt < 0 ? cells.length : firstAt).map(clean), clean(pre)];
  parts = parts.filter(p => p && !/^(superset|суперсет|ss|\d{1,2}[.)]?|№|[|[\]_]+)$/i.test(p) && !/^(вес|weight|количество повторов|повторы|reps)$/i.test(p));
  let n = parts.join(' ').replace(/^[\d\s.)|[\]_:-]+(?=[A-Za-zА-Яа-яЁё])/, '').replace(/[|[\]_]+/g, ' ').replace(/\s+/g, ' ').replace(/[\s:;,.-]+$/, '').trim();
  return n.length >= 2 && /[A-Za-zА-Яа-яЁё]{2}/.test(n) ? n : '';
}

const leadDigit = cells => { const c = clean(cells[0]); const m = c.match(/^(\d)\s*(?:[|[]|$)/); return m && cells.length > 1 ? +m[1] : (/^\d\s*\|/.test(c) ? +c[0] : 0); };

// Главная функция: строки (массивы ячеек) → черновик программы для проверки пользователем.
// opts.ocr — строки получены с фото: включает расшифровку «312» и подобных ячеек.
// таблица «подход = столбец»: повторы и вес по столбцам → план каждого подхода (пирамида)
function withWeights(it) {
  const pl = it.plan[0];
  if (!pl || !it.ws) return;
  const n = Math.max(pl.rs?.length || 0, it.ws.length);
  if (n < 2 || it.ws.every(w => w === it.ws[0])) return;
  pl.sets = [...Array(n)].map((_, i) => ({w: it.ws[i] ?? it.ws[it.ws.length - 1], r: pl.rs?.[i] ?? pl.r}));
  pl.s = n; pl.raw = pl.sets.map(x => `${String(x.w).replace('.', ',')}×${x.r}`).join(' · ');
}
export function parseProgram(rows, opts = {}) {
  const ocr = !!opts.ocr;
  const days = [], notes = [];
  /** @type {any} */
  let cur = null, title = '', blockWeeks = 0, setsMode = false, digitRows = [];
  const newDay = () => { cur = {name: title || '', items: [], digit: 0}; days.push(cur); title = ''; return cur; };
  const lines = rows.map(r => (Array.isArray(r) ? r : [r]).map(clean).filter(c => c !== ''));
  for (const cells of lines) {
    if (!cells.length) continue;
    const text = cells.join(' ');
    // таблица «подход = столбец»: заголовок «№ | Упражнение | Подход | 1 | 2 | 3 | 4»
    if (/упражнени|exercise/i.test(text) && /подход|сет|set/i.test(text) && !SET_RE.test(text)) {
      SET_RE.lastIndex = 0; setsMode = true; newDay(); continue;
    }
    SET_RE.lastIndex = 0;
    if (setsMode) {
      const li = cells.findIndex(c => /^(количество повторов|повторы|повторений|reps|repetitions)$/i.test(c));
      const wi = cells.findIndex(c => /^(вес|weight|кг)$/i.test(c));
      if (li > 0 || wi >= 0) {
        const at = li > 0 ? li : wi, name = nameFrom(cells.slice(0, at), -1), vals = cells.slice(at + 1);
        const nums = vals.filter(v => /\d/.test(v)), note = vals.filter(v => !/\d/.test(v) || /[а-яa-z]{3}/i.test(v) && !/^\(?\d/.test(v)).join(' ');
        if (!cur) newDay();
        let it = cur.items.find(x => x.src === name) || (!name && wi >= 0 ? cur.items[cur.items.length - 1] : null);
        if (!it && name) { it = {src: name, plan: [], ss: /superset|суперсет/i.test(cells[0]), note: ''}; cur.items.push(it); }
        if (!it) continue;
        if (li > 0 && nums.length) {
          const pure = nums.filter(v => !/[а-яa-z]{3}/i.test(v));
          const r = reps(pure[0]);
          it.plan = [{s: pure.length, r, raw: pure.every(v => v === pure[0]) ? `${pure.length}×${pure[0]}` : pure.join(' / '), u: false, rs: pure.map(reps)}];
          if (note) it.note = note;
          if (it.ws) withWeights(it);
        } else if (wi >= 0) {
          const ws = nums.map(v => parseFloat(v.replace(',', '.'))).filter(x => x > 0);
          if (ws.length) { it.w = ws[0]; it.ws = ws; withWeights(it); }
        }
        continue;
      }
    }
    const wh = weekHeader(cells);
    if (wh) { blockWeeks = wh; if (!cur || cur.items.length) newDay(); else if (title) cur.name = title; continue; }
    const dm = text.match(DAY_RE) || text.match(WEEKDAYS);
    const {sets, firstAt, pre} = setsOf(cells, ocr);
    if (!sets.length) {
      if (dm && text.length < 60) { if (cur && !cur.items.length) cur.name = text; else { title = text; cur = null; } }
      else if (text.length > 24 && /[а-яa-z]{4}/i.test(text) && !/^[|[\]\s\d]+$/.test(text)) notes.push(text);
      continue;
    }
    // фото: в строке должно быть хотя бы 3 подхода (иначе это мусор распознавания)
    if (ocr && sets.length < 3) continue;
    const name = nameFrom(cells, firstAt, pre);
    if (!name) continue;
    if (!cur) newDay();
    const d = leadDigit(cells);
    if (d) digitRows.push({day: cur, idx: cur.items.length, d});
    let w = null;
    const wm = text.match(/(\d+(?:[.,]\d+)?)\s*(?:кг|kg)/i);
    if (wm) w = parseFloat(wm[1].replace(',', '.'));
    cur.items.push({src: name, plan: sets.map(({s, r, raw, u, sets: ps}) => ({s, r, raw, u, ...(ps ? {sets: ps} : {})})), ss: false, note: '', ...(w && !sets.some(x => x.sets) ? {w} : {})});
    void blockWeeks;
  }
  // фото: если заголовок блока не распознался, два дня слиплись — делим по номерам дней
  // (номер дня стоит посередине блока, значит граница — посередине между номерами)
  for (const day of [...days]) {
    const ds = digitRows.filter(x => x.day === day);
    if (ds.length < 2) continue;
    const cuts = [];
    for (let i = 1; i < ds.length; i++) if (ds[i].d !== ds[i - 1].d) cuts.push(Math.ceil((ds[i - 1].idx + ds[i].idx) / 2));
    if (!cuts.length) continue;
    const parts = [];
    let from = 0;
    for (const c of cuts) { parts.push(day.items.slice(from, c)); from = c; }
    parts.push(day.items.slice(from));
    const at = days.indexOf(day);
    days.splice(at, 1, ...parts.map((items, i) => ({name: i ? '' : day.name, items})));
  }
  for (const d of days) for (const it of d.items) { delete it.ws; for (const p of it.plan) delete p.rs; }
  const kept = days.filter(d => d.items.length).map((d, i) => ({name: d.name || `День ${i + 1}`, items: d.items}));
  const weeks = Math.max(1, ...kept.flatMap(d => d.items.map(i => i.plan.length)));
  return {days: kept, weeks, notes, uncertain: kept.reduce((n, d) => n + d.items.reduce((m, i) => m + i.plan.filter(p => p.u).length, 0), 0)};
}

// Текст (сообщение от тренера, вставка, распознанное фото) → строки таблицы
export function rowsFromText(text, ocr = false) {
  return String(text || '').split(/\r?\n/).map(l => {
    if (/\t/.test(l)) return l.split('\t');
    if (ocr) return l.split(/\s*[|[\]]\s*/).flatMap(c => /^[\d#%*'"°:]+(\s+[\d#%*'"°:]+)+$/.test(c.trim()) ? c.trim().split(/\s+/) : [c]);
    if (/[|]/.test(l)) return l.split(/\s*[|[\]]\s*/);
    if (/;/.test(l) && !SET_RE.test(l)) { SET_RE.lastIndex = 0; return l.split(';'); }
    SET_RE.lastIndex = 0;
    return [l];
  });
}

/* ---------- названия: «Болгарский» → «Болгарские выпады» ---------- */
const ABBR = {рез: 'резинкой', срез: 'с резинкой', гант: 'гантелями', сгант: 'с гантелями', шт: 'штанга', накл: 'наклоне', внакл: 'в наклоне',
  узк: 'узко', 1: 'одной', одн: 'одной', австрал: 'австралийские', мостик: 'мост', ктурнику: 'к турнику', вбок: 'вбок'};
const STOP = new Set(['с', 'на', 'в', 'к', 'по', 'и', 'для', 'из', 'за', 'до', 'от', 'со', 'во', 'the', 'a', 'with']);
export const normName = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim()
  .split(' ').map(w => ABBR[w] || w).join(' ');
const stems = s => normName(s).split(' ').filter(w => w && !STOP.has(w)).map(w => w.length > 5 ? w.slice(0, 5) : w);
const near = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

// Похожесть названий 0…1: доля слов исходного названия, найденных в кандидате, со штрафом за лишние
export function nameScore(src, cand) {
  const a = stems(src), b = stems(cand);
  if (!a.length || !b.length) return 0;
  const hit = a.filter(x => b.some(y => near(x, y))).length;
  const back = b.filter(y => a.some(x => near(x, y))).length;
  // главное слово (движение) обязано совпасть, и найдено больше половины слов
  if (!b.some(y => near(a[0], y)) || (a.length > 1 && hit / a.length <= 0.5)) return 0;
  return (hit / a.length) * 0.75 + (back / b.length) * 0.25;
}

// Лучшее совпадение: сначала свои упражнения из дневника, потом справочник (с другими названиями)
export function matchExercise(src, mine = [], alias = {}) {
  const k = normName(src);
  if (alias[k]) return {ex: alias[k], score: 1};
  /** @type {any} */
  let best = null;
  const consider = (ex, label, bonus) => {
    const sc = nameScore(src, label) + bonus;
    if (!best || sc > best.score) best = {ex, score: sc};
  };
  for (const n of mine) consider(n, n, 0.15);
  for (const c of CATALOG) for (const n of [c.n, ...(c.a || [])]) consider(c.n, n, 0);
  return best && best.score >= 0.55 ? {ex: best.ex, score: Math.min(1, best.score)} : null;
}

/* ---------- программа: очередь, план на тренировку, итоги ---------- */
export const slotKey = (w, d) => `${w}:${d}`;
export function slots(p) {
  const out = [];
  for (let w = 1; w <= p.weeks; w++) for (let d = 0; d < p.days.length; d++) out.push({w, d});
  return out;
}
export const doneSet = p => new Set((p.done || []).map(x => slotKey(x.w, x.d)));
export function nextSlot(p) { const s = doneSet(p); return slots(p).find(x => !s.has(slotKey(x.w, x.d))) || null; }
// Пройдено тренировок: пропущенная тренировка освобождает очередь, но выполненной не считается
export function progressOf(p) {
  const all = slots(p).length, D = p.done || [], skipped = new Set(D.filter(x => x.skip).map(x => slotKey(x.w, x.d))), done = new Set(D.filter(x => !x.skip).map(x => slotKey(x.w, x.d)));
  for (const k of done) skipped.delete(k);
  return {done: done.size, skipped: skipped.size, passed: done.size + skipped.size, all, pct: all ? done.size / all : 0};
}
export const planAt = (it, w) => it.plan[w - 1] || it.plan[it.plan.length - 1] || {s: 3, r: 10, raw: '3×10'};

const rowsOf = (W, ex) => W.flatMap(w => (w.items || []).filter(i => i.ex === ex).map(i => ({...i, date: w.date, gym: w.gym, wid: w.id})))
  .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

// Вес под новое число повторов — через расчётный максимум (≈1ПМ, Бжицки), с шагом 0,5 кг
export function weightFor(last, r) {
  if (!last || !(last.w > 0) || !r) return last ? last.w ?? null : null;
  if (last.r === r) return last.w;
  const w = e1(last.w, last.r) / e1k(r);
  return Math.max(0.5, Math.round(w * 2) / 2);
}

// Упражнения для тренировки по программе: подходы и повторы — из плана, вес — от прошлого раза
export function planWorkout(p, slot, W) {
  const day = p.days[slot.d];
  return day.items.map(it => {
    const pl = planAt(it, slot.w), ex = it.ex || it.src, last = rowsOf(W, ex).pop() || null;
    const w = last ? weightFor(last, pl.r) : (it.w ?? null);
    return {ex, m: last ? !!last.m : false, s: pl.s, r: pl.r || 10, w, wt: last?.wt || undefined, ...(last?.mc ? {mc: last.mc} : {}),
      l: last?.l || '', v: '', n: [pl.raw && !/^\d+×\d+$/.test(pl.raw) ? `по плану ${pl.raw}` : '', it.note].filter(Boolean).join(' · '), plan: pl.raw, prev: last};
  });
}

// Похожесть тренировки на день программы — доля упражнений дня, которые есть в тренировке
export function daySimilarity(day, workout) {
  const names = (workout.items || []).map(i => i.ex);
  if (!day.items.length) return 0;
  const hit = day.items.filter(it => names.some(n => n === it.ex || it.alt?.includes(n) || nameScore(it.ex || it.src, n) >= 0.6 || nameScore(it.src, n) >= 0.6)).length;
  return hit / day.items.length;
}

// Уже сделанные тренировки (с даты начала) → места в программе: по порядку недель,
// внутри недели — самый похожий из несделанных дней
export function linkHistory(p, W) {
  const done = [...(p.done || [])], used = new Set(done.map(x => x.wid));
  const list = W.filter(w => w.date >= (p.start || '') && !used.has(w.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const links = [];
  for (const w of list) {
    const ds = new Set(done.map(x => slotKey(x.w, x.d)));
    const week = slots(p).find(s => !ds.has(slotKey(s.w, s.d)))?.w;
    if (!week) break;
    /** @type {any} */
  let best = null;
    p.days.forEach((day, d) => {
      if (ds.has(slotKey(week, d))) return;
      const sc = daySimilarity(day, w);
      if (sc >= 0.4 && (!best || sc > best.sc)) best = {d, sc};
    });
    if (best) { const x = {w: week, d: best.d, wid: w.id, date: w.date}; done.push(x); links.push(x); }
  }
  return links;
}

// Какие записи тренировки относятся к строкам дня программы. Ищем сразу всё, что относится к строке:
// само упражнение, разрешённые варианты (alt) и подтверждённые замены (запись помечена «вместо» — was).
// Одна строка плана может собрать несколько записей (1 подход на тренажёре + 3 подхода второго варианта).
// Если одно упражнение стоит в дне дважды, записи делятся по порядку — по одной на строку.
export function matchDayAll(day, w) {
  const items = w.items || [], used = new Set(), pick = new Map(day.items.map((_, k) => [k, []]));
  const nm = it => normName(it.ex || it.src);
  const fits = (it, i) => { const n = normName(i.ex), x = nm(it); return n === x || normName(it.src || '') === n || (it.alt || []).some(a => normName(a) === n) || (!!i.was && normName(i.was) === x); };
  const dup = new Map(); for (const it of day.items) dup.set(nm(it), (dup.get(nm(it)) || 0) + 1);
  // сначала точные совпадения, потом варианты и замены — чтобы чужая строка не забрала точное
  for (const pass of [0, 1]) day.items.forEach((it, k) => {
    const many = dup.get(nm(it)) === 1;
    items.forEach((i, j) => {
      if (used.has(j) || (!many && pick.get(k).length)) return;
      const exact = normName(i.ex) === nm(it);
      if (pass === 0 ? exact : fits(it, i)) { used.add(j); pick.get(k).push(j); }
    });
  });
  return pick;
}
// совместимость: первая запись каждой строки
export function matchDay(day, w) { const m = new Map(); for (const [k, js] of matchDayAll(day, w)) if (js.length) m.set(k, js[0]); return m; }

// Подходы записи по одному: [{w, r}] — внешний вес (с учётом числа гантелей)
export const setsOfRec = i => (i.sets?.length ? i.sets.map(x => ({w: (+x.w || 0) * ndOf(i), r: +x.r || 0})) : Array.from({length: Math.max(0, +i.s || 0)}, () => ({w: extW(i) || 0, r: +i.r || 0})));
// Каждый плановый подход сравнивается с фактическим: засчитан, если повторов не меньше плана
// (и вес не меньше планового, если тренер его поставил). Засчитанных — не больше, чем в плане.
export function setsDone(pl, recs, planW) {
  const all = recs.flatMap(setsOfRec), free = all.map(() => true);
  // пирамида от тренера: каждый плановый подход ищет свой фактический (повторы и вес не меньше)
  const want = pl.sets?.length ? pl.sets : Array.from({length: pl.s || all.length}, () => ({w: planW > 0 ? planW : 0, r: pl.r || 0}));
  let done = 0;
  for (const q of want) {
    const j = all.findIndex((x, ix) => free[ix] && (!q.r || x.r >= q.r) && (!(q.w > 0) || !(x.w > 0) || x.w >= q.w - 1e-9));
    if (j >= 0) { free[j] = false; done++; }
  }
  return {done, plan: want.length, total: all.length};
}

// Первая и последняя тренировка: в каждой — лучший подход. Сила — по той же формуле и тем же правилам,
// что во всём приложении (≈1ПМ только по подходам до E1_MAX повторов). Если подходов до E1_MAX нет —
// сравниваем вес на одинаковое число повторов, иначе прирост силы не считается (несопоставимо).
// Вес — внешний (вес одной гантели × число гантелей); тоннаж — с учётом сторон.
export function sessProgress(rows) {
  const R = rows.map(r => ({...r, w: extW(r) ?? r.w, w1: r.w}));
  const wt = R.some(r => r.w > 0), use = R.filter(r => r.r > 0 && (!wt || r.w > 0)), D = new Map();
  for (const r of use) {
    const v = wt ? (e1s(r.w, r.r) || 0) : r.r, t = wt ? tonOf({...r, w: r.w1}) : (r.s || 1) * r.r, c = D.get(r.date);
    if (!c) D.set(r.date, {best: {...r, v}, top: r, ton: t}); else { c.ton += t; if (v > c.best.v || (v === c.best.v && r.w > c.best.w)) c.best = {...r, v}; if (r.w > c.top.w || (r.w === c.top.w && r.r > c.top.r)) c.top = r; }
  }
  const s = [...D.entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(x => x[1]);
  if (s.length < 2) return null;
  const A = s[0], Z = s[s.length - 1];
  let pct = null, first = A.best, last = Z.best;
  if (!wt) pct = A.best.v > 0 ? Z.best.v / A.best.v - 1 : null;
  else if (A.best.v > 0 && Z.best.v > 0) pct = Z.best.v / A.best.v - 1;
  else { first = A.top; last = Z.top; pct = first.r === last.r && first.w > 0 ? last.w / first.w - 1 : null; }
  return {pct, first, last, dw: wt ? Math.round((last.w - first.w) * 100) / 100 : null,
    e1a: wt && A.best.v > 0 ? A.best.v : null, e1z: wt && Z.best.v > 0 ? Z.best.v : null, ton: A.ton > 0 ? Z.ton / A.ton - 1 : null};
}
const varOf = r => [r.ex, (r.v || '').trim().toLowerCase(), r.mc || ''].join('|');
const varName = r => [r.ex, r.v].filter(Boolean).join(', ');
// Итоги программы: по каждой строке плана — все подтверждённые варианты и замены.
// Три уровня: выполнение (все варианты), прогресс (только один и тот же вариант и тренажёр —
// последний, который делался), смена варианта (первый результат против последнего, без «прироста силы»).
export function programResults(p, W) {
  const byId = new Map(W.map(w => [w.id, w])), real = (p.done || []).filter(x => !x.skip && x.wid && byId.has(x.wid));
  const ws = [...new Set(real.map(x => byId.get(x.wid)))].sort((a, b) => (a.date < b.date ? -1 : 1));
  let ton = 0;
  for (const w of ws) for (const it of w.items || []) ton += tonOf(it);
  const order = [...new Set(p.days.flatMap(d => d.items.map(i => i.ex || i.src)))], rowsBy = new Map(order.map(k => [k, []]));
  const srcOf = new Map();
  for (const d of p.days) for (const i of d.items) if (!srcOf.has(i.ex || i.src)) srcOf.set(i.ex || i.src, i.src || i.ex);
  for (const x of real) {
    const w = byId.get(x.wid), day = p.days[x.d];
    if (!day) continue;
    for (const [k, js] of matchDayAll(day, w)) for (const j of js) rowsBy.get(day.items[k].ex || day.items[k].src).push({...w.items[j], date: w.date, gym: w.gym, wid: w.id});
  }
  const items = order.map(ex => {
    const all = rowsBy.get(ex).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (!all.length) return {ex, src: srcOf.get(ex), n: 0};
    const cnt = new Map();
    for (const r of all) cnt.set(r.ex, (cnt.get(r.ex) || 0) + 1);
    // прогресс — по последнему варианту (тот же снаряд/тренажёр и та же техника); старые варианты не выпадают — они в «первом результате»
    const lastR = all[all.length - 1], key = varOf(lastR), vr = all.filter(r => varOf(r) === key);
    const wr = vr.filter(r => r.w > 0), rows = wr.length >= 2 ? wr : vr;
    const rp = new Set(rows.map(r => r.date)).size >= 2 ? sessProgress(rows) : null;
    const top = list => { const by = new Map(); for (const r of list) { const d = by.get(r.date); if (!d || (extW(r) || 0) > (extW(d) || 0) || ((extW(r) || 0) === (extW(d) || 0) && r.r > d.r)) by.set(r.date, r); } return [...by.values()].sort((a, b) => (a.date < b.date ? -1 : 1)); };
    const T = top(all), f0 = T[0], l0 = T[T.length - 1], fv = varOf(f0) !== varOf(l0);
    const cut = r => ({w: extW(r), w1: r.w, r: r.r, s: r.s, date: r.date, wt: r.wt, nd: ndOf(r), ex: r.ex, v: r.v || '', name: varName(r)});
    const first = rp ? rp.first : rows[0], last = rp ? rp.last : rows[rows.length - 1];
    const best = rows.reduce((m, r) => (e1s(extW(r), r.r) || 0) > (e1s(extW(m), m.r) || 0) ? r : m, rows[0]);
    const subs = [...new Set(all.map(r => r.ex))].filter(n => n !== ex), subN = Object.fromEntries([...cnt].filter(([k]) => k !== ex));
    return {ex, src: srcOf.get(ex), n: all.length, used: lastR.ex, subs, subN, first: cut(first), last: cut(last),
      best: {w: extW(best), r: best.r}, dw: rp ? rp.dw : null, pct: rp ? rp.pct : null, e1a: rp?.e1a ?? null, e1z: rp?.e1z ?? null, ton: rp?.ton ?? null, same: !!rp, nv: rows.length,
      // смена варианта: первый результат программы против последнего — вес и техника, без вывода о силе
      vchg: fv ? {from: cut(f0), to: cut(l0), dw: f0.w > 0 && l0.w > 0 ? extW(l0) / extW(f0) - 1 : null} : null};
  });
  const withPct = items.filter(i => i.pct != null && i.nv >= 2);
  const avg = withPct.length ? withPct.reduce((s, i) => s + i.pct, 0) / withPct.length : null;
  const withTon = items.filter(i => i.ton != null && i.nv >= 2);
  const avgTon = withTon.length ? withTon.reduce((s, i) => s + i.ton, 0) / withTon.length : null;
  const top3 = [...withPct].sort((x, y) => y.pct - x.pct).slice(0, 3).map(i => i.used || i.ex);
  return {sessions: ws.length, planned: slots(p).length, skipped: progressOf(p).skipped, from: ws[0]?.date || null, to: ws[ws.length - 1]?.date || null,
    tonnage: Math.round(ton), avgPct: avg, avgTon, top: top3, items};
}

// С какой даты, скорее всего, уже идёт программа: самая ранняя дата, начиная с которой
// каждая тренировка похожа на один из дней программы (для «отметить уже сделанные»)
export function suggestStart(p, W) {
  const ws = [...W].sort((a, b) => (a.date < b.date ? 1 : -1));
  /** @type {any} */
  let best = null;
  for (let k = 0; k < Math.min(ws.length, p.days.length * p.weeks); k++) {
    const d = ws[k].date, total = W.filter(w => w.date >= d).length;
    if (linkHistory({...p, start: d, done: []}, W).length === total) best = d; else break;
  }
  return best;
}

// План и факт: по каждой сделанной тренировке программы — что было в плане и что сделано на самом деле.
// Строка собирает все записи: само упражнение, варианты и подтверждённые замены (matchDayAll).
// Каждый плановый подход сравнивается с фактическим (setsDone).
// st: 'ok' — все плановые подходы сделаны, 'under' — часть, 'miss' — упражнения не было.
// Тренировка: 'done' — всё по плану, 'part' — частично. Пропущенные слоты — отдельно (skipped).
export function planFact(p, W) {
  const byId = new Map(W.map(w => [w.id, w]));
  const out = [];
  for (const x of [...(p.done || [])].filter(x => !x.skip && x.wid).sort((a, b) => ((a.date || '') < (b.date || '') ? -1 : 1))) {
    const w = byId.get(x.wid), day = p.days[x.d];
    if (!w || !day) continue;
    const M = matchDayAll(day, w), used = new Set([...M.values()].flat());
    const rows = day.items.map((it, k) => {
      const pl = planAt(it, x.w), hit = M.get(k).map(j => w.items[j]), name = it.ex || it.src;
      if (!hit.length) return {ex: name, plan: pl, fact: null, parts: [], sets: {done: 0, plan: pl.s || 0, total: 0}, st: 'miss'};
      const sd = setsDone(pl, hit, it.w);
      const s = hit.reduce((n, i) => n + setsOfRec(i).length, 0), r = Math.max(...hit.map(i => i.r || 0)), wt = Math.max(...hit.map(i => extW(i) || 0));
      const subs = hit.filter(i => normName(i.ex) !== normName(name));
      const parts = hit.map(i => ({ex: i.ex, v: i.v || '', s: setsOfRec(i).length, r: i.r, w: extW(i), sets: i.sets || null, sub: normName(i.ex) !== normName(name)}));
      const st = sd.done >= sd.plan ? 'ok' : 'under';
      return {ex: name, plan: pl, fact: {s, r, w: wt, ...(subs.length ? {sub: subs[0].ex} : {})}, parts, sets: sd, st};
    });
    const sp = rows.reduce((a, r) => a + r.sets.plan, 0), sdn = rows.reduce((a, r) => a + r.sets.done, 0), ok = rows.filter(r => r.st === 'ok').length;
    out.push({w: x.w, d: x.d, date: w.date, wid: w.id, rows, extra: (w.items || []).filter((_, j) => !used.has(j)).map(i => i.ex), subs: rows.filter(r => r.fact?.sub).length,
      ok, n: rows.length, setsDone: sdn, setsPlan: sp, status: ok === rows.length ? 'done' : 'part'});
  }
  const n = out.reduce((a, s) => a + s.n, 0), ok = out.reduce((a, s) => a + s.ok, 0);
  const sp = out.reduce((a, s) => a + s.setsPlan, 0), sd = out.reduce((a, s) => a + s.setsDone, 0);
  return {sessions: out, n, ok, pct: n ? ok / n : null, setsDone: sd, setsPlan: sp, setsPct: sp ? sd / sp : null};
}
