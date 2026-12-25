// Вкладки «Цикл», «БАДы и витамины», «Здоровье»: всё хранится только на этом устройстве
// (localStorage) — data.json публичный, а это чувствительные данные.
import {esc, dLong, dShort} from './core.js';
import {FLOW, SYMPTOMS, MOODS, normCycle, cycleStats, predict, dayKind, startPeriod, endPeriod, addDays, daysBetween, phaseOf, cycleLoad} from './cycle.js';
import {WELL_KEY, SCALES, normWell, migrateWell, moodCount} from './wellness.js';
import {CONDITIONS, SURGERIES, LOADS, loadHealth, saveHealth, riskyList, assess, conditionById, programRisks} from './health.js';
import {getLang} from './i18n.js';
import {touchLocal} from './vault.js';
import {recoveryFacts} from './v2/recovery-facts.js';
import {wellnessText} from './v2/wellness-copy.js';
import {fillRecoveryEmpty,recoveryHTML,recoveryLinkHTML} from './v2/recovery-view.js';
import {bindSupplementEntry,supplementEmptyHTML} from './v2/supplement-entry.js';
export {recoveryLinkHTML};

let C = null;
const $ = s => document.querySelector(s);
const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* нет места */ } }};
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };

/* ================= цикл ================= */
export const loadCycle = () => { try { return normCycle(JSON.parse(ls.get('lia_cycle') || 'null')); } catch (e) { return normCycle(null); } };
// запись проверяется: подтверждение показываем, только если данные действительно сохранились
const saveCycle = c => { const j = JSON.stringify(c); ls.set('lia_cycle', j); const ok = ls.get('lia_cycle') === j; if (ok) touchLocal(); renderCycle(); C.onLocal(); if (!ok) C.flash('Браузер не сохранил запись. Проверь доступ к хранилищу и свободное место.'); return ok; };
// Самочувствие — отдельная сущность для любого вида спорта (wellness.js), не часть цикла.
// При первом открытии старые отметки переносятся из lia_cycle. Только на устройстве и в зашифрованной копии.
export const loadWell = () => {
  const raw = ls.get(WELL_KEY);
  if (raw) { try { return normWell(JSON.parse(raw)); } catch (e) { return normWell(null); } }
  const w = migrateWell(loadCycle(), null); delete w.migrated;
  if (Object.keys(w.days).length) ls.set(WELL_KEY, JSON.stringify(w));
  return w;
};
const saveWell = w => { const j = JSON.stringify(normWell(w)); ls.set(WELL_KEY, j); const ok = ls.get(WELL_KEY) === j; if (ok) { touchLocal(); C.onLocal(); } else C.flash('Браузер не сохранил запись. Проверь доступ к хранилищу и свободное место.'); return ok; };
const setWell = (iso, patch) => { const w = loadWell(), d = {...(w.days[iso] || {}), ...patch}; for (const k of Object.keys(d)) if (!d[k]) delete d[k]; w.days[iso] = d; return saveWell(w); };
// Отметка не зависит от того, была ли тренировка
export function moodTodayHTML(td, cyc) {
  const md = loadWell().days[td]?.mood;
  return `<section class="panel wmood bwide" aria-labelledby="wmh"><h3 id="wmh">Как самочувствие?</h3>
    <div class="wmoods" role="group" aria-label="Самочувствие сегодня">${MOODS.map(([k, , n]) => `<button type="button" data-wmood="${k}" aria-pressed="${md === k}">${esc(n)}</button>`).join('')}</div>
    <button class="wmore" type="button" aria-haspopup="dialog" aria-controls="well-scales">Сон, энергия, мышцы и стресс</button>
    <dialog id="well-scales" aria-labelledby="well-title">
      <h2 id="well-title">Подробнее о самочувствии</h2><button type="button" class="wsx" data-wx aria-label="Закрыть">×</button>
      <p class="note wsdate"></p>
      <div class="wsc wsmood"><span id="well-mood">${wellnessText('Настроение')}</span><div class="chips" role="group" aria-labelledby="well-mood">${MOODS.map(([k, , n]) => `<button type="button" class="chip" data-wsc="mood" data-v="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div></div>
      ${SCALES.map(([k, n, levels]) => `<div class="wsc"><span id="well-${k}">${esc(n)}</span><div class="chips" role="group" aria-labelledby="well-${k}">${levels.map((t, i) => `<button type="button" class="chip" data-wsc="${k}" data-v="${i + 1}" aria-pressed="false">${esc(t)}</button>`).join('')}</div></div>`).join('')}
      <p role="alert" hidden>Не удалось сохранить на устройстве</p>
      <div class="well-actions"><button type="button" class="primary" data-wsave>Сохранить</button><button type="button" data-wcancel>Отмена</button></div>
    </dialog>
    ${md && cyc ? '<a class="well-cycle" href="#cycle">Симптомы и заметка</a>' : ''}</section>`;
}

// Отдельный черновик подшкал: Esc и «Отмена» не меняют дневник.
// Записываем только изменённые уровни за дату открытия, не затрагивая оценку и заметки.
function openScales(td) {
  const sheet = $('#well-scales'), initial = loadWell().days[td] || {};
  const patch = {}, error = sheet.querySelector('[role="alert"]');
  error.hidden = true;
  const day = predict(loadCycle(), td), when = new Intl.DateTimeFormat(document.documentElement.lang || 'ru', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'}).format(new Date(td + 'T00:00:00Z'));
  sheet.querySelector('.wsdate').textContent = when[0].toUpperCase() + when.slice(1) + (loadCycle().on && day?.phase ? ` · ${day.day}-й день цикла` : '');
  for (const b of sheet.querySelectorAll('[data-wsc]')) {
    b.setAttribute('aria-pressed', String(initial[b.dataset.wsc] === b.dataset.v));
  }
  sheet.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.wsc) {
      const k = b.dataset.wsc, value = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.v;
      if (value === (initial[k] || '')) delete patch[k];
      else patch[k] = value;
      for (const level of b.parentElement.querySelectorAll('[data-wsc]')) {
        level.setAttribute('aria-pressed', String(level.dataset.v === value));
      }
    } else if (b.hasAttribute('data-wcancel') || b.hasAttribute('data-wx') || b.hasAttribute('data-wsave')) {
      if (b.hasAttribute('data-wsave') && Object.keys(patch).length) {
        if (!setWell(td, patch)) { error.hidden = false; return; }
        C.localReceipt('Сохранено');
      }
      sheet.close();
      $('.wmood .wmore')?.focus({preventScroll: true});
    }
  };
  sheet.showModal();
}
const SYM_GR = [['Боль', ['cramps', 'head', 'breast', 'back']], ['Тело', ['bloat', 'acne', 'tired', 'sleep']], ['Настроение и аппетит', ['mood', 'sweet']]];
let cyMonth = null, cySel = null;
const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

// Для «Сегодня»: строка про день цикла (если включено)
export function cycleLine(today, showMood = true) {
  const c = loadCycle();
  if (!c.on) return '';
  const p = predict(c, today);
  if (!p) return '';
  if (p.late) return `<p class="cyline"><b>Задержка ${p.late} ${plural(p.late, 'день', 'дня', 'дней')}</b> · ожидались ${esc(dLong(p.next))}. <a href="#cycle">Цикл</a></p>`;
  const t = p.phase?.train;
  if (!p.phase) return '';
  // самочувствие сегодня: не отмечено — спросить; плохое — совет мягче, чем по фазе
  const md = showMood ? loadWell().days[today]?.mood : null, mn = MOODS.find(m => m[0] === md)?.[2];
  const moodTip = md === '1' ? 'Самочувствие плохое: сегодня лучше лёгкая тренировка или отдых.'
    : md === '2' ? 'Самочувствие так себе: держи привычные веса, без рекордов.'
    : md && t.lvl === 'push' ? 'Самочувствие хорошее — можно прибавлять.' : '';
  // отметка самочувствия — отдельная карточка «Как ты себя чувствуешь» на «Сегодня», здесь только итог
  const ask = md ? `<span class="cymd">Самочувствие: <b>${esc(mn)}</b></span>` : '';
  return `<div class="cyline cy-${t.lvl}"><p><b>День ${p.day} цикла · ${esc(t.title)}</b> ${esc(moodTip || t.tips[0])}</p>
    <p class="cylr">${ask}<a href="#cycle">Подробнее</a><button type="button" class="link" data-cyhide>Скрыть</button></p></div>`;
}
// «Прогресс»: самочувствие независимо от цикла, фазы только при включённом цикле
export function cycleLoadHTML(workouts) {
  const c = loadCycle();
  const well = loadWell();
  if (!c.on && !Object.values(well.days).some(d => d.mood)) return '';
  const r = cycleLoad(c, workouts, well), rows = a => a.filter(x => x.n);
  const P = c.on ? rows(r.phases) : [], M = rows(r.moods);
  const missing = (c.on && !P.length) || !M.length || [...P, ...M].some(x => x.str == null);
  const mx = Math.max(1, ...[...P, ...M].map(x => x.ton || 0));
  const tr = x => `<tr><th scope="row">${esc(x.name)}</th><td class="n">${x.n}</td><td class="n">${x.str != null ? Math.round(x.str * 100) + ' %' : '—'}</td><td><span class="cybar" style="--v:${((x.ton || 0) / mx).toFixed(2)}" aria-hidden="true"></span><span class="cybv">${x.ton ? (x.ton / 1000).toFixed(1).replace('.', ',') + ' т' : '—'}</span></td></tr>`;
  const tbl = (h, a) => a.length ? `<table class="cyload"><caption>${h}</caption><thead><tr><th scope="col"></th><th scope="col" class="n">Тренировок</th><th scope="col" class="n">Сила</th><th scope="col">Объём за тренировку</th></tr></thead><tbody>${a.map(tr).join('')}</tbody></table>` : '';
  return `<section class="panel gcyc" aria-labelledby="gcyh"><h3 id="gcyh">${c.on ? 'Цикл, самочувствие и тренировки' : 'Самочувствие и тренировки'}</h3>
    ${tbl('По фазам цикла', P)}${tbl('По самочувствию в день тренировки', M)}
    ${missing ? '<p class="note">Для сравнения нужны тренировки в дни с отметками. Для оценки силы укажи внешний вес и от 1 до 10 повторов.</p>' : ''}
    <p class="note">Сила — расчётный максимум в процентах от твоего лучшего результата в этом же упражнении (подходы до 10 повторов). Объём — вес × повторы × подходы. Это наблюдение по твоим записям, а не правило.</p></section>`;
}
// «Прогресс»: история самочувствия за 4 недели — точки по дням, без привязки к тренировкам и циклу
export function moodHistHTML(to) {
  const c = loadWell(), days = [];
  for (let i = 27; i >= 0; i--) days.push(addDays(to, -i));
  const marks = days.map(d => c.days[d]?.mood || ''), n = marks.filter(Boolean).length;
  if (!n) return '';
  const m = moodCount(c, days[0], to);
  return `<section class="panel wmhist" aria-labelledby="wmhh"><h3 id="wmhh">Самочувствие: 4 недели</h3>
    <ol class="wmdots" aria-label="Отметки по дням">${days.map((d, i) => { const k = marks[i], nm = MOODS.find(x => x[0] === k)?.[2]; return `<li class="wm${k || 0}" title="${esc(dShort(d))}${nm ? ': ' + esc(nm) : ''}"><span class="sr">${esc(dShort(d))}: ${nm ? esc(nm) : 'нет отметки'}</span></li>`; }).join('')}</ol>
    <p class="note">${esc(MOODS.filter(([k]) => m[k]).map(([k, , nm]) => `${nm} — ${m[k]} ${plural(m[k], 'день', 'дня', 'дней')}`).join(', '))}. Отмечено ${n} из 28 дней.</p></section>`;
}
// Итоги недели: самочувствие по дням
export function moodWeek(from, to) {
  const c = loadWell();
  const m = moodCount(c, from, to), parts = MOODS.filter(([k]) => m[k]).map(([k, , n]) => `${n} — ${m[k]} ${plural(m[k], 'день', 'дня', 'дней')}`);
  return parts.length ? `<p class="trmood"><span class="trl">Самочувствие</span> ${esc(parts.join(', '))}</p>` : '';
}

function renderCycle() {
  const td = C.today(), c = loadCycle(), p = predict(c, td), st = cycleStats(c);
  cySel = cySel || td;
  cyMonth = cyMonth || td.slice(0, 7);
  const last = c.periods[c.periods.length - 1], open = last && !last.end && daysBetween(last.start, td) < 12;
  C.setHTML($('#cy_now'), (p ? `<div class="cyhead"><div class="cyring" aria-hidden="true"><b>${p.late || p.day}</b><small>${p.late ? plural(p.late, 'день', 'дня', 'дней') : `из ~${p.len}`}</small></div><div>
    <h3 class="cyh">${p.late ? 'Задержка' : `День ${p.day} из ~${p.len}`}</h3>
    <p class="cyphase">${p.late ? `${p.late} ${plural(p.late, 'день', 'дня', 'дней')}` : esc(p.phase?.name || '')}</p></div></div>
    ${p.phase && !p.late ? `<div class="cytrain cy-${p.phase.train.lvl}"><p class="kl">Тренировки сейчас</p><h4>${esc(p.phase.train.title)}</h4><p class="cytips">${p.phase.train.tips.map(x => `<span>${esc(x)}</span>`).join(' ')}</p><p class="note">${esc(p.phase.note)} Это ориентир: решает самочувствие.</p></div>` : ''}
    <ul class="cyfacts"><li><span>Следующие месячные</span><b>${esc(dLong(p.next))}</b><small>${p.late ? 'ожидались' : `через ${p.inDays} ${plural(p.inDays, 'день', 'дня', 'дней')}`}</small></li>
      ${p.late ? '' : `<li><span>Овуляция (≈)</span><b>${esc(dLong(p.ovul))}</b></li><li><span>Фертильное окно (≈)</span><b>${esc(dShort(p.fertile[0]))} — ${esc(dShort(p.fertile[1]))}</b></li>`}
      <li><span>Средний цикл</span><b>${st.avgLen} ${plural(st.avgLen, 'день', 'дня', 'дней')}</b>${st.fromHistory ? '' : '<small>из настроек</small>'}</li></ul>
    ${p.irregular ? '<p class="note flag">Длина твоих циклов заметно меняется — прогноз менее точный. Стоит обсудить это с гинекологом.</p>' : ''}
    ${p.late >= 7 ? '<p class="note flag">Задержка больше недели — если это необычно для тебя, обратись к врачу.</p>' : ''}`
    : '<h3 class="cyh">Отметь начало месячных</h3><p class="note">После этого появятся день цикла, фаза и прогноз. Чем больше циклов записано — тем точнее прогноз.</p>')
    + `<div class="acts cyacts">${open ? `<button type="button" class="primary" data-cyend>Месячные закончились сегодня</button>` : `<button type="button" class="primary" data-cystart>Месячные начались сегодня</button>`}
      <label class="cydate"><span class="cydl" aria-hidden="true">Другая дата</span><input type="date" id="cy_other" max="${td}" aria-label="Другая дата начала"></label><button type="button" class="ghost" data-cystart-other>Отметить эту дату</button></div>`);
  // календарь
  const [y, m] = cyMonth.split('-').map(Number), first = `${cyMonth}-01`, dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  $('#cy_month').textContent = `${MON[m - 1]} ${y}`;
  const WD_ = loadWell();
  let g = WD.map(w => `<span class="cywd" aria-hidden="true">${w}</span>`).join('') + '<span></span>'.repeat(lead);
  for (let d = 1; d <= dim; d++) {
    const iso = addDays(first, d - 1), k = dayKind(c, iso, td), e = c.days[iso], wm = WD_.days[iso]?.mood;
    g += `<button type="button" class="cyd ${k || ''}${iso === td ? ' td' : ''}" data-cyd="${iso}" aria-pressed="${iso === cySel}" aria-label="${esc(new Intl.DateTimeFormat(document.documentElement.lang || 'ru', {day: 'numeric', month: 'long', timeZone: 'UTC'}).format(new Date(iso + 'T00:00:00Z')))}${k ? ', ' + {period: 'месячные', pred: 'ожидаются месячные', fertile: 'фертильное окно', ovul: 'овуляция'}[k] : ''}${e ? ', есть запись' : ''}">${d}${(e && (e.sym?.length || e.note)) || wm ? '<i aria-hidden="true"></i>' : ''}</button>`;
  }
  C.setHTML($('#cy_cal'), g);
  // день
  const e = c.days[cySel] || {}, inP = dayKind(c, cySel, td) === 'period';
  C.setHTML($('#cy_day'), `<h3>${esc(dLong(cySel))}${cySel === td ? ' · сегодня' : ''}</h3>
    <div class="cydgrid"><div class="f"><span class="lb">Выделения</span><div class="chips" role="group" aria-label="Выделения">${FLOW.map(([k, n]) => `<button type="button" class="chip" data-cyflow="${k}" aria-pressed="${String(e.flow ?? (inP ? '' : '0')) === k}">${n}</button>`).join('')}</div></div>
    <div class="f"><span class="lb">Самочувствие</span><div class="chips" role="group" aria-label="Самочувствие">${MOODS.map(([k, ic, n]) => `<button type="button" class="chip" data-cymood="${k}" aria-pressed="${String(WD_.days[cySel]?.mood || '') === k}" aria-label="${n}">${n}</button>`).join('')}</div></div></div>
    <div class="f cysyms"><span class="lb">Симптомы</span>${SYM_GR.map(([h, ks]) => `<div class="cysg"><span class="note">${h}</span><div class="chips" role="group" aria-label="${h}">${SYMPTOMS.filter(([k]) => ks.includes(k)).map(([k, n]) => `<button type="button" class="chip" data-cysym="${k}" aria-pressed="${(e.sym || []).includes(k)}">${n}</button>`).join('')}</div></div>`).join('')}</div>
    <p class="cysaved" id="cy_saved" role="status"></p>
    <label class="f cynote"><span class="sr">Заметка</span><textarea id="cy_note" rows="2" autocomplete="off" placeholder="Заметка">${esc(e.note || '')}</textarea></label>`);
  // история
  const P = c.periods;
  C.setHTML($('#cy_hist'), P.length ? `<ul class="cyhist">${[...P].reverse().slice(0, 12).map((x, i) => {
    const prev = P[P.length - 2 - i], len = prev ? daysBetween(prev.start, x.start) : null;
    return `<li><span>${esc(dLong(x.start))}${x.start.slice(0, 4) !== C.today().slice(0, 4) ? ' ' + x.start.slice(0, 4) : ''}</span><span class="note">${x.end ? `${daysBetween(x.start, x.end) + 1} ${plural(daysBetween(x.start, x.end) + 1, 'день', 'дня', 'дней')}` : ''}</span><b>${len ? `цикл ${len} ${plural(len, 'день', 'дня', 'дней')}` : ''}</b><button type="button" class="ghost sm" data-cydel="${esc(x.start)}" aria-label="Удалить запись от ${esc(dLong(x.start))}">✕</button></li>`; }).join('')}</ul>` : '<p class="note">Пока пусто.</p>');
  const host=$('#cy_now');
  const related=$('#cyRecoveryLink');
  if(related)related.remove();
  host.insertAdjacentHTML('beforeend',`<div id="cyRecoveryLink">${recoveryLinkHTML()}</div>`);
  $('#cy_len').value = c.len || ''; $('#cy_plen').value = c.plen || ''; $('#cy_on').checked = !!c.on;
}

function onCycleClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const c = loadCycle(), td = C.today();
  if ('cystart' in b.dataset) { saveCycle({...startPeriod(c, td), on: true}); C.flash('Отмечено начало месячных'); }
  else if ('cystartOther' in b.dataset) { const d = $('#cy_other').value; if (!d) { $('#cy_other').focus(); return; } saveCycle({...startPeriod(c, d), on: true}); C.flash(`Отмечено: ${dLong(d)}`); }
  else if ('cyend' in b.dataset) { saveCycle(endPeriod(c, td)); C.flash('Отмечено окончание месячных'); }
  else if (b.dataset.cyd) { cySel = b.dataset.cyd; renderCycle(); }
  else if (b.dataset.cydel) { const x = loadCycle(); x.periods = x.periods.filter(p => p.start !== b.dataset.cydel); saveCycle(x); }
  else if (b.dataset.cyflow != null || b.dataset.cymood || b.dataset.cysym) {
    const x = loadCycle(), d = {...(x.days[cySel] || {})};
    if (b.dataset.cyflow != null) {
      d.flow = b.dataset.cyflow;
      // отметка выделений в день без месячных — начало новых месячных
      if (+d.flow > 0 && dayKind(x, cySel, td) !== 'period') Object.assign(x, startPeriod(x, cySel));
    }
    if (b.dataset.cymood) { const cur = loadWell().days[cySel]?.mood; if (setWell(cySel, {mood: cur === b.dataset.cymood ? '' : b.dataset.cymood})) { renderCycle(); const sv = $('#cy_saved'); if (sv) sv.textContent = C.demoNotice || `Сохранено: ${dLong(cySel)}`; } return; }
    if (b.dataset.cysym) { const s = new Set(d.sym || []); s.has(b.dataset.cysym) ? s.delete(b.dataset.cysym) : s.add(b.dataset.cysym); d.sym = [...s]; }
    x.days[cySel] = d;
    const ok = saveCycle(x);
    const sv = $('#cy_saved');
    if (sv && ok) sv.textContent = C.demoNotice || `Сохранено: ${dLong(cySel)}`;
  }
}

/* ================= БАДы ================= */
const SP_SUG = ['Витамин D3', 'Омега-3', 'Магний', 'Железо', 'Цинк', 'Кальций', 'Витамин C', 'Витамин B12', 'Фолиевая кислота', 'Йод', 'Мультивитамины', 'Креатин', 'Протеин', 'Коллаген', 'Мелатонин'];
const TIMES = {am: 'утро', pm: 'день', ev: 'вечер'};
const FOOD = {with: 'во время еды', before: 'до еды', after: 'после еды', empty: 'натощак'};
export const loadSupps = () => { try { const x = JSON.parse(ls.get('lia_supps') || 'null'); return x && Array.isArray(x.list) ? {log: {}, ...x} : {list: [], log: {}}; } catch (e) { return {list: [], log: {}}; } };
const saveSupps = x => {
  const json = JSON.stringify(x);
  ls.set('lia_supps', json);
  if (ls.get('lia_supps') !== json) { C.flash('Не удалось сохранить на устройстве',undefined,{kind:'err'}); return false; }
  touchLocal(); renderSupps(); return true;
};
let spEdit = null,supplementEntry;
// Дни приёма: 1 — понедельник … 7 — воскресенье; поля нет — каждый день.
const weekday = d => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7 + 1;
const inCourse = (s, d) => (!s.start || s.start <= d) && (!s.end || s.end >= d);
const activeOn = (s, d) => inCourse(s, d) && (!s.days?.length || s.days.includes(weekday(d)));

function renderSupps() {
  const td = C.today(), S = loadSupps(), act = S.list.filter(s => activeOn(s, td)), log = S.log[td] || {};
  const doses = act.flatMap(s => (s.times?.length ? s.times : ['am']).map(t => ({s, t})));
  const taken = doses.filter(x => (log[x.s.id] || []).includes(x.t)).length;
  const todayBox=$('#sp_today'),active=todayBox.contains(document.activeElement)?document.activeElement.dataset:null;
  todayBox.closest('.spgrid').hidden=!S.list.length;
  C.setHTML(todayBox, doses.length ? `<p class="note">${taken} из ${doses.length} отмечено</p><ul class="sptoday">${doses.map(({s, t}) => {
    const on = (log[s.id] || []).includes(t);
    return `<li><button type="button" class="spchk" data-spk="${esc(s.id)}" data-spt2="${esc(t)}" aria-pressed="${on}"><span class="box" aria-hidden="true">${on ? '✓' : ''}</span><span><b>${esc(s.name)}</b>${s.dose ? ` · ${esc(s.dose)}` : ''}<small>${TIMES[t]}${s.food ? ' · ' + FOOD[s.food] : ''}</small></span></button></li>`; }).join('')}</ul>`
    : '<p class="note">На сегодня ничего нет.</p>');
  if(active?.spk)[...todayBox.querySelectorAll('[data-spk]')].find(b=>b.dataset.spk===active.spk&&b.dataset.spt2===active.spt2)?.focus({preventScroll:true});
  const d7 = [...Array(7)].map((_, i) => addDays(td, i - 6));
  C.setHTML($('#sp_list'), S.list.length ? `<ul class="splist">${S.list.map(s => {
    const need = d7.filter(d => activeOn(s, d)).length * (s.times?.length || 1), got = d7.reduce((n, d) => n + ((S.log[d] || {})[s.id] || []).length, 0);
    const over = s.end && s.end < td;
    return `<li class="${over ? 'over' : ''}"><button type="button" class="ux-supp-row ghost" data-spe="${esc(s.id)}"><b translate="no">${esc(s.name)}</b>${s.dose ? ` · ${esc(s.dose)}` : ''}<small class="note">${(s.times || []).map(t => TIMES[t]).join(', ')}${s.days?.length ? ' · ' + s.days.map(n => WD[n - 1]).join(', ') : ''}${s.food ? ' · ' + FOOD[s.food] : ''}${s.start || s.end ? ` · ${s.start ? 'с ' + esc(dShort(s.start)) : ''}${s.end ? ' по ' + esc(dShort(s.end)) : ''}` : ''}${over ? ' · курс закончен' : ''}${s.note ? ' · ' + esc(s.note) : ''}</small></button>
      <span class="sp7" title="за 7 дней">${need ? `${got} / ${need}` : ''}</span><span class="acts"><button type="button" class="ghost sm" data-spd="${esc(s.id)}" aria-label="Удалить ${esc(s.name)}">✕</button></span></li>`; }).join('')}</ul>` : supplementEmptyHTML());
}

function spFill(s) {
  spEdit = s ? s.id : null;
  $('#sp_ft').textContent = s ? 'Изменить добавку' : 'Новая добавка';
  $('#sp_n').value = s?.name || ''; $('#sp_d').value = s?.dose || ''; $('#sp_food').value = s?.food || '';
  $('#sp_s').value = s?.start || ''; $('#sp_e').value = s?.end || ''; $('#sp_note').value = s?.note || '';
  for (const b of document.querySelectorAll('[data-spt]')) b.setAttribute('aria-pressed', s ? (s.times || []).includes(b.dataset.spt) : b.dataset.spt === 'am');
  for (const b of document.querySelectorAll('[data-spw]')) b.setAttribute('aria-pressed', !s?.days?.length || s.days.includes(+b.dataset.spw));
  $('#sp_err').textContent = '';
}

/* ================= здоровье ================= */
const hlWide = matchMedia('(min-width:1024px)'), hlFull = new Set();
const hlMore = (key, rest) => `<button type="button" class="link hlmore" data-hlmore="${key}" aria-expanded="${hlFull.has(key)}">${hlFull.has(key) ? 'Свернуть' : `Ещё ${rest} ›`}</button>`;
// По макету: отмеченные видны всегда, остальные места по порядку списка.
function hlOptions(list, sel, key, limit) {
  let free = limit - list.filter(c => sel.has(c.id)).length, hidden = 0;
  const html = list.map(c => {
    const show = sel.has(c.id) || free-- > 0;
    if (!show) hidden++;
    return `<label class="hlopt"${show || hlFull.has(key) ? '' : ' hidden'}><input type="checkbox" value="${c.id}" ${sel.has(c.id) ? 'checked' : ''}> <span>${esc(c.n)}</span></label>`;
  }).join('');
  return html + (hidden ? hlMore(key, hidden) : '');
}

// «В твоей программе»: упражнения действующей программы с ограничениями и замены из справочника.
// Программа не меняется. Строки пока только на русском: переводы EN и DE присылает владелец.
function programRiskHTML(ids) {
  const program = C.activeProgram(), risks = getLang() === 'ru' && program ? programRisks(program, ids) : [];
  if (!risks.length) return '';
  const why = x => esc([...new Set(x.reasons.map(r => LOADS[r.load]))].join(', '));
  return `<section class="panel hlmine hlprog" aria-labelledby="hlph"><h3 id="hlph">В твоей программе</h3>
    <p class="note">«<span translate="no">${esc(program.name)}</span>». Замену согласуй с врачом или тренером.</p><ul class="hlxs">${risks.map(x => `<li class="hlx"><span>${esc(x.ex)}</span><small>${why(x)}</small>
      ${x.swaps.length ? `<b>Варианты замены</b><div class="hlswaps">${x.swaps.map(n => `<button type="button" class="chip" data-tq="${esc(n)}">${esc(n)}</button>`).join('')}</div>`
    : '<p>Замены без ограничений в справочнике нет. Обсуди упражнение с врачом.</p>'}</li>`).join('')}</ul></section>`;
}

function renderHealth() {
  const h = loadHealth(), sel = new Set(h.ids);
  const focused = document.activeElement?.closest?.('#hl_c,#hl_s') && document.activeElement.value;
  C.setHTML($('#hl_c'), hlOptions(CONDITIONS, sel, 'c', hlWide.matches ? 8 : 5));
  C.setHTML($('#hl_s'), hlOptions(SURGERIES, sel, 's', hlWide.matches ? 6 : 3));
  if (focused) $('#hl_form input[value="' + focused + '"]')?.focus({preventScroll: true});
  if (document.activeElement !== $('#hl_other')) $('#hl_other').value = h.other || '';
  if (!h.ids.length) { C.setHTML($('#hl_res'), '<div class="panel"><p class="note">Отметь заболевания или операции — покажу упражнения, которых стоит избегать или делать с осторожностью. Значки ⛔ и ⚠ появятся и в справочнике, и в программе.</p></div>'); return; }
  const mine = C.exNames(), mineRisk = mine.map(ex => ({ex, ...assess(ex, h.ids)})).filter(x => x.level);
  const chip = (x, cls, hide) => `<li class="hlx ${cls}"${hide ? ' hidden' : ''}><span>${esc(x.ex)}</span><small>${esc([...new Set(x.reasons.filter(r => r.level === cls).map(r => LOADS[r.load]))].join(', '))}</small></li>`;
  let html = programRiskHTML(h.ids) + (mineRisk.length ? `<section class="panel hlmine" aria-labelledby="hlmh"><h3 id="hlmh">В твоих тренировках</h3>
    <p class="note">Эти упражнения уже есть в дневнике — обсуди их с врачом.</p><ul class="hlxs">${mineRisk.map((x, i) => chip(x, x.level, i >= 8 && !hlFull.has('mine'))).join('')}</ul>${mineRisk.length > 8 ? `<button type="button" class="link hlmore hlall" data-hlmore="mine" aria-expanded="${hlFull.has('mine')}">${hlFull.has('mine') ? 'Свернуть' : 'Все упражнения из списка ›'}</button>` : ''}</section>`
    : '<section class="panel"><p class="note">Среди упражнений из твоего дневника опасных для выбранных состояний не нашлось. Это не отменяет консультацию врача.</p></section>');
  for (const id of h.ids) {
    const c = conditionById(id);
    if (!c) continue;
    const L = riskyList([id], mine), av = L.filter(x => x.level === 'avoid'), ca = L.filter(x => x.level === 'care');
    html += `<details class="panel hlcond"><summary><span>${esc(c.n)}</span><small class="note">${av.length} — избегать · ${ca.length} — осторожно</small></summary>
      ${c.tip ? `<p class="note">${esc(c.tip)}</p>` : ''}
      <p class="hlwhy">Чего обычно стоит избегать: <b>${esc(c.avoid.map(t => LOADS[t]).join('; ') || '—')}</b>. С осторожностью: ${esc(c.care.map(t => LOADS[t]).join('; ') || '—')}.</p>
      ${av.length ? `<h4>⛔ Может быть опасно</h4><ul class="hlxs">${av.map(x => chip(x, 'avoid')).join('')}</ul>` : ''}
      ${ca.length ? `<h4>⚠ С осторожностью</h4><ul class="hlxs">${ca.map(x => chip(x, 'care')).join('')}</ul>` : ''}</details>`;
  }
  html += '<p class="note disc">Проконсультируйся с лечащим врачом перед началом тренировок: только он знает стадию заболевания, сроки после операции и что можно именно тебе.</p>';
  C.setHTML($('#hl_res'), html);
}

/* ================= запуск ================= */

let recoveryEnd=null,recoveryDay=null,recoveryFactsLast=null;
const readRecoveryWell=()=>{
  const raw=ls.get(WELL_KEY);
  if(!raw)return migrateWell(loadCycle(),null); // Read-only legacy projection, no migration write in the view.
  try{return normWell(JSON.parse(raw));}catch{return normWell(null);}
};
// По макету на компьютере период стоит в строке заголовка.
const wideRecovery=matchMedia('(min-width:1024px)');
function placeRecoveryPeriod(redrawn){
  const root=$('#recoveryView'),head=$('#rxHead');
  if(redrawn)head.textContent='';
  const period=head.querySelector('.rx-period')||root.querySelector('.rx-period');
  if(!period)return;
  if(wideRecovery.matches)head.append(period);else root.prepend(period);
}
function renderRecovery(focusKey){
  const root=$('#recoveryView');if(!root)return;
  const latest=C.today(),to=recoveryEnd&&recoveryEnd<=latest?recoveryEnd:latest;
  const facts=recoveryFacts(readRecoveryWell(),loadCycle(),C.WC(),to);
  recoveryFactsLast=facts;
  if(!recoveryDay||!facts.days.some(row=>row.date===recoveryDay))recoveryDay=to;
  placeRecoveryPeriod(C.setHTML(root,recoveryHTML(facts,recoveryDay,latest)));fillRecoveryEmpty(root);
  if(focusKey){
    const button=root.querySelector(focusKey)||$('#rxHead').querySelector(focusKey);
    (button&&!button.disabled?button:button?.closest('[role=group]')?.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
  }
}
function bindRecovery(){
  const root=$('#recoveryView');if(!root)return;
  root.classList.add('ds');
  wideRecovery.addEventListener('change',()=>placeRecoveryPeriod(false));
  const onClick=event=>{
    const button=event.target.closest('button[data-rx-step],button[data-rx-day]');
    if(!button||!recoveryFactsLast)return;
    if(button.dataset.rxStep){
      const to=addDays(recoveryFactsLast.to,Number(button.dataset.rxStep)),latest=C.today();
      recoveryEnd=to>=latest?null:to;recoveryDay=null;
      renderRecovery('[data-rx-step="'+button.dataset.rxStep+'"]');
    }else{
      const pos=recoveryFactsLast.days.findIndex(row=>row.date===recoveryDay)+Number(button.dataset.rxDay);
      const next=recoveryFactsLast.days[pos];if(!next)return;
      recoveryDay=next.date;renderRecovery('[data-rx-day="'+button.dataset.rxDay+'"]');
    }
  };
  root.addEventListener('click',onClick);$('#rxHead').addEventListener('click',onClick);
}

export function initWellness(ctx) {
  C = ctx;
  bindRecovery();
  $('#tab-cycle').addEventListener('click', onCycleClick);
  $('#tab-cycle').addEventListener('click', e => { if (e.target.id === 'cy_other') try { e.target.showPicker(); } catch { /* браузер откроет выбор сам */ } });
  $('#tab-health').addEventListener('click', e => {
    const b = e.target.closest('[data-hlmore]'); if (!b) return;
    const k = b.dataset.hlmore; hlFull.has(k) ? hlFull.delete(k) : hlFull.add(k); renderHealth();
    $('#tab-health [data-hlmore="' + k + '"]')?.focus({preventScroll: true});
  });
  hlWide.addEventListener('change', () => { if (!$('#tab-health').hidden) renderHealth(); });
  // «Сегодня»: самочувствие одной кнопкой и «Скрыть»
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cymq],[data-cyhide],[data-wmood],.wmood .wmore');
    if (!b) return;
    const x = loadCycle(), td = C.today();
    if (b.dataset.wmood) { const cur = loadWell().days[td]?.mood, v = cur === b.dataset.wmood ? '' : b.dataset.wmood; if (setWell(td, {mood: v})) { C.localReceipt(v ? 'Самочувствие сохранено' : 'Отметка снята'); C.rerender && C.rerender(); } return; }
    if (b.matches('.wmood .wmore')) { openScales(td); return; }
    if (b.dataset.cymq) { if (setWell(td, {mood: b.dataset.cymq})) { renderCycle(); C.localReceipt('Самочувствие сохранено'); } }
    else { x.on = false; saveCycle(x); C.flash('Цикл скрыт. Вернуть можно в «Профиль → Цикл»', {label: 'Вернуть', fn: () => { const y = loadCycle(); y.on = true; saveCycle(y); }}); }
      });
  $('#cy_prev').onclick = () => { const [y, m] = cyMonth.split('-').map(Number), d = new Date(Date.UTC(y, m - 2, 1)); cyMonth = d.toISOString().slice(0, 7); renderCycle(); };
  $('#cy_next').onclick = () => { const [y, m] = cyMonth.split('-').map(Number), d = new Date(Date.UTC(y, m, 1)); cyMonth = d.toISOString().slice(0, 7); renderCycle(); };
  $('#cy_day').addEventListener('change', e => { if (e.target.id === 'cy_note') { const x = loadCycle(); x.days[cySel] = {...(x.days[cySel] || {}), note: e.target.value.trim()}; saveCycle(x); } });
  $('#cy_set').addEventListener('change', () => { const x = loadCycle(); x.len = Math.min(40, Math.max(21, parseInt($('#cy_len').value, 10) || 28)); x.plen = Math.min(10, Math.max(2, parseInt($('#cy_plen').value, 10) || 5)); x.on = $('#cy_on').checked; saveCycle(x); });
  $('#cy_set').addEventListener('submit', e => e.preventDefault());
  // БАДы
  $('#splist').innerHTML = SP_SUG.map(n => `<option value="${esc(n)}">`).join('');
  $('#sp_t').addEventListener('click', e => { const b = e.target.closest('[data-spt]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
  $('#sp_w').addEventListener('click', e => { const b = e.target.closest('[data-spw]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
  supplementEntry=bindSupplementEntry($('#tab-supps'),spFill);
  $('#sp_form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#sp_n').value.trim(), times = [...document.querySelectorAll('[data-spt][aria-pressed=true]')].map(b => b.dataset.spt);
    if (!name) { $('#sp_err').textContent = 'Впиши название'; $('#sp_n').focus(); return; }
    if (!times.length) { $('#sp_err').textContent = 'Выбери, когда принимать'; return; }
    const days = [...document.querySelectorAll('[data-spw][aria-pressed=true]')].map(b => +b.dataset.spw);
    if (!days.length) { $('#sp_err').textContent = 'Выбери хотя бы один день'; return; }
    const s = $('#sp_s').value, en = $('#sp_e').value;
    if (s && en && en < s) { $('#sp_err').textContent = 'Окончание раньше начала'; return; }
    const S = loadSupps(), item = {id: spEdit || 's-' + Date.now().toString(36), name, dose: $('#sp_d').value.trim(), times, food: $('#sp_food').value, start: s, end: en, note: $('#sp_note').value.trim(), ...(days.length < 7 ? {days} : {})};
    S.list = spEdit ? S.list.map(x => (x.id === spEdit ? item : x)) : [...S.list, item];
    if (!saveSupps(S)) return;
    const receipt=spEdit?'Сохранено':'Добавлено в список';supplementEntry.close();C.localReceipt(receipt);
  });
  $('#tab-supps').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const S = loadSupps(), td = C.today();
    if (b.dataset.spk) { const day = {...(S.log[td] || {})}, cur = new Set(day[b.dataset.spk] || []); cur.has(b.dataset.spt2) ? cur.delete(b.dataset.spt2) : cur.add(b.dataset.spt2); day[b.dataset.spk] = [...cur]; S.log[td] = day;
      // храним отметки за 120 дней
      for (const d of Object.keys(S.log)) if (d < addDays(td, -120)) delete S.log[d];
      saveSupps(S); }
    else if (b.dataset.spe) { const x=S.list.find(item=>item.id===b.dataset.spe);if(x)supplementEntry.open(x,b); }
    else if (b.dataset.spd) {
      const x=S.list.find(item=>item.id===b.dataset.spd);if(!x)return;
      S.list=S.list.filter(item=>item.id!==x.id);
      if(!saveSupps(S))return;
      supplementEntry.focusAdd();
      C.flash('Удалено',{label:'Вернуть',fn:()=>{const y=loadSupps();y.list.push(x);saveSupps(y);}});
    }
  });
  // здоровье
  $('#hl_form').addEventListener('change', () => {
    const ids = [...document.querySelectorAll('#hl_form input[type=checkbox]:checked')].map(i => i.value);
    saveHealth({ids, other: $('#hl_other').value.trim()});
    renderHealth(); C.onLocal();
  });
  $('#hl_form').addEventListener('submit', e => e.preventDefault());
}

export function renderWellness(tab) {
  if (!C) return;
  if (!tab || tab === 'cycle') renderCycle();
  if (!tab || tab === 'supps') renderSupps();
  if (!tab || tab === 'health') renderHealth();
  if (tab==='recovery'||(!tab&&document.documentElement.dataset.tab==='recovery'))renderRecovery();
}
void phaseOf;
