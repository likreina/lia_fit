// Профиль: данные анкеты одним экраном, правка анкеты и настройки сводок.
// Вход не нужен: без ключа GitHub изменения хранятся на этом устройстве.
import {esc, fmt, num, legacyFixes, findRow, dShort, gymName, WTL} from './core.js';
import {legacyChanges, fixApplicable} from './legacy-fix.js';
import {t,tr} from './i18n.js';
import {adviceMode, saveAdviceMode} from './advice-mode.js';
import {ACTIVITY, GOALS} from './nutrition.js';
import {EXP, MODES, openOnboard} from './onboard.js';
import {changesForSport} from './sport-settings.js';
import {ACTS} from './sections/workout/activity-ui.js';
import {sportGoalKind,validSportMetricGoal} from './sport-goals.js';
import {KIND_SPORT,SPORTS_PICK as SPORTS, mySports, parseGoal, parseTime, mmss, sportOf} from './session.js';

let C = null;
// Раскрытые блоки остаются раскрытыми после правки; «Залы» и «В дневнике» раскрыты сразу, как в макете.
const foldOpen = new Set(['gyms', 'stat']);
const spOpen = new Set(); // раскрытые карточки видов спорта не схлопываются после правки
const $ = s => document.querySelector(s);
const lsg = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lss = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };

// R-05/П-10: исправления по залам — только после предпросмотра со списком записей и явного «Применить».
// Одна построчная операция (legacy-fix.js): поздние правки тех же тренировок не затираются, отмена возвращает
// прежние значения только тем строкам, которые с тех пор не меняли. Исходные значения остаются в записи (orig, gym0).
export function openLegacyFix() {
  if (!C?.canWrite()) return;
  const {op, undo, n, rows} = legacyChanges(C.W());
  if (!n) return;
  const cell = (ex, wt) => esc(ex) + (wt && WTL[wt] ? `<span class="note">${esc(WTL[wt])}</span>` : '');
  const html = `<table><thead><tr><th>Дата</th><th>Зал</th><th>Было</th><th>Станет</th></tr></thead><tbody>${rows.map(r => r.kind === 'gym'
    ? `<tr><td class="d">${esc(dShort(r.date))}</td><td>${esc(r.from)}</td><td>${esc(r.from)}</td><td>${esc(gymName(r.to))}</td></tr>`
    : `<tr><td class="d">${esc(dShort(r.date))}</td><td>${esc(gymName(r.gym))}</td><td>${cell(r.from, r.fromWt !== r.toWt ? r.fromWt : '')}</td><td>${cell(r.to, r.fromWt !== r.toWt ? r.toWt : '')}</td></tr>`).join('')}</tbody></table>`;
  C.openFix({title: t('Уточнить {0} старых записей?', n), effect: ['Упражнения в залах HM, DDX, BF и болгарские с общим весом до 12.12.2026 (это Смит).', 'Исходные значения сохранятся в записи.', 'Сразу после изменения его можно отменить.'].map(x => t(x)).join(' '), html, rows}, () => {
    if (!C.change(op, true)) { C.flash(t('Не удалось сохранить на устройстве'),undefined,{kind:'err'}); return false; }
    C.flash(t('Уточнено записей: {0}', n), {label: t('Вернуть'), fn: () => {
      const k = fixApplicable(C.W(), undo, findRow);
      if (!k) { C.flash(t('Отменять нечего: эти записи уже изменены после уточнения')); return; }
      if (!C.change(undo, true)) { C.flash(t('Не удалось сохранить на устройстве'),undefined,{kind:'err'}); return; }
      C.flash(k < undo.ch.length ? t('Отмена выполнена для {0} из {1} записей. Остальные уже изменились.', k, undo.ch.length) : t('Уточнение отменено'));
    }});
    return true;
  });
}
const dD = iso => iso ? iso.split('-').reverse().join('.') : '';
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };

export function initProfile(ctx) {
  C = ctx;
  const root = $('#tab-profile');
  root.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.fold) d.open ? foldOpen.add(d.dataset.fold) : foldOpen.delete(d.dataset.fold); if (d.matches?.('.pfsp')) d.open ? spOpen.add(d.dataset.sp) : spOpen.delete(d.dataset.sp); }, true);
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'pf_edit' || b.dataset.pfOnb != null) openOnboard(true);
    else if (b.id === 'pf_fix') openLegacyFix();
    else if (b.dataset.pfwg) { if(!C.change({t: 'prof', p: {wgoal: +b.dataset.pfwg}}))return; C.receipt('Цель на неделю сохранена'); }
    else if (b.dataset.spt) toggleSport(b.dataset.spt);
    else if (b.dataset.spx) setSport(b.dataset.spx, {exp: b.dataset.v});
    else if (b.dataset.spf) setSport(b.dataset.spf, {freq: +b.dataset.v});
    else if (b.dataset.spc) setSport(b.dataset.spc, {coach: b.dataset.v === '1'});
    else if (b.dataset.bdel) { const L = (C.PR().bands || []).filter(x => x.id !== b.dataset.bdel); if(!C.change({t: 'prof', p: {bands: L}}))return; C.flash('Резинка удалена'); }
  });
  root.addEventListener('submit', e => {
    if (e.target.id === 'pf_bandf') {
      e.preventDefault(); const f = e.target, v = k => f.querySelector(`[name=${k}]`).value.trim();
      const lo = num(v('lo')), hi = num(v('hi')), n = v('n').slice(0, 40), err = f.querySelector('.ferr');
      if (!n) { err.textContent = 'Назови резинку, например «Резинка № 1»'; f.querySelector('[name=n]').focus(); return; }
      if (!(hi > 0) || (lo > 0 && lo > hi)) { err.textContent = 'Сопротивление — от и до, в килограммах (как на упаковке)'; f.querySelector('[name=lo]').focus(); return; }
      err.textContent = '';
      const L = [...(C.PR().bands || []), {id: 'b' + Date.now().toString(36), n, brand: v('brand').slice(0, 40), color: v('color').slice(0, 20), lo: lo > 0 ? lo : 0, hi, use: v('use')}];
      if(!C.change({t: 'prof', p: {bands: L}}))return; C.receipt('Резинка добавлена'); return;
    }
    if (e.target.id === 'pf_gymf') {
      e.preventDefault(); const m = {};
      e.target.querySelectorAll('[data-gymn]').forEach(i => { const v = i.value.trim().slice(0, 60); if (v && v !== i.dataset.gymn) m[i.dataset.gymn] = v; });
      if(!C.change({t: 'prof', p: {gymNames: m}}))return; C.receipt('Названия залов сохранены'); return;
    }
    const metric=e.target.closest('[data-spmetric]');
    if (metric) {
      e.preventDefault();
      const id=metric.dataset.spmetric, type=sportGoalKind(id);
      if (e.submitter?.value==='clear') {
        if (setSport(id,{metricGoal:null})) C.receipt('Цель снята');
        return;
      }
      const raw=n=>metric.elements[n]?.value.trim()||'', val=n=>raw(n)===''?NaN:Number(raw(n));
      const goal=type==='hold'?{type,movement:raw('movement'),seconds:val('seconds')}:
        {type,kind:raw('kind'),count:val('count'),work:val('work'),rest:val('rest')};
      if (!validSportMetricGoal(id,goal)) {
        metric.querySelector('[role=alert]').textContent=tr('Проверь значения цели.');
        return;
      }
      if (setSport(id,{metricGoal:goal})) C.receipt('Цель сохранена');
      return;
    }
    const f = e.target.closest('[data-spgoal]'); if (!f) return;
    e.preventDefault();
    const t = f.querySelector('[data-gt]')?.value || 'text', err = f.querySelector('[data-gerr]');
    let goal;
    if (t === 'text') goal = f.querySelector('[data-gx]').value.trim().slice(0, 80);
    else {
      const v = num(f.querySelector('[data-gm]').value), u = f.querySelector('[data-gu]').value, ts = f.querySelector('[data-gs]').value.trim();
      if (!(v > 0)) { err.textContent = 'Укажи дистанцию'; f.querySelector('[data-gm]').setAttribute('aria-invalid', 'true'); f.querySelector('[data-gm]').focus(); return; }
      const sec = ts ? parseTime(ts) : null;
      if (t === 'time' && !sec) { err.textContent = 'Время — мм:сс или ч:мм:сс, секунды от 00 до 59'; f.querySelector('[data-gs]').setAttribute('aria-invalid', 'true'); f.querySelector('[data-gs]').focus(); return; }
      const d = `${fmt(v)} ${u === 'm' ? 'м' : 'км'}`;
      goal = t === 'time' ? `${d} за ${mmss(sec)}` : `${d} без остановки`;
    }
    err.textContent = ''; if (setSport(f.dataset.spgoal, {goal})) C.receipt('Цель сохранена');
  });
  // те же ключи, что в тренировке и питании: переключатели синхронны
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-gt]')) { const f = t.closest('form'), tx = t.value === 'text'; f.querySelector('[data-gtx]').hidden = !tx; f.querySelector('[data-gtw]').hidden = t.value !== 'time'; for (const x of f.querySelectorAll('[data-gm],[data-gu]')) x.closest('.f').hidden = tx; return; }
    if (t.id === 'pf_rest') { lss('lia_restauto', t.checked ? '1' : '0'); C.flash(t.checked ? 'Таймер отдыха включён' : 'Таймер отдыха выключен'); }
    else if (t.name === 'pf_advice') { if (saveAdviceMode(t.value)) C.localReceipt('Сохранено');
      else { t.closest('#pf_advice').querySelector(`[value=${adviceMode()}]`).checked = true; C.flash('Не удалось сохранить на устройстве',undefined,{kind:'err'}); } }
    else if (t.id === 'pf_burn') { if (lss('lia_addburn', t.checked ? '1' : '0')) C.localReceipt('Сохранено');
      else { t.checked = !t.checked; C.flash('Не удалось сохранить на устройстве',undefined,{kind:'err'}); } }
  });
  renderProfile();
}

export function renderProfile() {
  if (!C) return;
  const P = C.PR(), W = C.W(), B = [...C.B()].filter(m => m.w > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const y = +C.today().slice(0, 4), age = P.by ? y - P.by : null;
  const act = ACTIVITY.find(a => a[0] === +P.act), first = B[0], last = B[B.length - 1];
  const wd = [...W].map(w => w.date).sort(), progs = P.programs || [];
  const wg = +P.wgoal || 3;
  const row = (k, v, cls = '', href = '') => `<div class="${cls}"><dt>${href ? `<a href="${href}">${esc(k)}</a>` : esc(k)}</dt><dd>${v ? esc(v) : '<span class="pfnone">не указано</span>'}</dd></div>`;
  const rows = [
    ['Пол', P.sex === 'f' ? 'женский' : P.sex === 'm' ? 'мужской' : ''],
    ['Возраст', age ? `${age} ${plural(age, 'год', 'года', 'лет')}` : ''],
    ['Рост', P.h ? `${fmt(P.h)} см` : ''],
    ['Последний замер веса', last ? `${fmt(last.w)} кг · ${dD(last.date)}` : '', '', '#body'],
    ['Первый замер в дневнике', first ? `${fmt(first.w)} кг · ${dD(first.date)}` : ''],
    ['Цель', GOALS[P.goal] || ''],
    ['Опыт', (EXP.find(e => e[0] === P.exp) || [])[1] || ''],
    ['Как тренируюсь', (MODES.find(e => e[0] === P.mode) || [])[1] || ''],
    ['Активность', act ? `${act[1]}: ${act[2]}` : ''],
  ];
  // Пустая анкета: одно предложение и кнопка вместо девяти строк «не указано».
  const blank = !P.onb && rows.every(r => !r[1]);
  const stat = W.length || progs.length ? `<details class="panel pfbands pfstat" data-fold="stat"${foldOpen.has('stat') ? ' open' : ''}><summary><h3 id="pf_th">В дневнике</h3><small class="note">${W.length ? `${W.length} ${plural(W.length, 'тренировка', 'тренировки', 'тренировок')}` : ''}</small></summary>
    <dl class="pfrows">
      ${row('Тренировок', String(W.length))}
      ${wd.length ? row('Первая', dD(wd[0])) + row('Последняя', dD(wd[wd.length - 1])) : ''}
      ${progs.length ? `<div class="pfwide"><dt>Программы</dt><dd><ul class="pfprogs">${progs.map(p => `<li>${esc(p.name)} <small>${p.status === 'done' ? 'завершена' : p.status === 'active' ? 'идёт' : 'на паузе'}</small></li>`).join('')}</ul></dd></div>` : ''}
    </dl>
  </details>` : '<section class="panel pfstat"><h3 id="pf_th">В дневнике</h3><p class="note">Тренировок пока нет</p></section>';
  const nFix = C.canWrite() ? legacyFixes(W)[1] : 0;
  $('#pf_edit').hidden = blank; // на пустой анкете кнопка стоит в самой карточке
  $('#pf_edit').textContent = tr(P.onb ? 'Изменить анкету' : 'Заполнить анкету');
  C.setHTML($('#pf_body'), `
  <section class="panel pfcard" aria-labelledby="pf_h">
    <h3 id="pf_h">Анкета</h3>
    <p class="note pf-completion">${P.onb ? `Анкета заполнена ${esc(dD(P.onb))}` : 'Анкета ещё не заполнена'}</p>
    ${blank ? '<button type="button" class="primary" data-pf-onb>Заполнить анкету</button>' : `<dl class="pfrows">${rows.map(r => row(...r)).join('')}</dl>`}
  </section>
  ${sportsHTML(P)}
  ${gymsHTML(P)}
  ${blank ? stat + bandsHTML(P) : ''}
  `);
  C.setHTML($('#pf_settings'), `
  ${nFix ? `<section class="panel pffix" aria-labelledby="pf_fixh"><h3 id="pf_fixh">Старые записи можно уточнить</h3><p class="note">${nFix} записей сделаны до появления вариантов упражнений: по залу понятно, какой это был тренажёр. Сами записи не менялись — уточнение только с твоего согласия, исходные значения сохранятся.</p><button type="button" class="sm" id="pf_fix">Посмотреть и уточнить</button></section>` : ''}
  <section class="panel pfset" aria-labelledby="pf_sh"><h3 id="pf_sh">Настройки</h3>
    <p class="note">Итоги программы — в «Тренировки» → «Программы» → «Результаты». Сводка за даты — в журнале.</p>
    <p class="ovl" id="pf_wgl">Цель на неделю, тренировок</p>
    <div class="chips pfchips" role="group" aria-labelledby="pf_wgl">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" class="chip" data-pfwg="${n}" aria-pressed="${n === wg}">${n}</button>`).join('')}</div>
    <p class="ovl" id="pf_advice_l">Совет по весу</p>
    <div class="pfseg" id="pf_advice" role="radiogroup" aria-labelledby="pf_advice_l" aria-describedby="pf_advice_hint">
      ${[['realistic', 'Вес на сегодня'], ['progress', 'Следующая цель']].map(([v, n]) => `<label><input type="radio" name="pf_advice" value="${v}" ${adviceMode() === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}
    </div>
    <p class="note" id="pf_advice_hint">«Вес на сегодня» учитывает план повторов и прошлые рабочие подходы. «Следующая цель» предлагает вес выше недавнего результата.</p>
    <label class="pfsw"><span>Таймер отдыха запускается сам после подхода</span><input type="checkbox" role="switch" class="sw" id="pf_rest" ${lsg('lia_restauto') === '1' ? 'checked' : ''}></label>
    <label class="pfsw"><span>Добавлять расход на тренировках к норме калорий</span><input type="checkbox" role="switch" class="sw" id="pf_burn" ${lsg('lia_addburn') === '1' ? 'checked' : ''}></label>
  </section>
  ${blank ? '' : bandsHTML(P) + stat}`);
}

// ---------- виды спорта ----------
function toggleSport(id) {
  const current=mySports(C.PR()), has=current.some(s=>s.id===id);
  if (has && current.length===1) {C.flash('Нужен хотя бы один вид спорта');return;}
  C.change({t:'sport-settings',...(has?{remove:[id]}:{add:[id]})});
}
function setSport(id, patch) {
  const changes=changesForSport(C.PR(),id,patch);
  return !changes.length || C.change({t:'sport-settings',changes});
}
// коды залов из журнала → полные названия; хранятся в профиле (в зашифрованном дневнике), не в коде
function gymsHTML(P) {
  const codes = [...new Set(C.W().map(w => w.gym).filter(g => g && g !== '—'))].sort();
  if (!codes.length) return '';
  const N = P.gymNames || {};
  return `<details class="panel pfbands pfgy" data-fold="gyms"${foldOpen.has('gyms') ? ' open' : ''}><summary><h3 id="pf_gy">Залы</h3><small class="note" translate="no">${esc(codes.map(g => N[g] || g).join(', '))}</small></summary>
    <p class="note">Как зал называется в журнале и на графиках. Код остаётся в записях, меняется только подпись.</p>
    <form id="pf_gymf" class="pfgyms">${codes.map((g, i) => `<label class="f"><span>${esc(g)}</span><input data-gymn="${esc(g)}" value="${esc(N[g] || '')}" placeholder="${esc(g)}" maxlength="60" autocomplete="off"></label>`).join('')}
    <button type="submit">Сохранить названия</button></form></details>`;
}
function metricGoalForm(s) {
  const kind=sportGoalKind(s.id);
  if (!kind) return '';
  const current=validSportMetricGoal(s.id,s.metricGoal)?s.metricGoal:null;
  const n=(name,label,min,max,value)=>`<label class="f"><span>${esc(tr(label))}</span><input name="${name}" type="number" min="${min}" max="${max}" step="1" value="${esc(value??'')}" required></label>`;
  const controls=kind==='hold'?`<label class="f"><span>${esc(tr('Название движения'))}</span><input name="movement" value="${esc(current?.movement||'')}" maxlength="80" required></label>
    ${n('seconds','Удержание, с',1,86400,current?.seconds)}`:
    `<label class="f"><span>${esc(tr('Вид единоборств'))}</span><select name="kind">${ACTS.filter(a=>KIND_SPORT[a.k]==='combat').map(a=>`<option value="${a.k}"${current?.kind===a.k?' selected':''}>${esc(tr(a.n))}</option>`).join('')}</select></label>
    ${n('count','Раундов',1,100,current?.count)}${n('work','Нагрузка, с',1,86400,current?.work)}${n('rest','Отдых, с',0,86400,current?.rest??0)}`;
  return `<details class="pfspg" ${current?'open':''}><summary>${esc(tr(kind==='hold'?'Цель по удержанию':'Цель по раундам'))}</summary><form data-spmetric="${s.id}">
    <div class="pfgrow">${controls}</div><p class="note flag" role="alert"></p><div class="acts"><button type="submit">${esc(tr('Сохранить измеримую цель'))}</button>${current?`<button type="submit" value="clear" formnovalidate>${esc(tr('Снять цель'))}</button>`:''}</div></form></details>`;
}
function sportsHTML(P) {
  const L = mySports(P), on = new Set(L.map(s => s.id));
  const seg = (attr, id, list, cur, lab) => `<div class="chips" role="group" aria-label="${esc(lab)}">${list.map(([k, n]) => `<button type="button" class="chip" data-${attr}="${id}" data-v="${k}" aria-pressed="${String(k) === String(cur)}">${esc(n)}</button>`).join('')}</div>`;
  return `<section class="panel pfsport" aria-labelledby="pf_sp"><h3 id="pf_sp">Виды спорта</h3>
    <p class="note">Отметь всё, чем занимаешься. Для каждого вида — свои поля в записи тренировки и свой прогресс.</p>
    <div class="chips" role="group" aria-label="Виды спорта">${SPORTS.map(s => `<button type="button" class="chip" data-spt="${s.id}" aria-pressed="${on.has(s.id)}">${esc(s.n)}</button>`).join('')}</div>
    <ul class="pfspl">${L.map(s => { const n = (SPORTS.find(x => x.id === s.id) || {n: s.id}).n, sp = SPORTS.find(x => x.id === s.id) || {}, g = parseGoal(s.goal);
      const sub = [(EXP.find(x => String(x[0]) === String(s.exp)) || [])[1], s.freq ? `${s.freq} ${s.freq === 1 ? 'раз' : s.freq < 5 ? 'раза' : 'раз'} в неделю` : '', s.coach ? 'с тренером' : ''].filter(Boolean).join(' · ');
      const unit = sportOf(s.id).du === 'm' ? 'm' : 'km', gt = s.goal ? (g ? (g.s ? 'time' : 'dist') : 'text') : 'time';
      return `<li><details class="pfsp" data-sp="${esc(s.id)}"${spOpen.has(s.id) ? ' open' : ''}><summary><span><b>${esc(n)}</b><small>${esc(sub || 'настроить')}${s.goal ? ` · цель: ${esc(s.goal)}` : ''}</small></span></summary>
      <p class="ovl">Опыт</p>${seg('spx', s.id, EXP, s.exp, 'Опыт: ' + n)}
      <p class="ovl">Тренировок в неделю</p>${seg('spf', s.id, [1, 2, 3, 4, 5, 6, 7].map(x => [x, String(x)]), s.freq, 'Тренировок в неделю: ' + n)}
      <p class="ovl">Тренер</p>${seg('spc', s.id, [['0', 'Без тренера'], ['1', 'Есть тренер']], s.coach ? '1' : '0', 'Тренер: ' + n)}
      <form class="pfspg" data-spgoal="${s.id}"><p class="ovl">Цель</p>
        ${sp.goal === 'dist' ? `<div class="pfgrow"><label class="f">Тип<select data-gt><option value="time"${gt === 'time' ? ' selected' : ''}>Дистанция за время</option><option value="dist"${gt === 'dist' ? ' selected' : ''}>Дистанция без остановки</option><option value="text"${gt === 'text' ? ' selected' : ''}>Своими словами</option></select></label>
        <label class="f">Дистанция<input autocomplete="off" data-gm inputmode="decimal" value="${g ? esc(fmt(unit === 'm' ? g.m : g.m / 1000)) : ''}" placeholder="${unit === 'm' ? '2000' : '5'}"></label>
        <label class="f">Единицы<select data-gu><option value="km"${unit === 'km' ? ' selected' : ''}>км</option><option value="m"${unit === 'm' ? ' selected' : ''}>м</option></select></label>
        <label class="f" data-gtw>Время<input data-gs autocomplete="off" value="${g && g.s ? esc(mmss(g.s)) : ''}" placeholder="25:00"></label></div>` : ''}
        <label class="f" data-gtx${sp.goal === 'dist' && gt !== 'text' ? ' hidden' : ''}>${sp.goal === 'dist' ? 'Цель своими словами' : 'Цель'}<input data-gx value="${esc(gt === 'text' || sp.goal !== 'dist' ? s.goal || '' : '')}" maxlength="80" placeholder="${s.id === 'combat' ? 'Например, 6 раундов по 3 минуты' : 'Например, 3 тренировки в неделю'}"></label>
        <p class="note flag" data-gerr role="alert"></p><button type="submit">Сохранить цель</button></form>
      ${metricGoalForm(s)}
    </details></li>`; }).join('')}</ul>
  </section>`;
}

// ---------- свои резинки (аудит 1А.2, раздел 3.2): цвет у производителей разный, поэтому сопротивление
// указывает сама спортсменка; в подтягиваниях переход на более слабую резинку — уменьшение помощи ----------
const BUSE = [['foot', 'Под стопу'], ['knee', 'Под колено']];
function bandsHTML(P) {
  const L = P.bands || [];
  return `<details class="panel pfbands" data-fold="bands"${foldOpen.has('bands') ? ' open' : ''}><summary><h3 id="pf_bh">Мои резинки</h3><small class="note">${L.length ? `${L.length}` : 'Для подтягиваний и отжиманий с поддержкой'}</small></summary>
    ${L.length ? `<ul class="pfbl">${L.map(b => `<li><span><b>${esc(b.n)}</b><small>${esc([b.brand, b.color, `${b.lo ? fmt(b.lo) + '–' : 'до '}${fmt(b.hi)} кг`, (BUSE.find(u => u[0] === b.use) || [])[1]].filter(Boolean).join(' · '))}</small></span><button type="button" class="ghost sm" data-bdel="${esc(b.id)}" aria-label="Удалить ${esc(b.n)}">Удалить</button></li>`).join('')}</ul>` : '<p class="note">Цвет резинки зависит от производителя. Укажи свои резинки, чтобы отслеживать изменение помощи.</p>'}
    <form id="pf_bandf" class="pfbf" novalidate>
      <label class="f"><span>Название</span><input name="n" placeholder="Резинка № 1" maxlength="40"></label>
      <label class="f"><span>Производитель</span><input name="brand" maxlength="40"></label>
      <label class="f"><span>Цвет</span><input name="color" placeholder="зелёный" maxlength="20"></label>
      <label class="f"><span>Сопротивление от, кг</span><input autocomplete="off" name="lo" inputmode="decimal" placeholder="17"></label>
      <label class="f"><span>до, кг</span><input autocomplete="off" name="hi" inputmode="decimal" placeholder="54"></label>
      <label class="f"><span>Как используешь</span><select name="use"><option value="">—</option>${BUSE.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <p class="ferr" role="alert"></p>
      <button type="submit" class="ghost">Добавить резинку</button></form></details>`;
}
