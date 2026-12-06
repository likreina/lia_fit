// «Тренировка идёт»: подходы с галочками, таймер отдыха, автосохранение на устройстве,
// свёрнутая панель внизу экрана. При завершении подходы складываются в обычную запись тренировки.
import {esc, fmt, num, dShort, prsOf, live as liveW, wtOf} from './core.js';
import {progression} from './summary.js';
import {catalogOf} from './muscles.js';
import {shareWorkout} from './share.js';

const KEY = 'lia_live', RKEY = 'lia_rest';
const $ = s => document.querySelector(s);
const ls = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* место закончилось — сессия живёт в памяти */ } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* нет доступа */ } },
};
let C = null, S = null, tick = null, lock = null;
// экран не гаснет, пока идёт тренировка (где браузер это умеет)
async function keepAwake() {
  if (!S || lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { lock = null; }
}
function letSleep() { try { lock && lock.release(); } catch (e) { /* уже отпущен */ } lock = null; }

const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const restLen = () => +ls.get(RKEY) || 90;
const save = () => { if (S) ls.set(KEY, JSON.stringify(S)); else ls.del(KEY); };
export const liveActive = () => !!S;

function rowsOf(ex) {
  return liveW(C.W()).flatMap(w => (w.items || []).filter(i => i.ex === ex).map(i => ({...i, date: w.date, gym: w.gym})));
}
function lastOf(ex) {
  let best = null;
  for (const r of rowsOf(ex)) if (!best || r.date > best.date) best = r;
  return best;
}
// подходы для нового упражнения: по прогрессии, иначе как в прошлый раз, иначе один пустой
function setsFor(ex, it) {
  const src = it || lastOf(ex), p = progression(rowsOf(ex));
  const n = Math.max(1, Math.min(10, Math.round(src?.s || 3)));
  const w = p ? p.w : src?.w ?? '', r = p ? p.r : src?.r ?? '';
  return src || p ? Array.from({length: n}, () => ({w: w === '' ? '' : w, r, done: false})) : [{w: '', r: '', done: false}];
}
function exEntry(ex, it) {
  const last = lastOf(ex);
  return {ex, sets: setsFor(ex, it), wt: it?.wt || (last ? wtOf(last) : catalogOf(ex)?.wt || 'total'), mc: it?.mc || last?.mc || '', m: last ? !!last.m : ['mc', 'pl', 'cb', 'sm'].includes(catalogOf(ex)?.eq)};
}

export function startLive(items = [], meta = {}) {
  if (S && !confirm('Тренировка уже идёт. Начать новую? Незавершённые подходы пропадут.')) { openLive(); return; }
  const gyms = C.gyms();
  S = {t0: Date.now(), gym: meta.gym || gyms[0] || '', title: meta.title || '', list: items.map(it => exEntry(it.ex, it)), restEnd: 0, restFor: 0};
  save(); openLive(); C.onLocal(); keepAwake();
  if (!S.list.length) requestAnimationFrame(() => $('#lv_q').focus());
}

function hintTxt(ex) {
  const l = lastOf(ex);
  if (!l) return 'Первый раз — запиши, как получится';
  return `Прошлый раз ${dShort(l.date)}: ${l.s}×${l.r}${l.w ? ' · ' + fmt(l.w) + ' кг' : ''}`;
}

function render() {
  if (!S) return;
  const gyms = C.gyms(), done = S.list.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0), all = S.list.reduce((n, e) => n + e.sets.length, 0);
  $('#lv_gym').innerHTML = [...new Set([S.gym, ...gyms].filter(Boolean))].map(g => `<option ${g === S.gym ? 'selected' : ''}>${esc(g)}</option>`).join('') + '<option value="__new">+ Новый зал</option>';
  $('#lv_prog').textContent = all ? `${done} из ${all} подходов` : '';
  $('#lv_list').innerHTML = S.list.map((e, i) => `<li class="lvx" data-i="${i}">
    <div class="lvh"><h3>${esc(e.ex)}</h3><span class="lvmv">
      <button type="button" class="ghost ic" data-up="${i}" aria-label="Выше: ${esc(e.ex)}" ${i ? '' : 'disabled'}>↑</button>
      <button type="button" class="ghost ic" data-down="${i}" aria-label="Ниже: ${esc(e.ex)}" ${i < S.list.length - 1 ? '' : 'disabled'}>↓</button>
      <button type="button" class="ghost ic" data-xdel="${i}" aria-label="Убрать упражнение ${esc(e.ex)}">✕</button></span></div>
    <p class="note">${esc(hintTxt(e.ex))}</p>
    <table class="lvs"><thead><tr><th scope="col">Подход</th><th scope="col">Вес, кг</th><th scope="col">Повторы</th><th scope="col"><span class="sr">Сделано</span></th></tr></thead><tbody>
    ${e.sets.map((s, k) => `<tr class="${s.done ? 'done' : ''}"><th scope="row">${k + 1}</th>
      <td><input inputmode="decimal" data-f="w" data-k="${k}" value="${esc(s.w === '' ? '' : fmt(s.w))}" aria-label="Вес, подход ${k + 1}, ${esc(e.ex)}"></td>
      <td><input inputmode="numeric" data-f="r" data-k="${k}" value="${esc(s.r)}" aria-label="Повторы, подход ${k + 1}, ${esc(e.ex)}"></td>
      <td><button type="button" class="lvok" data-ok="${k}" aria-pressed="${s.done}" aria-label="Подход ${k + 1} сделан">✓</button></td></tr>`).join('')}
    </tbody></table>
    <div class="lvsa"><button type="button" class="ghost sm" data-sadd="${i}">+ Подход</button>${e.sets.length > 1 ? `<button type="button" class="ghost sm" data-sdel="${i}">− Подход</button>` : ''}</div></li>`).join('');
  $('#lv_empty').hidden = !!S.list.length;
  renderTimer();
}

function renderTimer() {
  if (!S) { $('#lvmini').hidden = true; return; }
  const el = Math.floor((Date.now() - S.t0) / 1000), rest = S.restEnd ? Math.ceil((S.restEnd - Date.now()) / 1000) : 0;
  $('#lv_time').textContent = mmss(el);
  const rb = $('#lv_rest');
  rb.hidden = !(rest > 0);
  if (rest > 0) {
    $('#lv_rv').textContent = mmss(rest);
    $('#lv_rbar').style.width = Math.max(0, Math.min(100, rest / (S.restFor || restLen()) * 100)) + '%';
  }
  if (S.restEnd && rest <= 0) {
    S.restEnd = 0; save(); rb.hidden = true;
    $('#lv_say').textContent = 'Отдых закончился — следующий подход';
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* без вибрации */ }
    if (!$('#lv').classList.contains('on')) C.flash('Отдых закончился — следующий подход');
  }
  const mini = $('#lvmini'), open = $('#lv').classList.contains('on');
  mini.hidden = open;
  if (!open) $('#lvm_t').textContent = rest > 0 ? `Отдых ${mmss(rest)}` : mmss(el);
}

function startRest(sec) {
  S.restFor = sec || restLen(); S.restEnd = Date.now() + S.restFor * 1000; save(); renderTimer();
  $('#lv_say').textContent = `Отдых ${mmss(S.restFor)}`;
}

export function openLive() {
  if (!S) return;
  $('#lv_names').innerHTML = C.names().map(n => `<option value="${esc(n)}"></option>`).join('');
  render();
  if (!$('#lv').classList.contains('on')) C.openOv($('#lv'));
  renderTimer();
  $('#lv_h').focus({preventScroll: true});
}
function minimize() { C.closeOv($('#lv')); setTimeout(renderTimer, 260); }

function finish() {
  const items = [];
  for (const e of S.list) {
    const ok = e.sets.filter(s => s.done && num(s.r) > 0);
    // подряд одинаковые подходы — одна строка «3×10 · 40 кг», разные — отдельные строки
    let cur = null;
    for (const s of ok) {
      const w = num(s.w) || 0, r = Math.round(num(s.r));
      if (cur && cur.w === w && cur.r === r) cur.s++;
      else { cur = {ex: e.ex, m: e.m, s: 1, r, w, wt: e.wt, ...(e.mc ? {mc: e.mc} : {}), l: '', v: '', n: ''}; items.push(cur); }
    }
  }
  if (!items.length) {
    if (confirm('Ни один подход не отмечен. Закончить тренировку без записи?')) { stop(); C.flash('Тренировка не записана'); }
    return;
  }
  if (!S.gym) { $('#lv_err').textContent = 'Выбери зал — от него зависит прогресс на тренажёрах'; $('#lv_gym').focus(); return; }
  const date = C.today(), id = 'w-' + date + '-' + Date.now().toString(36), mins = Math.max(1, Math.round((Date.now() - S.t0) / 60000));
  const w = {id, date, gym: S.gym, items, dur: mins};
  C.change({t: 'up', w});
  const prs = prsOf(liveW(C.W()), w);
  stop();
  location.hash = 'journal';
  C.flash(`Тренировка записана 💪 · ${mins} мин`, {label: 'Поделиться', fn: () => shareWorkout(w, C.W(), C.flash)});
  for (const p of prs.slice(0, 3)) C.flash(`🏆 Рекорд: ${p.ex} — ${p.kind === 'e1' ? `${fmt(p.w)} кг × ${p.r}` : `${p.r} повторов`}`);
}
function stop() { S = null; save(); letSleep(); C.closeOv($('#lv')); renderTimer(); C.onLocal(); }

function addEx(name) {
  name = name.trim();
  if (!name) return;
  const all = C.names(), hit = all.find(n => n.toLowerCase() === name.toLowerCase()) || name.replace(/^./, c => c.toUpperCase());
  S.list.push(exEntry(hit)); save(); render();
  $('#lv_q').value = '';
  $('#lv_say').textContent = `Добавлено: ${hit}`;
  const li = $('#lv_list').lastElementChild;
  li && li.scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}

export function initLive(ctx) {
  C = ctx;
  try { S = JSON.parse(ls.get(KEY) || 'null'); } catch (e) { S = null; }
  if (S && Date.now() - S.t0 > 12 * 3600e3) S = null; // забытая сессия старше 12 часов не всплывает
  save();
  $('#lv_rl').value = String(restLen());
  $('#lv_rl').addEventListener('change', e => ls.set(RKEY, e.target.value));
  $('#lv_min').onclick = minimize;
  $('#lv_done').onclick = finish;
  $('#lvmini').onclick = openLive;
  $('#lv_gym').addEventListener('change', e => {
    if (e.target.value === '__new') { const n = (prompt('Название зала') || '').trim(); if (n) S.gym = n; render(); }
    else S.gym = e.target.value;
    $('#lv_err').textContent = ''; save();
  });
  $('#lv_qf').addEventListener('submit', e => { e.preventDefault(); addEx($('#lv_q').value); });
  $('#lv_list').addEventListener('input', e => {
    const t = e.target, li = t.closest('.lvx');
    if (!li || !t.dataset.f) return;
    const s = S.list[+li.dataset.i].sets[+t.dataset.k], v = t.value.trim();
    s[t.dataset.f] = v === '' ? '' : num(v) ?? '';
    save();
  });
  $('#lv_list').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const li = b.closest('.lvx'), i = li ? +li.dataset.i : -1, ex = S.list[i];
    if (b.dataset.ok != null) {
      const s = ex.sets[+b.dataset.ok];
      if (!s.done && !(num(s.r) > 0)) { const inp = li.querySelector(`[data-f=r][data-k="${b.dataset.ok}"]`); inp.focus(); $('#lv_say').textContent = 'Впиши повторы этого подхода'; return; }
      s.done = !s.done; save();
      b.setAttribute('aria-pressed', s.done); b.closest('tr').classList.toggle('done', s.done);
      if (s.done) startRest();
      const done = S.list.reduce((n, x) => n + x.sets.filter(y => y.done).length, 0), all = S.list.reduce((n, x) => n + x.sets.length, 0);
      $('#lv_prog').textContent = `${done} из ${all} подходов`;
      return;
    }
    if (b.dataset.sadd != null) { const l = ex.sets[ex.sets.length - 1] || {w: '', r: ''}; ex.sets.push({w: l.w, r: l.r, done: false}); }
    else if (b.dataset.sdel != null) ex.sets.pop();
    else if (b.dataset.xdel != null) { if (ex.sets.some(s => s.done) && !confirm(`Убрать «${ex.ex}» вместе с отмеченными подходами?`)) return; S.list.splice(i, 1); }
    else if (b.dataset.up != null && i > 0) [S.list[i - 1], S.list[i]] = [S.list[i], S.list[i - 1]];
    else if (b.dataset.down != null && i < S.list.length - 1) [S.list[i + 1], S.list[i]] = [S.list[i], S.list[i + 1]];
    else return;
    save(); render();
    // фокус остаётся на той же кнопке у перемещённого упражнения
    const k = b.dataset.up != null ? i - 1 : b.dataset.down != null ? i + 1 : i;
    const sel = b.dataset.up != null ? `[data-up="${k}"]` : b.dataset.down != null ? `[data-down="${k}"]` : b.dataset.sadd != null ? `[data-sadd="${k}"]` : b.dataset.sdel != null ? `[data-sdel="${k}"],[data-sadd="${k}"]` : '#lv_q';
    const f = $('#lv_list').querySelector(sel) || $('#lv_q');
    (f.disabled ? $('#lv_q') : f).focus();
  });
  $('#lv_rest').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.rd) { S.restEnd = Math.max(Date.now() + 1000, S.restEnd + +b.dataset.rd * 1000); S.restFor = Math.max(S.restFor, Math.ceil((S.restEnd - Date.now()) / 1000)); }
    else if (b.dataset.rskip != null) { S.restEnd = 0; $('#lv_say').textContent = 'Отдых пропущен'; }
    save(); renderTimer();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  keepAwake();
  tick = setInterval(renderTimer, 1000);
  renderTimer();
}
