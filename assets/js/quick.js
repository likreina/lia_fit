// Быстрая запись подхода текстом или голосом, без сервера:
// «присед 3х10 40 кг», «румынская три по двенадцать семнадцать с половиной»,
// «болгарские 3 подхода по 10, 5 кг на ногу». Несколько упражнений — через «;», новую строку или «, потом».

import {exName} from './exname.js';
import {catalogEntry} from './exercises.js';
import {CATALOG} from './catalog.js';

const UNITS = {ноль: 0, один: 1, одна: 1, одну: 1, одного: 1, два: 2, две: 2, двух: 2, три: 3, трех: 3, четыре: 4, четырех: 4,
  пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9};
const TEENS = {десять: 10, одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15, шестнадцать: 16,
  семнадцать: 17, восемнадцать: 18, девятнадцать: 19};
const TENS = {двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60, семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100};
// падежные формы: «двенадцати», «семнадцатью», «пяти», «тридцати» → основа
const stem = w => w.replace(/(ью|ти|и|ми)$/, '');
function wordNum(w) {
  if (w in UNITS) return UNITS[w];
  if (w in TEENS) return TEENS[w];
  if (w in TENS) return TENS[w];
  const s = stem(w);
  for (const D of [TEENS, TENS]) for (const [k, v] of Object.entries(D)) if (stem(k) === s || k.slice(0, -1) === s) return v;
  for (const [k, v] of Object.entries({пят: 5, шест: 6, сем: 7, восьм: 8, девят: 9})) if (s === k) return v;
  return null;
}

// «двадцать пять» → 25, «семнадцать с половиной» → 17.5
export function wordsToNumbers(text) {
  const out = [];
  const words = text.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const a = wordNum(words[i]);
    if (a == null) { out.push(words[i]); continue; }
    let v = a;
    const b = i + 1 < words.length ? wordNum(words[i + 1]) : null;
    if (a >= 20 && a % 10 === 0 && b != null && b < 10) { v += b; i++; }
    out.push(String(v));
  }
  return out.join(' ').replace(/(\d+(?:[.,]\d+)?)\s+с\s+половиной/g, (_, n) => String(parseFloat(n.replace(',', '.')) + .5));
}

const norm = s => s.toLowerCase().replace(/ё/g, 'е');
// основы слов (5 букв); «одной/одну/одна» = «1», цифры сохраняются
const toks = s => norm(s).split(/[^a-zäöüßéа-я0-9]+/).map(w => /^одн(ой|у|а|ом)$/.test(w) ? '1' : w)
  .filter(w => (w.length >= 3 || /^\d+$/.test(w)) && !STOP.has(w)).map(w => w.slice(0, 5));
const STOP = new Set(['сделала', 'сделал', 'делала', 'делал', 'подход', 'подхода', 'подходов', 'повтор', 'повтора', 'повторов', 'весом', 'потом', 'затем',
  'кг', 'килограмм', 'килограмма', 'килограммов', 'раз', 'раза', 'каждую', 'ногу', 'руку']);

// Похожесть названия на кандидата: доля общих основ слов + бонус за вхождение.
// names — сначала свои упражнения, потом справочник
export function matchName(raw, names) {
  const q = toks(raw);
  if (!q.length) return null;
  let best = null;
  for (const n of names) {
    const t = toks(n);
    if (!t.length) continue;
    const common = q.filter(w => t.some(x => x.startsWith(w) || w.startsWith(x))).length;
    let score = common / Math.max(q.length, Math.min(t.length, q.length + 1));
    if (norm(n).includes(norm(raw).trim())) score += .3;
    // при равенстве выигрывает то, что раньше в списке: свои упражнения идут перед справочником
    if (!best || score > best.score) best = {n, score};
  }
  return best && best.score >= .5 ? best.n : null;
}

// Название, набранное латиницей («squat», «Kniebeuge»), — это перевод того, что дневник знает по-русски.
// Связываем только при точном и однозначном совпадении: разные упражнения с одним переводом не угадываем.
const plain = s => norm(s).replace(/[^a-zäöüßéа-я0-9]+/g, ' ').trim();
const ALIASES = new Map(CATALOG.map(c => [c.n, c.a || []]));
export function matchTranslated(raw, names, shown = () => null) {
  const q = plain(raw), hits = new Map();
  if (!q) return null;
  const own = names.find(n => plain(n) === q);
  if (own) return own;
  for (const n of names) {
    const main = catalogEntry(n)?.n || n;
    const forms = [shown(n), ...[n, main, ...(ALIASES.get(main) || [])].flatMap(x => [exName(x, 'en'), exName(x, 'de')])];
    if (forms.some(f => f && plain(f) === q)) (hits.get(main) || hits.set(main, []).get(main)).push(n);
  }
  if (hits.size !== 1) return null;
  const [[main, found]] = hits;
  return found.includes(main) ? main : found[0];
}

// Один фрагмент → {name (как сказано), s, r, w, wt}
export function parseSet(text) {
  let t = wordsToNumbers(norm(text)).replace(/(\d),(\d)/g, '$1.$2');
  let wt = 'total';
  if (/на\s+(каждую\s+)?ног/.test(t)) wt = 'leg';
  else if (/на\s+(каждую\s+)?рук|в\s+каждой\s+руке/.test(t)) wt = 'arm';
  t = t.replace(/на\s+(каждую\s+)?(ногу|ноги|руку|руки)|в\s+каждой\s+руке/g, ' ');
  let s = null, r = null, w = null;
  const sr = t.match(/(\d+)\s*(?:подход[а-я]*\s*)?(?:x|х|×|\*|по)\s*(\d+)(?:\s*(?:повтор[а-я]*|раз[а-я]*))?/)
    || t.match(/(\d+)\s*подход[а-я]*\s*(\d+)\s*(?:повтор[а-я]*|раз[а-я]*)/);
  if (sr) { s = +sr[1]; r = +sr[2]; t = t.replace(sr[0], ' '); }
  const kg = t.match(/(\d+(?:\.\d+)?)\s*(?:кг|килограмм[а-я]*|kg)/);
  if (kg) { w = +kg[1]; t = t.replace(kg[0], ' '); }
  else {
    const rest = t.match(/(?:с\s+весом\s+|вес\s+|с\s+)?(\d+(?:\.\d+)?)(?!\S)/);
    if (rest && sr) { w = +rest[1]; t = t.replace(rest[0], ' '); }
  }
  // \b в JS не видит кириллицу — границы слов задаём пробелами
  const name = (' ' + t + ' ').replace(/\s(?:с|со|весом|вес|сделала|сделал|делала|делал|по|и)(?=\s)/g, ' ').replace(/\s(?:с|со|весом|вес|сделала|сделал|делала|делал|по|и)(?=\s)/g, ' ').replace(/[^a-zäöüßéа-я0-9\- ]/g, ' ').replace(/\s+/g, ' ').trim();
  return {name, s, r, w, wt};
}

// Весь текст → список подходов; names — известные упражнения (сначала свои, потом справочник)
export function parseQuick(text, names, shown) {
  return text.split(/[;\n]+|,\s*(?:потом|затем|дальше)\s+|\s+(?:потом|затем)\s+/i).map(x => x.trim()).filter(Boolean).map(seg => {
    const p = parseSet(seg);
    const ex = !p.name ? null : /[а-я]/.test(p.name) ? matchName(p.name, names)
      : matchTranslated(p.name, names, shown) ?? matchName(p.name, names);
    return {...p, ex, seg, ok: !!(p.s && p.r && (ex || p.name))};
  });
}
