// Страница «Калькулятор 1ПМ»: та же формула, что в дневнике (core.js → engine/rep-curve.js).
import {repFactor} from './engine/rep-curve.js';

const MAX_REPS = 10; // как E1_MAX в core.js: на длинных подходах оценка завышает максимум
const w = document.getElementById('w'), r = document.getElementById('r');
const out = document.getElementById('orm'), warn = document.getElementById('warn'), body = document.getElementById('tbl');
const lang = document.documentElement.lang;
const num = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, {maximumFractionDigits: 1});

function show() {
  // только обычная запись числа: Number() принял бы и «1e3», и «0x10»
  const wt = w.value.trim(), rt = r.value.trim();
  const weight = /^\d+([.,]\d+)?$/.test(wt) ? Number(wt.replace(',', '.')) : NaN, reps = /^\d+$/.test(rt) ? Number(rt) : NaN;
  const okWeight = weight > 0 && weight <= 1000, okReps = reps >= 1 && reps <= MAX_REPS;
  const ok = okWeight && okReps;
  for (const [input, good] of [[w, okWeight], [r, okReps]]) {
    input.setAttribute('aria-invalid', String(!good));
    if (good) input.removeAttribute('aria-describedby'); else input.setAttribute('aria-describedby', 'warn');
  }
  const orm = ok ? weight * repFactor(reps) : 0;
  warn.hidden = ok;
  out.textContent = ok ? num.format(orm) : '—';
  body.replaceChildren(...Array.from({length: MAX_REPS}, (_, i) => {
    const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
    th.scope = 'row';
    th.textContent = String(i + 1);
    td.textContent = ok ? num.format(orm / repFactor(i + 1)) : '—';
    tr.append(th, td);
    return tr;
  }));
}
document.getElementById('calc').addEventListener('input', show);
document.getElementById('calc').addEventListener('submit', e => e.preventDefault());
for (const a of document.querySelectorAll('a[data-lang-link]')) a.addEventListener('click', () => {
  try { localStorage.setItem('lia_lang', a.dataset.langLink); } catch (e) { /* приватный режим */ }
});
// дневник и пример открываются на языке этой страницы, пока человек не выбрал язык сам
for (const a of document.querySelectorAll('a[href*="app/"]')) a.addEventListener('click', () => {
  try { if (!localStorage.getItem('lia_lang')) localStorage.setItem('lia_lang', document.documentElement.lang); } catch (e) { /* приватный режим */ }
});
show();

// меню на телефоне — как на главной
const menu = document.getElementById('menu'), btn = document.getElementById('menuBtn');
btn.addEventListener('click', () => btn.setAttribute('aria-expanded', String(menu.classList.toggle('on'))));
