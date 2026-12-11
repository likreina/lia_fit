// Шаги за день и «другие» тренировки (кардио, йога, плавание…) со справочником.
// Хранятся в анкете data.json (profile.steps, profile.acts) отдельными операциями stp / aup / adel.
import {esc, fmt, num, dLong, dShort} from './core.js';
import {SPORTS, KIND_SPORT, sportOf, fromAct, validate, totals, parseTime, mmss, mySports} from './session.js';

let C = null, aEdit = null;
const $ = s => document.querySelector(s);
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const nf = n => Math.round(n).toLocaleString('ru-RU');

// Справочник: MET по интенсивности (Compendium of Physical Activities), dist — есть ли дистанция
export const ACTS = [
  {k: 'walk', i: '🚶', n: 'Быстрая ходьба', met: [3, 3.8, 5], dist: true, d: 'Самая щадящая кардионагрузка: подходит каждый день, в том числе в дни восстановления.', t: 'Темп, при котором можно говорить, но не петь. Удобная обувь, спина прямая.'},
  {k: 'nordic', i: '🥢', n: 'Скандинавская ходьба', met: [4, 4.8, 6], dist: true, d: 'Ходьба с палками: подключает руки и спину, меньше нагружает колени.', t: 'Палки по росту (рост × 0,68), толчок назад, а не вниз.'},
  {k: 'run', i: '🏃', n: 'Бег', met: [7, 9.8, 11.5], dist: true, d: 'Выносливость, сердце, расход калорий. Нагрузка на суставы выше, чем у ходьбы.', t: 'Начинай с чередования бега и ходьбы, прибавляй объём не больше 10 % в неделю.'},
  {k: 'bike', i: '🚴', n: 'Велосипед / велотренажёр', met: [4, 6.8, 10], dist: true, d: 'Кардио без ударной нагрузки, хорошо для ног и ягодиц.', t: 'Седло на высоте, при которой нога почти выпрямлена внизу.'},
  {k: 'ellip', i: '〰️', n: 'Эллипс', met: [4.5, 5.5, 7.5], d: 'Мягкое кардио для всего тела, щадит колени и спину.', t: 'Не наваливайся на поручни — держи корпус ровно.'},
  {k: 'row', i: '🚣', n: 'Гребной тренажёр', met: [4.8, 7, 8.5], dist: true, d: 'Кардио, в котором работают ноги, спина и руки.', t: 'Сначала толчок ногами, потом корпус, в конце — руки.'},
  {k: 'stairs', i: '🪜', n: 'Степпер / лестница', met: [4, 6.5, 9], d: 'Сильная нагрузка на ягодицы и бёдра, быстро поднимает пульс.', t: 'Ставь стопу целиком, не опирайся на поручни.'},
  {k: 'swim', i: '🏊', n: 'Плавание', met: [5, 7, 9.8], dist: true, d: 'Всё тело без нагрузки на суставы, хорошо для спины.', t: 'Чередуй стили, следи за дыханием.'},
  {k: 'hiit', i: '⚡', n: 'Интервальная (HIIT)', met: [6, 8, 10], d: 'Короткие интенсивные отрезки с отдыхом: экономит время, сильно нагружает.', t: 'Не чаще 2–3 раз в неделю и не в дни тяжёлых ног.'},
  {k: 'func', i: '🔥', n: 'Функциональная / кроссфит', met: [5, 6.5, 8], d: 'Смешанные движения с весом тела и снарядами, выносливость и сила.', t: 'Техника важнее скорости, особенно в рывковых движениях.'},
  {k: 'yoga', i: '🧘', n: 'Йога', met: [2.3, 3, 4], d: 'Гибкость, баланс, дыхание и восстановление.', t: 'Без боли в суставах; на «лёгкой неделе» цикла — спокойные практики.'},
  {k: 'pilates', i: '🤸', n: 'Пилатес', met: [2.8, 3.5, 4.5], d: 'Мышцы кора и осанка, контроль движения.', t: 'Медленно и под контролем, дыхание не задерживай.'},
  {k: 'stretch', i: '🙆', n: 'Растяжка / МФР', met: [2, 2.3, 2.8], d: 'Подвижность и восстановление после силовых.', t: 'Тянись до лёгкого натяжения, держи 20–40 секунд.'},
  {k: 'dance', i: '💃', n: 'Танцы', met: [4, 5.5, 7.8], d: 'Кардио с координацией и хорошим настроением.', t: 'Разминай стопы и голеностопы.'},
  {k: 'box', i: '🥊', n: 'Бокс / единоборства', met: [5.5, 7.8, 10], d: 'Кардио, координация, сила рук и корпуса.', t: 'Бинты и перчатки, удар идёт от ног и корпуса.'},
  {k: 'tennis', i: '🎾', n: 'Теннис / падел', met: [5, 7, 8], d: 'Игровое кардио с рывками и поворотами.', t: 'Разминай плечи и колени перед игрой.'},
  {k: 'team', i: '⚽', n: 'Командные игры', met: [5, 7, 9], d: 'Футбол, волейбол, баскетбол — кардио и ловкость.', t: 'Следи за голеностопами и коленями при прыжках.'},
  {k: 'ski', i: '⛷️', n: 'Лыжи / сноуборд', met: [5, 7, 9], dist: true, d: 'Выносливость и сильные ноги.', t: 'Первые спуски — разминочные.'},
  {k: 'rope', i: '➰', n: 'Скакалка', met: [8, 10, 12], d: 'Очень интенсивное кардио и работа икр.', t: 'Прыгай на носках, невысоко.'},
  {k: 'other', i: '✨', n: 'Другое', met: [3, 5, 7], d: 'Любая активность, которой нет в списке.', t: 'Опиши её в заметке.'},
];
const LVL = [['low', 'Лёгкая'], ['mid', 'Средняя'], ['high', 'Высокая']];
const actOf = k => ACTS.find(a => a.k === k) || ACTS[ACTS.length - 1];
// ккал с часов важнее оценки по MET
export const actKcal = (a, kg) => { if (a.kcal > 0) return a.kcal; const t = actOf(a.type), li = Math.max(0, LVL.findIndex(l => l[0] === a.lvl)); return kg && a.min ? Math.round(t.met[li] * kg * a.min / 60) : null; };
export const stepGoal = P => +P.stepGoal || 8000;
export const stepKcal = (n, kg) => Math.round(n * 0.57 * (kg || 70) / 1000);

export function initActivity(ctx) {
  C = ctx;
  fillTypes();
  $('#a_rpe').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button type="button" class="chip" data-arpe="${n}" aria-pressed="false" title="${RPE_T[n]}">${n}</button>`).join('');
  $('#a_rpe').addEventListener('click', e => { const b = e.target.closest('[data-arpe]'); if (b) { const was = b.getAttribute('aria-pressed') === 'true'; for (const x of b.parentElement.children) x.setAttribute('aria-pressed', !was && x === b); } });
  $('#a_blk').addEventListener('click', onBlkClick);
  $('#a_blk').addEventListener('input', sumBlk);
  $('#a_lvl').innerHTML = LVL.map(([k, n]) => `<button type="button" class="chip" data-alvl="${k}" aria-pressed="${k === 'mid'}">${n}</button>`).join('');
  $('#a_lvl').addEventListener('click', e => { const b = e.target.closest('[data-alvl]'); if (b) for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); });
  $('#a_type').addEventListener('change', syncDist);
  $('#aform').addEventListener('submit', e => { e.preventDefault(); saveAct(); });
  $('#a_cancel').onclick = () => resetAct();
  $('#tab-other').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.aed) editAct(b.dataset.aed);
    else if (b.dataset.adel) { const a = (C.PR().acts || []).find(x => x.id === b.dataset.adel); C.change({t: 'adel', id: b.dataset.adel}); C.flash('Запись удалена', a ? {label: 'Вернуть', fn: () => C.change({t: 'aup', a})} : undefined); }
    else if (b.dataset.aref) { $('#a_type').value = b.dataset.aref; syncDist(); $('#aform').scrollIntoView({behavior: 'smooth', block: 'center'}); $('#a_min').focus({preventScroll: true}); }
  });
  $('#sform2').addEventListener('submit', e => { e.preventDefault(); saveSteps(); });
  $('#tab-steps').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sadd) { const v = (num($('#s_n').value) || 0) + +b.dataset.sadd; $('#s_n').value = v; }
    else if (b.dataset.sgoal) C.change({t: 'prof', p: {stepGoal: +b.dataset.sgoal}});
    else if (b.dataset.sed) { $('#s_d').value = b.dataset.sed; $('#s_n').value = (C.PR().steps || {})[b.dataset.sed] || ''; $('#s_n').focus(); }
    else if (b.dataset.sdel) { const d = b.dataset.sdel, n = (C.PR().steps || {})[d]; C.change({t: 'stp', date: d, n: 0}); C.flash('Запись удалена', {label: 'Вернуть', fn: () => C.change({t: 'stp', date: d, n})}); }
  });
  $('#s_d').addEventListener('change', () => { $('#s_n').value = (C.PR().steps || {})[$('#s_d').value] || ''; });
  resetAct();
  $('#s_d').value = C.today();
}

const RPE_T = {1: 'совсем легко', 2: 'легко', 3: 'спокойно', 4: 'умеренно', 5: 'ощутимо', 6: 'тяжеловато', 7: 'тяжело', 8: 'очень тяжело', 9: 'почти предел', 10: 'предел'};
const SWIM = [['free', 'вольный стиль'], ['breast', 'брасс'], ['back', 'на спине'], ['fly', 'баттерфляй'], ['im', 'комплекс']];
// виды в списке: сначала виды спорта из профиля, потом остальные
function fillTypes() {
  const mine = new Set(C ? mySports(C.PR()).map(s => s.id) : []), cur = $('#a_type').value;
  const grp = SPORTS.filter(s => s.id !== 'strength').map(s => [s, ACTS.filter(a => KIND_SPORT[a.k] === s.id)]).filter(([, L]) => L.length)
    .sort((a, b) => (mine.has(b[0].id) ? 1 : 0) - (mine.has(a[0].id) ? 1 : 0));
  $('#a_type').innerHTML = grp.map(([s, L]) => `<optgroup label="${esc(s.n)}">${L.map(a => `<option value="${a.k}">${esc(a.n)}</option>`).join('')}</optgroup>`).join('');
  if (cur && ACTS.some(a => a.k === cur)) $('#a_type').value = cur;
}
const segSport = sp => ['run', 'bike', 'winter', 'swim'].includes(sp);
const segRow = (sp, x = {}) => `<div class="aseg"><label class="f">${sp === 'swim' ? 'Метров' : 'Км'}<input class="a_sm" inputmode="decimal" value="${x.m ? esc(fmt(sp === 'swim' ? x.m : x.m / 1000)) : ''}" placeholder="${sp === 'swim' ? '100' : '1'}"></label><label class="f">Время<input class="a_ss" inputmode="numeric" value="${x.s ? mmss(x.s) : ''}" placeholder="мм:сс"></label><button type="button" class="ghost sm" data-segdel aria-label="Убрать отрезок">✕</button></div>`;
const holdRow = (x = {}) => `<div class="aseg"><label class="f">Поза или упражнение<input class="a_hn" maxlength="40" value="${esc(x.name || '')}" placeholder="Планка"></label><label class="f">Секунд<input class="a_hs" inputmode="numeric" value="${x.s || ''}" placeholder="60"></label><button type="button" class="ghost sm" data-segdel aria-label="Убрать позу">✕</button></div>`;
function renderBlk(a = {}) {
  const k = $('#a_type').value, sp = KIND_SPORT[k] || 'other', b = (a.blocks || [])[0];
  let h = '';
  if (segSport(sp)) {
    const items = b?.kind === 'intervals' ? b.items : a.km ? [{m: a.km * 1000, s: (a.min || 0) * 60}] : [{}];
    h = `<fieldset class="ablk"><legend>${sp === 'swim' ? 'Отрезки' : 'Дистанция и время'}</legend>
      ${sp === 'swim' ? `<div class="arow"><div class="f"><span class="lb" id="a_pooll">Бассейн</span><div class="chips" id="a_pool" role="group" aria-labelledby="a_pooll">${[25, 50].map(n => `<button type="button" class="chip" data-pool="${n}" aria-pressed="${n === (a.pool || 25)}">${n} м</button>`).join('')}</div></div>
        <label class="f">Стиль<select id="a_style">${SWIM.map(([v, n]) => `<option value="${v}"${(b?.items?.[0]?.style || 'free') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>` : ''}
      <div id="a_segs">${items.map(x => segRow(sp, x)).join('')}</div>
      <button type="button" class="link" data-segadd>+ Отрезок</button><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  } else if (sp === 'combat') {
    const r = b?.kind === 'rounds' ? b : {n: '', work: 180, rest: 60};
    h = `<fieldset class="ablk"><legend>Раунды</legend><div class="arow"><label class="f">Раундов<input id="a_rn" inputmode="numeric" value="${r.n || ''}" placeholder="6"></label><label class="f">Раунд<input id="a_rw" inputmode="numeric" value="${mmss(r.work)}" placeholder="3:00"></label><label class="f">Отдых<input id="a_rr" inputmode="numeric" value="${mmss(r.rest)}" placeholder="1:00"></label></div><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  } else if (sp === 'mind') {
    const items = b?.kind === 'holds' ? b.items : [{}];
    h = `<fieldset class="ablk"><legend>Позы и удержания <small>необязательно</small></legend><div id="a_segs">${items.map(holdRow).join('')}</div><button type="button" class="link" data-holdadd>+ Поза</button><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  }
  $('#a_blk').innerHTML = h;
  $('#a_kmw').hidden = segSport(sp) || !actOf(k).dist;
  sumBlk();
}
function onBlkClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const sp = KIND_SPORT[$('#a_type').value];
  if ('segadd' in b.dataset) { $('#a_segs').insertAdjacentHTML('beforeend', segRow(sp)); $('#a_segs').lastElementChild.querySelector('input').focus(); }
  else if ('holdadd' in b.dataset) { $('#a_segs').insertAdjacentHTML('beforeend', holdRow()); $('#a_segs').lastElementChild.querySelector('input').focus(); }
  else if ('segdel' in b.dataset) { if ($('#a_segs').children.length > 1) b.closest('.aseg').remove(); else b.closest('.aseg').querySelectorAll('input').forEach(i => { i.value = ''; }); }
  else if (b.dataset.pool) for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
  sumBlk();
}
// блоки из формы; null — заполнено с ошибкой
function collectBlk() {
  const sp = KIND_SPORT[$('#a_type').value];
  if (segSport(sp)) {
    const style = $('#a_style')?.value, items = [];
    for (const r of document.querySelectorAll('#a_segs .aseg')) {
      const v = num(r.querySelector('.a_sm').value), t = r.querySelector('.a_ss').value.trim(), sec = t ? parseTime(t) : null;
      if (!v && !t) continue;
      if (t && !sec) return {err: 'Время — в минутах или как мм:сс, например 25:30'};
      const m = v > 0 ? Math.round(sp === 'swim' ? v : v * 1000) : 0;
      items.push({m, s: sec || 0, ...(style ? {style} : {})});
    }
    return {blocks: items.length ? [{kind: 'intervals', items}] : [], pool: sp === 'swim' ? +(document.querySelector('[data-pool][aria-pressed=true]')?.dataset.pool || 25) : undefined};
  }
  if (sp === 'combat') {
    const n = Math.round(num($('#a_rn').value) || 0), work = parseTime($('#a_rw').value), rest = $('#a_rr').value.trim() ? parseTime($('#a_rr').value) : 0;
    if (!n) return {blocks: []};
    if (!work || rest == null) return {err: 'Время раунда и отдыха — как мм:сс, например 3:00'};
    return {blocks: [{kind: 'rounds', n, work, rest}]};
  }
  if (sp === 'mind') {
    const items = [];
    for (const r of document.querySelectorAll('#a_segs .aseg')) { const name = r.querySelector('.a_hn').value.trim(), s = Math.round(num(r.querySelector('.a_hs').value) || 0); if (s > 0) items.push({name: name || 'Удержание', s}); }
    return {blocks: items.length ? [{kind: 'holds', items}] : []};
  }
  return {blocks: []};
}
function sumBlk() {
  const out = $('#a_pace'); if (!out) return;
  const c = collectBlk(), sp = KIND_SPORT[$('#a_type').value];
  if (c.err || !c.blocks.length) { out.textContent = ''; return; }
  const t = totals({sport: sp, blocks: c.blocks});
  out.textContent = segSport(sp) ? [t.m ? `Итого ${sp === 'swim' ? `${fmt(t.m)} м` : `${fmt(Math.round(t.m / 10) / 100)} км`}` : '', t.dur ? `за ${mmss(t.dur)}` : '', t.pace ? `темп ${mmss(t.pace)} ${sp === 'swim' ? 'на 100 м' : 'мин/км'}` : ''].filter(Boolean).join(' · ')
    : sp === 'combat' ? `Итого ${mmss(t.dur)} с отдыхом` : `Итого ${mmss(t.hold)} в удержаниях`;
}
function syncDist() { renderBlk(); }
function resetAct() {
  aEdit = null; $('#a_d').value = C.today(); $('#a_min').value = ''; $('#a_km').value = ''; $('#a_note').value = ''; $('#a_kc').value = ''; $('#a_hr').value = ''; $('#a_err').textContent = '';
  for (const b of document.querySelectorAll('[data-alvl]')) b.setAttribute('aria-pressed', b.dataset.alvl === 'mid');
  for (const b of document.querySelectorAll('[data-arpe]')) b.setAttribute('aria-pressed', 'false');
  $('#a_save').textContent = 'Добавить'; $('#a_cancel').hidden = true; renderBlk();
}
function editAct(id) {
  const a = (C.PR().acts || []).find(x => x.id === id); if (!a) return;
  aEdit = a.id; $('#a_type').value = a.type; $('#a_d').value = a.date; $('#a_min').value = a.min || ''; $('#a_km').value = a.km ? fmt(a.km) : ''; $('#a_note').value = a.n || ''; $('#a_kc').value = a.kcal || ''; $('#a_hr').value = a.hr || '';
  for (const b of document.querySelectorAll('[data-alvl]')) b.setAttribute('aria-pressed', b.dataset.alvl === (a.lvl || 'mid'));
  for (const b of document.querySelectorAll('[data-arpe]')) b.setAttribute('aria-pressed', String(+b.dataset.arpe === a.rpe));
  $('#a_save').textContent = 'Сохранить'; $('#a_cancel').hidden = false; renderBlk(a);
  $('#aform').scrollIntoView({behavior: 'smooth', block: 'center'}); $('#a_min').focus({preventScroll: true});
}
function saveAct() {
  const c = collectBlk(), type = $('#a_type').value, sport = KIND_SPORT[type] || 'other';
  if (c.err) { $('#a_err').textContent = c.err; return; }
  const bt = totals({sport, blocks: c.blocks});
  let min = Math.round(num($('#a_min').value) || 0), km = num($('#a_km').value);
  const date = $('#a_d').value || C.today();
  if (!min && bt.dur) min = Math.max(1, Math.round(bt.dur / 60));
  if (!(min > 0 && min <= 600)) { $('#a_err').textContent = 'Укажи длительность в минутах'; $('#a_min').focus(); return; }
  const a = {id: aEdit || 'a-' + date + '-' + Date.now().toString(36), date, type, sport, min, lvl: document.querySelector('[data-alvl][aria-pressed=true]')?.dataset.alvl || 'mid'};
  if (c.blocks.length) a.blocks = c.blocks;
  if (c.pool) a.pool = c.pool;
  if (bt.m > 0 && sport !== 'swim') km = bt.m / 1000;
  if (km > 0 && actOf(type).dist) a.km = Math.round(km * 100) / 100;
  const rpe = +(document.querySelector('[data-arpe][aria-pressed=true]')?.dataset.arpe || 0); if (rpe) a.rpe = rpe;
  const n = $('#a_note').value.trim().slice(0, 120); if (n) a.n = n;
  const kc = Math.round(num($('#a_kc').value) || 0), hr = Math.round(num($('#a_hr').value) || 0);
  if (kc > 0 && kc <= 5000) a.kcal = kc;
  if (hr >= 40 && hr <= 230) a.hr = hr;
  const was = !!aEdit;
  const bad = validate(fromAct(a));
  if (bad.length) { $('#a_err').textContent = 'Проверь поля: ' + bad.join(', '); return; }
  C.change({t: 'aup', a}); resetAct(); C.flash(was ? 'Запись изменена' : 'Тренировка добавлена');
}
function saveSteps() {
  const n = Math.round(num($('#s_n').value) || 0), date = $('#s_d').value || C.today();
  if (!(n >= 0 && n <= 150000)) { $('#s_err').textContent = 'Проверь число шагов'; return; }
  $('#s_err').textContent = '';
  C.change({t: 'stp', date, n}); C.flash(n ? `Сохранено: ${nf(n)} ${plural(n, 'шаг', 'шага', 'шагов')}` : 'Запись удалена');
}

export function renderActivity(kg) {
  if (!C) return;
  const P = C.PR(), td = C.today(), can = C.canWrite();
  // ---- другие тренировки
  const acts = [...(P.acts || [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const wk = addDays(td, -6), w7 = acts.filter(a => a.date >= wk && a.date <= td);
  // + ккал с часов у силовых за ту же неделю
  const wkc = C.W().filter(w => w.date >= wk && w.date <= td && w.kcal > 0).reduce((s, w) => s + w.kcal, 0);
  const kc = w7.reduce((s, a) => s + (actKcal(a, kg) || 0), 0) + wkc, mins = w7.reduce((s, a) => s + a.min, 0);
  $('#aform').hidden = !can;
  C.setHTML($('#a_sum'), `<div><dt>Тренировок</dt><dd>${w7.length}</dd></div>
    <div><dt>Время</dt><dd>${mins >= 60 ? `${Math.floor(mins / 60)}<small> ч</small> ${mins % 60}<small> мин</small>` : `${mins}<small> мин</small>`}</dd></div>
    <div><dt>Расход, примерно</dt><dd>${kg || kc ? nf(kc) + '<small> ккал</small>' : '—'}</dd>${wkc ? `<small class="note">в т. ч. силовые с часов: ${nf(wkc)}</small>` : ''}</div>`);
  const item = a => { const t = actOf(a.type), k = actKcal(a, kg), lv = LVL.find(l => l[0] === a.lvl)?.[1].toLowerCase();
    return `<li><div><b>${esc(t.n)}</b><small>${esc(dLong(a.date))} · ${a.min} мин${detail(a)}${a.km && !a.blocks ? ` · ${esc(fmt(a.km))} км` : ''}${a.rpe ? ` · RPE ${a.rpe}` : ''}${lv ? ` · ${esc(lv)} интенсивность` : ''}${k ? ` · ${a.kcal > 0 ? '' : '≈ '}${nf(k)} ккал${a.kcal > 0 ? ' (часы)' : ''}` : ''}${a.hr ? ` · ♥ ${a.hr}` : ''}</small>${a.n ? `<small class="an">${esc(a.n)}</small>` : ''}</div>
      ${can ? `<span class="acts"><button type="button" class="ghost sm" data-aed="${esc(a.id)}">Изменить</button><button type="button" class="ghost sm" data-adel="${esc(a.id)}" aria-label="Удалить ${esc(t.n)} ${esc(dShort(a.date))}">✕</button></span>` : ''}</li>`; };
  const older = acts.filter(a => a.date < wk).slice(0, 60);
  let yp = '';
  C.setHTML($('#a_list'), !acts.length ? '<p class="note">Записей пока нет. Добавь пробежку, плавание, йогу — всё, кроме силовых.</p>'
    : (w7.length ? `<ul class="alist">${w7.map(item).join('')}</ul>` : '<p class="note">За неделю тренировок вне зала не было.</p>')
      + (older.length ? `<h4 class="sub">Раньше</h4>${older.map(a => (a.date.slice(0, 4) !== yp ? `${yp ? '</ul>' : ''}<p class="ayr">${yp = a.date.slice(0, 4)}</p><ul class="alist">` : '') + item(a)).join('')}</ul>` : ''));
  C.setHTML($('#a_ref'), ACTS.filter(a => a.k !== 'other').map(a => `<article class="aref"><h4>${esc(a.n)}</h4><p>${esc(a.d)}</p><p class="note">Как: ${esc(a.t)}</p>
    <p class="note">≈ ${kg ? `${nf(a.met[1] * kg / 2)} ккал за 30 мин в среднем темпе` : `${a.met[0]}–${a.met[2]} MET`}</p>${can ? `<button type="button" class="ghost sm" data-aref="${a.k}">Записать</button>` : ''}</article>`).join(''));
  // ---- шаги
  const S = P.steps || {}, goal = stepGoal(P), today = S[td] || 0;
  const d14 = [...Array(14)].map((_, i) => addDays(td, i - 13)), mx = Math.max(goal, ...d14.map(d => S[d] || 0));
  const avg = n => { const ds = [...Array(n)].map((_, i) => S[addDays(td, -i)]).filter(v => v > 0); return ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : null; };
  const a7 = avg(7), a30 = avg(30), hit = d14.filter(d => (S[d] || 0) >= goal).length;
  $('#sform2').hidden = !can;
  C.setHTML($('#s_today'), `<p class="ovpk">Сегодня</p><p class="stbig">${nf(today)}<small> / ${nf(goal)}</small></p>
    <div class="stbar" role="progressbar" aria-label="Шаги к цели" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${today}"><i style="width:${Math.min(100, today / goal * 100).toFixed(1)}%"></i></div>
    <p class="note">${today >= goal ? 'Цель на сегодня выполнена 🎉' : today ? `До цели ${nf(goal - today)}` : 'Сегодня шагов ещё нет'}${today && kg ? ` · ≈ ${nf(stepKcal(today, kg))} ккал` : ''}</p>`);
  C.setHTML($('#s_kpi'), `<div><dt>В среднем за 7 дней</dt><dd>${a7 ? nf(a7) : '—'}</dd></div><div><dt>За 30 дней</dt><dd>${a30 ? nf(a30) : '—'}</dd></div><div><dt>Цель за 14 дней</dt><dd>${hit}<small> из 14</small></dd></div>`);
  C.setHTML($('#s_chart'), `<svg viewBox="0 0 280 120" role="img" aria-label="Шаги за 14 дней">${d14.map((d, i) => { const v = S[d] || 0, h = v ? Math.max(3, v / mx * 96) : 0;
    return `<rect x="${i * 20 + 3}" y="${104 - h}" width="14" height="${h}" rx="3" class="${v >= goal ? 'ok' : ''}"><title>${esc(dLong(d))}: ${nf(v)}</title></rect><text x="${i * 20 + 10}" y="117" text-anchor="middle">${+d.slice(8)}</text>`; }).join('')}
    <line x1="0" x2="280" y1="${104 - goal / mx * 96}" y2="${104 - goal / mx * 96}" class="goal"/></svg>`);
  C.setHTML($('#s_goal'), [5000, 6000, 8000, 10000, 12000].map(g => `<button type="button" class="chip" data-sgoal="${g}" aria-pressed="${g === goal}">${nf(g)}</button>`).join(''));
  const hist = Object.entries(S).filter(([, v]) => v > 0).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 30);
  C.setHTML($('#s_list'), hist.length ? `<ul class="alist">${hist.map(([d, v]) => `<li><span class="ai" aria-hidden="true">👣</span><div><b>${nf(v)}</b><small>${esc(dLong(d))}${v >= goal ? ' · цель ✓' : ''}</small></div>${can ? `<span class="acts"><button type="button" class="ghost sm" data-sed="${d}">Изменить</button><button type="button" class="ghost sm" data-sdel="${d}" aria-label="Удалить шаги за ${esc(dShort(d))}">✕</button></span>` : ''}</li>`).join('')}</ul>` : '<p class="note">Пока пусто. Перепиши число шагов из телефона или часов.</p>');
}

// что видно в списке: дистанция и темп, раунды, удержания
function detail(a) {
  if (!a.blocks?.length) return '';
  const s = fromAct(a), t = totals(s);
  if (t.m) return ` · ${s.sport === 'swim' ? `${fmt(t.m)} м${a.pool ? ` (бассейн ${a.pool} м)` : ''}` : `${fmt(Math.round(t.m / 10) / 100)} км`}${t.pace ? ` · темп ${mmss(t.pace)}${s.sport === 'swim' ? ' на 100 м' : ' мин/км'}` : ''}`;
  if (t.rounds) { const r = a.blocks[0]; return ` · ${r.n} × ${mmss(r.work)}${r.rest ? `, отдых ${mmss(r.rest)}` : ''}`; }
  if (t.hold) return ` · удержания ${mmss(t.hold)}`;
  return '';
}
export const refreshTypes = () => { if (C) { fillTypes(); renderBlk(); } };
