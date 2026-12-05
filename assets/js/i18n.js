// Языки интерфейса. Исходный язык — русский: строки в коде и разметке остаются русскими,
// а для другого языка их переводит этот модуль прямо в DOM — и статическую разметку, и всё,
// что отрисовывается потом (MutationObserver). Словари — assets/i18n/<язык>.js:
//   exact — строка целиком; re — шаблоны с {0}, {1}…: части перевода подставляются рекурсивно;
//   words — слова и короткие фразы для составных строк («5 раз · 40 кг на ногу»).
// Во множественном числе в переводе пишется {форма1|форма2}: выбирается по Intl.PluralRules.
export const LANGS = [['ru', 'Русский'], ['en', 'English'], ['ar', 'العربية'], ['zh', '中文'], ['es', 'Español'], ['de', 'Deutsch'],
  ['fr', 'Français'], ['kk', 'Қазақша'], ['tr', 'Türkçe'], ['ky', 'Кыргызча'], ['hy', 'Հայերեն'], ['az', 'Azərbaycan']];
const RTL = new Set(['ar']);
// названия упражнений и продуктов переведены на английский; для казахского и кыргызского
// оставляем русские — их чаще знают по-русски
const CONTENT = {kk: null, ky: null, ru: null};

const CYR = /[А-Яа-яЁё]/;
let lang = 'ru', D = null, C = null, RE = [], WORDS = [], obs = null;

export function pickLang() {
  let l = null;
  try { l = localStorage.getItem('lia_lang'); } catch (e) { /* приватный режим */ }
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
function compile(dict) {
  return Object.entries(dict.re || {}).map(([k, v]) => {
    const names = [];
    const src = '^' + esc(k).replace(/\\\{(\d)\\\}/g, (_, n) => { names.push(+n); return '(.+?)'; }) + '$';
    return {re: new RegExp(src, 's'), names, v, key: k};
  }).sort((a, b) => b.key.length - a.key.length);
}

async function loadDict(l) {
  try { return (await import(new URL(`../i18n/${l}.js${new URL(import.meta.url).search}`, import.meta.url).href)).default; } catch (e) { return null; }
}

export async function initI18n() {
  lang = pickLang();
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  if (lang === 'ru') return lang;
  D = await loadDict(lang);
  const cl = lang in CONTENT ? CONTENT[lang] : 'en';
  C = cl ? (cl === lang ? D?.content : (await loadDict(cl))?.content) || null : null;
  if (!D) { lang = 'ru'; document.documentElement.lang = 'ru'; document.documentElement.dir = 'ltr'; return lang; }
  RE = compile(D);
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

// Перевод строки (без пробелов по краям)
export function tr(s) {
  if (!D || !s || !CYR.test(s)) return s;
  const ex = D.exact[s] ?? C?.[s];
  if (ex != null) return fill(ex, []);
  for (const r of RE) {
    const m = s.match(r.re);
    if (m) { const parts = r.names.map((_, i) => tr(m[i + 1].trim())); return fill(r.v, parts); }
  }
  // составная строка: части через « · », «, », «: », « — »
  const seps = s.split(/( · | — | – |: |; |, |\n)/);
  if (seps.length > 1) return seps.map((p, i) => (i % 2 ? sepTr(p) : p.trim() ? p.replace(p.trim(), tr(p.trim())) : p)).join('');
  return words(s);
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
  if (!p || p.closest?.('[translate=no],script,style,textarea') || (p.nodeType === 1 && p.isContentEditable)) return;
  const s = v.trim(), out = tr(s);
  if (out !== s) { SRC.set(n, v); n.nodeValue = v.replace(s, out); }
}
function attr(el, a) {
  const v = el.getAttribute(a);
  if (!v || !CYR.test(v) || el.closest('[translate=no]')) return;
  if (a === 'content' && !(el.tagName === 'META' && /description|title/.test(el.getAttribute('name') || el.getAttribute('property') || ''))) return;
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
