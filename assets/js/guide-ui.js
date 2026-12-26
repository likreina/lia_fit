// Раздел «Гид»: главная, рубрика, статья, частые вопросы и поиск (#guide?s=…&a=…&q=…).
// Тексты — в assets/js/guide/content-<язык>.js (scripts/guide-content.mjs), слово в слово из файлов владельца,
// поэтому всё, что рисует этот модуль, помечено translate="no". Из окон и активной тренировки
// материал открывается поверх них (#gdv), чтобы не закрывать начатое.
import {esc} from './core.js';
import {getLang} from './i18n.js';

const CONTENT = {ru: () => import('./guide/content-ru.js'), en: () => import('./guide/content-en.js'), de: () => import('./guide/content-de.js')};
const plural = (lang, n, forms) => {
  const form = new Intl.PluralRules(lang).select(n);
  return `${n} ${forms[form] ?? forms.other}`;
};
// Подписи утверждены вместе с текстами (раздел «Подписи интерфейса»).
export const LABELS = {
  ru: {guide: 'Гид', back: 'Назад', search: 'Поиск по Гиду', clear: 'Очистить поиск', rubrics: 'Рубрики',
    all: (k, n) => `Все ${plural('ru', n, k === 'use' ? {one: 'материал', few: 'материала', other: 'материалов'} : {one: 'статья', few: 'статьи', other: 'статей'})} ›`,
    questions: n => plural('ru', n, {one: 'вопрос', few: 'вопроса', other: 'вопросов'}),
    count: (k, i, n) => `${k === 'use' ? 'материал' : 'статья'} ${i} из ${n}`, faqKicker: 'Рубрика «Частые вопросы»',
    found: n => `Нашлось: ${n}`, empty: 'Ничего не нашлось. Попробуй другое слово.', inArticle: 'В статье', prevCard: 'Предыдущая', nextCard: 'Следующая',
    short: 'Коротко', related: 'Связанные', terms: 'Ответственность и условия'},
  en: {guide: 'Guide', back: 'Back', search: 'Search the Guide', clear: 'Clear search', rubrics: 'Topics',
    all: (k, n) => `All ${plural('en', n, k === 'use' ? {one: 'piece', other: 'pieces'} : {one: 'article', other: 'articles'})} ›`,
    questions: n => plural('en', n, {one: 'question', other: 'questions'}),
    count: (k, i, n) => `${k === 'use' ? 'piece' : 'article'} ${i} of ${n}`, faqKicker: 'Topic “FAQ”',
    found: n => `Found: ${n}`, empty: 'Nothing found. Try another word.', inArticle: 'In this article', prevCard: 'Previous', nextCard: 'Next',
    short: 'In short', related: 'Related', terms: 'Responsibility and terms'},
  de: {guide: 'Guide', back: 'Zurück', search: 'Guide durchsuchen', clear: 'Suche leeren', rubrics: 'Rubriken',
    all: (k, n) => `Alle ${plural('de', n, k === 'use' ? {one: 'Beitrag', other: 'Beiträge'} : {one: 'Artikel', other: 'Artikel'})} ›`,
    questions: n => plural('de', n, {one: 'Frage', other: 'Fragen'}),
    count: (k, i, n) => `${k === 'use' ? 'Beitrag' : 'Artikel'} ${i} von ${n}`, faqKicker: 'Rubrik „Häufige Fragen“',
    found: n => `Gefunden: ${n}`, empty: 'Nichts gefunden. Versuch ein anderes Wort.', inArticle: 'In diesem Artikel', prevCard: 'Vorheriger', nextCard: 'Nächster',
    short: 'Kurz gesagt', related: 'Verwandte Texte', terms: 'Verantwortung und Bedingungen'},
};
const RUBRICS = ['use', 'progress', 'recovery', 'faq'];
const FAQ = 24;
// Кнопки «?» у сложных полей (data-help).
export const HELP_TARGETS = {start: {a: 2}, step: {a: 6, to: 'table'}, advice: {a: 6}, program: {a: 7}, cycle: {a: 35}};

const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
const plain = s => s.replace(/\*\*/g, '');
// Ровно один символ на символ: позиции совпадения в нормализованной строке равны позициям в исходной.
export const norm = s => s.replace(/[\s\S]/g, c => { const l = c.toLowerCase(); return l === 'ё' ? 'е' : l.length === 1 ? l : c; });

const blockText = b => b.v && !Array.isArray(b.v) ? [b.v]
  : b.t === 'cards' ? b.v.map(([title, rest]) => `${title} — ${rest}`)
    : b.t === 'table' ? [b.head, ...b.rows].map(r => r.filter(Boolean).join(' · '))
      : b.t === 'faq' ? [b.q, b.a] : b.v;
const bodyText = x => [...x.blocks.flatMap(blockText), x.short, x.doctor].filter(Boolean).map(plain);

export function search(data, query) {
  const q = norm(query.trim());
  if (!q) return [];
  const hits = [];
  for (const k of RUBRICS) for (const n of data.order[k]) {
    const x = data.texts[n];
    const body = bodyText(x);
    if (![x.title, x.sub, ...body].some(s => norm(s).includes(q))) continue;
    const sentence = body.flatMap(s => s.split(/(?<=[.!?…])\s+/)).find(s => norm(s).includes(q)) || x.sub || body[0] || '';
    hits.push({n, sentence});
  }
  return hits;
}
export function mark(text, query) {
  const q = norm(query.trim()), low = norm(text);
  let out = '', from = 0;
  for (let i = low.indexOf(q); q && i >= 0; i = low.indexOf(q, from)) {
    out += esc(text.slice(from, i)) + `<b>${esc(text.slice(i, i + q.length))}</b>`;
    from = i + q.length;
  }
  return out + esc(text.slice(from));
}

const address = state => {
  const p = new URLSearchParams();
  for (const k of ['s', 'a', 'q']) if (state[k]) p.set(k, state[k]);
  return '#guide' + (p.size ? '?' + p : '');
};
export function readState(hash) {
  const p = new URLSearchParams(hash.split('?')[1]);
  return {s: p.get('s') || '', a: +p.get('a') || 0, q: p.get('q') || ''};
}

const chips = (data, L, current) => `<nav class="gd-chips" aria-label="${esc(L.rubrics)}">${RUBRICS.map(k =>
  `<a href="${address({s: k})}"${k === current ? ' aria-current="true"' : ''}>${esc(data.cats[k])}</a>`).join('')}</nav>`;
const chevron = '<span class="gd-go" aria-hidden="true">›</span>';
// Заголовок: короткие слова через дефис («дроп-сет») не разрываются по дефису.
const heading = text => esc(text).replace(/[^\s-]+-[^\s-]+/g, w => (w.length <= 14 ? `<span class="gd-nw">${w}</span>` : w));
const card = (data, n, i) => `<li><a class="gd-card" href="${address({a: n})}"><span class="gd-num">${i + 1}</span><span class="gd-cardtext"><b>${heading(data.texts[n].title)}</b><small>${esc(data.texts[n].sub)}</small></span>${chevron}</a></li>`;
const relatedHTML = (data, L, list) => !list.length ? '' : `<section class="gd-related" id="gd-related" tabindex="-1"><h2>${esc(L.related)}</h2><ul>${list.map(n =>
  `<li><a class="gd-card" href="${address({a: n})}"><span class="gd-cardtext"><b>${heading(data.texts[n].title)}</b><small>${esc(data.cats[data.texts[n].cat])}</small></span>${chevron}</a></li>`).join('')}</ul></section>`;
const backLink = (href, label, attrs = '') => `<a class="gd-back" href="${href}"${attrs}>‹ ${esc(label)}</a>`;

export function homeHTML(data, L) {
  const block = k => `<section class="gd-block"><h2>${esc(data.cats[k])}</h2><ul class="gd-cards gd-preview">${data.order[k].slice(0, 4).map((n, i) => card(data, n, i)).join('')}</ul><a class="gd-all" href="${address({s: k})}">${esc(L.all(k, data.order[k].length))}</a></section>`;
  const count = data.texts[FAQ].blocks.filter(b => b.t === 'faq').length;
  return `${chips(data, L)}${['use', 'progress', 'recovery'].map(block).join('')}
    <section class="gd-block"><h2>${esc(data.cats.faq)}</h2><ul class="gd-cards"><li><a class="gd-card" href="${address({s: 'faq'})}"><span class="gd-cardtext"><b>${esc(data.cats.faq)}</b><small>${esc(L.questions(count))}</small></span>${chevron}</a></li></ul></section>
    <a class="gd-terms" href="#terms">${esc(L.terms)}</a>`;
}
export function rubricHTML(data, L, k) {
  return `${backLink('#guide', L.guide)}<h1 tabindex="-1">${esc(data.cats[k])}</h1><p class="gd-mute">${esc(data.catDesc[k])}</p>
    ${chips(data, L, k)}<ul class="gd-cards">${data.order[k].map((n, i) => card(data, n, i)).join('')}</ul>`;
}
export function faqHTML(data, L) {
  const x = data.texts[FAQ];
  const titles = new Map(Object.values(data.texts).filter(y => y.n !== FAQ).map(y => [y.title, y.n]));
  const linked = s => inline(s).replace(/([«“„])([^«»“”„]+)([»”“])/g, (all, open, title, close) => {
    const n = titles.get(title.replace(/&#39;/g, "'"));
    return n ? `<a href="${address({a: n})}">${open}${title}${close}</a>` : all;
  });
  return `${backLink('#guide', L.guide)}${chips(data, L, 'faq')}
    <p class="gd-mute gd-kicker">${esc(L.faqKicker)}</p><h1 tabindex="-1">${esc(data.cats.faq)}</h1>
    <div class="gd-faq">${x.blocks.map(b => `<details><summary>${esc(b.q)}</summary><p>${linked(b.a)}</p></details>`).join('')}</div>
    ${relatedHTML(data, L, x.related)}`;
}
export function resultsHTML(data, L, q) {
  const hits = search(data, q);
  return `<p class="gd-mute gd-found" aria-live="polite">${hits.length ? esc(L.found(hits.length)) : ''}</p>${hits.length
    ? `<ul class="gd-results">${hits.map(h => `<li><a class="gd-card" href="${address({a: h.n === FAQ ? 0 : h.n, s: h.n === FAQ ? 'faq' : ''})}"><span class="gd-cardtext"><span class="gd-tag">${esc(data.cats[data.texts[h.n].cat])}</span><b>${esc(data.texts[h.n].title)}</b><small>${mark(h.sentence, q)}</small></span></a></li>`).join('')}</ul>`
    : `<p class="gd-empty" role="status">${esc(L.empty)}</p>${chips(data, L)}`}`;
}

const imageURL = (lang, name) => {
  const u = new URL(`../img/guide/${lang}/${name}.svg`, import.meta.url);
  u.search = new URL(import.meta.url).search;
  return u.href;
};
const figure = (lang, x) => `<figure class="gd-fig">${['light', 'dark'].map(theme =>
  `<picture class="gd-${theme}"><source media="(max-width:600px)" srcset="${esc(imageURL(lang, `${x.n}-m-${theme}`))}"><img src="${esc(imageURL(lang, `${x.n}-${theme}`))}" alt="${esc(x.alt)}" width="560" height="300" loading="lazy"></picture>`).join('')}</figure>`;

function blockHTML(b, id) {
  if (b.t === 'h') return `<h2 id="${id}" tabindex="-1">${inline(b.v)}</h2>`;
  if (b.t === 'p') return `<p>${inline(b.v)}</p>`;
  if (b.t === 'ol') return `<ol class="gd-steps">${b.v.map(s => `<li>${inline(s)}</li>`).join('')}</ol>`;
  if (b.t === 'ul') return `<ul class="gd-dots">${b.v.map(s => `<li>${inline(s)}</li>`).join('')}</ul>`;
  if (b.t === 'cards') return `<ul class="gd-defs">${b.v.map(([title, rest]) => `<li><b>${inline(title)}</b><span>${inline(rest)}</span></li>`).join('')}</ul>`;
  if (b.t === 'table') return `<div class="gd-table" tabindex="0" id="gd-table"><table><thead><tr>${b.head.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, i) => (i ? `<td>${inline(c)}</td>` : `<th scope="row">${inline(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<div class="gd-diary"><span aria-hidden="true">S</span><p>${inline(b.v)}</p></div>`;
}

export function articleHTML(data, L, lang, n) {
  const x = data.texts[n], k = x.cat, list = data.order[k], i = list.indexOf(n);
  const prev = data.texts[list[i - 1]], next = data.texts[list[i + 1]];
  // Схема — сразу после первого абзаца; если абзацев нет, в конце текста.
  const at = x.blocks.findIndex(b => b.t === 'p');
  const body = x.blocks.map((b, j) => blockHTML(b, `gd-s${j}`));
  body.splice(at < 0 ? body.length : at + 1, 0, figure(lang, x));
  const anchors = [...x.blocks.flatMap((b, j) => (b.t === 'h' ? [[`gd-s${j}`, plain(b.v)]] : [])), ['gd-short', L.short], ...(x.related.length ? [['gd-related', L.related]] : [])];
  const jumps = anchors.map(([id, label]) => `<button type="button" data-gjump="${id}">${esc(label)}</button>`).join('');
  const arrow = (y, glyph, label) => (y ? `<a class="gd-arrow" href="${address({a: y.n})}" aria-label="${esc(`${label}: ${y.title}`)}">${glyph}</a>` : '');
  const rail = RUBRICS.map(r => `<a class="gd-railhead" href="${address({s: r})}"${r === k ? ' aria-current="true"' : ''}>${esc(data.cats[r])}</a>${r !== k ? '' : `<ol>${list.map((m, j) => `<li><a href="${address({a: m})}"${m === n ? ' aria-current="page"' : ''}><span>${j + 1}</span>${esc(data.texts[m].title)}</a></li>`).join('')}</ol>`}`).join('');
  return `<div class="gd-bar">${backLink(address({s: k}), data.cats[k])}${arrow(prev, '‹', L.prevCard)}${arrow(next, '›', L.nextCard)}</div>
    <div class="gd-progress" aria-hidden="true"><i style="width:${((i + 1) / list.length) * 100}%"></i></div>
    <div class="gd-article">
      <nav class="gd-rail" aria-label="${esc(data.cats[k])}">${backLink('#guide', L.guide)}${rail}</nav>
      <article>
        <div class="gd-head"><p class="gd-meta"><span class="gd-tag">${esc(data.cats[k])}</span> <span>${esc(L.count(k, i + 1, list.length))}</span></p>
          <h1 tabindex="-1">${heading(x.title)}</h1><p class="gd-sub">${esc(x.sub)}</p></div>
        <div class="gd-anchors"><span>${esc(L.inArticle)}:</span>${jumps}</div>
        <div class="gd-body">${body.join('')}</div>
        <div class="gd-short" id="gd-short" tabindex="-1"><span>${esc(L.short)}</span><p>${inline(x.short)}</p></div>
        ${relatedHTML(data, L, x.related)}
        ${x.doctor ? `<p class="gd-doctor">${esc(x.doctor)}</p>` : ''}
        <nav class="gd-pages">${prev ? `<a href="${address({a: prev.n})}"><span>‹ ${esc(L.prevCard)}</span><b>${heading(prev.title)}</b></a>` : '<i></i>'}${next ? `<a class="gd-next" href="${address({a: next.n})}"><span>${esc(L.nextCard)} ›</span><b>${heading(next.title)}</b></a>` : ''}</nav>
      </article>
      <aside class="gd-toc"><p>${esc(L.inArticle)}</p>${jumps}</aside>
    </div>`;
}

let C = null, data = null, loaded = '', loading = null;
const $ = s => document.querySelector(s);
const lang = () => (CONTENT[getLang()] ? getLang() : 'en');
async function load() {
  const l = lang();
  if (loaded === l) return data;
  loading ||= CONTENT[l]().then(m => { data = m.default; loaded = l; return data; }).finally(() => { loading = null; });
  return loading;
}

const viewHTML = state => {
  const L = LABELS[loaded];
  if (state.a === FAQ || (!state.a && state.s === 'faq')) return faqHTML(data, L);
  if (state.a && data.texts[state.a]) return articleHTML(data, L, loaded, state.a);
  if (data.order[state.s]) return rubricHTML(data, L, state.s);
  return homeHTML(data, L);
};

function jump(root, id) {
  const el = root.querySelector('#' + id);
  if (!el) return;
  el.scrollIntoView({block: 'start', behavior: 'instant'});
  el.focus({preventScroll: true});
}

let shown = null;
/** Рисует экран «Гида» по адресу. Вызывается при каждой отрисовке, пока открыт раздел. */
export async function renderGuide() {
  const root = $('#tab-guide');
  if (document.documentElement.dataset.tab !== 'guide') { shown = null; return; }
  await load().catch(() => null);
  if (!data) { $('#gd').textContent = '…'; return; }
  if (document.documentElement.dataset.tab !== 'guide') return;
  const L = LABELS[loaded], input = $('#gq'), state = readState(location.hash);
  const q = input.value.trim() ? input.value : '';
  const home = !state.a && !state.s;
  const key = `${loaded}|${address({s: state.s, a: state.a})}|${home ? q : ''}`;
  if (key === shown) return;
  const typing = shown !== null && shown.startsWith(`${loaded}|#guide|`) && home;
  shown = key;
  root.dataset.view = home ? (q ? 'search' : 'home') : state.a && state.a !== FAQ ? 'article' : state.s === 'faq' || state.a === FAQ ? 'faq' : 'rubric';
  $('#gdtop').hidden = $('#gdsearch').hidden = !home;
  $('#gdtop .gd-h1').textContent = L.guide;
  $('#gdback').textContent = '‹ ' + L.back;
  input.placeholder = L.search;
  input.setAttribute('aria-label', L.search);
  $('#gdclear').setAttribute('aria-label', L.clear);
  $('#gdclear').hidden = !q;
  $('#gd').innerHTML = home && q ? resultsHTML(data, L, q) : viewHTML(state);
  document.title = `${state.a && data.texts[state.a] ? data.texts[state.a].title : data.order[state.s] ? data.cats[state.s] : L.guide} · STREBIVO`;
  if (!typing && state.a) {
    const to = shown && C.pendingJump();
    if (to) requestAnimationFrame(() => jump($('#gd'), 'gd-' + to));
  }
}

let pending = '';
/** Открывает материал. Из окна или активной тренировки — поверх него, иначе переходит в раздел. */
export async function openGuide(id) {
  if (id === 'terms') {
    // Из открытой карточки страница условий показывается поверх неё: копия уже переведённой страницы.
    if (!document.querySelector('.ov.on')) { location.hash = 'terms'; return; }
    const v = $('#gdv');
    v.querySelector('#gdvbody').innerHTML = [...$('#tab-terms .wrap').children].filter(el => !el.matches('.gd-back')).map(el => el.outerHTML).join('');
    v.querySelector('.dlg').scrollTop = 0;
    C.openOv(v);
    requestAnimationFrame(() => v.querySelector('h1, .gd-h1')?.focus({preventScroll: true}));
    return;
  }
  const target = HELP_TARGETS[id];
  if (!target) return;
  if (!document.querySelector('.ov.on')) {
    pending = target.to || '';
    const next = address(target);
    if (location.hash === next) { if (pending) jump($('#gd'), 'gd-' + C.pendingJump()); } else location.hash = next;
    return;
  }
  await load();
  const v = $('#gdv');
  show({a: target.a, s: ''});
  C.openOv(v);
  requestAnimationFrame(() => (target.to ? jump(v, 'gd-' + target.to) : v.querySelector('h1, .gd-h1')?.focus({preventScroll: true})));
}
function show(state) {
  const v = $('#gdv'), L = LABELS[loaded];
  v.querySelector('.gd-close').setAttribute('aria-label', L.back);
  v.querySelector('#gdvbody').innerHTML = viewHTML(state);
  v.setAttribute('aria-label', L.guide);
  v.querySelector('.dlg').scrollTop = 0;
}

export function initGuide(ctx) {
  C = {...ctx, pendingJump: () => { const p = pending; pending = ''; return p; }};
  const input = $('#gq');
  input.addEventListener('input', renderGuide);
  $('#gdclear').addEventListener('click', () => {
    input.value = '';
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.focus();
  });
  $('#gdback').addEventListener('click', () => (history.length > 1 ? history.back() : (location.hash = 'progress')));
  document.addEventListener('click', e => {
    const help = e.target.closest('[data-help]');
    if (help && !help.closest('#lv')) { e.preventDefault(); openGuide(help.dataset.help); return; }
    const to = e.target.closest('[data-gjump]');
    if (to) jump(to.closest('#gdv, #tab-guide'), to.dataset.gjump);
  });
  // Ссылки внутри открытого поверх материала листают его же, не уводя из окна.
  $('#gdv').addEventListener('click', e => {
    const a = e.target.closest('a[href^="#guide"]');
    if (!a) return;
    e.preventDefault();
    const state = readState(a.hash);
    if (!state.a && !state.s) { C.dismiss($('#gdv')); return; }
    show(state);
    $('#gdv h1')?.focus({preventScroll: true});
  });
}
