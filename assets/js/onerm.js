// Страница «Калькулятор 1ПМ»: та же формула, что в дневнике (core.js → engine/rep-curve.js).
import {repFactor} from './engine/rep-curve.js';

const MAX_REPS = 10; // как E1_MAX в core.js: на длинных подходах оценка завышает максимум
const w = document.getElementById('w'), r = document.getElementById('r');
const out = document.getElementById('orm'), warn = document.getElementById('warn'), body = document.getElementById('tbl');
const lang = document.documentElement.lang;
const num = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, {maximumFractionDigits: 1});

function show() {
  const weight = Number(w.value.trim().replace(',', '.')), reps = Number(r.value.trim());
  const ok = weight > 0 && weight <= 1000 && Number.isInteger(reps) && reps >= 1 && reps <= MAX_REPS;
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
show();
