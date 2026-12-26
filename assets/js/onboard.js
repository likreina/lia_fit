// Анкета: заполняется при первом входе (и правится из меню) — исходные данные,
// от которых дальше считаются изменения. Имя хранится только на устройстве:
// data.json в репозитории открыт всем.
import {esc, fmt, num} from './core.js';
import {ACTIVITY, GOALS} from './nutrition.js';
import {touchLocal} from './vault.js';
import {tr} from './i18n.js';
import {getDiaryMode,setDiaryMode,modeControl,modeLabels} from './diary-mode.js';
import {changesForSport,sportSettings} from './sport-settings.js';
import {SPORTS_PICK as SPORTS, mySports, sportOf} from './session.js';

let C = null, shown = false, initial=null, sportDraft=new Map();
const $ = s => document.querySelector(s);
const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }};
export const userName = () => ls.get('lia_name') || '';
export const EXP = [['new', 'Только начинаю'], ['y1', 'До года'], ['y3', '1–3 года'], ['y3p', 'Больше 3 лет']];
export const MODES = [['self', 'Самостоятельно'], ['program', 'По программе тренера']];
const seg = (name, list, cur) => list.map(([k, n]) => `<button type="button" class="chip" data-o${name}="${k}" aria-pressed="${k === cur}">${esc(n)}</button>`).join('');
const pressed = name => document.querySelector(`[data-o${name}][aria-pressed=true]`)?.dataset['o' + name] || '';

export function initOnboard(ctx) {
  C = ctx;
  const prompt=modeControl('onb_diary_mode'), sports=$('#onb_sp');
  const sportsHeading=$('#onb_s1 .onbq'), sportsNote=sportsHeading.nextElementSibling;
  sportsHeading.before(prompt.label);
  const update=()=>{const food=prompt.select.value==='nutrition';
    sportsHeading.hidden=food;sportsNote.hidden=food;sports.hidden=food;spCount()};
  prompt.select.onchange=update;
  // По макету «Профиль»: режим дневника — две карточки с кружком, а не список.
  const [modeTitle,fullLabel,foodLabel]=modeLabels(),panel=document.createElement('section');
  const heading=document.createElement('h3');heading.id='pf_mode_h';heading.textContent=modeTitle;
  const options=document.createElement('div');options.id='settings_diary_mode';options.className='pfradio';
  options.setAttribute('role','radiogroup');options.setAttribute('aria-labelledby',heading.id);
  for(const [value,text] of [['training',fullLabel],['nutrition',foodLabel]]){
    const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
    input.type='radio';input.name='diarymode';input.value=value;input.checked=getDiaryMode()===value;span.textContent=text;
    label.append(input,span);options.append(label);
  }
  const status=document.createElement('p');status.setAttribute('role','status');status.className='note';status.hidden=true;
  panel.className='panel pfmode';panel.append(heading,options,status);$('#pf_settings').before(panel);
  options.onchange=event=>{
    const ok=setDiaryMode(event.target.value);
    status.hidden=ok;status.textContent=ok?'':modeLabels()[3];
    options.querySelector(`[value=${getDiaryMode()}]`).checked=true;
    if(ok){document.dispatchEvent(new Event('diarymodechange'));C.afterProfile?.()}
  };
  $('#onbform').addEventListener('click', e => {
    const sp = e.target.closest('[data-osp]');
    if (sp) { sp.setAttribute('aria-pressed', sp.getAttribute('aria-pressed') !== 'true'); spCount(); return; }
    const b = e.target.closest('[data-osex],[data-ogoal],[data-oexp],[data-omode],[data-owg]');
    if (!b) return;
    for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
  });
  $('#onb_next').onclick = () => { if ($('#onb_diary_mode').value!=='nutrition'&&!document.querySelector('[data-osp][aria-pressed=true]')) { $('#onb_next').textContent = 'Выбери хотя бы один вид'; return; } step(2); };
  $('#onb_back').onclick = () => {readSportQuestions();step(1);};
  $('#onb_later1').onclick = () => $('#onb_later').click();
  $('#onb_later').onclick = () => { ls.set('lia_onb', 'later'); C.closeOv($('#onbv')); };
  // анкету закрыли без согласия — вернуть плашку с предупреждением
  // Закрыли анкету крестиком или Esc — это то же «Позже»: иначе любая перезагрузка (смена языка, профиля)
  // открывала её снова. Заполнить её можно в профиле.
  new MutationObserver(() => { if ($('#onbv').classList.contains('on')) return; if (!C.PR().onb && !ls.get('lia_onb')) ls.set('lia_onb', 'later'); if (!ls.get('lia_disc')) $('#discb').hidden = false; })
    .observe($('#onbv'), {attributes: true, attributeFilter: ['class']});
  $('#onbform').addEventListener('submit', e => { e.preventDefault(); save(); });
}

// Показать анкету один раз, если она ещё не заполнена
export function maybeOnboard() {
  // за экраном входа анкета не нужна: спросим, когда дневник откроется
  if (document.documentElement.classList.contains('locked')) return;
  const P = C.PR();
  if (shown || P.onb || ls.get('lia_onb') || $('#onbv').classList.contains('on') || document.querySelector('.ov.on')) return;
  shown = true;
  openOnboard();
}

export function openOnboard(edit) {
  const P = C.PR(), B = [...C.B()].sort((a, b) => (a.date < b.date ? -1 : 1)), first = B[0], last = B[B.length - 1];
  initial=structuredClone(P);sportDraft=new Map();
  $('#onb_name').value = userName();
  $('#onb_sex').innerHTML = seg('sex', [['f', 'Женский'], ['m', 'Мужской']], P.sex || '');
  $('#onb_by').value = P.by || ''; $('#onb_h').value = P.h ? fmt(P.h) : '';
  $('#onb_goal').innerHTML = seg('goal', Object.entries(GOALS), P.goal || '');
  $('#onb_act').innerHTML = ACTIVITY.map(([v, n, d]) => `<option value="${v}"${+P.act === v ? ' selected' : ''}>${esc(n)}: ${esc(d)}</option>`).join('');
  if (!P.act) $('#onb_act').value = '1.375';
  const mine = new Set(mySports(P).map(s => s.id));
  // первый вход: сначала выбор спорта (шаг 1), потом анкета (шаг 2); при правке анкеты — сразу шаг 2
  $('#onb_sp').innerHTML = SPORTS.filter(s => s.id !== 'multi').map(s => `<button type="button" class="onbsp" data-osp="${s.id}" aria-pressed="${mine.has(s.id)}"><span>${esc(s.n)}</span><i aria-hidden="true">✓</i></button>`).join('');
  $('#onb_diary_mode').value=getDiaryMode();$('#onb_diary_mode').onchange();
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
  $('#onbvt').textContent = P.onb ? 'Анкета' : 'Настрой дневник';
  // в анкете есть своё согласие — плашку на это время прячем
  $('#discb').hidden = true;
  C.openOv($('#onbv'));
  step(edit || P.onb ? 2 : 1);
}

// Аудит D15: число выбранных — у вопроса, на кнопке только «Продолжить»
function spCount() { const food = $('#onb_diary_mode').value==='nutrition', n = food?0:document.querySelectorAll('[data-osp][aria-pressed=true]').length, c = $('#onb_count'); $('#onb_next').textContent = 'Продолжить'; if (c) { c.textContent = n ? `Выбрано: ${n}` : ''; c.hidden = !n || food; } }
function step(n) {
  $('#onb_s1').hidden = n !== 1; $('#onb_s2').hidden = n !== 2;
  if (n===2) sportQuestions();
  (n === 1 ? ($('#onb_diary_mode').value==='nutrition'?$('#onb_diary_mode'):$('#onb_sp [data-osp]')) : $('#onb_name'))?.focus({preventScroll: true});
}

const chosenSports=()=>[...document.querySelectorAll('[data-osp][aria-pressed=true]')].map(b=>b.dataset.osp);
function readSportQuestions() {
  for (const section of document.querySelectorAll('#onb_sport_options [data-onb-sport]')) {
    const id=section.dataset.onbSport;
    sportDraft.set(id,{exp:section.querySelector('[data-onb-exp]').value,
      freq:Number(section.querySelector('[data-onb-freq]').value),coach:section.querySelector('[data-onb-coach]').checked,
      goal:section.querySelector('[data-onb-goal]').value.trim()});
  }
}
function sportQuestions() {
  const ids=$('#onb_diary_mode').value==='nutrition'?[]:chosenSports();
  for (const el of document.querySelectorAll('[data-onb-strength]')) el.hidden=!ids.includes('strength');
  C.setHTML($('#onb_sport_options'),ids.filter(id=>id!=='strength').map(id=>{
    const data=sportDraft.get(id)||sportSettings(initial||{},id), kind=sportOf(id);
    const question=kind.dist?'Какую дистанцию хочешь осилить?':kind.blocks.includes('holds')&&!kind.blocks.includes('rounds')?
      'Какое движение хочешь освоить?':kind.blocks.includes('rounds')?'Что хочешь улучшить в раундах?':'Чего хочешь добиться в этом виде спорта?';
    return `<fieldset class="onbs" data-onb-sport="${id}"><legend>${esc(tr(kind.n))}</legend><div class="onbg">
      <label class="f"><span>${esc(tr('Опыт тренировок'))}</span><select data-onb-exp><option value="">${esc(tr('Не указано'))}</option>
        ${EXP.map(([key,label])=>`<option value="${key}"${data.exp===key?' selected':''}>${esc(tr(label))}</option>`).join('')}</select></label>
      <label class="f"><span>${esc(tr('Тренировок в неделю'))}</span><select data-onb-freq>${[1,2,3,4,5,6,7].map(n=>`<option value="${n}"${n===(data.freq||2)?' selected':''}>${n}</option>`).join('')}</select></label>
      <label class="fdonly wfull"><input type="checkbox" data-onb-coach${data.coach?' checked':''}> ${esc(tr('Есть тренер'))}</label>
      <label class="f wfull"><span>${esc(tr(question))}</span><input data-onb-goal value="${esc(data.goal||'')}" maxlength="80"></label>
    </div></fieldset>`;
  }).join(''));
}

function save() {
  const err = t => { $('#onb_err').textContent = t; };
  const sex = pressed('sex'), by = num($('#onb_by').value), h = num($('#onb_h').value), y = +C.today().slice(0, 4);
  if (by && (by < 1920 || by > y - 10)) { $('#onb_by').focus(); return err('Проверь год рождения.'); }
  if (h && (h < 100 || h > 230)) { $('#onb_h').focus(); return err('Проверь рост — в сантиметрах.'); }
  const m = {w: num($('#onb_w').value), waist: num($('#onb_waist').value), hips: num($('#onb_hips').value), thigh: num($('#onb_thigh').value)};
  if (m.w != null && (m.w < 25 || m.w > 300)) { $('#onb_w').focus(); return err('Проверь вес — в килограммах.'); }
  if (!$('#onb_ok').checked) { $('#onb_ok').focus(); return err('Отметь, что понимаешь: сайт информационный, при болезнях нужна консультация врача.'); }
  const was = !!C.PR().onb;
  const nm = $('#onb_name').value.trim().slice(0, 40), nmChanged = nm !== userName();
  const p = {goal: pressed('goal') || 'keep', act: +$('#onb_act').value, exp: pressed('exp') || '', mode: pressed('mode') || 'self', wgoal: +pressed('wg') || 3, onb: C.PR().onb || C.today()};
  readSportQuestions();
  const ids=chosenSports(), prev=mySports(initial||{}).map(x=>x.id);
  const mode=$('#onb_diary_mode').value, foodOnly=mode==='nutrition';
  if (!foodOnly&&!ids.length) return err('Выбери хотя бы один вид');
  const changes=[];
  for (const [id,patch] of sportDraft) changes.push(...changesForSport(initial,id,patch));
  if (ids.includes('strength')) changes.push(...changesForSport(initial,'strength',{exp:p.exp,freq:p.wgoal,coach:p.mode==='program'}));
  if (sex) p.sex = sex;
  if (by) p.by = by;
  if (h) p.h = h;
  if(foodOnly)for(const k of ['exp','mode','wgoal'])delete p[k];
  const ops=[...(foodOnly?[]:[{t:'sport-settings',add:ids.filter(id=>!prev.includes(id)),remove:prev.filter(id=>!ids.includes(id)),changes}]),{t:'prof',p}];
  if (Object.values(m).some(v => v != null)) {
    const date = $('#onb_d').value || C.today();
    ops.push({t: 'bup', m: {id: 'm-' + date + '-' + Date.now().toString(36), date, ...m, n: 'анкета'}});
  }
  const beforeMode=getDiaryMode(),changedMode=beforeMode!==mode;
  if(changedMode&&!setDiaryMode(mode))return err(modeLabels()[3]);
  if(!ls.set('lia_disc','1')||!ls.set('lia_name',nm)||!C.changeBatch(ops)){
    if(changedMode)setDiaryMode(beforeMode);return err('Не удалось сохранить на устройстве');
  }
  $('#settings_diary_mode [value=' + mode + ']').checked=true;
  if(changedMode)document.dispatchEvent(new Event('diarymodechange'));
  if(nmChanged)touchLocal();
  const db=$('#discb');if(db)db.hidden=true;
  C.closeOv($('#onbv'));
  C.receipt(was ? 'Анкета сохранена' : 'Готово! Исходные данные сохранены');
  if (p.mode === 'program' && !C.W().length) location.hash = 'program';
  C.afterProfile && C.afterProfile();
}
