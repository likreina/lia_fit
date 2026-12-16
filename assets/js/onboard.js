// Анкета: заполняется при первом входе (и правится из меню) — исходные данные,
// от которых дальше считаются изменения. Имя хранится только на устройстве:
// data.json в репозитории открыт всем.
import {esc, fmt, num} from './core.js';
import {ACTIVITY, GOALS} from './nutrition.js';
import {touchLocal} from './vault.js';
import {SPORTS_PICK as SPORTS, mySports} from './session.js';

let C = null, shown = false;
const $ = s => document.querySelector(s);
const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }};
export const userName = () => ls.get('lia_name') || '';
export const EXP = [['new', 'Только начинаю'], ['y1', 'До года'], ['y3', '1–3 года'], ['y3p', 'Больше 3 лет']];
export const MODES = [['self', 'Самостоятельно'], ['program', 'По программе тренера']];
const seg = (name, list, cur) => list.map(([k, n]) => `<button type="button" class="chip" data-o${name}="${k}" aria-pressed="${k === cur}">${esc(n)}</button>`).join('');
const pressed = name => document.querySelector(`[data-o${name}][aria-pressed=true]`)?.dataset['o' + name] || '';

export function initOnboard(ctx) {
  C = ctx;
  $('#onbform').addEventListener('click', e => {
    const sp = e.target.closest('[data-osp]');
    if (sp) { sp.setAttribute('aria-pressed', sp.getAttribute('aria-pressed') !== 'true'); spCount(); return; }
    const b = e.target.closest('[data-osex],[data-ogoal],[data-oexp],[data-omode],[data-owg]');
    if (!b) return;
    for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
  });
  $('#onb_next').onclick = () => { if (!document.querySelector('[data-osp][aria-pressed=true]')) { $('#onb_next').textContent = 'Выбери хотя бы один вид'; return; } step(2); };
  $('#onb_back').onclick = () => step(1);
  $('#onb_later1').onclick = () => $('#onb_later').click();
  $('#onb_later').onclick = () => { ls.set('lia_onb', 'later'); C.closeOv($('#onbv')); };
  // анкету закрыли без согласия — вернуть плашку с предупреждением
  new MutationObserver(() => { if (!$('#onbv').classList.contains('on') && !ls.get('lia_disc')) $('#discb').hidden = false; })
    .observe($('#onbv'), {attributes: true, attributeFilter: ['class']});
  $('#onbform').addEventListener('submit', e => { e.preventDefault(); save(); });
}

// Показать анкету один раз, если она ещё не заполнена
export function maybeOnboard() {
  const P = C.PR();
  if (shown || P.onb || ls.get('lia_onb') || $('#onbv').classList.contains('on') || document.querySelector('.ov.on')) return;
  shown = true;
  openOnboard();
}

export function openOnboard(edit) {
  const P = C.PR(), B = [...C.B()].sort((a, b) => (a.date < b.date ? -1 : 1)), first = B[0], last = B[B.length - 1];
  $('#onb_name').value = userName();
  $('#onb_sex').innerHTML = seg('sex', [['f', 'Женский'], ['m', 'Мужской']], P.sex || '');
  $('#onb_by').value = P.by || ''; $('#onb_h').value = P.h ? fmt(P.h) : '';
  $('#onb_goal').innerHTML = seg('goal', Object.entries(GOALS), P.goal || '');
  $('#onb_act').innerHTML = ACTIVITY.map(([v, n, d]) => `<option value="${v}"${+P.act === v ? ' selected' : ''}>${esc(n)}: ${esc(d)}</option>`).join('');
  if (!P.act) $('#onb_act').value = '1.375';
  const mine = new Set(mySports(P).map(s => s.id));
  // первый вход: сначала выбор спорта (шаг 1), потом анкета (шаг 2); при правке анкеты — сразу шаг 2
  $('#onb_sp').innerHTML = SPORTS.filter(s => s.id !== 'multi').map(s => `<button type="button" class="onbsp" data-osp="${s.id}" aria-pressed="${mine.has(s.id)}"><span>${esc(s.n)}</span><i aria-hidden="true">✓</i></button>`).join('');
  spCount();
  $('#onb_exp').innerHTML = seg('exp', EXP, P.exp || '');
  $('#onb_mode').innerHTML = seg('mode', MODES, P.mode || 'self');
  $('#onb_wg').innerHTML = seg('wg', [1, 2, 3, 4, 5, 6, 7].map(n => [String(n), String(n)]), String(P.wgoal || 3));
  $('#onb_d').value = C.today();
  for (const [id, k] of [['onb_w', 'w'], ['onb_waist', 'waist'], ['onb_hips', 'hips'], ['onb_thigh', 'thigh']]) { $('#' + id).value = ''; $('#' + id).placeholder = last?.[k] != null ? fmt(last[k]) : ''; }
  $('#onb_start').innerHTML = first
    ? `Исходные данные уже есть — первый замер ${esc(first.date.split('-').reverse().join('.'))}${first.w != null ? `: ${fmt(first.w)} кг` : ''}. Заполни поля, если хочешь добавить замер на сегодня.`
    : 'Это исходная точка: от неё будут считаться изменения веса и замеров.';
  $('#onb_ok').checked = !!ls.get('lia_disc');
  $('#onb_err').textContent = '';
  $('#onbvt').textContent = P.onb ? 'Анкета' : 'Давай познакомимся';
  // в анкете есть своё согласие — плашку на это время прячем
  $('#discb').hidden = true;
  C.openOv($('#onbv'));
  step(edit || P.onb ? 2 : 1);
}

function spCount() { const n = document.querySelectorAll('[data-osp][aria-pressed=true]').length; $('#onb_next').textContent = n ? `Продолжить · ${n}` : 'Продолжить'; }
function step(n) {
  $('#onb_s1').hidden = n !== 1; $('#onb_s2').hidden = n !== 2;
  (n === 1 ? $('#onb_sp [data-osp]') : $('#onb_name'))?.focus({preventScroll: true});
}

function save() {
  const err = t => { $('#onb_err').textContent = t; };
  const sex = pressed('sex'), by = num($('#onb_by').value), h = num($('#onb_h').value), y = +C.today().slice(0, 4);
  if (!sex) return err('Выбери пол — от него зависят нормы калорий и раздел «Цикл».');
  if (by && (by < 1920 || by > y - 10)) { $('#onb_by').focus(); return err('Проверь год рождения.'); }
  if (h && (h < 100 || h > 230)) { $('#onb_h').focus(); return err('Проверь рост — в сантиметрах.'); }
  const m = {w: num($('#onb_w').value), waist: num($('#onb_waist').value), hips: num($('#onb_hips').value), thigh: num($('#onb_thigh').value)};
  if (m.w != null && (m.w < 25 || m.w > 300)) { $('#onb_w').focus(); return err('Проверь вес — в килограммах.'); }
  if (!$('#onb_ok').checked) { $('#onb_ok').focus(); return err('Отметь, что понимаешь: сайт информационный, при болезнях нужна консультация врача.'); }
  const was = !!C.PR().onb;
  const nm = $('#onb_name').value.trim().slice(0, 40), nmChanged = nm !== userName();
  const p = {sex, goal: pressed('goal') || 'keep', act: +$('#onb_act').value, exp: pressed('exp') || '', mode: pressed('mode') || 'self', wgoal: +pressed('wg') || 3, onb: C.PR().onb || C.today()};
  // виды спорта: уже заполненные настройки по каждому виду сохраняем, новые — с данными анкеты
  const ids = [...document.querySelectorAll('[data-osp][aria-pressed=true]')].map(b => b.dataset.osp), was0 = mySports(C.PR());
  if (ids.length) p.sports = ids.map(id => was0.find(s => s.id === id) || {id, exp: id === 'strength' ? p.exp : '', freq: id === 'strength' ? p.wgoal : 2, coach: id === 'strength' && p.mode === 'program'});
  if (by) p.by = by;
  if (h) p.h = h;
  const ops=[{t:'prof',p}];
  if (Object.values(m).some(v => v != null)) {
    const date = $('#onb_d').value || C.today();
    ops.push({t: 'bup', m: {id: 'm-' + date + '-' + Date.now().toString(36), date, ...m, n: 'анкета'}});
  }
  if(!ls.set('lia_disc','1')||!ls.set('lia_name',nm)||!C.changeBatch(ops))return err('Не удалось сохранить на устройстве');
  if(nmChanged)touchLocal();
  const db=$('#discb');if(db)db.hidden=true;
  C.closeOv($('#onbv'));
  C.receipt(was ? 'Анкета сохранена' : 'Готово! Исходные данные сохранены');
  if (p.mode === 'program' && !C.W().length) location.hash = 'program';
  C.afterProfile && C.afterProfile();
}
