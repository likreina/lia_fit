// Языки интерфейса. Исходный язык — русский: строки в коде и разметке остаются русскими,
// а для другого языка их переводит этот модуль прямо в DOM — и статическую разметку, и всё,
// что отрисовывается потом (MutationObserver). Словари — assets/i18n/ru.txt и <язык>.txt, строка в строку:
//   строка целиком; шаблон с {0}, {1}… (части подставляются и тоже переводятся);
//   «~слово» — слова и короткие фразы для составных строк («5 раз · 40 кг на ногу»).
// Во множественном числе в переводе пишется {форма1|форма2}: выбирается по Intl.PluralRules.
export const ALL_LANGS = [['ru', 'Русский'], ['en', 'English'], ['ar', 'العربية'], ['zh', '中文'], ['es', 'Español'], ['de', 'Deutsch'],
  ['fr', 'Français'], ['kk', 'Қазақша'], ['tr', 'Türkçe'], ['ky', 'Кыргызча'], ['hy', 'Հայերեն'], ['az', 'Azərbaycan']];
// в переключателе — только языки с готовым словарём
const READY = new Set(['ru', 'en', 'de']);
export const LANGS = ALL_LANGS.filter(x => READY.has(x[0]));
import {cached, refresh} from './content-overrides.js';
import {itemNames} from './content-items.js';
import {exName, variantName} from './exname.js';

const RTL = new Set(['ar']);
// названия упражнений и продуктов переведены на английский; для казахского и кыргызского
// оставляем русские — их чаще знают по-русски
// переводы названий, добавленных в админке
let ADDED = {};
const CONTENT = {kk: null, ky: null, ru: null};

const CYR = /[А-Яа-яЁё]/;
let lang = 'ru', D = null, C = null, RE = [], WORDS = [], NODOT = {}, obs = null;

export function pickLang() {
  let l = null;
  // выбор человека, затем язык страницы сайта, с которой он пришёл в этой вкладке
  try { l = localStorage.getItem('lia_lang') || sessionStorage.getItem('page_lang'); } catch (e) { /* приватный режим */ }
  if (l && LANGS.some(x => x[0] === l)) return l;
  for (const n of navigator.languages || [navigator.language || 'ru']) {
    const k = String(n).toLowerCase().slice(0, 2);
    if (LANGS.some(x => x[0] === k)) return k;
  }
  return 'ru';
}
export const getLang = () => lang;
export const locale = () => ({zh: 'zh-CN', ar: 'ar', en: 'en-GB'}[lang] || lang);

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function compile(dict) {
  return Object.entries(dict.re || {}).map(([k, v]) => {
    const names = [];
    // Место, приклеенное к букве («Н{0}», «{0} ч{1}»), не может начинаться с буквы: иначе «Н{0}» ловит «Нет сети»
    const src = '^' + esc(k).replace(/([А-Яа-яЁё])?\\\{(\d)\\\}/g, (_, letter = '', n) => {
      names.push(+n);
      return letter + (letter ? '((?![А-Яа-яЁё]).+?)' : '(.+?)');
    }) + '$';
    // «слабые» шаблоны (мало постоянного текста: «с {0}») ловят что угодно — пробуем их последними
    // This literal must appear in any match. Keep placeholder-only patterns on the same RegExp path.
    const literal = k.split(/\{\d\}/g).reduce((longest, part) => part.length > longest.length ? part : longest, '');
    return {re: new RegExp(src, 's'), names, v, key: k, literal, weak: k.replace(/\{\d\}/g, '').replace(/[\s.,:;·—–-]/g, '').length < 3};
  }).sort((a, b) => b.key.length - a.key.length);
}

// Словари — текстовые файлы «строка в строку»: ru.txt (исходник) и <язык>.txt (перевод)
const lines = t => t.split(/\r?\n/).filter(l => l && !l.startsWith('#'));
async function txt(name) {
  const r = await fetch(new URL(`../i18n/${name}.txt${new URL(import.meta.url).search}`, import.meta.url));
  if (!r.ok) throw new Error(name);
  return lines(await r.text());
}
export function zip(src, dst) {
  const d = {exact: {}, re: {}, words: {}};
  src.forEach((k, i) => {
    const v = dst[i];
    if (v == null || v === '') return;
    if (k.startsWith('~')) d.words[k.slice(1)] = v.replace(/^~/, '');
    else if (/\{\d\}/.test(k)) d.re[k] = v;
    else d.exact[k] = v;
  });
  return d;
}
// чего нет в словаре языка — берётся из английского, а не остаётся русским
async function loadDict(l) {
  try {
    const src = await txt('ru'), [own, en] = await Promise.all([txt(l), l === 'en' ? null : txt('en').catch(() => null)]);
    const d = zip(src, own);
    if (en) { const b = zip(src, en); for (const k of ['exact', 're', 'words']) d[k] = {...b[k], ...d[k]}; }
    return d;
  } catch (e) { return null; }
}
async function loadContent(l) {
  try { return zip(await txt('content-ru'), await txt('content-' + l)).exact; } catch (e) { return null; }
}

export async function initI18n() {
  try { return await init(); } finally { document.documentElement.classList.remove('i18n-wait'); }
}
async function init() {
  // готовая страница на другом языке (en/index.html — scripts/prerender.cjs): уже переведена
  const st = document.documentElement.dataset.staticLang;
  if (st) {
    lang = st; document.documentElement.lang = st;
    refresh();
    await patchStatic(st);
    return lang;
  }
  lang = pickLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  refresh();
  // названия новых упражнений, рецептов и продуктов — вместе с правками текстов
  const added = ADDED = lang === 'ru' ? {} : itemNames(lang);
  const own = cached(lang) || (Object.keys(added).length ? {} : null);
  if (own) Object.assign(own, {...added, ...own});
  // на русском переводить нечего, пока нет правок из админки
  if (lang === 'ru' && !own) return lang;
  const cl = lang in CONTENT ? CONTENT[lang] : 'en';
  [D, C] = await Promise.all([lang === 'ru' ? {exact: {}, re: {}, words: {}} : loadDict(lang), cl ? loadContent(cl) : null]);
  if (!D) { lang = 'ru'; document.documentElement.lang = 'ru'; document.documentElement.dir = 'ltr'; return lang; }
  if (own) applyOwn(D, own);
  RE = compile(D);
  for (const [k, v] of Object.entries(D.exact)) if (/\.$/.test(k)) NODOT[k.slice(0, -1)] = v.replace(/[.。]$/, '');
  WORDS = Object.entries(D.words || {}).sort((a, b) => b[0].length - a[0].length).map(([k, v]) => [new RegExp(`(^|[^А-Яа-яЁёA-Za-z])${esc(k)}(?=$|[^А-Яа-яЁёA-Za-z])`, 'g'), v]);
  translateTree(document);
  obs = new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') node(m.target);
      else if (m.type === 'attributes') attr(m.target, m.attributeName);
      else for (const n of m.addedNodes) n.nodeType === 3 ? node(n) : n.nodeType === 1 && translateTree(n);
    }
  });
  obs.observe(document.documentElement, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS});
  return lang;
}

// правки из админки поверх словаря: ключ — русская строка
function applyOwn(dict, own) {
  const add = zip(Object.keys(own), Object.values(own));
  for (const k of ['exact', 're', 'words']) Object.assign(dict[k] ||= {}, add[k]);
}
// готовая страница en/de уже переведена: меняем только те строки, которые поправили в админке
async function patchStatic(l) {
  const own = cached(l);
  if (!own) return;
  try {
    const src = await txt('ru'), dst = await txt(l);
    const swap = new Map(src.flatMap((k, i) => own[k] && dst[i] ? [[dst[i], own[k]]] : []));
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      const s = n.nodeValue.trim(), v = swap.get(s);
      if (v) n.nodeValue = n.nodeValue.replace(s, () => v);
    }
  } catch (e) { /* словарь не загрузился — страница остаётся как есть */ }
}

const plural = (n, forms) => {
  const f = forms.split('|');
  if (f.length === 1) return f[0];
  const c = new Intl.PluralRules(locale()).select(n);
  const order = {one: 0, two: 1, few: 1, many: 1, zero: 1, other: 1};
  return f[Math.min(f.length - 1, c === 'one' ? 0 : order[c])] ?? f[f.length - 1];
};
const numOf = s => { const m = String(s).match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : 1; };

function fill(v, parts) {
  const n = parts.length ? numOf(parts.find(p => /\d/.test(p)) ?? 1) : 1;
  return v.replace(/\{(\d)\}/g, (_, i) => parts[+i] ?? '').replace(/\{([^{}]*\|[^{}]*)\}/g, (_, f) => plural(n, f));
}

// Название упражнения или продукта. Свой словарь упражнений разбирает и то, что вписал пользователь;
// по-немецки он идёт первым, потому что в content-*.txt немецкого нет.
const name = s => (lang === 'de' ? exName(s, lang) ?? C?.[s] : C?.[s] ?? exName(s, lang)) ?? null;
// Внутри translate="no" лежат записи пользователя: там переводятся только названия, целиком
const names = s => s.split(/( · |, )/).map((p, i) => (i % 2 ? p : ADDED[p] ?? name(p) ?? p)).join('');

// Название упражнения там, где DOM не переводится: отчёты PDF и Excel. Незнакомое — как есть
export const exerciseName = s => (D && s ? ADDED[s] ?? name(s) ?? s : s);

// Место, приклеенное к слову («Программа{0}»), получает и пробел перед подстановкой (« · с 7 декабря»):
// сохраняем его, если в переводе перед этим местом пробела тоже нет
export function lead(part, n, {key, v}) {
  const glued = t => new RegExp(`\\S\\{${n}\\}`).test(t);
  return /^\s/.test(part) && glued(key) && glued(v) ? ' ' : '';
}

// Перевод строки (без пробелов по краям)
export function tr(s) {
  if (!D || !s || !CYR.test(s)) return s;
  const ex = D.exact[s] ?? name(s) ?? NODOT[s] ?? variantName(s, lang);
  if (ex != null) return fill(ex, []);
  const viaRe = weak => {
    for (const r of RE) {
      if (r.weak !== weak || (r.literal && !s.includes(r.literal))) continue;
      const m = s.match(r.re);
      if (!m) continue;
      const parts = r.names.map((n, i) => lead(m[i + 1], n, r) + tr(m[i + 1].trim()));
      // «с {0}», «на {0}» переводим, только если переведена и подстановка: иначе выходит «since гантелями»
      if (weak && /^[А-Яа-яЁё]/.test(r.key) && parts.some(p => CYR.test(p))) continue;
      return fill(r.v, parts);
    }
    return null;
  };
  let out = viaRe(false);
  if (out != null) return out;
  // значки и знаки по краям («⚖ …», «· …», «— …», «….»): переводим середину
  const m = s.match(/^([^А-Яа-яЁёA-Za-z0-9«“"({]+)?(.*?)([.…:]+)?$/s);
  if (m && (m[1] || m[3]) && m[2]) { const core = tr(m[2]); if (core !== m[2]) return (m[1] || '') + core + (m[3] || ''); }
  // составная строка: части через « · », «, », «: », « — », «. »
  for (const lv of LEVELS) {
    const seps = splitTop(s, lv);
    if (seps.length > 1) return seps.map((p, i) => (i % 2 ? sepTr(p) : p.trim() ? p.replace(p.trim(), tr(p.trim())) : p)).join('');
  }
  out = viaRe(true);
  return out != null ? out : words(s);
}
// режем по разделителям, но не внутри скобок и кавычек
// сначала предложения, потом части через « · », « — », «: », «; », в последнюю очередь — запятые
const LEVELS = [/^(\. |\n)/, /^( · | — | – |: |; )/, /^(, )/];
function splitTop(s, sep) {
  const out = [];
  let depth = 0, last = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if ('(«“'.includes(c)) depth++;
    else if (')»”'.includes(c)) depth = Math.max(0, depth - 1);
    else if (!depth) {
      const m = s.slice(i).match(sep);
      if (m) { out.push(s.slice(last, i), m[1]); i += m[1].length - 1; last = i + 1; }
    }
  }
  out.push(s.slice(last));
  return out;
}
const sepTr = p => (lang === 'zh' ? {', ': '，', ': ': '：', '; ': '；'}[p] || p : lang === 'ar' && p === ', ' ? '، ' : p);
function words(s) {
  if (!CYR.test(s)) return s;
  let out = s;
  for (const [re, v] of WORDS) if (re.test(out)) { re.lastIndex = 0; out = out.replace(re, (_, pre) => pre + v); }
  return out;
}
// Для кода: t('Строка') или t('Показано {0} из {1}', a, b)
export function t(s, ...args) {
  if (!args.length) return tr(s);
  const src = s.replace(/\{(\d)\}/g, (_, i) => args[+i]);
  if (!D) return src;
  const v = D.re?.[s];
  return v != null ? fill(v, args.map(a => tr(String(a)))) : tr(src);
}

/* ---------- DOM ---------- */
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'content', 'label'];
const SRC = new WeakMap();
function node(n) {
  const v = n.nodeValue;
  if (!v || !CYR.test(v)) return;
  const p = n.parentNode;
  // data-literal — дословный текст из файла пользователя: не переводится даже по названиям
  if (!p || p.closest?.('[data-literal],script,style,textarea') || (p.nodeType === 1 && p.isContentEditable)) return;
  const s = v.trim(), out = p.closest?.('[translate=no]') ? names(s) : tr(s);
  if (out !== s) { SRC.set(n, v); n.nodeValue = v.replace(s, out); }
}
function attr(el, a) {
  const v = el.getAttribute(a);
  if (!v || !CYR.test(v) || el.closest('[translate=no]')) return;
  if (a === 'content' && !(el.tagName === 'META' && /description|title|site_name/.test(el.getAttribute('name') || el.getAttribute('property') || ''))) return;
  const out = tr(v.trim());
  if (out !== v.trim()) el.setAttribute(a, out);
}
export function translateTree(root) {
  if (!D) return;
  const base = root.nodeType === 9 ? root.documentElement : root;
  if (base.nodeType !== 1) return;
  if (root.nodeType === 9) document.title = tr(document.title);
  const w = document.createTreeWalker(base, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) node(n);
  for (const a of ATTRS) {
    if (base.hasAttribute?.(a)) attr(base, a);
    for (const el of base.querySelectorAll(`[${a}]`)) attr(el, a);
  }
}

export function setLang(l) {
  try { localStorage.setItem('lia_lang', l); } catch (e) { /* приватный режим */ }
  location.reload();
}
