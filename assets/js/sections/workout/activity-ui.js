import {sportScheduleEntries} from '../../sport-schedule.js';
// Шаги за день и «другие» тренировки (кардио, йога, плавание…) со справочником.
// Хранятся в анкете data.json (profile.steps, profile.acts) отдельными операциями stp / aup / adel.
import {esc, fmt, num, dLong, dShort} from '../../core.js';
import {getLang,locale,t,tr} from '../../i18n.js';
import {SPORTS, KIND_SPORT, sportOf, fromAct, validate, totals, parseTime, mmss, fmtDur, mySports, hasField, fmtDist} from '../../session.js';
import {ACTS, LVL, actOf, actKcal, stepGoal, stepKcal, buildAct, activityWeek} from '../../activity.js';
import {saveFromHeader} from '../../v2/full-form-header.js';
import {INTERVAL_DEFAULTS, bindIntervalTimer} from './interval-timer.js';
import {journalDistance, journalDistanceNote, journalDuration, journalKilometres} from '../../v2/journal-units.js';

let C = null, aEdit = null, stepsAll = false, kgShown;
const $ = s => document.querySelector(s);
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const nf = n => Math.round(n).toLocaleString('ru-RU');

// Справочник: MET по интенсивности (Compendium of Physical Activities), dist — есть ли дистанция
export {ACTS, actKcal, stepGoal, stepKcal};

export function initActivity(ctx) {
  C = ctx;
  fillTypes();
  $('#a_rpe').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button type="button" class="chip" data-arpe="${n}" aria-pressed="false" title="${RPE_T[n]}">${n}</button>`).join('');
  $('#a_rpe').addEventListener('click', e => { const b = e.target.closest('[data-arpe]'); if (b) { const was = b.getAttribute('aria-pressed') === 'true'; for (const x of b.parentElement.children) x.setAttribute('aria-pressed', !was && x === b); } });
  $('#a_blk').addEventListener('click', onBlkClick);
  $('#a_blk').addEventListener('input', sumBlk);
  $('#a_blk').addEventListener('change', e => { if (!e.target.matches('.a_mk')) return; const li = e.target.closest('.amixr'), d = parseTime(li.querySelector('.a_mt').value); li.outerHTML = mixRow({kind: MIX.find(x => x[0] === e.target.value)?.[0], dur: d || 0}); sumBlk(); });
  $('#a_lvl').innerHTML = LVL.map(([k, n]) => `<button type="button" class="chip" data-alvl="${k}" aria-pressed="${k === 'mid'}">${n}</button>`).join('');
  $('#a_lvl').addEventListener('click', e => { const b = e.target.closest('[data-alvl]'); if (b) for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); });
  $('#a_type').addEventListener('change', syncDist);
  $('#aform').addEventListener('submit', e => saveFromHeader(e,saveAct));
  $('#aform').addEventListener('strebivo:discard', resetAct);
  $('#a_lstop').onclick = () => liveStop(true);
  $('#a_lx').onclick = () => liveStop(false);
  showInterval = bindIntervalTimer({query: $, load: actLive, store: storeLive, openOv: C.openOv, closeOv: C.closeOv, finish: finishInterval});
  $('#a_liv').onclick = () => showInterval();
  const onAct = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.aed) { if (location.hash !== '#other') location.hash = '#other'; setTimeout(() => editAct(b.dataset.aed), 0); }
    else if (b.dataset.adel) { const a = (C.PR().acts || []).find(x => x.id === b.dataset.adel); if(!C.change({t: 'adel', id: b.dataset.adel}))return; C.flash('Запись удалена', a ? {label: 'Вернуть', fn: () => C.change({t: 'aup', a})} : undefined); }
    else if (b.dataset.aref) newAct(b.dataset.aref);
  };
  $('#tab-other').addEventListener('click', onAct);
  $('#tab-journal').addEventListener('click', onAct);
  // В режиме списка меню переносится в шапку. В календаре событие уже получает журнал.
  $('#routeMenu').addEventListener('click', e => {
    if (!e.currentTarget.closest('#tab-journal') && e.target.closest('[data-journal-action][data-adel]')) onAct(e);
  });
  $('#tab-library').addEventListener('click', onAct);
  $('#sform2').addEventListener('submit', e => { e.preventDefault(); saveSteps(); });
  $('#tab-steps').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sadd) { const v = (num($('#s_n').value) || 0) + +b.dataset.sadd; $('#s_n').value = v; }
    else if (b.dataset.sgoal) C.change({t: 'prof', p: {stepGoal: +b.dataset.sgoal}});
    else if (b.dataset.sed) { $('#s_d').value = b.dataset.sed; $('#s_n').value = (C.PR().steps || {})[b.dataset.sed] ?? ''; $('#s_n').focus(); }
    else if (b.dataset.sall != null) { stepsAll = true; renderActivity(kgShown); $('#s_list [data-sed]')?.focus({preventScroll: true}); }
    else if (b.dataset.sdel) { const d = b.dataset.sdel, n = (C.PR().steps || {})[d]; if(!C.change({t: 'stp', date: d, n: 0}))return; C.flash('Запись удалена', {label: 'Вернуть', fn: () => C.change({t: 'stp', date: d, n, recorded:true})}); }
  });
  $('#s_d').addEventListener('change', () => { $('#s_n').value = (C.PR().steps || {})[$('#s_d').value] ?? ''; });
  resetAct();
  // По макету на компьютере «Цель в день» стоит в карточке «Сегодня», на телефоне — отдельной карточкой внизу.
  const wide = matchMedia('(min-width:900px)'), placeGoal = () => {
    const nodes = [$('#s_gl'), $('#s_goal')];
    if (wide.matches) $('#s_card').append(...nodes); else $('#s_goalbox').append(...nodes);
    $('#s_goalbox').hidden = wide.matches;
  };
  wide.addEventListener('change', placeGoal); placeGoal();
  $('#s_d').value = C.today();
  liveTick();
}

// новая запись вида (тип из справочника или вид спорта): открывает форму на отдельной странице
let plannedActivity = null;
export function newAct(kindOrSport, start = false, slot = null) {
  if (location.hash !== '#other') location.hash = '#other';
  resetAct();
  const k = ACTS.some(a => a.k === kindOrSport) ? kindOrSport : ACTS.find(a => KIND_SPORT[a.k] === kindOrSport)?.k;
  if (k) { $('#a_type').value = k; syncDist(); }
  if (slot && k) { plannedActivity=slot; $('#a_d').value=slot.date; }
  $('#aform').dispatchEvent(new Event('strebivo:baseline',{bubbles:true}));
  const interval = start && KIND_SPORT[$('#a_type').value] === 'hiit';
  if (start) { storeLive({k: $('#a_type').value, t0: Date.now(), ...(interval ? {iv: {...INTERVAL_DEFAULTS, off: 0, paused: 0, skip: 0}} : {})}); }
  liveTick();
  setTimeout(() => { if (interval) { showInterval(); return; } $('#aform').scrollIntoView({behavior: 'smooth', block: 'start'}); $('#a_min').focus({preventScroll: true}); }, 0);
}
// секундомер «Начать тренировку» для бега, плавания и других видов: время идёт, «Закончить» подставляет длительность
let liveT = null;
const actLive = () => { try { return JSON.parse(localStorage.getItem('lia_actlive') || 'null'); } catch (e) { return null; } };
const storeLive = L => { try { localStorage.setItem('lia_actlive', JSON.stringify(L)); } catch (e) { /* приватный режим */ } };
let showInterval = () => {};
// «Завершить» в таймере: прежнее завершение плюс пройденные раунды в полях записи
function finishInterval({n, work, rest, sec}) {
  liveStop(true);
  $('#a_min').value = mmss(sec);
  // Работа, отдых и число раундов хранятся тем же блоком, что и режим «Табата».
  document.querySelector('[data-wod=tabata]:not([aria-pressed=true])')?.click();
  for (const [id, v] of [['#a_wn', n || ''], ['#a_wcap', mmss(work)], ['#a_wrest', mmss(rest)]]) if ($(id)) $(id).value = v;
}
function liveTick() {
  const L = actLive(), box = $('#a_live'); if (!box) return;
  box.hidden = !L; clearInterval(liveT);
  $('#a_liv').hidden = !L?.iv;
  if (!L) return;
  const upd = () => { $('#a_lt').textContent = mmss(Math.max(0, (Date.now() - L.t0) / 1000)); };
  upd(); liveT = setInterval(upd, 1000);
}
function liveStop(save) {
  const L = actLive(); try { localStorage.removeItem('lia_actlive'); } catch (e) { /* ничего */ }
  if (L && save) { const sec = Math.max(1, Math.round((Date.now() - L.t0) / 1000)); if ($('#a_type').value !== L.k) { $('#a_type').value = L.k; syncDist(); } $('#a_d').value = C.today(); $('#a_min').value = mmss(sec); $('#a_min').focus(); C.flash('Время подставлено — добавь детали и нажми «Добавить»'); }
  liveTick();
}
// Краткие данные общего списка и ленивый рендер подробной записи.
export function actCard(a, can, kg) {
  const t=actOf(a.type), sp=a.sport||KIND_SPORT[a.type]||'other', session=fromAct(a), actual=totals(session);
  const literal=String(a.name||'').trim(), title=literal||tr(t.n), date=dLong(a.date), dur=journalDuration(session.dur,sp);
  const dist=actual.m>0?journalDistance(actual.m,sp):a.km>0?journalKilometres(a.km):'';
  const stats=[dist,dur].filter(Boolean);
  const id=esc(a.id), k=actKcal(a,kg);
  return {title,named:true,literal:Boolean(literal),date,stats,body:()=>{
    const extra=detail(a,{journal:true}).replace(/^ · /,'');
    const facts=[
      ['Время',dur],['Дистанция',dist],['Ккал',k?`${a.kcal>0?'':'≈ '}${nf(k)}`:''],
      ['Средний пульс, уд/мин',a.hr>0?nf(a.hr):''],['RPE',a.rpe>0?nf(a.rpe):''],
      ['Интенсивность',LVL.find(x=>x[0]===a.lvl)?.[1]],
    ];
    return `<article class="panel wkc wact work-detail" data-aid="${id}">
      <p class="note journal-mobile-date">${esc(date)}</p>
      <p class="note">${esc(sportOf(sp).n)}</p>
      <dl class="journal-facts">${facts.filter(([,v])=>v).map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      ${extra?`<p class="note">${esc(extra)}</p>`:''}${a.n?`<p translate="no">${esc(a.n)}</p>`:''}
      ${session.blocks.some(b=>b.kind==='intervals'&&b.items.length>1)?`<ul class="journal-sets">${session.blocks.flatMap(b=>b.kind==='intervals'?b.items.map((it,i)=>`<li><span>${i+1}.</span><span>${esc([it.m>0?journalDistance(it.m,sp):'',it.s>0?journalDuration(it.s,sp):''].filter(Boolean).join(' · '))}</span></li>`):[]).join('')}</ul>`:''}
      ${can?`<div class="acts"><button type="button" data-aed="${id}">Изменить</button><button type="button" data-adel="${id}" aria-label="Удалить: ${esc(t.n)}, ${esc(dShort(a.date))}">Удалить</button></div>`:''}
    </article>`;
  }};
}

const BLOCKS_N = {intervals: 'Кардио', sets: 'Силовые', rounds: 'Интервалы', holds: 'Растяжка'};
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
const segSport = sp => hasField(sp, 'segments');
const segRow = (sp, x = {}) => `<div class="aseg"${sp==='swim'&&x.style?' data-recorded-style="'+esc(x.style)+'"':''}><label class="f">${sportOf(sp).du === 'm' ? 'Метров' : 'Км'}<input autocomplete="off" class="a_sm" inputmode="decimal" value="${x.m ? esc(fmt(sp === 'swim' ? x.m : x.m / 1000)) : ''}" placeholder="${sp === 'swim' ? '100' : '1'}"></label><label class="f">Время<input autocomplete="off" class="a_ss" inputmode="numeric" value="${x.s ? mmss(x.s) : ''}" placeholder="мм:сс"></label><button type="button" class="ghost sm" data-segdel aria-label="Убрать отрезок">✕</button></div>`;
const holdRow = (x = {}) => `<div class="aseg"><label class="f">Поза или упражнение<input class="a_hn" maxlength="40" value="${esc(x.name || '')}" placeholder="Планка"></label><label class="f">Секунд<input autocomplete="off" class="a_hs" inputmode="numeric" value="${esc(x.s || '')}" placeholder="60"></label><button type="button" class="ghost sm" data-segdel aria-label="Убрать позу">✕</button></div>`;
function renderBlk(a = {}) {
  const k = $('#a_type').value, sp = KIND_SPORT[k] || 'other', b = (a.blocks || [])[0];
  let h = '';
  if (segSport(sp)) {
    const items = b?.kind === 'intervals' ? b.items : a.km ? [{m: a.km * 1000, s: (a.min || 0) * 60}] : [{}];
    const pool = a.id ? +a.pool : 25;
    const pools = Number.isFinite(pool) && pool>0 && ![25,50].includes(pool) ? [25,50,pool] : [25,50];
    h = `<fieldset class="ablk"><legend>${sportOf(sp).du === 'm' ? 'Отрезки' : 'Дистанция и время'}</legend>
      ${hasField(sp, 'pool') ? `<div class="arow"><div class="f"><span class="lb" id="a_pooll">Бассейн</span><div class="chips" id="a_pool" role="group" aria-labelledby="a_pooll">${pools.map(n => `<button type="button" class="chip" data-pool="${n}" aria-pressed="${n === pool}">${n} м</button>`).join('')}</div></div>
        <label class="f">Стиль<select id="a_style">${a.id?`<option value="" selected>${esc(tr('Не менять стили'))}</option>`:''}${SWIM.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label></div>` : ''}
      <div id="a_segs">${items.map(x => segRow(sp, x)).join('')}</div>
      <button type="button" class="link" data-segadd>+ Отрезок</button><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  } else if (k === 'mixed') {
    const L = (a.blocks || []).length ? a.blocks : [{kind: 'intervals', label: 'Бег'}, {kind: 'sets', label: 'Силовые'}];
    h = `<fieldset class="ablk"><legend>Блоки тренировки</legend><ol class="amix" id="a_segs">${L.map(mixRow).join('')}</ol>
      <button type="button" class="link" data-mixadd>+ Блок</button><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  } else if (k === 'hiit') {
    h = hiitFields(a.blocks || []);
  } else if (WOD_KINDS.includes(k)) {
    const r = b?.kind === 'rounds' ? b : {mode: 'amrap'};
    h = `<fieldset class="ablk"><legend>Комплекс</legend><div class="chips" id="a_wod" role="group" aria-label="Режим">${WOD.map(([m, n]) => `<button type="button" class="chip" data-wod="${m}" aria-pressed="${m === (r.mode || 'amrap')}">${n}</button>`).join('')}</div>
      <div id="a_wodf">${wodFields(r.mode || 'amrap', r)}</div><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  } else if (sp === 'combat') {
    const r = b?.kind === 'rounds' ? b : {n: '', work: 180, rest: 60};
    h = `<fieldset class="ablk"><legend>Раунды</legend><div class="arow"><label class="f">Раундов<input autocomplete="off" id="a_rn" inputmode="numeric" value="${r.n || ''}" placeholder="6"></label><label class="f">Раунд<input autocomplete="off" id="a_rw" inputmode="numeric" value="${mmss(r.work)}" placeholder="3:00"></label><label class="f">Отдых<input autocomplete="off" id="a_rr" inputmode="numeric" value="${mmss(r.rest)}" placeholder="1:00"></label></div><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  } else if (hasField(sp, 'holds')) {
    const items = b?.kind === 'holds' ? b.items : [{}];
    h = `<fieldset class="ablk"><legend>Позы и удержания <small>необязательно</small></legend><div id="a_segs">${items.map(holdRow).join('')}</div><button type="button" class="link" data-holdadd>+ Поза</button><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
  }
  $('#a_blk').innerHTML = h;
  $('#a_kmw').hidden = segSport(sp) || !actOf(k).dist;
  sumBlk();
}
// ---- кроссфит и HIIT: режимы комплекса
const WOD_KINDS = ['cross', 'func', 'hiit'];
const WOD = [['amrap', 'AMRAP'], ['emom', 'EMOM'], ['fortime', 'For Time'], ['tabata', 'Tabata'], ['circuit', 'Круговая']];
const fld = (lab, id, val, ph, im = 'numeric') => `<label class="f">${lab}<input id="${id}" ${im ? `inputmode="${im}"` : ''} autocomplete="off" value="${esc(val ?? '')}" placeholder="${esc(ph)}"></label>`;
function wodFields(m, r = {}) {
  const task = `<label class="f wfull">Задание<input id="a_wt" maxlength="160" value="${esc(r.task || '')}" placeholder="${m === 'tabata' ? 'Берпи' : '10 берпи, 15 махов гирей 16 кг, 20 приседаний'}"></label>`;
  if (m === 'amrap') return `<div class="arow">${fld('Лимит времени', 'a_wcap', r.work ? mmss(r.work) : '', '20:00', '')}${fld('Раундов', 'a_wn', r.n, '7')}${fld('Доп. повторы', 'a_wr', r.reps, '5')}</div>${task}`;
  if (m === 'emom') return `<div class="arow">${fld('Интервалов', 'a_wn', r.n, '12')}${fld('Каждые', 'a_wcap', r.work ? mmss(r.work) : '1:00', '1:00', '')}</div>${task}`;
  if (m === 'fortime') return `<div class="arow">${fld('Время выполнения', 'a_wcap', r.work ? mmss(r.work) : '', '12:45', '')}${fld('Раундов в комплексе', 'a_wn', r.n || 1, '1')}</div>${task}`;
  if (m === 'tabata') return `<div class="arow">${fld('Работа', 'a_wcap', mmss(r.work || 20), '0:20', '')}${fld('Отдых', 'a_wrest', mmss(r.rest || 10), '0:10', '')}${fld('Циклов', 'a_wn', r.n || 8, '8')}</div>${task}`;
  return `<div class="arow">${fld('Кругов', 'a_wn', r.n, '4')}${fld('Вес, кг', 'a_ww', r.w, '16', 'decimal')}</div><label class="f wfull">Упражнения круга<input id="a_wt" maxlength="160" value="${esc(r.task || '')}" placeholder="Присед 15, отжимания 10, планка 0:40"></label>`;
}
// HIIT по макету: «Работа / Отдых / Раундов», упражнения раунда и удержания; режимы комплекса — ниже и по желанию.
// Новых полей в записи нет: те же блоки rounds (task — упражнения через запятую) и holds.
let hiitKeep = [];
const secVal = s => s < 60 ? String(s) : mmss(s);
const unitFld = (lab, id, val) => `<label class="f">${lab}<span class="funit"><input id="${id}" inputmode="numeric" autocomplete="off" value="${val}"><i aria-hidden="true">${getLang() === 'ru' ? 'с' : 's'}</i></span></label>`;
const exRow = (name = '') => `<div class="aseg ahx"><label class="f">Упражнение<input class="a_xn" maxlength="60" value="${esc(name)}" placeholder="Берпи"></label><button type="button" class="ghost sm" data-hdel aria-label="Убрать упражнение">✕</button></div>`;
const hiitHold = x => holdRow(x).replace('data-segdel', 'data-hdel');
function hiitFields(blocks) {
  const r = blocks.find(b => b.kind === 'rounds'), held = blocks.find(b => b.kind === 'holds');
  hiitKeep = blocks.filter(b => b !== r && b !== held);
  const mode = r?.mode || '', plain = mode ? null : r;
  return `<fieldset class="ablk ahiit"><legend>Раунды</legend>
    <div id="a_hp"${mode ? ' hidden' : ''}><div class="arow ahiit3">${unitFld('Работа', 'a_hw', secVal(plain?.work || 30))}${unitFld('Отдых', 'a_hr_', secVal(plain ? plain.rest || 0 : 30))}<label class="f">Раундов<input id="a_hn" inputmode="numeric" autocomplete="off" value="${plain?.n || ''}"></label></div>
      <div id="a_hx">${plain?.task ? plain.task.split(', ').map(exRow).join('') : ''}</div></div>
    <div id="a_hh">${(held?.items || []).map(hiitHold).join('')}</div>
    <div class="ahiit-add"><button type="button" class="link" data-exadd${mode ? ' hidden' : ''}>+ Упражнение в раунде</button><button type="button" class="link" data-hholdadd>+ Удержание</button></div>
    <div class="chips" id="a_wod" role="group" aria-label="Режим">${WOD.map(([m, n]) => `<button type="button" class="chip" data-wod="${m}" aria-pressed="${m === mode}">${n}</button>`).join('')}</div>
    <div id="a_wodf">${mode ? wodFields(mode, r) : ''}</div><p class="note" id="a_pace" aria-live="polite"></p></fieldset>`;
}
function collectHiit() {
  const holds = [];
  for (const row of document.querySelectorAll('#a_hh .aseg')) { const name = row.querySelector('.a_hn').value.trim(), sec = Math.round(num(row.querySelector('.a_hs').value) || 0); if (sec > 0) holds.push({name: name || 'Удержание', s: sec}); }
  let rounds = [];
  if (document.querySelector('#a_wod [aria-pressed=true]')) { const c = collectWod(); if (c.err) return c; rounds = c.blocks; }
  else {
    const n = Math.round(num($('#a_hn').value) || 0);
    const task = [...document.querySelectorAll('#a_hx .a_xn')].map(i => i.value.trim()).filter(Boolean).join(', ').slice(0, 160);
    if (!n && task) return {err: 'Укажи число раундов', el: $('#a_hn')};
    if (n) {
      const tm = el => { const v = el.value.trim(); if (!v) return 0; if (v.includes(':')) return parseTime(v); return /^\d{1,4}$/.test(v) ? +v : null; };
      const work = tm($('#a_hw')), rest = tm($('#a_hr_'));
      if (!work) return {err: 'Укажи время работы в секундах или мм:сс', el: $('#a_hw')};
      if (rest == null) return {err: 'Неверное время отдыха', el: $('#a_hr_')};
      rounds = [{kind: 'rounds', n, work, rest, ...(task ? {task} : {})}];
    }
  }
  return {blocks: [...rounds, ...(holds.length ? [{kind: 'holds', items: holds}] : []), ...hiitKeep]};
}
function collectWod() {
  const m = document.querySelector('[data-wod][aria-pressed=true]')?.dataset.wod || 'amrap', v = id => $('#' + id)?.value.trim() || '';
  const n = Math.round(num(v('a_wn')) || 0), task = v('a_wt').slice(0, 160);
  const tm = id => { const t = v(id); return t ? parseTime(t.includes(':') ? t : '0:' + t) : null; };
  if (!n && !v('a_wcap')) return {blocks: []};
  if (m === 'circuit') { if (!n) return {err: 'Укажи число кругов', el: $('#a_wn')}; const w = num(v('a_ww')); return {blocks: [{kind: 'rounds', mode: m, n, ...(w > 0 ? {w} : {}), ...(task ? {task} : {})}]}; }
  const work = tm('a_wcap');
  if (!work) return {err: 'Неверное время: мм:сс, секунды от 00 до 59', el: $('#a_wcap')};
  if (m === 'tabata') { const rest = tm('a_wrest'); if (rest == null) return {err: 'Неверное время отдыха', el: $('#a_wrest')}; return {blocks: [{kind: 'rounds', mode: m, n: n || 8, work, rest, ...(task ? {task} : {})}]}; }
  if (m === 'amrap') { const reps = Math.round(num(v('a_wr')) || 0); if (!n) return {err: 'Сколько полных раундов получилось сделать?', el: $('#a_wn')}; return {blocks: [{kind: 'rounds', mode: m, n, work, rest: 0, ...(reps ? {reps} : {}), ...(task ? {task} : {})}]}; }
  return {blocks: [{kind: 'rounds', mode: m, n: n || 1, work, rest: 0, ...(task ? {task} : {})}]};
}
export const wodText = b => { const M = Object.fromEntries(WOD); const t = b.mode === 'amrap' ? `AMRAP ${mmss(b.work)}: ${b.n} ${b.n === 1 ? 'раунд' : b.n < 5 ? 'раунда' : 'раундов'}${b.reps ? ` + ${b.reps}` : ''}`
  : b.mode === 'emom' ? `EMOM ${b.n} × ${mmss(b.work)}` : b.mode === 'fortime' ? `For Time: ${mmss(b.work)}` : b.mode === 'tabata' ? `Tabata ${b.n} × ${mmss(b.work)}/${mmss(b.rest)}` : `${M.circuit} ${b.n} ${b.n === 1 ? 'круг' : b.n < 5 ? 'круга' : 'кругов'}${b.w ? ` · ${fmt(b.w)} кг` : ''}`;
  return t + (b.task ? ` — ${b.task}` : ''); };
// ---- смешанная тренировка: блоки по порядку
const MIX = [['intervals', 'Бег или кардио'], ['sets', 'Силовые'], ['rounds', 'Интервалы'], ['holds', 'Растяжка']];
function mixRow(b = {}) {
  const k = MIX.some(x => x[0] === b.kind) ? b.kind : 'intervals', it = b.items?.[0] || {};
  const f = k === 'intervals' ? `${fld('Дистанция, км', '', it.m ? fmt(it.m / 1000) : '', '2', 'decimal')}`
    : k === 'sets' ? `<label class="f">Упражнения<input class="a_mx" maxlength="80" value="${esc(b.ex || '')}" placeholder="Присед, жим, тяга"></label>`
    : k === 'rounds' ? `${fld('Раундов', '', b.n || '', '8')}<label class="f">Работа / отдых<input class="a_mwr" autocomplete="off" value="${b.work ? `${mmss(b.work)}/${mmss(b.rest || 0)}` : ''}" placeholder="0:40/0:20"></label>`
    : `<label class="f">Занятие<input class="a_mx" maxlength="80" value="${esc(b.items?.[0]?.name || '')}" placeholder="Растяжка ног"></label>`;
  return `<li class="aseg amixr" data-mk="${k}"><label class="f">Блок<select class="a_mk">${MIX.map(([v, n]) => `<option value="${v}"${v === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    ${f.replace(/<input id=""/g, '<input class="a_mv"')}<label class="f">Время<input class="a_mt" autocomplete="off" value="${b.dur ? mmss(b.dur) : ''}" placeholder="10:00"></label>
    <button type="button" class="ghost sm" data-segdel aria-label="Убрать блок">✕</button></li>`;
}
function collectMix() {
  const out = [];
  for (const r of document.querySelectorAll('#a_segs .amixr')) {
    const k = r.querySelector('.a_mk').value, t = r.querySelector('.a_mt').value.trim(), dur = t ? parseTime(t) : null, lab = MIX.find(x => x[0] === k)[1];
    if (t && !dur) return {err: 'Неверное время блока: минуты или мм:сс, секунды от 00 до 59', el: r.querySelector('.a_mt')};
    const v = r.querySelector('.a_mv')?.value.trim() || '', x = r.querySelector('.a_mx')?.value.trim() || '';
    if (!dur && !v && !x) continue;
    if (!dur) return {err: 'Укажи время блока', el: r.querySelector('.a_mt')};
    if (k === 'intervals') { const m = Math.round((num(v) || 0) * 1000); out.push({kind: 'intervals', label: lab, dur, items: [{m, s: dur}]}); }
    else if (k === 'sets') out.push({kind: 'sets', label: lab, dur, ex: x || 'Силовые', sets: [{w: 0, r: 0}]});
    else if (k === 'rounds') { const n = Math.round(num(v) || 0) || 1, wr = (r.querySelector('.a_mwr').value.trim() || '').split('/'), work = wr[0] ? parseTime(wr[0]) : Math.round(dur / n), rest = wr[1] ? parseTime(wr[1]) : 0;
      if (!work || rest == null) return {err: 'Работа и отдых, например 00:40 / 00:20', el: r.querySelector('.a_mwr')}; out.push({kind: 'rounds', label: lab, dur, n, work, rest}); }
    else out.push({kind: 'holds', label: lab, dur, items: [{name: x || 'Растяжка', s: dur}]});
  }
  return {blocks: out};
}
function onBlkClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if ('mixadd' in b.dataset) { $('#a_segs').insertAdjacentHTML('beforeend', mixRow({kind: 'rounds'})); $('#a_segs').lastElementChild.querySelector('select').focus(); sumBlk(); return; }
  if (b.dataset.wod) {
    const hiit = !!$('#a_hp'), off = hiit && b.getAttribute('aria-pressed') === 'true'; // в HIIT режим можно снять
    for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b && !off);
    $('#a_wodf').innerHTML = off ? '' : wodFields(b.dataset.wod);
    if (hiit) { $('#a_hp').hidden = !off; document.querySelector('[data-exadd]').hidden = !off; }
    sumBlk(); return;
  }
  if ('exadd' in b.dataset || 'hholdadd' in b.dataset) { const box = 'exadd' in b.dataset ? $('#a_hx') : $('#a_hh'); box.insertAdjacentHTML('beforeend', 'exadd' in b.dataset ? exRow() : hiitHold()); box.lastElementChild.querySelector('input').focus(); sumBlk(); return; }
  if ('hdel' in b.dataset) { b.closest('.aseg').remove(); sumBlk(); return; }
  const sp = KIND_SPORT[$('#a_type').value];
  if ('segadd' in b.dataset) { $('#a_segs').insertAdjacentHTML('beforeend', segRow(sp)); $('#a_segs').lastElementChild.querySelector('input').focus(); }
  else if ('holdadd' in b.dataset) { $('#a_segs').insertAdjacentHTML('beforeend', holdRow()); $('#a_segs').lastElementChild.querySelector('input').focus(); }
  else if ('segdel' in b.dataset) { if ($('#a_segs').children.length > 1) b.closest('.aseg').remove(); else b.closest('.aseg').querySelectorAll('input').forEach(i => { i.value = ''; }); }
  else if (b.dataset.pool) for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
  sumBlk();
}
// блоки из формы; null — заполнено с ошибкой
function collectBlk() {
  const sp = KIND_SPORT[$('#a_type').value], k0 = $('#a_type').value;
  if (k0 === 'mixed') return collectMix();
  if (k0 === 'hiit' && $('#a_hp')) return collectHiit();
  if (WOD_KINDS.includes(k0)) return collectWod();
  if (segSport(sp)) {
    const chosenStyle = $('#a_style')?.value, items = [];
    for (const r of document.querySelectorAll('#a_segs .aseg')) {
      const v = num(r.querySelector('.a_sm').value), t = r.querySelector('.a_ss').value.trim(), sec = t ? parseTime(t) : null;
      if (!v && !t) continue;
      if (t && !sec) return {err: 'Неверное время: минуты или мм:сс, секунды от 00 до 59, например 25:30', el: r.querySelector('.a_ss')};
      const m = v > 0 ? Math.round(sportOf(sp).du === 'm' ? v : v * 1000) : 0;
      const style = chosenStyle || r.dataset.recordedStyle;
      items.push({m, s: sec || 0, ...(style ? {style} : {})});
    }
    const pool = hasField(sp, 'pool') ? document.querySelector('[data-pool][aria-pressed=true]')?.dataset.pool : undefined;
    return {blocks: items.length ? [{kind: 'intervals', items}] : [], pool: pool ? +pool : undefined};
  }
  if (sp === 'combat') {
    const n = Math.round(num($('#a_rn').value) || 0), work = parseTime($('#a_rw').value), rest = $('#a_rr').value.trim() ? parseTime($('#a_rr').value) : 0;
    if (!n) return {blocks: []};
    if (!work) return {err: 'Неверное время раунда: мм:сс, секунды от 00 до 59, например 3:00', el: $('#a_rw')};
    if (rest == null) return {err: 'Неверное время отдыха: мм:сс, секунды от 00 до 59, например 1:00', el: $('#a_rr')};
    return {blocks: [{kind: 'rounds', n, work, rest}]};
  }
  if (hasField(sp, 'holds')) {
    const items = [];
    for (const r of document.querySelectorAll('#a_segs .aseg')) { const name = r.querySelector('.a_hn').value.trim(), s = Math.round(num(r.querySelector('.a_hs').value) || 0); if (s > 0) items.push({name: name || 'Удержание', s}); }
    return {blocks: items.length ? [{kind: 'holds', items}] : []};
  }
  return {blocks: []};
}
function sumBlk() {
  const out = $('#a_pace'); if (!out) return;
  const c = collectBlk(), sp = KIND_SPORT[$('#a_type').value], k0 = $('#a_type').value;
  if (c.err || !c.blocks.length) { out.textContent = ''; return; }
  const t = totals({sport: sp, blocks: c.blocks});
  if (k0 === 'mixed') { out.textContent = `${c.blocks.length} ${c.blocks.length === 1 ? 'блок' : c.blocks.length < 5 ? 'блока' : 'блоков'} · итого ${fmtDur(t.dur, sp)}`; return; }
  if (WOD_KINDS.includes(k0)) {
    const r = c.blocks[0];
    out.textContent = r.mode ? wodText(r) : r.kind === 'rounds' ? `${r.n} × ${mmss(r.work)}${r.rest ? `, ${tr('отдых')} ${mmss(r.rest)}` : ''}` : '';
    return;
  }
  out.textContent = segSport(sp) ? [t.m ? `Итого ${fmtDist(t.m, sp)}` : '', t.dur ? `за ${mmss(t.dur)}` : '', t.pace ? `темп ${mmss(t.pace)} ${sp === 'swim' ? 'на 100 м' : 'мин/км'}` : ''].filter(Boolean).join(' · ')
    : sp === 'combat' ? `Итого ${mmss(t.dur)} с отдыхом` : `Итого ${mmss(t.hold)} в удержаниях`;
}
function syncDist() { renderBlk(); syncName(); }
function syncName() { const on = $('#a_type').value === 'other'; $('#a_namew').hidden = !on; if (!on) $('#a_name').value = ''; }
function resetAct() {
  plannedActivity=null; aEdit = null; $('#a_d').value = C.today(); $('#a_min').value = ''; $('#a_km').value = ''; $('#a_note').value = ''; $('#a_name').value = ''; $('#a_kc').value = ''; $('#a_hr').value = ''; $('#a_err').textContent = '';
  for (const b of document.querySelectorAll('[data-alvl]')) b.setAttribute('aria-pressed', b.dataset.alvl === 'mid');
  for (const b of document.querySelectorAll('[data-arpe]')) b.setAttribute('aria-pressed', 'false');
  renderBlk();
  $('#aform').dispatchEvent(new Event('strebivo:baseline',{bubbles:true}));
}
function editAct(id) {
  const a = (C.PR().acts || []).find(x => x.id === id); if (!a) return;
  plannedActivity=null; aEdit = a.id; $('#a_type').value = a.type; $('#a_d').value = a.date; $('#a_min').value = a.sec > 0 ? (a.sec % 60 ? mmss(a.sec) : String(a.sec / 60)) : a.min || ''; $('#a_km').value = a.km ? fmt(a.km) : ''; $('#a_note').value = a.n || ''; $('#a_name').value = a.name || ''; $('#a_kc').value = a.kcal || ''; $('#a_hr').value = a.hr || '';
  for (const b of document.querySelectorAll('[data-alvl]')) b.setAttribute('aria-pressed', b.dataset.alvl === (a.lvl || 'mid'));
  for (const b of document.querySelectorAll('[data-arpe]')) b.setAttribute('aria-pressed', String(+b.dataset.arpe === a.rpe));
  renderBlk(a); syncName();
  $('#aform').dispatchEvent(new Event('strebivo:baseline',{bubbles:true}));
  // При открытии сохранённой записи «Закрыть» не должно смещаться во время нажатия.
  $('#aform').scrollIntoView({behavior: 'instant', block: 'center'});
  $('#a_min').focus({preventScroll: true});
}
function saveAct() {
  const c = collectBlk();
  for (const el of document.querySelectorAll('#aform [aria-invalid]')) el.removeAttribute('aria-invalid');
  const bad_ = (msg, el) => { $('#a_err').textContent = msg; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } };
  if (c.err) return bad_(c.err, c.el);
  const pressedOf = k => document.querySelector(`[data-${k}][aria-pressed=true]`)?.dataset[k];
  const built = buildAct({id: aEdit, date: $('#a_d').value || C.today(), type: $('#a_type').value,
    minutes: $('#a_min').value, km: $('#a_km').value, lvl: pressedOf('alvl'), rpe: pressedOf('arpe'),
    note: $('#a_note').value, name: $('#a_name').value, kcal: $('#a_kc').value, hr: $('#a_hr').value,
    blocks: c.blocks, pool: c.pool, now: Date.now()});
  if (built.err) return bad_(built.err, built.field ? $('#a_' + built.field) : null);
  const a = built.a, {date, sport} = a;
  const was = !!aEdit;
  const bad = validate(fromAct(a));
  if (bad.length) return bad_('Проверь поля: ' + bad.join(', '));
  let op = {t:'aup',a};
  if (plannedActivity) {
    const slot=sportScheduleEntries(C.PR()).find(r=>r.key===plannedActivity.key);
    if (!slot || slot.date!==date || slot.sport!==sport) return bad_('План изменился. Открой тренировку в календаре заново.');
    op={t:'sport-complete',id:slot.id,a};
  }
  if (!C.record(op, $('#a_err'))) return;
  resetAct(); C.receipt(was ? 'Запись изменена' : 'Тренировка добавлена');
}
function saveSteps() {
  const n = Math.round(num($('#s_n').value) || 0), date = $('#s_d').value || C.today();
  if (!/^\d+$/.test($('#s_n').value.trim()) || !(n >= 0 && n <= 150000)) { $('#s_err').textContent = 'Проверь число шагов'; return; }
  $('#s_err').textContent = '';
  if (!C.record({t: 'stp', date, n, recorded:true}, $('#s_err'))) return;
  C.receipt(`Сохранено: ${nf(n)} ${plural(n, 'шаг', 'шага', 'шагов')}`);
}

export function renderActivity(kg) {
  if (!C) return;
  kgShown = kg;
  const P = C.PR(), td = C.today(), can = C.canWrite();
  // ---- другие тренировки
  const {all: acts, from: wk, week: w7, strengthKcal: wkc, kcal: kc, minutes: mins} = activityWeek(P.acts || [], C.W(), td, kg);
  $('#aform').hidden = !can;
  $('#a_save').hidden = !can || document.documentElement.dataset.tab !== 'other';
  C.setHTML($('#a_sum'), `<div><dt>Тренировок</dt><dd>${w7.length}</dd></div>
    <div><dt>Время</dt><dd>${mins >= 60 ? `${Math.floor(mins / 60)}<small> ч</small> ${mins % 60}<small> мин</small>` : `${mins}<small> мин</small>`}</dd></div>
    <div><dt>Расход, примерно</dt><dd>${kg || kc ? nf(kc) + '<small> ккал</small>' : '—'}</dd>${wkc ? `<small class="note">в т. ч. силовые с часов: ${nf(wkc)}</small>` : ''}</div>`);
  const item = a => { const t = actOf(a.type), k = actKcal(a, kg), lv = LVL.find(l => l[0] === a.lvl)?.[1].toLowerCase();
    return `<li><div><b>${esc(t.n)}</b><small>${esc(dLong(a.date))} · ${esc(fmtDur(a.sec || a.min * 60, a.sport || KIND_SPORT[a.type]))}${esc(detail(a))}${a.km && !a.blocks ? ` · ${esc(fmt(a.km))} км` : ''}${a.rpe ? ` · RPE ${esc(a.rpe)}` : ''}${lv ? ` · ${esc(lv)} интенсивность` : ''}${k ? ` · ${a.kcal > 0 ? '' : '≈ '}${nf(k)} ккал${a.kcal > 0 ? ' (часы)' : ''}` : ''}${a.hr ? ` · ♥ ${a.hr}` : ''}</small>${a.n ? `<small class="an">${esc(a.n)}</small>` : ''}</div>
      </li>`; };
  const older = acts.filter(a => a.date < wk).slice(0, 60);
  let yp = '';
  C.setHTML($('#a_list'), !acts.length ? '<p class="note">Записей пока нет. Добавь пробежку, плавание, йогу — всё, кроме силовых.</p>'
    : (w7.length ? `<ul class="alist">${w7.map(item).join('')}</ul>` : '<p class="note">За неделю тренировок вне зала не было.</p>')
      + (older.length ? `<h4 class="sub">Раньше</h4>${older.map(a => (a.date.slice(0, 4) !== yp ? `${yp ? '</ul>' : ''}<p class="ayr">${yp = a.date.slice(0, 4)}</p><ul class="alist">` : '') + item(a)).join('')}</ul>` : ''));
  C.setHTML($('#a_ref'), ACTS.filter(a => a.k !== 'other').map(a => `<article class="aref"><h4>${esc(a.n)}</h4><p>${esc(a.d)}</p><p class="note">Как: ${esc(a.t)}</p>
    <p class="note">≈ ${kg ? `${nf(a.met[1] * kg / 2)} ккал за 30 мин в среднем темпе` : `${a.met[0]}–${a.met[2]} MET`}</p>${can ? `<button type="button" class="ghost sm" data-aref="${a.k}">Записать</button>` : ''}</article>`).join(''));
  // ---- шаги
  const S = P.steps || {}, goal = stepGoal(P), today = S[td] ?? null;
  const d14 = [...Array(14)].map((_, i) => addDays(td, i - 13)), mx = Math.max(goal, ...d14.map(d => S[d] || 0));
  const avg = n => { const ds = [...Array(n)].map((_, i) => S[addDays(td, -i)]).filter(v => Number.isFinite(v) && v >= 0); return ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : null; };
  const a7 = avg(7), a30 = avg(30), hit = d14.filter(d => (S[d] || 0) >= goal).length;
  $('#sform2').hidden = !can;
  C.setHTML($('#s_today'), `<h3>${esc(tr('Сегодня'))}</h3>`+(today == null
    ? `<div class="stempty" translate="no"><p class="note">${esc(t('Нет записи за сегодня · цель {0}',Math.round(goal).toLocaleString(locale())))}</p></div>`
    : `<p class="stbig">${nf(today)}<small> / ${nf(goal)}</small></p>
    <div class="stbar" role="progressbar" aria-label="Шаги к цели" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${today}"><i style="width:${Math.min(100,today/goal*100).toFixed(1)}%"></i></div>
    <p class="note">${today >= goal?'Цель на сегодня выполнена':`До цели ${nf(goal-today)}`}${today&&kg?` · ≈ ${nf(stepKcal(today,kg))} ккал`:''}</p>`));
  const marked = n => [...Array(n)].filter((_, i) => Number.isFinite(S[addDays(td, -i)])).length;
  const tile = (name, value, sub) => `<div><dt>${esc(tr(name))}</dt><dd>${value}</dd><dd class="skpi-sub">${esc(sub)}</dd></div>`;
  const records = n => n ? `${n} ${tr(plural(n, 'запись', 'записи', 'записей'))}` : tr('нет записей');
  C.setHTML($('#s_kpi'), tile('среднее за 7 дней', a7 != null ? nf(a7) : '—', records(marked(7))) + tile('среднее за 30 дней', a30 != null ? nf(a30) : '—', records(marked(30)))
    + tile('цель за 14 дней', t('{0} из {1}', hit, 14), t('дней с {0}+', nf(goal))));
  const step = matchMedia('(max-width:700px)').matches ? 20 : 32; // на компьютере график ниже и шире, как в макете
  const gy = 104 - goal / mx * 96, empty = d14.every(d => S[d] == null);
  C.setHTML($('#s_chart'), `<svg viewBox="0 0 ${step * 14} 120" role="img" aria-label="Шаги за 14 дней">${d14.map((d, i) => { const none = S[d] == null, v = S[d] || 0, h = none ? 3 : Math.max(3, v / mx * 96);
    return `<rect x="${i * step + 3}" y="${104 - h}" width="${step - 6}" height="${h}" rx="1.5" class="${none ? 'none' : v >= goal ? 'ok' : ''}"><title>${esc(dLong(d))}: ${none ? '—' : nf(v)}</title></rect><text x="${(i + .5) * step}" y="117" text-anchor="middle">${+d.slice(8)}</text>`; }).join('')}
    <line x1="0" x2="${step * 14}" y1="${gy}" y2="${gy}" class="goal"/></svg>`);
  $('#s_note').textContent = t('Пунктир — цель {0}.', nf(goal)) + (empty ? ' ' + tr('За эти дни записей нет.') : '');
  C.setHTML($('#s_goal'), [5000, 6000, 8000, 10000, 12000].map(g => `<button type="button" class="chip" data-sgoal="${g}" aria-pressed="${g === goal}">${nf(g)}</button>`).join(''));
  const hist = Object.entries(S).filter(([, v]) => Number.isFinite(v) && v >= 0).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const shown = stepsAll ? hist : hist.slice(0, 2);
  C.setHTML($('#s_list'), hist.length ? `<ul class="alist">${shown.map(([d, v]) => `<li><div><b>${nf(v)} ${plural(v, 'шаг', 'шага', 'шагов')}</b><small class="${v >= goal ? 'sdone' : ''}">${esc(dLong(d))}${v >= goal ? ' · цель выполнена' : ''}</small></div>${can ? `<span class="acts"><button type="button" class="ghost sm" data-sed="${d}">Изменить</button><button type="button" class="ghost sm" data-sdel="${d}" aria-label="Удалить шаги за ${esc(dShort(d))}">Удалить</button></span>` : ''}</li>`).join('')}</ul>${shown.length < hist.length ? `<button type="button" class="ghost s-all" data-sall>${esc(t('Показать все · {0} {1}', hist.length, plural(hist.length, 'запись', 'записи', 'записей')))}</button>` : ''}` : '<p class="note">Введи количество шагов с телефона или часов.</p>');
}

// что видно в списке: дистанция и темп, раунды, удержания
function detail(a,{journal=false}={}) {
  if (!a.blocks?.length) return '';
  const s = fromAct(a), t = totals(s);
  if (a.blocks.length > 1) return ' · ' + a.blocks.map(b => `${b.label || BLOCKS_N[b.kind] || ''}${b.dur ? ' ' + mmss(b.dur) : ''}`).join(' → ');
  if (t.m && journal) return ' · ' + journalDistanceNote(t.m, s.sport, hasField(s.sport, 'pool') ? a.pool : null, t.pace);
  if (t.m) return ` · ${fmtDist(t.m, s.sport)}${a.pool && hasField(s.sport, 'pool') ? ` (бассейн ${a.pool} м)` : ''}${t.pace ? ` · темп ${mmss(t.pace)}${s.sport === 'swim' ? ' на 100 м' : ' мин/км'}` : ''}`;
  if (a.blocks[0].mode) return ' · ' + wodText(a.blocks[0]);
  if (t.rounds) { const r = a.blocks[0]; return ` · ${r.n} × ${mmss(r.work)}${r.rest ? `, отдых ${mmss(r.rest)}` : ''}`; }
  if (t.hold) return ` · удержания ${mmss(t.hold)}`;
  return '';
}
export const refreshTypes = () => { if (C) { fillTypes(); renderBlk(); } };
