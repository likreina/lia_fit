// Программа от тренера: разбор таблицы или текста в план (недели × дни × упражнения),
// сопоставление названий с упражнениями дневника, очередь тренировок и итоги.
// Без DOM — покрыто модульными тестами. Чтение файлов (Excel, PDF, фото) — в program-ui.js:
// оно превращает любой источник в строки таблицы (массив ячеек), а дальше всё одинаково.
import {e1k, e1s, e1Rec, extW, exactExtW, ndOf, ndAmb, tonOf, workoutFacts, wtOf, sidesOf, wTxt, sr, weightPolicy, strengthWeightType, isHold} from './core.js';
import {CATALOG} from './catalog.js';
import {resolve, compKey, changeKind, condText, stepKind, paramsOfText, isAssistW, sameExerciseName} from './exercises.js';
import {itemRecs, planOf} from './engine/adapter.js';
import {creditRow, maxMatch} from './engine/credit.js';
import {programMatch} from './engine/identity.js';
import {programLoadView} from './engine-view.js';

// «3*8», «3х12», «4x15», «3'8» (так часто читается звёздочка на фото), «2:8», «3 по 12», «3×10-12»
const SEP = "[*xхХX×'’`\"°:]";
const SET_RE = new RegExp(`(?<![\\d.,])([1-9])\\s*(?:${SEP}|по)\\s*(\\d{1,3}(?:\\s*[-–]\\s*\\d{1,3})?)(?!\\d|[.,]\\d)`, 'g');
// повторы, которые реально встречаются в программах — по ним расшифровываются ошибки распознавания фото
const OCR_REPS = new Set([6, 8, 10, 12, 15, 20, 25, 30]);

const clean = s => String(s ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const reps = raw => { const m = String(raw).match(/\d+/); return m ? +m[0] : null; };
// «3 подхода по 10», «3 sets of 10», «3 Sätze à 10» → «3 по 10», дальше разбирается как обычная запись
const sayShort = t => t.replace(/(\d)\s*(?:подход(?:а|ов)?|сет(?:а|ов)?|sets?|Sätze|Satz)\s*(?:по|of|à|[xх×])\s*(?=\d)/gi, '$1 по ');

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
// «12/10/8/8» — повторы по подходам. Три числа принимаем только лесенкой, чтобы не спутать с датой.
function slashReps(t) {
  const m = String(t).match(/(?<![\d.,/])([1-9]\d?(?:\s*\/\s*[1-9]\d?){2,})(?![\d.,])/);
  if (!m) return null;
  const n = m[1].split('/').map(Number), down = n.every((x, i) => !i || x <= n[i - 1]), up = n.every((x, i) => !i || x >= n[i - 1]);
  return n.length >= 4 || down || up ? {reps: n, at: m.index} : null;
}
function setsOf(cells, ocr) {
  const out = [];
  let firstAt = -1, pre = '';
  cells.forEach((c, i) => {
    const t = sayShort(clean(c));
    let found = false;
    const pyr = pyramidOf(t);
    if (pyr) {
      out.push({s: pyr.length, r: pyr[0].r, raw: pyr.map(x => `${String(x.w).replace('.', ',')}×${x.r}`).join(' · '), u: false, sets: pyr});
      if (firstAt < 0) { firstAt = i; pre = t.slice(0, t.search(/\d/)); }
      return;
    }
    const list = slashReps(t);
    if (list) {
      out.push({s: list.reps.length, r: list.reps[0], raw: list.reps.join('/'), u: false});
      if (firstAt < 0) { firstAt = i; pre = t.slice(0, list.at); }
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
  let n = parts.join(' ').replace(/^[\d\s.)|[\]_:–—-]+(?=[A-Za-zА-Яа-яЁё])/, '').replace(/[|[\]_]+/g, ' ').replace(/\s+/g, ' ').replace(/[\s:;,.–—-]+$/, '').trim();
  return n.length >= 2 && /[A-Za-zА-Яа-яЁё]{2}/.test(n) ? n : '';
}

// Одна ячейка «повторы × подходы»: «15*4» — 4 подхода по 15, «(10+10)*3», «(10-12)*3».
// Привычное «3*15» (подходы × повторы) разбирается так же, как в остальных местах.
function repsTimesSets(cell) {
  const m = String(cell).match(/^(\()?\s*(\d{1,3}(?:\s*[+\-–]\s*\d{1,3})*)\s*\)?\s*[*xхХ×]\s*(\d{1,3})$/);
  if (!m) return null;
  let [, paren, a, b] = m;
  if (!paren && +a <= 6 && +b > 6) [a, b] = [b, a];
  const s = +b, inner = a.replace(/\s/g, '').replace('–', '-');
  if (!s || s > 10 || (!paren && +a <= 6)) return null;
  return {s, r: reps(inner), raw: `${s}×${inner.includes('+') ? `(${inner})` : inner}`, u: false};
}

// Заголовок таблицы «Упражнение | Подходы | Повторы | Вес»: номера колонок или null
const SETS_HEAD = /^(?:(?:кол-?во|количество|число)\s+)?(?:подходы|подходов|сеты|сетов|sets|sätze)$/i;
const REPS_HEAD = /^(?:(?:кол-?во|количество|число)\s+)?(?:повторы|повторов|повторения|повторений|повт\.?|reps|repetitions|wdh\.?|wiederholungen)$/i;
function columnsOf(row) {
  const s = row.findIndex(c => SETS_HEAD.test(c)), r = row.findIndex(c => REPS_HEAD.test(c));
  if (s < 0 || r < 0) return null;
  const name = row.findIndex(c => /^(?:упражнени[ея]|название|exercise|übung)/i.test(c));
  return {s, r, name: name < 0 ? 0 : name, w: row.findIndex(c => /^(?:(?:рабочий\s+)?вес|weight|gewicht|кг|kg)(?![а-яa-z])/i.test(c))};
}
// Строка такой таблицы → упражнение или null (подзаголовок дня, заметка и т. п.)
function columnItem(row, col) {
  const s = (row[col.s] || '').match(/^\d{1,2}$/), r = (row[col.r] || '').match(/^(\d{1,3}(?:\s*[-–]\s*\d{1,3})?)(?![\d.,×xх*])/);
  const name = nameFrom([row[col.name] || ''], -1);
  if (!name || !s || !+s[0] || !r) return null;
  const rr = r[1].replace(/\s/g, '').replace('–', '-'), w = (row[col.w] || '').match(/^(\d+(?:[.,]\d+)?)\s*(?:кг|kg)?$/i);
  return {src: name, plan: [{s: +s[0], r: reps(rr), raw: `${+s[0]}×${rr}`, u: false}], ss: false, note: '', ...(w && +w[1].replace(',', '.') > 0 ? {w: parseFloat(w[1].replace(',', '.'))} : {})};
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
// Срок программы, названный словами: «на 8 недель», «8-недельная», «8 weeks», «срок — 6 нед.».
// Заголовки «Неделя 2», «1–4 неделя» и «2 раза в неделю» сюда не попадают. 0 — срок не назван.
export function termOf(text) {
  const s = String(text || '').toLowerCase().replace(/[_]+/g, ' ');
  const found = [...s.matchAll(/(?:(?<![а-яё])на|срок|длительност[ьи]|программа|курс)[\s:—–-]{0,3}(\d{1,2})\s*[-–]?\s*(?:недел[ьи]|нед(?![а-яё]))|(?<![\d–—-])(\d{1,2})\s*-?\s*недельн|(?<![\d–—-])(\d{1,2})[\s-]*(?:weeks?\b(?! *\d)|wochen)/g)]
    .map(m => +(m[1] || m[2] || m[3])).filter(n => n >= 2 && n <= 52);
  return found.length ? Math.max(...found) : 0;
}

export function parseProgram(rows, opts = {}) {
  const ocr = !!opts.ocr;
  const days = [], notes = [];
  /** @type {any} */
  let cur = null, title = '', blockWeeks = 0, setsMode = false, columns = null, digitRows = [];
  const newDay = () => { cur = {name: title || '', items: [], digit: 0}; days.push(cur); title = ''; return cur; };
  // пустые ячейки нужны только таблице с колонками: в ней важен номер столбца
  const lines = rows.map(r => (Array.isArray(r) ? r : [r]).map(clean));
  const term = termOf(lines.map(r => r.filter(c => c !== '').join(' ')).join('\n'));
  let weightTable = false;
  for (const row of lines) {
    let cells = row.filter(c => c !== '');
    if (!cells.length) continue;
    let text = cells.join(' ');
    if (ocr && /подход\S*\s+повтор\S*\s+вес/i.test(text)) { weightTable = true; continue; }
    // Не принимаем произвольные числа за схему без заголовка таблицы.
    if (ocr && weightTable) {
      const m = text.match(/^(.+?[а-яёa-z])\s+(\d{1,2})\s+(\d{1,2})\s+(\d+(?:[.,]\d+)?)\s*(?:кг|kg)?$/i);
      if (m) { cells = [m[1], `${m[2]}×${m[3]}`, m[4] + ' кг']; text = cells.join(' '); }
    }
    const head = ocr ? null : columnsOf(row);
    if (head) { columns = head; setsMode = false; continue; }
    if (columns) {
      const it = columnItem(row, columns);
      if (it) { if (!cur) newDay(); cur.items.push(it); continue; }
    }
    // таблица «подход = столбец»: заголовок «№ | Упражнение | Подход | 1 | 2 | 3 | 4»
    if (/упражнени|exercise/i.test(text) && /подход|сет|set/i.test(text) && !SET_RE.test(text)) {
      SET_RE.lastIndex = 0; setsMode = true; newDay(); continue;
    }
    SET_RE.lastIndex = 0;
    if (setsMode) {
      const li = cells.findIndex(c => /^(количество повторов|повторы|повторений|reps|repetitions)$/i.test(c));
      const wi = cells.findIndex(c => /^(вес|weight|кг)$/i.test(c));
      // в объединённой ячейке названия на строке повторов пусто — подпись оказывается первой
      if (li >= 0 || wi >= 0) {
        const at = li >= 0 ? li : wi, name = nameFrom(cells.slice(0, at), -1), vals = cells.slice(at + 1);
        const nums = vals.filter(v => /\d/.test(v)), note = vals.filter(v => !/\d/.test(v) || /[а-яa-z]{3}/i.test(v) && !/^\(?\d/.test(v)).join(' ');
        if (!cur) newDay();
        let it = cur.items.find(x => x.src === name) || (!name ? cur.items[cur.items.length - 1] : null);
        if (!it && name) { it = {src: name, plan: [], ss: /superset|суперсет/i.test(cells[0]), note: ''}; cur.items.push(it); }
        if (!it) continue;
        if (li >= 0 && nums.length) {
          const pure = nums.filter(v => !/[а-яa-z]{3}/i.test(v));
          const r = reps(pure[0]), same = pure.every(v => v === pure[0]), pack = same ? repsTimesSets(pure[0]) : null;
          it.plan = [pack || {s: pure.length, r, raw: same ? `${pure.length}×${pure[0]}` : pure.join(' / '), u: false, rs: pure.map(reps)}];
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
    if (wh) { columns = null; blockWeeks = wh; if (!cur || cur.items.length) newDay(); else if (title) cur.name = title; continue; }
    const dm = text.match(DAY_RE) || text.match(WEEKDAYS);
    const {sets, firstAt, pre} = setsOf(cells, ocr);
    if (!sets.length) {
      // название из каталога без подходов и повторов — не теряем строку: в окне проверки о ней спросят
      const bare = !ocr && !dm && cur && cur.items.length && text.length <= 60 ? matchExercise(text) : null;
      if (bare && bare.score >= 0.9) { cur.items.push({src: nameFrom(cells, cells.length, '') || text, plan: [], ss: false, note: ''}); continue; }
      if (dm && text.length < 60) { if (cur && !cur.items.length) cur.name = text; else { title = text; cur = null; } }
      else if (text.length > 24 && /[а-яa-z]{4}/i.test(text) && !/^[|[\]\s\d]+$/.test(text)) notes.push(text);
      continue;
    }
    // Одну неделю принимаем только с явным «3×10» после названия упражнения.
    // Для неуверенного распознавания цифр оставляем прежнюю защиту от шума.
    if (ocr && sets.length < 3 && !/[а-яёa-z]{3}.*\s\d{1,2}\s*(?:[xх×*]|по)\s*\d{1,2}(?:[\s,—–-]+(?:по\s+)?\d+(?:[.,]\d+)?\s*(?:кг|kg))?\s*$/i.test(sayShort(text))) continue;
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
    // Номер растёт вместе со строкой (1, 2, 3…) — это нумерация упражнений, а не номера дней
    if (ds.every((x, i) => !i || x.d - ds[i - 1].d === x.idx - ds[i - 1].idx)) continue;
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
  return {days: kept, weeks, term, notes, uncertain: kept.reduce((n, d) => n + d.items.reduce((m, i) => m + i.plan.filter(p => p.u).length, 0), 0)};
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

// Вес под новое число повторов — через расчётный максимум (≈1ПМ, Бжицки), с шагом 0,5 кг
export function weightFor(last, r) {
  if (!last || !(last.w > 0) || !r) return last ? last.w ?? null : null;
  if (ndAmb(last)) return null;
  if (last.r === r || isAssistW(last)) return last.w;
  const max = e1s(last.w, last.r);
  if (max == null) return null;
  const w = max / e1k(r);
  return Math.max(0.5, Math.round(w * 2) / 2);
}

// Вес тренера в поле тренировки. Тренер указал способ записи (it.wt): «всего» для гантелей — сумма двух гантелей.
// Поле в способе «на руку/на ногу»: две гантели — половина, одна — тот же вес, неизвестно — не подставляем.
export function coachWeight(it, field) {
  const fwt = field.wt || wtOf({ex: field.ex, w: field.w});
  if (it.wt !== 'total' || !['arm', 'leg'].includes(fwt)) return {w: it.w, note: ''};
  const p = weightPolicy({...field, wt:fwt});
  const count = field.nd ?? p.count;
  if (count === 2) return {w: Math.round(it.w / 2 * 100) / 100, note: `вес тренера: ${fmtKg(it.w)} кг всего = ${fmtKg(it.w / 2)} кг на гантель`};
  if (count === 1) return {w: it.w, note: `вес тренера: ${fmtKg(it.w)} кг всего на одной гантели`};
  return {w: null, note: `вес тренера: ${fmtKg(it.w)} кг всего — укажи число гантелей, чтобы перевести в вес на гантель`};
}
const fmtKg = v => String(Math.round(v * 100) / 100).replace('.', ',');

// Упражнения для тренировки по программе: подходы и повторы — из плана, вес — от прошлого раза
// Подсказка веса берётся у последней рабочей записи того же основного упражнения вместе с её
// условиями (вариант, тренажёр, число гантелей, степ, опора): вес без условий, при которых он был
// поднят, переносить нельзя (раздел 11.8). Если тренер назначил конкретный вариант — только у него.
// Вес в поле (П-7 autofill, CALC-SPEC §7): вес тренера > подтверждённая рекомендация ядра > предыдущий вес.
// Не переносим внешний вес на большее число повторений без подтверждённого результата.
// o.stepOf — шаг снаряда (свой или по справке), o.today — для правила перерыва.
export function planWorkout(p, slot, W, gym = null, o = {}) {
  const day = p.days[slot.d];
  return day.items.map((it, k) => {
    const pl = planAt(it, slot.w), P = resolve(it), strict = Object.keys(reqOf(it)).length > 0;
    // Пункт плана предлагается в том варианте, который владелица делала за него в прошлый раз
    // (то же упражнение тренера, другой вариант того же семейства): совет по весу — по этому варианту.
    // Если тренер задал обязательные условия, вариант не меняется.
    const ex = (!strict && doneVariant(p, it, k, slot.d, W, P.fid)) || it.ex || it.src;
    // Предлагаем только строку этого дня плана, не последний вариант семейства из другого дня.
    // История влияет на вес только для того же упражнения (или точного синонима) с условиями тренера.
    const fam = W.flatMap(w => (w.items || []).map((i, ii) => ({i, ii})).filter(({i}) => !i.wu && sameExerciseName(i.ex,ex) && resolve(i).fid === P.fid && (!strict || !reqMiss(it, i).length)).map(({i, ii}) => ({...i, date: w.date, gym: w.gym, wid: w.id, ii})))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const last = (gym ? fam.findLast(x=>x.gym===gym) : null) || fam.at(-1) || null;
    // вес переносится только вместе с условиями, при которых он поднят: тренажёр без номера в другом зале —
    // другая машина, вес не переносим; на гравитроне вес — помощь, её не пересчитываем по повторам
    const otherGym = !!(last && gym && last.gym && last.gym !== gym && compKey(last, last.gym) !== compKey(last, gym));
    // записи в условиях последнего раза (тот же тренажёр и вариант) — ядро само берёт их группу
    const load = last && !otherGym ? programLoadView(W, fam.filter(x => x.gym === last.gym && (compKey(x,x.gym)===compKey(last,last.gym))), {plan: {r: pl.r, s: pl.s, raw: pl.raw}, today: o.today, gym: last.gym, step: o.stepOf?.(last), entry: last, adviceMode: o.adviceMode}) : null;
    const af=load?.autofill;
    const w0 = !last || otherGym ? (it.w ?? null) : af?.v ?? null;
    const same = ex;
    const keep = {};
    if (last) for (const f of ['nd', 'sp', 'st', 'rom', 'grip', 'band', 'mc', 'fid', 'vid']) if (last[f] != null && last[f] !== '' && !(otherGym && f === 'mc')) keep[f] = last[f];
    // обязательные условия тренера важнее прошлой записи
    const q = reqOf(it);
    for (const f of ['nd', 'sp', 'st', 'rom', 'grip', 'mc', 'vid']) if (q[f] != null) keep[f] = q[f];
    // вес тренера «всего» переводится в способ записи поля: две гантели «на руку» — половина, число гантелей неизвестно — уточнить
    // вес тренера не заменяется прошлой тренировкой (R5); расчёт — рядом, в заметке
    const fromCoach = it.w > 0, cw = fromCoach ? coachWeight(it, {ex: same, w: it.w, wt: last?.wt, nd: keep.nd ?? last?.nd}) : null;
    const calc = fromCoach && af?.v != null && cw.w != null && af.v !== cw.w && af.source === 'recommendation' ? `расчёт предлагает ${fmtKg(af.v)}, но вес тренера не заменяется` : '';
    const w = fromCoach ? cw.w : w0;
    return {ex: same, m: last ? !!last.m : false, s: pl.s, r: pl.r || 10, w, wt: last?.wt || undefined, ...keep, pi: planId(it, k),
      l: last?.l || '', v: last?.v || '', n: [pl.raw && !/^\d+×\d+$/.test(pl.raw) ? `по плану ${pl.raw}` : '', it.note, cw?.note, calc, !fromCoach && af?.v == null && /уточн/.test(af?.why || '') ? af.why : ''].filter(Boolean).join(' · '), plan: pl.raw, prev: otherGym ? null : last,
      advice: !fromCoach && af?.source === 'recommendation' ? af.v : null,
      guide: fromCoach && cw?.w == null ? {kind:'conditions'} : fromCoach ? null :
        otherGym ? {kind:'gym'} : !it.plan?.length ? {kind:'target'} : load?.guide || {kind:'missing'},

    };
  });
}

// Вариант, сделанный за пункт плана в последней связанной с программой тренировке: запись с тем же
// идентификатором пункта, с тем же текстом тренера или единственное упражнение того же семейства
// в тот же день программы. Только то же семейство (fid) — замена на другое упражнение сюда не входит.
export function doneVariant(p, it, k, d, W, fid) {
  if (!fid) return null;
  const byId = new Map((W || []).map(w => [w.id, w]));
  const id = planId(it, k), same = i => !i.wu && resolve(i).fid === fid;
  const done = (p.done || []).map(x => ({x, w: byId.get(x.wid)})).filter(o => o.w)
    .sort((a, b) => (a.w.date < b.w.date ? 1 : a.w.date > b.w.date ? -1 : 0));
  for (const {x, w} of done) {
    const items = (w.items || []).filter(same);
    const hit = items.find(i => i.pi && i.pi === id) || (it.src ? items.find(i => i.src === it.src) : null) ||
      (x.d === d && items.length === 1 ? items[0] : null);
    if (hit?.ex) return hit.ex;
  }
  return null;
}

// R-06: обязательные условия назначения — только то, что тренер указал явно: снаряд или тренажёр в названии
// («в Смите», «гантели», номер тренажёра), параметры из текста («без степа», «с опорой», «обратный хват»)
// или поле req. Общее назначение («Болгарские выпады») условий не задаёт — подходит любой вариант.
const EQ_RE = /гантел|штанг|смит|тренаж|блок|кроссовер|гир|рычажн|хаммер|45|резин|гравитрон/i;
export function reqOf(it) {
  const q = {};
  // R9: владелица связала текст тренера со своим упражнением, в названии которого прямо назван снаряд, — снаряд берётся
  // из её упражнения: «Приседания с резинкой» → «Присед в Смите глубокий» не требует резинки
  const ownEq = it.ex && it.src && it.ex !== it.src && EQ_RE.test(it.ex);
  const t = !ownEq && EQ_RE.test(it.src || '') ? it.src : it.ex || '';
  const x = {...paramsOfText(it.ex), ...paramsOfText(it.src)};
  if (it.vid || EQ_RE.test(t)) {
    const P = resolve({ex: t, src:it.src, fid: resolve(it).fid, vid: it.vid});
    if (P.vid && P.vid !== 'any') q.vid = P.vid === 'mc' && it.mc ? resolve(it).vid : P.vid;
  }
  if (it.mc) q.mc = it.mc;
  for (const k of ['nd', 'sp', 'st', 'rom', 'grip']) if (x[k] != null) q[k] = x[k];
  if (it.req && typeof it.req === 'object') Object.assign(q, it.req);
  return q;
}
// какие обязательные условия запись не выполнила; неизвестное число гантелей не равно указанному
export function reqMiss(it, r) {
  const q = reqOf(it), R = resolve(r), out = [];
  if (q.vid && R.vid !== q.vid) out.push('vid');
  if (q.mc && String(r.mc || '') !== String(q.mc)) out.push('mc');
  for (const k of ['nd', 'rom', 'grip']) if (q[k] != null && (R.p[k] ?? (k === 'nd' ? null : 'norm')) !== q[k]) out.push(k);
  for (const k of ['sp', 'st']) if (q[k] != null && (R.p[k] ?? 0) !== q[k]) out.push(k);
  return out;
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
  const dup = new Map(); for (const it of day.items) dup.set(nm(it), (dup.get(nm(it)) || 0) + 1);
  const single = k => dup.get(nm(day.items[k])) > 1;   // упражнение стоит в дне дважды — по одной записи на строку
  const free = k => !single(k) || !pick.get(k).length;
  const take = (k, j) => { used.add(j); pick.get(k).push(j); };
  // 1) запись сделана по строке программы (planItemId) — без угадывания
  // R-07: явная ссылка на строку важнее ограничения «по одной записи на строку» — одна строка может собрать
  //    1 подход на тренажёре и 3 со штангой, даже если такое же упражнение стоит в дне ещё раз
  items.forEach((i, j) => { if (!i.pi) return; const k = day.items.findIndex((it, kk) => planId(it, kk) === i.pi); if (k >= 0) take(k, j); });
  // 2) точное название
  day.items.forEach((it, k) => items.forEach((i, j) => { if (!used.has(j) && free(k) && normName(i.ex) === nm(it)) take(k, j); }));
  // 3) то же основное упражнение (другой вариант, тренажёр, условия), разрешённые варианты тренера (alt)
  //    и подтверждённые замены («вместо» — was). Если подходят несколько строк — та, где тот же вариант,
  //    потом та, где ещё нет записей.
  const fam = day.items.map(it => resolve(it).fid);
  items.forEach((i, j) => {
    if (used.has(j)) return;
    const f = resolve(i).fid, ck = compKey(i);
    const cand = day.items.map((it, k) => k).filter(k => free(k) && (fam[k] === f || (day.items[k].alt || []).some(a => normName(a) === normName(i.ex)) || (!!i.was && normName(i.was) === nm(day.items[k]))));
    if (!cand.length) return;
    const k = cand.find(k => compKey(day.items[k]) === ck) ?? cand.find(k => !pick.get(k).length) ?? cand[0];
    take(k, j);
  });
  return pick;
}
// Постоянный идентификатор строки программы: задаётся при сохранении (ensureIds); у старых программ — по месту
export const planId = (it, k) => it.id || `i${k}`;
export function ensureIds(p) {
  p.days.forEach((day, d) => day.items.forEach((it, k) => { if (!it.id) it.id = `p${d}-${k}-${crypto.randomUUID()}`; }));
  return p;
}
// совместимость: первая запись каждой строки
export function matchDay(day, w) { const m = new Map(); for (const [k, js] of matchDayAll(day, w)) if (js.length) m.set(k, js[0]); return m; }

// Подходы записи по одному: [{w, r}] — внешний вес (с учётом числа гантелей)
export const setsOfRec = i => (i.sets?.length ? workoutFacts(i).map(x => ({w: exactExtW(x) || 0, r: +x.r || 0})) : Array.from({length: Math.max(0, +i.s || 0)}, () => ({w: exactExtW(i) || 0, r: +i.r || 0})));
// Паросочетание (алгоритм Куна): наибольшее число плановых подходов можно закрыть фактическими, если
// каждый фактический засчитывается один раз. Порядок выполнения не важен: пирамида 40×8, 50×8,
// сделанная как 50×8, 40×8, — это два выполненных подхода (раздел 11.5).
// Каждый плановый подход сравнивается с фактическим:
//   done — повторов и веса не меньше плана; dev — повторы сделаны, вес меньше плана;
//   nodata — тренер дал вес, а в записи веса нет (0 кг не засчитывается как выполненный вес, раздел 11.3).
// Разминочные подходы (wu) в план не идут (раздел 11.4). Килограммы сравниваются только у того же
// варианта упражнения (opts.cmp — функция записи → сопоставим ли вес), иначе — только повторы.
export function setsDone(pl, recs, planW, opts = {}) {
  const work = recs.filter(r => !r.wu), wu = recs.filter(r => r.wu).reduce((n, r) => n + setsOfRec(r).length, 0);
  const all = work.flatMap(r => { const c = opts.cmp ? opts.cmp(r) : true, valid = !opts.conditions || opts.conditions(r); return setsOfRec(r).map(x => ({...x, c, valid, assist:isAssistW(r)})); });
  const want = pl.sets?.length ? pl.sets : Array.from({length: pl.s || all.length}, () => ({w: planW > 0 ? planW : 0, r: pl.r || 0}));
  const repsOk = (q, x) => !q.r || x.r >= q.r;
  // R-06: вес тренера засчитывается только на сопоставимом варианте (тот же тренажёр и условия);
  // подход на другом тренажёре с теми же килограммами — не выполнение плана, а отклонение
  const full = (q, x) => x.valid && repsOk(q, x) && (!(q.w > 0) || (x.c && x.w > 0 && (x.assist ? x.w <= q.w + 1e-9 : x.w >= q.w - 1e-9)));
  const g1 = maxMatch(want.length, all.length, (q, x) => full(want[q], all[x]));
  const used = new Set(g1.filter(x => x >= 0)), rest = want.map((q, i) => g1[i] < 0 ? i : -1).filter(i => i >= 0);
  const free = all.map((x, i) => i).filter(i => !used.has(i));
  const g2 = maxMatch(rest.length, free.length, (q, x) => repsOk(want[rest[q]], all[free[x]]));
  let dev = 0, nodata = 0, excessAssist = 0;
  g2.forEach((x, q) => {
    if (x < 0) return;
    const a = all[free[x]], target = want[rest[q]].w;
    if (!a.valid) return;
    if (a.w > 0) dev++; else nodata++;
    if (a.assist && a.c && target > 0 && a.w > target + 1e-9) excessAssist++;
  });
  // UX-10: перевыполнение — только когда весь план засчитан. По каждой оси отдельно: лишние рабочие подходы,
  // больше повторов в засчитанном подходе, больше вес (у гравитрона и других упражнений с помощью — меньше помощь).
  // Вес сравнивается только на сопоставимом варианте и только если тренер его задал. На объём и зачёт не влияет.
  let over = null;
  if (want.length && used.size >= want.length) {
    const pairs = g1.map((x, q) => x >= 0 ? [want[q], all[x]] : null).filter(Boolean);
    const extra = all.filter((x, i) => !used.has(i) && x.valid).length;
    const reps = pairs.some(([q, x]) => q.r > 0 && x.r > q.r);
    const heavier = pairs.filter(([q, x]) => q.w > 0 && x.c && x.w > 0 && (x.assist ? x.w < q.w - 1e-9 : x.w > q.w + 1e-9));
    const weight = heavier.length > 0;
    if (extra || reps || weight) over = {sets: extra, reps, w: weight, ...(weight && heavier.every(([, x]) => x.assist) ? {assist: true} : {})};
  }
  return {done: used.size, dev, nodata, ...(excessAssist ? {excessAssist} : {}), ...(over ? {over} : {}), plan: want.length, total: all.length, ...(wu ? {wu} : {})};
}

// Первая и последняя тренировка: в каждой — лучший подход. Сила — по той же формуле и тем же правилам,
// что во всём приложении (≈1ПМ только по подходам до E1_MAX повторов). Если подходов до E1_MAX нет —
// сравниваем вес на одинаковое число повторов, иначе прирост силы не считается (несопоставимо).
// Вес — внешний (вес одной гантели × число гантелей); тоннаж — с учётом сторон.
export function sessProgress(rows) {
  // каждый фактический подход — отдельно (раздел 11.7): записи с массивом sets разворачиваются
  const R = rows.flatMap(workoutFacts).filter(r=>!r.wu&&!ndAmb(r))
    .map(r=>({...r,w1:r.w,w:exactExtW(r)??r.w}));
  const wt = R.some(r => r.w > 0), use = R.filter(r => r.r > 0 && (!wt || r.w > 0)), D = new Map();
  for (const r of use) {
    const v = wt ? (e1s(r.w, r.r) || 0) : r.r, t = wt ? tonOf({...r, w: r.w1}) : (r.s || 1) * r.r, c = D.get(r.wid || r.date);
    if (!c) D.set(r.wid || r.date, {best: {...r, v}, top: r, ton: t}); else { c.ton += t; if (v > c.best.v || (v === c.best.v && r.w > c.best.w)) c.best = {...r, v}; if (r.w > c.top.w || (r.w === c.top.w && r.r > c.top.r)) c.top = r; }
  }
  const s = [...D.values()].sort((x,y)=>x.best.date.localeCompare(y.best.date));
  if (s.length < 2) return null;
  const A = s[0], Z = s[s.length - 1];
  let pct, first = A.best, last = Z.best;
  if (!wt) pct = A.best.v > 0 ? Z.best.v / A.best.v - 1 : null;
  else if (A.best.v > 0 && Z.best.v > 0) pct = Z.best.v / A.best.v - 1;
  else {
    first = A.top; last = Z.top;
    const topOn = sample => {
      const out = new Map();
      for (const r of use) if ((r.wid || r.date) === (sample.wid || sample.date) && (!out.has(r.r) || out.get(r.r).w < r.w)) out.set(r.r,r);
      return out;
    };
    const a = topOn(first), z = topOn(last), common = Math.max(0,...[...a.keys()].filter(r => z.has(r)));
    if (common > 0) { first = a.get(common); last = z.get(common); }
    pct = common > 0 && first.w > 0 ? last.w / first.w - 1 : null;
  }
  return {pct, first, last, dw: wt ? Math.round((last.w - first.w) * 100) / 100 : null,
    e1a: wt && A.best.v > 0 ? A.best.v : null, e1z: wt && Z.best.v > 0 ? Z.best.v : null, ton: A.ton > 0 ? Z.ton / A.ton - 1 : null};
}
const varName = r => { const c = condText(r); return c ? `${r.ex}, ${c}` : [r.ex, r.v].filter(Boolean).join(', '); };
// Назначение тренера конкретное, если в названии есть снаряд или условия («Жим гантелей 45°», «в Смите»)
const SPEC_RE = /гантел|штанг|смит|тренаж|блок|кроссовер|гир|рычажн|хаммер|45|степ|резин|гравитрон|хват/i;
export const specific = it => SPEC_RE.test(it.src || it.ex || '');
// лучший подход каждой тренировки: больше внешний вес, при равном — больше повторов
const topBySession = list => { const by = new Map(); for (const r of list) { const id = r.wid || r.date, d = by.get(id); if (!d || (extW(r) || 0) > (extW(d) || 0) || ((extW(r) || 0) === (extW(d) || 0) && r.r > d.r)) by.set(id, r); } return [...by.values()].sort((a, b) => a.date.localeCompare(b.date)); };
// строки из sessProgress уже несут внешний вес (w) и вписанный (w1) — второй раз не умножаем
// гравитрон: вес — помощь (aw), поднятого веса нет (w: 0) — F-02
const cut = r => { const a = isAssistW(r), mode = resolve(r); return {w: a ? 0 : r.w1 != null ? r.w : extW(r), aw: a ? (r.aw ?? r.w) : null, w1: a ? 0 : r.w1 ?? r.w, r: r.r, s: r.s, date: r.date, wt: r.wt, nd: ndOf(r), wid: r.wid, ii: r.ii, ex: r.ex, v: r.v || '', name: varName(r), cond: condText(r), amb: ndAmb({...r, w: r.w1 ?? r.w}), perLeg: mode.fid === 'bulgarian' && mode.vid === 'db'}; };
// Сравниваем смысл старых и новых записей: отсутствующий формат/число сторон
// должны давать тот же ключ, если расчёт внешнего веса и сторон совпадает.
const reportGym = r => { const gym=String(r.gym || '').trim(); return /^[—–?-]+$/.test(gym) ? '' : gym; };
const reportKey = r => {
  const mode=resolve(r), wt=wtOf(r);
  // Для двустороннего приседа с общим весом технические поля количества гантелей
  // и сторон не описывают новый вариант и не разделяют силовую историю.
  const smith=mode.fid==='squat'&&mode.vid==='sm'&&!mode.uni&&wt==='total';
  const key=compKey({...r, nd:smith?undefined:r.nd, wt, sd:smith?1:sidesOf(r)}, reportGym(r)).split('|');
  // Служебное число гантелей в формате «общий вес» не меняет внешнюю нагрузку.
  // Явные одна/две в упражнениях, где это отдельное условие, остаются разными.
  if (smith && !key[9] && r.rom==='norm') key[9]='norm';
  if (key[1]==='db' && ['lateral_raise','rear_delt'].includes(key[0]) &&
      !ndAmb(r) && (wtOf(r)==='total' || key[6]==='1' && ndOf(r)===1)) key[6]='';
  return key.join('|');
};
function reportKeys(rows) {
  const smithKeys = [...new Map(rows.filter(row => resolve(row).vid === 'sm')
    .map(row => { const key=reportKey(row); return [JSON.stringify([key,reportGym(row)]), {key, parts:key.split('|'), gym:reportGym(row)}]; })).values()];
  const keys=rows.map(reportKey), known=new Map();
  const withoutGym=k=>{const p=k.split('|'); p[3]=''; return p.join('|');};
  for (const key of keys) {
    const gym=key.split('|')[3];
    if (!gym.startsWith('g:') || gym==='g:?') continue;
    const identity=withoutGym(key), choices=known.get(identity)||new Set();
    choices.add(key);known.set(identity,choices);
  }
  return r=>{
    const key=reportKey(r), parts=key.split('|'), choices=known.get(withoutGym(key));
    if (parts[1]==='sm') {
      // A missing station or gym field is not a different exercise. Pool only when
      // every explicit machine/gym/range is compatible, and a single canonical key wins.
      const gym=reportGym(r);
      const peers=smithKeys.filter(x=>parts.every((v,j)=>j===2||j===3||j===9||v===x.parts[j]) &&
        (!parts[2]||!x.parts[2]||parts[2]===x.parts[2]) &&
        (!parts[9]||!x.parts[9]||parts[9]===x.parts[9]) &&
        (!gym||!x.gym||gym===x.gym||(parts[2]&&parts[2]===x.parts[2])));
      if ([2,9].some(j=>new Set(peers.map(x=>x.parts[j]).filter(Boolean)).size>1) ||
        new Set(peers.flatMap(x=>x.gym?[x.gym]:[])).size>1 && !parts[2]) return key;
      const rank=x=>Number(Boolean(x.parts[2]))*4+Number(Boolean(x.gym))*2+Number(Boolean(x.parts[9]));
      const best=[...new Map(peers.sort((a,b)=>rank(a)-rank(b)).map(x=>[x.key,x])).values()].sort((a,b)=>rank(b)-rank(a));
      if (best.length && (!best[1]||rank(best[0])>rank(best[1]))) return best[0].key;
    }
    return parts[3]==='g:?' && choices?.size===1 ? choices.values().next().value : key;
  };
}
const reportStep = (a, b, bands) => {
  const A = resolve(a), B = resolve(b);
  // В Смите различие «полная» / «не указана» не доказывает, что амплитуда изменилась.
  // Явное «обычная» (norm) в отличие от пропущенного поля остаётся доказательством.
  if (A.vid === 'sm' && B.vid === 'sm' && A.fid === B.fid &&
    (A.p.rom ?? (a.rom === 'norm' ? 'norm' : null)) !== (B.p.rom ?? (b.rom === 'norm' ? 'norm' : null)) &&
    (!(A.p.rom || a.rom === 'norm') || !(B.p.rom || b.rom === 'norm'))) return 'variant';
  return stepKind(a, b, bands);
};
// Результат одного варианта (одного ключа сопоставимости) за программу.
// kind: 'strength' — по ≈1ПМ; 'weight' — вес при тех же повторах; 'reps' — повторы без веса или при том же весе; null — один раз.
// F-01: записи с неизвестным числом гантелей — факты (видны в истории), но в силу, проценты и рекорды не входят.
// F-02: гравитрон — сравниваются повторы при той же помощи; противовес не вес и не тоннаж.
function reportSessions(rows, assignment = null) {
  const out=new Map();
  for (const row of rows) {
    const wid=row.wid || row.date, day=out.get(wid)||{wid:row.wid||'',date:row.date,sets:[]};
    const items=workoutFacts(row).filter(s=>!s.wu&&s.k!=='w');
    for (const it of items) if (!it.wu&&it.r>0) {
      const key=JSON.stringify([it.ex,compKey(it,it.gym),it.r,wTxt(it)]), last=day.sets.at(-1);
      if(last?.key===key) last.count+=it.s||1;
      else day.sets.push({key,count:it.s||1,rep:it.r,weight:wTxt(it),ex:it.ex,fact:it});
    }
    out.set(wid,day);
  }
  const line=x=>[sr({s:x.count,r:x.rep,ex:x.ex}),x.weight].filter(Boolean).join(' · ');
  const prefix=x=>assignment&&normName(x.ex)!==normName(assignment)?x.ex:'';
  const brief=x=>[prefix(x),resTxt(cut(x.fact))].filter(Boolean).join(' · ');
  // Лия 21.12: «Последний результат» сравнивается с «Первым» без числа подходов — «вес × повторы».
  return [...out.values()].map(({sets,...day})=>{
    const facts=[...new Set(sets.map(brief))];
    return {...day,lines:sets.map(line),facts,brief:facts.length===1?facts[0]:''};
  }).filter(x=>x.lines.length);
}
// Across the full series: first and most recent result at each rep count.
// Each workout contributes its heaviest working set at that rep count, never a warm-up.
function reportLongitudinal(rows) {
  const reps=new Map(), short=new Map();
  for (const r of rows.flatMap(workoutFacts)) {
    if (r.wu || isAssistW(r) || ndAmb(r) || holdRe.test(r.ex || '') || !(r.r>0)) continue;
    const w=extW(r), id=r.wid||r.date;
    if (!(w>0)) continue;
    const unit=strengthWeightType(r);
    const entry={w,r:r.r,date:r.date,id,unit}, same=reps.get(r.r)||new Map();
    if (!same.has(id)||same.get(id).w<w) same.set(id,entry);
    reps.set(r.r,same);
    const estimate=e1s(w,r.r);
    if (estimate && (!short.has(id)||short.get(id).w<estimate)) short.set(id,{...entry,w:estimate});
  }
  const pair=sessions=>{
    const ordered=[...sessions.values()].sort((a,b)=>a.date.localeCompare(b.date));
    return ordered.length>=2?{first:ordered[0],last:ordered.at(-1)}:null;
  };
  return {pairs:[...reps.values()].map(pair).filter(Boolean).sort((a,b)=>b.last.date.localeCompare(a.last.date)||a.last.r-b.last.r),
    maximum:pair(short)};
}
function variantResult(rows) {
  const asW = rows.some(isAssistW), known = rows.filter(r => !ndAmb(r)),
    calc = (known.length ? known : []).map(r => asW ? {...r, aw: r.w, w: 0, sets: r.sets?.map(x => ({...x, w: 0}))} : r);
  const dates = new Set(rows.map(r => r.wid || r.date)).size, T = topBySession(calc.length ? calc : rows), wr = calc.filter(r => r.w > 0), use = wr.length >= 2 ? wr : calc;
  const rp = new Set(use.map(r => r.wid || r.date)).size >= 2 ? sessProgress(use) : null;
  let kind = null;
  if (rp && rp.pct != null) kind = rp.e1a != null && rp.e1z != null ? 'strength' : rp.first.w > 0 && rp.last.w > 0 ? 'weight' : 'reps';
  else if (rp && T.length >= 2 && extW(T[0]) === extW(T[T.length - 1])) kind = 'reps';
  // F-01: число гантелей неизвестно во всех записях — при том же весе видно изменение повторов (факт), без процента силы
  const amb = !known.length && T.length >= 2 && T[0].w === T[T.length - 1].w && T[0].r > 0;
  if (amb) kind = 'reps';
  const reps = amb || (rp && T.length >= 2 && (extW(T[0]) || 0) === (extW(T[T.length - 1]) || 0) && T[0].r > 0) ? T[T.length - 1].r / T[0].r - 1 : null;
  return {n: dates, first: cut(rp ? rp.first : T[0]), last: cut(rp ? rp.last : T[T.length - 1]), pct: rp?.pct ?? null, dw: rp?.dw ?? null,
    e1a: rp?.e1a ?? null, e1z: rp?.e1z ?? null, ton: asW ? null : rp?.ton ?? null, sessions:reportSessions(rows), longitudinal: asW ? null : reportLongitudinal(known), reps, kind};
}
// Итоги программы: по каждой строке плана — все подтверждённые варианты и замены.
//   vars — история каждого варианта отдельно (ключ сопоставимости compKey): ранний прогресс не пропадает
//          после перехода на другой вариант (раздел 12);
//   steps — переходы между вариантами: амплитуда, техника, самостоятельность, смена способа, замена;
//   pct — силовой прогресс только внутри одного варианта; avgPct — среднее ≈1ПМ только по сопоставимым
//          силовым упражнениям, с указанием «N из M» (раздел 13).
export function programResults(p, W, opts = {}) {
  const bands = opts.bands || [];
  const byId = new Map(W.map(w => [w.id, w])), real = (p.done || []).filter(x => !x.skip && x.wid && byId.has(x.wid));
  const ws = [...new Set(real.map(x => byId.get(x.wid)))].sort((a, b) => (a.date < b.date ? -1 : 1));
  let ton = 0;
  for (const w of ws) for (const it of w.items || []) ton += tonOf(it);
  // R-07: строки отчёта — назначения, а не названия. Одинаковые назначения в одном дне (A и B) — разные
  // строки: ключ — название и номер повтора в дне. Одно назначение в разных днях недели — одна строка (история).
  const keyOf = (day, k) => { const it = day.items[k], nm = normName(it.ex || it.src); let occ = 0; for (let q = 0; q < k; q++) if (normName(day.items[q].ex || day.items[q].src) === nm) occ++; return `${nm}#${occ}`; };
  const order = [], rowsBy = new Map(), srcOf = new Map(), planOf = new Map(), nameOf = new Map();
  for (const d of p.days) d.items.forEach((i, k) => { const key = keyOf(d, k); if (rowsBy.has(key)) return; order.push(key); rowsBy.set(key, []); srcOf.set(key, i.src || i.ex); planOf.set(key, i);
    const occ = +key.split('#').pop(); nameOf.set(key, occ ? `${i.ex || i.src} (${occ + 1})` : i.ex || i.src); });
  for (const x of real) {
    const w = byId.get(x.wid), day = p.days[x.d];
    if (!day) continue;
    for (const [k, js] of matchDayAll(day, w)) for (const j of js) if (!w.items[j].wu) rowsBy.get(keyOf(day, k)).push({...w.items[j], date: w.date, gym: w.gym, wid: w.id, ii: j});
  }
  const items = order.map(key => {
    const ex = nameOf.get(key), all = rowsBy.get(key).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), pl = planOf.get(key);
    if (!all.length) return {ex, key, src: srcOf.get(key), n: 0, sets: 0, vars: [], steps: []};
    // варианты по ключу сопоставимости, в порядке первого появления
    const G = new Map(), keyOfCondition = reportKeys(all);
    for (const r of all) { const k = keyOfCondition(r); if (!G.has(k)) G.set(k, []); G.get(k).push(r); }
    const vars = [...G.entries()].map(([key, rows]) => ({key, name: varName(rows[0]), cond: condText(rows[0]), ex: rows[0].ex,
      sub: changeKind(pl, rows[0]) === 'sub', from: rows[0].date, to: rows[rows.length - 1].date, ...variantResult(rows)}));
    // переходы: по датам, когда менялся вариант (первый лучший подход дня)
    // R-08: «освоен новый вариант» — только впервые достигнутый более сложный вариант (амплитуда, без опоры,
    // меньше помощи); простая смена способа выполнения и возврат к уже бывшему варианту не считаются
    // П-5: у гравитрона история одна (vars), но смена помощи — отдельный шаг «освоен более сложный вариант» (R-08)
    const stepKey = r => keyOfCondition(r) + (isAssistW(r) ? '|as:' + (+r.w || 0) : '');
    const work = all.flatMap(workoutFacts).filter(r => !r.wu);
    const T = topBySession(work.length ? work : all), steps = [], seen = new Set(T.length ? [stepKey(T[0])] : []);
    let mastered = 0;
    for (let q = 1; q < T.length; q++) if (stepKey(T[q]) !== stepKey(T[q - 1])) {
      const kind = reportStep(T[q - 1], T[q], bands), key = stepKey(T[q]);
      if (kind !== 'same') steps.push({kind, date: T[q].date, from: cut(T[q - 1]), to: cut(T[q])});
      if (['rom', 'tech', 'self'].includes(kind) && !seen.has(key)) mastered++;
      seen.add(key);
    }
    // замены — только другое основное упражнение; считаем тренировки, а не записи
    const subD = new Map();
    for (const r of all) if (changeKind(pl, r) === 'sub') { if (!subD.has(r.ex)) subD.set(r.ex, new Set()); subD.get(r.ex).add(r.wid || r.date); }
    const subs = [...subD.keys()], subN = Object.fromEntries([...subD].map(([k, v]) => [k, v.size]));
    const lastR = all[all.length - 1], back = subs.length > 0 && changeKind(pl, lastR) !== 'sub';
    // основной результат строки: вариант с наибольшим числом тренировок (при равенстве — последний)
    const main = vars.reduce((m, v) => (v.n > m.n || (v.n === m.n && v.to >= m.to) ? v : m), vars[0]);
    const comparable = vars.filter(v=>v.longitudinal?.maximum).sort((a,b)=>b.n-a.n||b.to.localeCompare(a.to))[0];
    const cmp = comparable ? {...comparable,pct:comparable.longitudinal.maximum.last.w/comparable.longitudinal.maximum.first.w-1} : null;
    const f0 = T[0], l0 = T[T.length - 1], fv = stepKey(f0) !== stepKey(l0);
    const best = all.reduce((m, r) => (e1Rec(r) || 0) > (e1Rec(m) || 0) ? r : m, all[0]);
    const lastSession=reportSessions(all,pl.ex||pl.src).at(-1);
    return {ex, key, src: srcOf.get(key), n: all.length, sets: all.reduce((n, r) => n + setsOfRec(r).length, 0), sessions: new Set(all.map(r => r.wid || r.date)).size, used: lastR.ex, mastered, subs, subN, back, vars, steps,
      // краткий итог строки: первый и последний результат программы; прирост — только если вариант не менялся
      first: fv ? cut(f0) : main.first, last: fv ? cut(l0) : main.last, best: {w: extW(best), r: best.r},
      latestWork: lastSession?.facts||[], latestBrief:lastSession?.brief||'',
      dw: fv ? null : main.dw, pct: fv ? null : main.pct, e1a: fv ? null : main.e1a, e1z: fv ? null : main.e1z, ton: fv ? null : main.ton,
      kind: fv ? null : main.kind, longitudinal: fv ? null : main.longitudinal, same: !fv && main.n >= 2, nv: main.n, cmp,
      // смена варианта: первый результат программы против последнего — вес и техника, без вывода о силе
      vchg: fv ? {from: cut(f0), to: cut(l0), dw: f0.w > 0 && l0.w > 0 && !isAssistW(f0) && !isAssistW(l0) && !ndAmb(f0) && !ndAmb(l0) ? extW(l0) / extW(f0) - 1 : null, kind: reportStep(f0, l0, bands), kinds: [...new Set(steps.map(x => x.kind))],
        comparableExternal: resolve(f0).fid === resolve(l0).fid && [f0, l0].every(r => resolve(r).vid === 'db' && !ndAmb(r))} : null};
  });
  const done = items.filter(i => i.n), withPct = items.filter(i => i.cmp && i.cmp.pct != null);
  const avg = withPct.length ? withPct.reduce((s, i) => s + i.cmp.pct, 0) / withPct.length : null;
  const withTon = items.filter(i => i.ton != null);
  const avgTon = withTon.length ? withTon.reduce((s, i) => s + i.ton, 0) / withTon.length : null;
  const top3 = [...withPct].sort((x, y) => y.cmp.pct - x.cmp.pct).slice(0, 3).map(i => i.cmp.ex || i.ex);
  // освоены новые варианты: впервые достигнутые более сложные варианты (не замены, не облегчение, не смена способа)
  const newVars = items.reduce((n, i) => n + (i.mastered || 0), 0);
  return {sessions: ws.length, planned: slots(p).length, skipped: progressOf(p).skipped, from: ws[0]?.date || null, to: ws[ws.length - 1]?.date || null,
    tonnage: Math.round(ton), avgPct: avg, avgN: withPct.length, avgOf: done.length, avgTon, top: top3, newVars, items};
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

// Зачёт строки программы ядром (engine/credit.js). Строки тренировки → записи ядра; программа → план недели.
function creditOf(it, week, hit, w, req) {
  try {
    const plan = planOf(it, week);
    // тренер не назвал оборудование — подходит любой вариант этого упражнения (как reqOf в приложении)
    if (!req.vid) plan.eq = 'any';
    if (!plan.s) return null;
    const recs = new Map(hit.map(h => [h, itemRecs(h, w, w.items.indexOf(h))]));
    const sameEq = h => (recs.get(h) || []).every(f => ['planned', 'allowed', 'equivalent'].includes(programMatch(plan, f).kind));
    return {c: creditRow(plan, [...recs.values()].flat(), {}), sameEq};
  } catch (e) { return null; }
}
// Замена видна, если подходы сделаны не на назначенном упражнении
function subOf(c, hit) {
  if (c.exercise.kind !== 'substitution' && c.exercise.kind !== 'other_variant') return null;
  return hit.find(h => !h.wu)?.ex || null;
}
function stOf(c, unmet) {
  if (c.status === 'full' && !unmet) return 'ok';
  if (unmet || !c.exercise.assigned) return 'dev';
  const short = c.sets.done < c.sets.plan || (c.reps && c.reps.ok < c.reps.of) || c.load?.low;
  return !short && c.load?.unsure ? 'nodata' : 'under';
}

// План и факт: по каждой сделанной тренировке программы — что было в плане и что сделано на самом деле.
// Строка собирает все записи: само упражнение, варианты и подтверждённые замены (matchDayAll).
// Каждый плановый подход сравнивается с фактическим (setsDone).
// st: 'ok' — все плановые подходы сделаны, 'under' — часть, 'miss' — упражнения не было.
// Тренировка: 'done' — всё по плану, 'part' — частично. Пропущенные слоты — отдельно (skipped).
// Повторения строки плана: плановые подходы и фактические рабочие подходы сортируются по повторам и сопоставляются по порядку.
// До плана идёт не больше плановых повторов подхода, остальное — «сверх плана». Удержания (секунды) и план без числа повторов не считаются.
function repsOf(pl, work, name) {
  if (isHold(name || '')) return {done: 0, plan: 0, over: 0};
  const planned = (pl.sets?.length ? pl.sets.map(x => +x.r || 0) : Array.from({length: Math.max(0, +pl.s || 0)}, () => +pl.r || 0)).filter(r => r > 0).sort((a, b) => b - a);
  if (!planned.length) return {done: 0, plan: 0, over: 0};
  const facts = work.flatMap(setsOfRec).map(x => x.r).filter(r => r > 0).sort((a, b) => b - a);
  let done = 0, over = 0;
  facts.forEach((r, i) => { const cap = planned[i] ?? 0; done += Math.min(r, cap); over += Math.max(0, r - cap); });
  return {done, plan: planned.reduce((a, r) => a + r, 0), over};
}
export function planFact(p, W) {
  const byId = new Map(W.map(w => [w.id, w]));
  const out = [];
  for (const x of [...(p.done || [])].filter(x => !x.skip && x.wid).sort((a, b) => ((a.date || '') < (b.date || '') ? -1 : 1))) {
    const w = byId.get(x.wid), day = p.days[x.d];
    if (!w || !day) continue;
    const M = matchDayAll(day, w), used = new Set([...M.values()].flat());
    const rows = day.items.map((it, k) => {
      const pl = planAt(it, x.w), hit = M.get(k).map(j => w.items[j]), name = it.ex || it.src;
      if (!hit.length) return {ex: name, plan: pl, fact: null, parts: [], sets: {done: 0, met: 0, dev: 0, nodata: 0, plan: pl.s || 0, total: 0}, st: 'miss'};
      // вес тренера сравнивается только с тем же вариантом (тот же снаряд или тренажёр)
      const req = reqOf(it), strict = Object.keys(req).length > 0;
      // П-3: итог строки — по независимым осям ядра (подходы, упражнение, повторения, вес, условия тренера).
      // «Все подходы сделаны» не равно «по плану»; любое «частично» объясняется причинами.
      const E = creditOf(it, x.w, hit, w, req), c = E?.c;
      // «другое оборудование» приложения снимается, если ядро признало оборудование этой строки назначенным или эквивалентным
      const missOf = r => reqMiss(it, r).filter(k => k !== 'vid' || !E?.sameEq(r));
      const P = resolve({...it, vid: req.vid || it.vid}), sd = setsDone(pl, hit, it.w ?? pl.w, {conditions: r => !strict || !missOf(r).length, cmp: r => { const R = resolve(r); return R.fid === P.fid && (R.vid === P.vid || P.vid === 'any') && !ndAmb(r) && isAssistW(r) === isAssistW(it); }});
      const work = hit.flatMap(workoutFacts).filter(i => !i.wu), s = work.reduce((n, i) => n + setsOfRec(i).length, 0), r = Math.max(0, ...work.map(i => i.r || 0)), wt = Math.max(0, ...work.map(i => extW(i) || 0));
      // замена — только другое основное упражнение; другой вариант того же упражнения — не замена (раздел 5)
      const kind = i => { const c = changeKind(it, i); return c === 'sub' ? 'sub' : c === 'variant' || c === 'cond' ? 'var' : ''; };
      const subs = hit.filter(i => kind(i) === 'sub'), vars = hit.filter(i => kind(i) === 'var');
      const parts = hit.map(i => ({ex: i.ex, v: i.v || '', s: setsOfRec(i).length, r: i.r, w: extW(i), sets: i.sets || null, sub: kind(i) === 'sub', var: kind(i) === 'var', ...(i.wu ? {wu: true} : {})}));
      // тренер указал конкретный вариант (оборудование в названии или «обязательно») — другой вариант фиксируется как отклонение
      // R-06: отклонение — любое невыполненное обязательное условие («без степа» сделано со степом, другой тренажёр)
      const miss = strict ? [...new Set(hit.filter(i => !i.wu).flatMap(missOf))] : [], offVar = miss.length > 0;
      const st0 = sd.done >= sd.plan ? 'ok' : offVar && sd.total >= sd.plan ? 'dev' : sd.done + sd.dev + sd.nodata >= sd.plan ? (sd.dev ? 'dev' : 'nodata') : 'under';
      // условия: оси ядра плюс строгие проверки приложения (конкретный тренажёр тренера, условия из его формулировки)
      const sub = c ? subOf(c, hit) : null;
      const unmet = c ? [...new Set([...c.cond.unmet.map(u => u.dim), ...miss])] : miss;
      const st = !c ? st0 : stOf(c, unmet.length > 0);
      const fact = {s, r, w: wt, ...(sub || subs.length ? {sub: sub || subs[0].ex} : {}), ...(vars.length && !sub ? {var: vars[0].ex} : {})};
      // R12: в программе владелица связала упражнение тренера (src) со своим другим упражнением — замена видна в отчёте,
      // но это её выбор при составлении программы, а не отклонение (как R11)
      const own = it.src && it.ex && it.src !== it.ex && resolve({ex: it.src}).known && resolve({ex: it.src}).fid !== resolve({ex: it.ex}).fid ? {from: it.src, to: it.ex} : null;
      // Реестр A11: повторения отдельно от подходов — до плана засчитываем не больше плановых повторов в подходе, сверх плана — отдельно
      const reps = repsOf(pl, work, name);
      return {ex: name, plan: pl, fact, parts, reps, sets: {...sd, met: sd.done, done: c?.sets.done ?? Math.min(sd.total,sd.plan)}, st, ...(st === 'ok' && sd.over ? {over: sd.over} : {}), ...(own ? {sub: own} : {}), ...(c && st !== 'ok' ? {why: c.reasons} : {}), ...(c?.notes?.length ? {notes: c.notes} : {}), ...(unmet.length ? {offVar: true, miss: unmet} : {})};
    });
    const sp = rows.reduce((a, r) => a + r.sets.plan, 0), sdn = rows.reduce((a, r) => a + r.sets.met, 0), ok = rows.filter(r => r.st === 'ok').length;
    const reasons = rows.filter(r => r.st !== 'ok').map(r => ({ex: r.ex, why: r.why?.length ? r.why : r.st === 'miss' ? ['не выполнено'] : r.offVar ? ['не выполнено условие тренера'] : []}));
    out.push({w: x.w, d: x.d, date: w.date, wid: w.id, rows, extra: (w.items || []).filter((_, j) => !used.has(j)).map(i => i.ex), subs: rows.filter(r => r.fact?.sub).length,
      ok, over: rows.filter(r => r.over).length, n: rows.length, repsDone: rows.reduce((a, r) => a + (r.reps?.done || 0), 0), repsPlan: rows.reduce((a, r) => a + (r.reps?.plan || 0), 0), repsOver: rows.reduce((a, r) => a + (r.reps?.over || 0), 0), volume: rows.reduce((sum, r) => sum + Math.min(r.sets.total, r.sets.plan), 0), setsDone: sdn, setsPlan: sp, reasons, status: ok === rows.length ? 'done' : 'part'});
  }
  const n = out.reduce((a, s) => a + s.n, 0), ok = out.reduce((a, s) => a + s.ok, 0);
  const sp = out.reduce((a, s) => a + s.setsPlan, 0), sd = out.reduce((a, s) => a + s.setsDone, 0);
  const volume = out.reduce((a, s) => a + s.volume, 0);
  const rd = out.reduce((a, s) => a + s.repsDone, 0), rp = out.reduce((a, s) => a + s.repsPlan, 0), ro = out.reduce((a, s) => a + s.repsOver, 0);
  return {sessions: out, volume, volumePct: sp ? volume / sp : null, n, ok, pct: n ? ok / n : null, setsDone: sd, setsPlan: sp, setsPct: sp ? sd / sp : null,
    repsDone: rd, repsPlan: rp, repsOver: ro, repsPct: rp ? rd / rp : null};
}

// ---------- Отчёт по программе: одна модель для экрана, PDF и Excel (раздел 12, UI-02) ----------
const pctS = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(Math.round(x * 100)) + '%';
const kgS = w => String(Math.round(w * 100) / 100).replace('.', ',');
const holdRe = /планк|вис|удержан|стойк/i;
export const resTxt = x => !x ? '—' : x.w != null && x.w > 0 ? x.amb ? `${kgS(x.w1)} кг за гантель × ${x.r} · число гантелей не указано` : x.perLeg ? `${kgS(x.w)} кг на ногу × ${x.r}` : `${kgS(x.w)} кг × ${x.r}` : holdRe.test(x.ex || '') ? `${x.r} с` : `${x.r} повт.${x.aw > 0 ? ` · помощь ${kgS(x.aw)} кг` : ''}`;
const plur = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const trn = n => `${n} ${plur(n, 'тренировка', 'тренировки', 'тренировок')}`;
// динамика одного варианта словами: «+20 % рабочего веса», «+3 повт.», «первый результат»
function varChange(v) {
  if (v.n < 2) return {txt: 'первый результат', cls: ''};
  if (v.kind == null && v.first.w > 0 && v.last.w > 0 && !v.first.amb && !v.last.amb) {
    if (v.last.r !== v.first.r) {
      const a=v.first,b=v.last,pct=pctS(b.w/a.w-1),comparison=[pct,a.r,b.r];
      return {txt:`Вес в подходе: ${pct} · ${a.r} → ${b.r} повт.`, comparison, cls:''};
    }
  }
  if (v.kind == null) return {txt: resTxt(v.first) === resTxt(v.last) ? 'без изменений' : 'изменились и вес, и повторы', cls: ''};
  if (v.kind === 'strength') return {txt: `${pctS(v.pct)} по ≈1ПМ`, cls: v.pct > 0 ? 'up' : v.pct < 0 ? 'down' : ''};
  if (v.kind === 'weight') return {txt: `${pctS(v.pct)} рабочего веса`, cls: v.pct > 0 ? 'up' : v.pct < 0 ? 'down' : ''};
  const d = v.last.r - v.first.r;
  // A1-D08 (§3 F-02): у гравитрона меньше помощи при тех же или больших повторах — прогресс, больше помощи при тех же
  // или меньших — регресс; встречные изменения показываются без оценки
  const a0 = v.first.aw, a1 = v.last.aw, da = a0 > 0 || a1 > 0 ? (+a1 || 0) - (+a0 || 0) : 0;
  if (da) return {txt: d ? `${v.first.r} → ${v.last.r} повт. · помощь ${kgS(+a0 || 0)} → ${kgS(+a1 || 0)} кг` : `${v.last.r} повт.: помощь ${kgS(+a0 || 0)} → ${kgS(+a1 || 0)} кг`,
    cls: da < 0 && d >= 0 ? 'up' : da > 0 && d <= 0 ? 'down' : ''};
  return {txt: d ? `${d > 0 ? '+' : '−'}${Math.abs(d)} повт.` : 'без изменений', cls: d > 0 ? 'up' : d < 0 ? 'down' : ''};
}
const metricPct=x=>(x<0?'−':x>0?'+':'')+String(Math.round(Math.abs(x)*1000)/10).replace('.',',')+'%';
function reportMetrics(v) {
  if (v.n < 2 || !v.first || !v.last || v.first.amb || v.last.amb) return [];
  const a=v.first,b=v.last, weighted=a.w>0&&b.w>0, reps=a.r>0&&b.r>0&&!holdRe.test(a.ex||'');
  if (!weighted && !reps) return [];
  return [
    ...(weighted ? [{id:'max', label:'≈1ПМ', value:v.e1a>0&&v.e1z>0?metricPct(v.e1z/v.e1a-1):'—'},
      {id:'weight', label:a.r===b.r?'Рабочий вес':'Вес снаряда', value:metricPct(b.w/a.w-1)}] : []),
    ...(reps && (a.r!==b.r || !weighted) ? [{id:'reps',label:'Повторы',value:metricPct(b.r/a.r-1)}] : []),
    ...(v.ton!=null ? [{id:'ton',label:'Тоннаж',value:metricPct(v.ton)}] : []),
  ];
}
function comparableMetrics(v) {
  const longitudinal=v.longitudinal;
  if (!longitudinal?.pairs.length || v.first?.r===v.last?.r) return null;
  const mk=({first,last},id)=>({id, reps:id==='same'?last.r:null, first:first.w, last:last.w, unit:first.unit===last.unit?first.unit:'total',
    from:first.date, to:last.date, value:metricPct(last.w/first.w-1)});
  return {series:longitudinal.pairs.map(pair=>mk(pair,'same')),
    maximum:longitudinal.maximum?mk(longitudinal.maximum,'max'):null,
    ton:v.ton==null?null:metricPct(v.ton)};
}
// Show why groups with the same public exercise/technique label are not pooled.
function reportGroup(v, vars) {
  const peers = vars.filter(x => x.cond === v.cond && (v.cond || x.ex === v.ex));
  if (peers.length < 2) return null;
  const k = v.key.split('|'), diff = j => peers.some(x => x.key.split('|')[j] !== k[j]);
  const labels = [];
  if (diff(2) || diff(3)) labels.push(k[2] ? 'Тренажёр указан' : k[3] !== 'g:?' && k[3] ? 'Тренажёр не указан. Сравнение только по залу.' : 'Тренажёр и зал не указаны');
  if (diff(4) || diff(5)) labels.push(k[4] === 'arm' ? 'Вес на руку' : k[4] === 'leg' ? 'Вес на ногу' : 'Общий вес');
  if (diff(9)) labels.push(k[9] === 'deep' ? 'Полная амплитуда' : k[9] === 'partial' ? 'Неполная амплитуда' : 'Амплитуда не указана');
  if (diff(11)) labels.push('Разная помощь резинки');
  if (diff(12)) labels.push('Разная постановка ног');
  if (diff(13)) labels.push('Разный акцент упражнения');
  if (!labels.length) return null;
  return {labels, from: v.from, to: v.to};
}
export function reportModel(r, F = null) {
  const rows = r.items.filter(i => i.n);
  const tiles = [
    ['Тренировки', `${r.sessions} / ${r.planned}`, [r.skipped ? `пропущено ${r.skipped}` : '', F?.sessions?.some(s => s.status === 'part') ? 'Частично' : ''].filter(Boolean).join(' · '), ''],
    ['Рабочие подходы', F?.volumePct != null ? `${Math.round(F.volumePct * 100)}%` : '—', F?.setsPlan ? `${F.volume} из ${F.setsPlan}` : '', ''],
    ['Повторения', F?.repsPct != null ? `${Math.round(F.repsPct * 100)}%` : '—', F?.repsPlan ? `${F.repsDone} из ${F.repsPlan}${F.repsOver ? ` · сверх плана +${F.repsOver}` : ''}` : '', ''],
    ['По условиям тренера', F?.setsPct != null ? `${Math.round(F.setsPct * 100)}%` : '—', F?.setsPlan ? `${F.setsDone} из ${F.setsPlan}` : '', ''],
    ['Изменение силы', r.avgPct != null ? pctS(r.avgPct) : '—', r.avgOf ? `${r.avgN} из ${r.avgOf} ${plur(r.avgOf, 'упражнения', 'упражнений', 'упражнений')} сопоставимы` : '', r.avgPct > 0 ? 'up' : r.avgPct < 0 ? 'down' : ''],
    ['Новые варианты', String(r.newVars || 0), '', '']];
  const items = rows.map(i => {
    const nv = i.vars.length, subN = i.subs.length;
    const head = subN ? 'Исходное назначение' : nv > 1 ? `По программе · ${nv} ${plur(nv, 'вариант', 'варианта', 'вариантов')}` : `По программе · ${trn(i.sessions)}`;
    let verdict, cls = '', comparison, separate = false;
    if (i.sessions < 2) verdict = 'Сравнение появится после следующего сопоставимого результата';
    else if (i.vchg && i.pct == null) {
      const {from, to, comparableExternal, kind} = i.vchg;
      const loadUp = comparableExternal && from.r > 0 && from.r === to.r && from.w > 0 && to.w > from.w;
      separate = true;
      const unknownCount = from.amb || to.amb;
      const reason = unknownCount ? 'Уточни количество гантелей для расчёта общего веса' :
        (kind === 'easier' || kind === 'variant') && from.cond === to.cond ? 'Не подтверждено, что условия совпадают' : STEP_TXT[kind];
      verdict = [loadUp ? 'Вес вырос при тех же повторах' : '', reason, 'Для сравнения нужны одинаковые условия'].filter(Boolean).join('. ');
      // Разные варианты не сравниваем — пояснение остаётся серым, зелёным только подтверждённый рост
    }
    else { const c = varChange({n: i.nv, kind: i.kind, pct: i.pct, first: i.first, last: i.last}); verdict = c.txt; comparison = c.comparison; cls = c.cls; }
    // V-06: одна запись — одна строка «Первый результат», без повтора последнего значения и пояснений
    const single = i.sessions < 2, history = !single || nv > 1 || subN > 0;
    const clarifications = [...new Map([i.first, i.last].filter(x => x.amb && x.wid && Number.isInteger(x.ii))
      .map(x => [JSON.stringify([x.wid,x.ii]), {wid:x.wid, ii:x.ii, ex:x.ex, date:x.date}])).values()];
    const latestWork=i.latestWork||[], latestBrief=i.latestBrief||'', display=latestBrief||latestWork.join('\n');
    return {ex: i.ex, name: i.ex, head, single, history, clarifications, pct: separate || i.pct == null ? null : i.pct, pctTxt: separate || i.pct == null ? '' : pctS(i.pct), progress:separate ? null : comparableMetrics(i), metrics: separate ? [] : reportMetrics({...i,n:i.nv}), first: single ? display||'—' : resTxt(i.first), last: single ? '' : display, latestWork,latestBrief, verdict, comparison, tonPct: i.ton == null ? '' : pctS(i.ton), separate, cls,
      subs: i.subs.map(s => ({name: s, n: i.subN[s]})), back: i.back,
      vars: i.vars.map(v => { const c = varChange(v), lastSession=v.sessions?.at(-1), latestWork=lastSession?.facts||[], latestBrief=lastSession?.brief||'', display=latestBrief||latestWork.join('\n'); return {name: v.cond ? v.cond.replace(/^./, ch => ch.toUpperCase()) : v.ex, ex: v.ex, sub: v.sub, n: v.n, nTxt: trn(v.n),
        progress:comparableMetrics(v), first: v.n===1 ? display||'—' : resTxt(v.first), last: v.n > 1 ? display : '', latestWork,latestBrief, change: c.txt, comparison: c.comparison, metrics:reportMetrics(v), tonPct: v.ton == null ? '' : pctS(v.ton), sessions:v.sessions || [], cls: c.cls, note: '', group: reportGroup(v, i.vars)}; })};
  });
  const subs = items.flatMap(i => i.subs.map(s => ({orig: i.ex, sub: s.name, n: s.n, back: i.back})));
  const excessAssist = F?.sessions?.flatMap(s => s.rows || []).reduce((n, row) => n + (row.sets.excessAssist || 0), 0);
  return {tiles, items, subs, ...(excessAssist ? {excessAssist} : {})};
}
const STEP_TXT = {rom: 'Увеличена амплитуда', tech: 'Освоен более сложный вариант', self: 'Самостоятельное выполнение', easier: 'Условия облегчены', variant: 'Изменён способ выполнения'};
