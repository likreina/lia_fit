// Поле даты в формате языка приложения (V-07). Системный выбор даты сохраняется: само <input type=date>
// остаётся на месте и принимает нажатия, но его текст скрыт — поверх показывается дата по языку
// приложения («10 дек. 2026» / «10 Dec 2026»), а не по языку браузера (12/10/2026 читается как 12 октября).
import {locale} from './i18n.js';

const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
let fmt = null, fmtLoc = '';
const F = () => { const l = locale(); if (l !== fmtLoc) { fmtLoc = l; fmt = new Intl.DateTimeFormat(l, {day: 'numeric', month: 'short', year: 'numeric'}); } return fmt; };

export function dateText(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  return m ? F().format(new Date(+m[1], +m[2] - 1, +m[3])) : '';
}

function paint(inp) { const t = inp._dtxt; if (t) t.textContent = dateText(desc.get.call(inp));
  // По макету «Питание» дата без «г.».
  if (t && inp.dataset.dateShort !== undefined) t.textContent = t.textContent.replace(/\sг\.$/, ''); inp.classList.toggle('dset', !!t?.textContent); }

export function enhanceDate(inp) {
  if (inp._dtxt || inp.type !== 'date') return;
  const wrap = document.createElement('span'); wrap.className = 'dwrap';
  const txt = document.createElement('span'); txt.className = 'dtxt'; txt.setAttribute('aria-hidden', 'true');
  inp.replaceWith(wrap); wrap.append(txt, inp); inp._dtxt = txt; inp.classList.add('dloc');
  // значение часто ставится из кода без события — перехватываем запись, чтобы подпись не отставала
  Object.defineProperty(inp, 'value', {configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); paint(this); }});
  for (const ev of ['input', 'change']) inp.addEventListener(ev, () => paint(inp));
  paint(inp);
}

export function enhanceDates(root = document) { for (const i of root.querySelectorAll('input[type=date]')) enhanceDate(i); }
// после смены языка — перерисовать подписи
export function repaintDates() { for (const i of document.querySelectorAll('input.dloc')) paint(i); }
// поля, которые появляются позже (опросник программы, цикл, обзор), — тоже
export function watchDates() {
  enhanceDates();
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches('input[type=date]')) enhanceDate(n); else if (n.firstElementChild) enhanceDates(n); } })
    .observe(document.body, {childList: true, subtree: true});
}
