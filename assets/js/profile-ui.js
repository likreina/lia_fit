// Профиль: данные анкеты одним экраном, правка анкеты и настройки сводок.
// Вход не нужен: без ключа GitHub изменения хранятся на этом устройстве.
import {esc, fmt} from './core.js';
import {ACTIVITY, GOALS} from './nutrition.js';
import {EXP, MODES, userName, openOnboard} from './onboard.js';
import {SUM_OPTS} from './summary.js';

let C = null;
const $ = s => document.querySelector(s);
const dD = iso => iso ? iso.split('-').reverse().join('.') : '';
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };

export function initProfile(ctx) {
  C = ctx;
  const root = $('#tab-profile');
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'pf_edit') openOnboard();
    else if (b.dataset.pfsum != null) { C.change({t: 'prof', p: {sumEvery: +b.dataset.pfsum}}); C.flash('Частота сводок сохранена'); }
    else if (b.dataset.pfwg) { C.change({t: 'prof', p: {wgoal: +b.dataset.pfwg}}); C.flash('Цель на неделю сохранена'); }
  });
  renderProfile();
}

export function renderProfile() {
  if (!C) return;
  const P = C.PR(), W = C.W(), B = [...C.B()].filter(m => m.w > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const y = +C.today().slice(0, 4), age = P.by ? y - P.by : null, name = userName();
  const act = ACTIVITY.find(a => a[0] === +P.act), first = B[0], last = B[B.length - 1];
  const wd = [...W].map(w => w.date).sort(), progs = P.programs || [];
  const sum = P.sumEvery ?? 28, wg = +P.wgoal || 3;
  const row = (k, v) => `<div><dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="pfnone">не указано</span>'}</dd></div>`;
  C.setHTML($('#pf_body'), `
  <section class="panel pfcard" aria-labelledby="pf_h">
    <div class="pfhd"><span class="pfav" aria-hidden="true">${esc((name || '☺').slice(0, 1).toUpperCase())}</span>
      <div><h3 id="pf_h">${esc(name || 'Без имени')}</h3><p class="note">${P.onb ? `Анкета заполнена ${esc(dD(P.onb))}` : 'Анкета ещё не заполнена'}</p></div>
      <button type="button" class="primary" id="pf_edit">${P.onb ? 'Изменить анкету' : 'Заполнить анкету'}</button></div>
    <dl class="pfdl">
      ${row('Пол', P.sex === 'f' ? 'женский' : P.sex === 'm' ? 'мужской' : '')}
      ${row('Возраст', age ? `${age} ${plural(age, 'год', 'года', 'лет')}` : '')}
      ${row('Рост', P.h ? `${fmt(P.h)} см` : '')}
      ${row('Вес на старте', first ? `${fmt(first.w)} кг · ${dD(first.date)}` : '')}
      ${row('Вес сейчас', last && last !== first ? `${fmt(last.w)} кг · ${dD(last.date)}` : '')}
      ${row('Цель', GOALS[P.goal] || '')}
      ${row('Активность', act ? `${act[1]}: ${act[2]}` : '')}
      ${row('Опыт', (EXP.find(e => e[0] === P.exp) || [])[1] || '')}
      ${row('Как тренируюсь', (MODES.find(e => e[0] === P.mode) || [])[1] || '')}
    </dl>
    <p class="note">Имя хранится только на этом устройстве. Замеры и вес правятся в разделе <a href="#body">«Вес и замеры»</a>.</p>
  </section>
  <section class="panel pfset" aria-labelledby="pf_sh"><h3 id="pf_sh">Настройки</h3>
    <p class="ovl" id="pf_wgl">Тренировок в неделю — цель</p>
    <div class="chips pfchips" role="group" aria-labelledby="pf_wgl">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" class="chip" data-pfwg="${n}" aria-pressed="${n === wg}">${n}</button>`).join('')}</div>
    <p class="ovl" id="pf_sl">Как часто показывать сводку</p>
    <div class="chips pfchips" role="group" aria-labelledby="pf_sl">${SUM_OPTS.map(([v, n]) => `<button type="button" class="chip" data-pfsum="${v}" aria-pressed="${v === sum}">${esc(n)}</button>`).join('')}</div>
    <p class="note">Сводка появится на главной: тренировки, тоннаж, рост силы и рекорды за период. Итоги программы показываются в её конце в любом случае.</p>
  </section>
  <section class="panel pfstat" aria-labelledby="pf_th"><h3 id="pf_th">В дневнике</h3>
    <dl class="pfdl">
      ${row('Тренировок', W.length ? String(W.length) : '')}
      ${row('Первая', wd.length ? dD(wd[0]) : '')}
      ${row('Последняя', wd.length ? dD(wd[wd.length - 1]) : '')}
      ${row('Программ', progs.length ? `${progs.length}: ${progs.map(p => p.name).join(', ')}` : '')}
    </dl>
  </section>`);
}
