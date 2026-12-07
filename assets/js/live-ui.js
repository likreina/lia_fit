// «Тренировка идёт»: подходы с галочками, прошлый результат и план напротив каждого подхода,
// типы подходов (разминка / рабочий / дроп-сет), таймер отдыха, черновик на устройстве
// (IndexedDB + копия в localStorage, отдельно для каждого профиля), свёрнутая панель внизу экрана.
// При завершении подходы складываются в обычную запись тренировки.
import {esc, fmt, num, dShort, prsOf, prTxt, live as liveW, wtOf, BANDS, bandOf} from './core.js';
import {progression} from './summary.js';
import {catalogOf} from './muscles.js';
import {shareWorkout} from './share.js';
import {profile} from './profiles.js';

const KEY = 'lia_live', RKEY = 'lia_rest', AKEY = 'lia_restauto', SKEY = 'lia_steps', IDB_KEY = () => 'live:' + profile();
const $ = s => document.querySelector(s);
const ls = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* нет доступа */ } },
};
// IndexedDB: надёжнее localStorage (не упирается в квоту строк, не чистится вместе с «данными страниц»)
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => {
    try { const r = indexedDB.open('lia', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
    catch (e) { rej(e); }
  });
  return dbP;
}
async function idbGet(k) { const d = await db(); return new Promise((res, rej) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbPut(k, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); if (v === null) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => rej(t.error); }); }

let C = null, S = null, DR = [], lock = null, saveErr = false, replaceAt = -1;
async function keepAwake() {
  if (!S || lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { lock = null; }
}
function letSleep() { try { lock && lock.release(); } catch (e) { /* уже отпущен */ } lock = null; }

// активное время: накопленное до откладывания в черновик + с последнего возобновления
const activeSec = () => S ? (S.acc || 0) + (Date.now() - S.t0) / 1000 : 0;
const shelve = x => ({...x, acc: (x.acc || 0) + (Date.now() - x.t0) / 1000, saved: Date.now()});
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const restLen = () => +ls.get(RKEY) || 90;
// таймер отдыха после подхода — по желанию (по умолчанию выключен)
const restAuto = () => ls.get(AKEY) === '1';

/* ---------- шаг веса ---------- */
// Шаг зависит от снаряда: штанга нагружается с двух концов (блин 1,25 → +2,5 к общему весу),
// тренажёр с блинами — с одной точки навески (+1,25), гантели — по ряду гантелей, блоки — по плитам стека.
const STEPS = [0.5, 1, 1.25, 2, 2.5, 4.5, 5, 7];
const stepKey = e => e.ex + '|' + (e.mc || '');
function stepsMap() { try { return JSON.parse(ls.get(SKEY) || '{}') || {}; } catch (e) { return {}; } }
export function defaultStep(ex) {
  const c = catalogOf(ex), eq = c?.eq, mt = c?.mt;
  if (eq === 'bb' || eq === 'sm' || mt === 'hack' || mt === 'legpress') return 2.5; // блины с двух сторон
  if (eq === 'pl') return 1.25;                                                    // одна точка навески
  return eq === 'db' ? 1 : eq === 'kb' ? 4 : eq === 'cb' || mt === 'cable' ? 2.5 : eq === 'mc' ? 5 : 1;
}
const stepOf = e => stepsMap()[stepKey(e)] || defaultStep(e.ex);
// ближайшие собираемые веса: 31 при шаге 2,5 → [30, 32.5]; кратный шагу → null
export function snapPair(w, step) {
  if (!(w > 0) || !(step > 0)) return null;
  const q = w / step, lo = Math.floor(q + 1e-9) * step, hi = Math.ceil(q - 1e-9) * step;
  return Math.abs(q - Math.round(q)) < 1e-6 ? null : [+lo.toFixed(3), +hi.toFixed(3)];
}
export const liveActive = () => !!S;
export const liveDrafts = () => DR.map(d => ({title: d.title || 'Тренировка', saved: d.saved, n: d.list.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0)}));

// Сохранение в обе копии; если не записалась ни одна — предупреждаем, что данные живут только в памяти
function save() {
  const has = !!(S || DR.length), box = {ts: Date.now(), cur: S, drafts: DR};
  const okLS = has ? ls.set(KEY, JSON.stringify(box)) : (ls.del(KEY), true);
  if (okLS && saveErr) warnSave(false);
  if (typeof indexedDB === 'undefined') { if (!okLS) warnSave(true); return; }
  idbPut(IDB_KEY(), has ? box : null).then(() => { if (saveErr) warnSave(false); }, () => { if (!okLS) warnSave(true); });
}
function warnSave(on) {
  saveErr = on;
  const el = $('#lv_save');
  if (el) { el.hidden = !on; el.textContent = on ? 'Не получается сохранить черновик на устройстве — не закрывай вкладку и заверши тренировку, чтобы ничего не потерять.' : ''; }
}

const SET_T = {n: 'рабочий', w: 'разминка', d: 'дроп-сет'};
// История упражнения с учётом зала, тренажёра и варианта: сначала точные совпадения, иначе все записи
function rowsOf(ex) { return liveW(C.W()).flatMap(w => (w.items || []).filter(i => i.ex === ex && !i.wu).map(i => ({...i, date: w.date, gym: w.gym, wid: w.id}))); }
function hist(e) {
  const all = rowsOf(e.ex), gym = S?.gym || '';
  const same = all.filter(r => (!gym || r.gym === gym) && (!e.mc || (r.mc || '') === e.mc) && (r.v || '') === (e.v || ''));
  return {rows: same.length ? same : all, exact: !!same.length || !all.length};
}
function lastWorkout(rows) {
  if (!rows.length) return null;
  const d = rows.reduce((m, r) => r.date > m.date || (r.date === m.date && r.wid > m.wid) ? r : m, rows[0]);
  return {date: d.date, gym: d.gym, rows: rows.filter(r => r.wid === d.wid)};
}
// подходы прошлой тренировки по одному: 3×10 → [10, 10, 10]
const flatSets = lw => lw ? lw.rows.flatMap(r => Array.from({length: Math.max(1, r.s || 1)}, () => ({w: r.w, r: r.r}))) : [];
const sx = s => s && s.r > 0 ? (s.w > 0 ? `${fmt(s.w)}×${s.r}` : `${s.r}`) : '—';

// Рекомендация (прогрессия по прошлым тренировкам) — отдельно от плана тренера
// только по сопоставимым результатам: тот же зал, тренажёр и вариант (другой тренажёр — лишь справочно)
function recFor(e) { const h = hist(e); if (!h.exact) return null; const p = progression(h.rows); return p ? {w: p.w, r: p.r, why: p.why} : null; }
// план тренера по подходам: пирамида {sets:[{w,r}]} или «12 / 10 / 8»
function planSets(plan) {
  if (!plan) return null;
  if (Array.isArray(plan.sets) && plan.sets.length) return plan.sets.map(x => ({w: x.w ?? plan.w ?? null, r: x.r || plan.r}));
  const m = String(plan.raw || '').match(/^\s*\d{1,2}(?:\s*[\/\-–,]\s*\d{1,2}){1,9}\s*$/);
  if (m && !/^\s*\d\s*[×x*]/.test(plan.raw)) { const rs = plan.raw.match(/\d+/g).map(Number); return rs.map(r => ({w: plan.w ?? null, r})); }
  return null;
}
function setsFor(e, it) {
  const h = hist(e), prev = h.exact ? flatSets(lastWorkout(h.rows)) : [], plan = e.plan, rec = e.rec;
  const ps = planSets(plan);
  if (ps) return ps.map(x => ({w: x.w == null ? (rec ? rec.w : '') : x.w, r: x.r, done: false, k: 'n'}));
  if (!plan && !rec && !it && !prev.length) return [{w: '', r: '', done: false, k: 'n'}];
  const n = Math.max(1, Math.min(12, Math.round(plan?.s || it?.s || prev.length || 3)));
  // приоритет: план тренера → рекомендация → прошлый раз
  const w = plan && plan.w != null ? plan.w : rec ? rec.w : (it?.w ?? prev[0]?.w ?? '');
  const r = plan?.r || rec?.r || it?.r || prev[0]?.r || '';
  return Array.from({length: n}, () => ({w: w == null ? '' : w, r, done: false, k: 'n'}));
}
function exEntry(ex, it = null) {
  const last = rowsOf(ex).pop();
  const e = {ex, wt: it?.wt || (last ? wtOf(last) : catalogOf(ex)?.wt || 'total'), mc: it?.mc || last?.mc || '', v: it?.v || '', l: it?.l ?? last?.l ?? '',
    m: last ? !!last.m : ['mc', 'pl', 'cb', 'sm'].includes(catalogOf(ex)?.eq), plan: it?.plan || null, rec: null};
  e.rec = it && 'rec' in it ? it.rec : recFor(e);
  e.sets = setsFor(e, it && !it.plan ? it : null);
  return e;
}

/* ---------- старт / черновики ---------- */
// items: [{ex, s, r, w, wt, mc, plan:{s,r,w,raw}, rec:{w,r,why}}]; meta: {gym, title, prog:{id,w,d}}
export function startLive(items = [], meta = {}) {
  if (S) { askBusy(items, meta); return; }
  begin(items, meta);
}
function begin(items, meta) {
  const gyms = C.gyms();
  S = {v: 2, t0: Date.now(), day: C.today(), acc: 0, gym: meta.gym || gyms[0] || '', title: meta.title || '', prog: meta.prog || null, list: [], restEnd: 0, restFor: 0};
  S.list = items.map(it => exEntry(it.ex, it));
  save(); openLive(); C.onLocal(); keepAwake();
  try { navigator.storage?.persist?.(); } catch (e) { /* браузер не умеет */ }
  if (!S.list.length) requestAnimationFrame(() => $('#lv_q').focus());
}
// Уже идёт другая тренировка: продолжить, отложить в черновик или удалить
let pending = null;
function askBusy(items, meta) {
  pending = {items, meta};
  $('#lvb_t').textContent = `Сейчас идёт «${S.title || 'Тренировка'}» — ${mmss(activeSec())}.`;
  C.openOv($('#lvbusy'));
  $('#lvb_h').focus();
}
function busyAct(a) {
  const p = pending; pending = null;
  C.closeOv($('#lvbusy'));
  if (a === 'cont' || !p) { setTimeout(openLive, 0); return; }
  if (a === 'draft') { DR = [shelve(S), ...DR].slice(0, 5); C.flash('Тренировка отложена в черновики'); }
  S = null; setTimeout(() => begin(p.items, p.meta), 0);
}
export function resumeDraft(i) {
  const d = DR[i];
  if (!d) return;
  if (S) DR[i] = shelve(S); else DR.splice(i, 1);
  S = {...d, t0: Date.now()}; delete S.saved;
  save(); openLive(); C.onLocal(); keepAwake();
}
export function dropDraft(i) { const [x] = DR.splice(i, 1); save(); C.onLocal(); return x; }
export function restoreDraft(x) { DR = [x, ...DR].slice(0, 5); save(); C.onLocal(); }

/* ---------- отрисовка ---------- */
function recordTxt(e) {
  const tr = e.plan?.r || e.sets.find(s => s.k !== 'w')?.r;
  if (!(tr > 0)) return '';
  let best = 0;
  for (const r of hist(e).rows) if (r.w > 0 && r.r >= tr) best = Math.max(best, r.w);
  return best ? `<span>Рекорд на ${tr} повт.</span> <b>${esc(fmt(best))} кг</b>` : '';
}
function planTxt(e) {
  const out = [];
  if (e.plan) out.push(`<span class="lvpl">План тренера: <b>${esc(e.plan.raw || `${e.plan.s}×${e.plan.r}`)}${e.plan.w != null ? ` · ${esc(fmt(e.plan.w))} кг` : ''}</b></span>`);
  if (e.rec) out.push(`<span class="lvrc">Подсказка по нагрузке: <b>${esc(fmt(e.rec.w))} кг × ${e.rec.r}</b>${e.rec.why ? ` — ${esc(e.rec.why)}` : ''}${e.plan ? ` <button type="button" class="link" data-rec="1">Подставить</button>` : ''}</span>`);
  return out.join('');
}
function exHTML(e, i) {
  const h = hist(e), lw = lastWorkout(h.rows), prev = h.exact ? flatSets(lw) : [], pl = planTxt(e), rec = recordTxt(e), step = stepOf(e), free = ['bw', 'rb'].includes(catalogOf(e.ex)?.eq);
  const pset = planSets(e.plan) || (e.plan ? Array.from({length: e.plan.s || 0}, () => ({w: e.plan.w ?? null, r: e.plan.r})) : []);
  const tech = C.hasTech ? C.hasTech(e.ex) : false, sub = [S.gym, e.mc && C.mcName ? C.mcName(e.mc) : '', e.v].filter(Boolean).join(' · ');
  let wn = 0;
  return `<li class="lvx" data-i="${i}">
    <div class="lvh"><div><h3>${esc(e.ex)}</h3>${sub ? `<p class="lvsub">${esc(sub)}</p>` : ''}</div><span class="lvmv">
      ${tech ? `<button type="button" class="ghost ic" data-tech="${i}" aria-label="Техника: ${esc(e.ex)}" title="Техника">?</button>` : ''}
      <button type="button" class="ghost ic" data-up="${i}" aria-label="Выше: ${esc(e.ex)}" ${i ? '' : 'disabled'}>↑</button>
      <button type="button" class="ghost ic" data-down="${i}" aria-label="Ниже: ${esc(e.ex)}" ${i < S.list.length - 1 ? '' : 'disabled'}>↓</button>
      <button type="button" class="ghost ic" data-xdel="${i}" aria-label="Убрать упражнение ${esc(e.ex)}">✕</button></span></div>
    ${catalogOf(e.ex)?.band ? `<div class="lvband" role="group" aria-label="Резинка: ${esc(e.ex)}">${BANDS.map(([k, n, lo, hi, c]) => `<button type="button" class="chip" data-band="${k}" aria-pressed="${bandOf(e) === k}" title="${esc(n)}: помощь ${lo}–${hi} кг"><i style="background:${c}"></i>${esc(n.split(' ')[0])}</button>`).join('')}</div>` : ''}
    ${rec ? `<p class="lvrec">${rec}</p>` : ''}${pl ? `<p class="lvplan">${pl}</p>` : ''}
    <p class="note">${lw ? (h.exact ? `Прошлый раз ${esc(dShort(lw.date))}` : `Справочно: ${esc(dShort(lw.date))}${lw.gym && lw.gym !== S.gym ? ` · ${esc(lw.gym)}` : ''} — ${esc(flatSets(lw).map(sx).join(', '))}. Это другой зал или тренажёр — веса не подставлены.`) : 'Первый раз — запиши, как получится'} <button type="button" class="link lvstep" data-stp="${i}" aria-label="Шаг веса ${esc(fmt(step))} кг — изменить">шаг ${esc(fmt(step))} кг</button></p>
    <table class="lvs"><thead><tr><th scope="col">Подход</th><th scope="col">Кг</th><th scope="col">Повт.</th><th scope="col"><span class="sr">Сделано</span></th></tr></thead><tbody>
    ${e.sets.map((s, k) => {
      const lab = s.k === 'w' ? 'Р' : s.k === 'd' ? 'Д' : String(++wn), pv = prev[k], pp = pset[k];
      const cap = [pv ? `было ${sx(pv)}` : '', pp ? `план ${pp.w != null ? `${fmt(pp.w)}×${pp.r}` : `×${pp.r}`}` : ''].filter(Boolean).join(' · ');
      const sp = free ? null : snapPair(num(s.w), step);
      return `<tr class="${s.done ? 'done' : ''} st-${s.k || 'n'}"><th scope="row"><button type="button" class="lvst" data-st="${k}" aria-label="Подход ${k + 1}: ${SET_T[s.k || 'n']}. Сменить тип">${lab}</button></th>
      <td class="lvwc"><div class="lvw"><button type="button" class="lvpm" data-wd="-1" data-k="${k}" aria-label="Вес −${esc(fmt(step))} кг, подход ${k + 1}">−</button><input inputmode="decimal" data-f="w" data-k="${k}" value="${esc(s.w === '' ? '' : fmt(s.w))}" placeholder="${esc(pv?.w > 0 ? fmt(pv.w) : '')}" aria-label="Вес, подход ${k + 1}, ${esc(e.ex)}"><button type="button" class="lvpm" data-wd="1" data-k="${k}" aria-label="Вес +${esc(fmt(step))} кг, подход ${k + 1}">+</button></div>
      ${sp ? `<small class="lvsnap">Не собрать: <button type="button" class="link" data-snap="${sp[0]}" data-k="${k}">${esc(fmt(sp[0]))}</button> или <button type="button" class="link" data-snap="${sp[1]}" data-k="${k}">${esc(fmt(sp[1]))}</button>?</small>` : cap ? `<small class="lvcap">${esc(cap)}</small>` : ''}</td>
      <td class="lvrc"><input inputmode="numeric" data-f="r" data-k="${k}" value="${esc(s.r)}" placeholder="${esc(pv?.r || '')}" aria-label="Повторы, подход ${k + 1}, ${esc(e.ex)}"></td>
      <td><button type="button" class="lvok" data-ok="${k}" aria-pressed="${s.done}" aria-label="Подход ${k + 1} сделан">✓</button></td></tr>`;
    }).join('')}
    </tbody></table>
    <div class="lvsa"><button type="button" class="ghost sm" data-sadd="${i}">+ Подход</button>${e.sets.length > 1 ? `<button type="button" class="ghost sm" data-sdel="${i}">− Подход</button>` : ''}<button type="button" class="ghost sm lvrep" data-rep="${i}">Заменить упражнение</button></div></li>`;
}
function progTxt() {
  const done = S.list.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0), all = S.list.reduce((n, e) => n + e.sets.length, 0);
  return all ? `${done} из ${all} подходов` : '';
}
function render() {
  if (!S) return;
  const gyms = C.gyms();
  $('#lv_h').textContent = S.title || 'Тренировка идёт';
  $('#lv_gym').innerHTML = [...new Set([S.gym, ...gyms].filter(Boolean))].map(g => `<option ${g === S.gym ? 'selected' : ''}>${esc(g)}</option>`).join('') + '<option value="__new">+ Новый зал</option>';
  $('#lv_prog').textContent = progTxt();
  $('#lv_list').innerHTML = S.list.map(exHTML).join('');
  $('#lv_empty').hidden = !!S.list.length;
  warnSave(saveErr);
  renderTimer();
}

function renderTimer() {
  if (!S) { $('#lvmini').hidden = true; return; }
  const el = Math.floor(activeSec()), rest = S.restEnd ? Math.ceil((S.restEnd - Date.now()) / 1000) : 0;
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
    // системное уведомление, если вкладка свёрнута и уведомления разрешены (в мобильной сборке — нативные)
    try { if (document.visibilityState === 'hidden' && window.Notification?.permission === 'granted') new Notification('Отдых закончился', {body: 'Следующий подход', tag: 'lia-rest'}); } catch (e) { /* нет уведомлений */ }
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

// Подходы → строки записи: подряд одинаковые (вес, повторы, тип) складываются в «3×10»
export function liveItems(list) {
  const items = [];
  for (const e of list) {
    let cur = null;
    for (const s of e.sets.filter(x => x.done && num(x.r) > 0)) {
      const w = num(s.w) || 0, r = Math.round(num(s.r)), k = s.k || 'n';
      if (cur && cur.w === w && cur.r === r && cur._k === k) cur.s++;
      else {
        cur = {ex: e.ex, m: e.m, s: 1, r, w, wt: e.wt, ...(e.mc ? {mc: e.mc} : {}), l: e.l || '', v: e.v || '', n: '', _k: k, ...(k === 'w' ? {wu: true} : k === 'd' ? {dr: true} : {})};
        items.push(cur);
      }
    }
  }
  return items.map(({_k, ...it}) => it);
}
function finish() {
  const items = liveItems(S.list);
  if (!items.length) {
    if (confirm('Ни один подход не отмечен. Закончить тренировку без записи?')) { stop(); C.flash('Тренировка не записана'); }
    return;
  }
  if (!S.gym) { $('#lv_err').textContent = 'Выбери зал — от него зависит прогресс на тренажёрах'; $('#lv_gym').focus(); return; }
  // дата — день начала тренировки; длительность — только активное время (без паузы в черновиках)
  const date = S.day || C.today(), id = 'w-' + date + '-' + Date.now().toString(36), mins = Math.max(1, Math.round(activeSec() / 60));
  const kc = num($('#lv_kc').value), hr = num($('#lv_hr').value), hm = num($('#lv_hm').value);
  const w = {id, date, gym: S.gym, items, dur: mins, ...(kc > 0 ? {kcal: Math.round(kc)} : {}), ...(hr > 0 ? {hr: Math.round(hr)} : {}), ...(hm > 0 ? {hrmax: Math.round(hm)} : {})};
  try { C.change({t: 'up', w}); }
  catch (e) { $('#lv_err').textContent = 'Не получилось записать тренировку. Черновик сохранён — попробуй ещё раз.'; return; }
  const prog = S.prog, prs = prsOf(liveW(C.W()), w);
  stop();
  if (prog && C.progDone) C.progDone(prog, w);
  location.hash = 'journal';
  C.flash(`Тренировка записана 💪 · ${mins} мин`, {label: 'Поделиться', fn: () => shareWorkout(w, C.W(), C.flash, C.ton ? C.ton(w) : 0)});
  for (const p of prs.slice(0, 3)) C.flash(`🏆 Рекорд: ${p.ex} — ${prTxt(p)}`);
}
function stop() { S = null; for (const id of ['#lv_kc', '#lv_hr', '#lv_hm']) $(id).value = ''; save(); letSleep(); C.closeOv($('#lv')); renderTimer(); C.onLocal(); }

function addEx(name) {
  name = name.trim();
  if (!name) return;
  const all = C.names(), hit = all.find(n => n.toLowerCase() === name.toLowerCase()) || name.replace(/^./, c => c.toUpperCase());
  let at;
  if (replaceAt >= 0 && S.list[replaceAt]) {
    const old = S.list[replaceAt], ne = exEntry(hit);
    // замена: число подходов сохраняется, веса — от нового упражнения
    while (ne.sets.length < old.sets.length) ne.sets.push({...ne.sets[ne.sets.length - 1]});
    S.list[replaceAt] = ne; at = replaceAt;
    $('#lv_say').textContent = `${old.ex} заменено на ${hit}`;
  } else { S.list.push(exEntry(hit)); at = S.list.length - 1; $('#lv_say').textContent = `Добавлено: ${hit}`; }
  resetReplace();
  save(); render();
  $('#lv_q').value = '';
  const li = $('#lv_list').children[at];
  li && li.scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
function resetReplace() { replaceAt = -1; $('#lv_q').placeholder = 'Найти упражнение: присед, жим, мост…'; $('#lv_qb').textContent = '+ Упражнение'; }

function apply(a) {
  S = a?.cur || null; DR = Array.isArray(a?.drafts) ? a.drafts : [];
  if (S && Date.now() - S.t0 > 12 * 3600e3) { DR = [{...S, acc: (S.acc || 0) + 3600, saved: Date.now()}, ...DR].slice(0, 5); S = null; } // забытая сессия: активным считаем не больше часа // забытая сессия старше 12 часов — в черновики
  if (S) for (const e of S.list) for (const s of e.sets) s.k = s.k || 'n';
}
function load() {
  let a = null;
  try { a = JSON.parse(ls.get(KEY) || 'null'); } catch (e) { a = null; }
  if (a && a.t0 && a.list) a = {ts: 0, cur: a, drafts: []}; // старый формат: в ключе лежала сама сессия
  apply(a);
  if (typeof indexedDB !== 'undefined') idbGet(IDB_KEY()).then(b => {
    if (b && (!a || (b.ts || 0) > (a.ts || 0))) { apply(b); if (S && $('#lv').classList.contains('on')) render(); renderTimer(); C.onLocal(); }
  }, () => {});
}

export function initLive(ctx) {
  C = ctx;
  load();
  $('#lv_rl').value = String(restLen());
  $('#lv_rl').addEventListener('change', e => ls.set(RKEY, e.target.value));
  $('#lv_ra').checked = restAuto(); $('#lv_rl').disabled = !restAuto();
  $('#lv_ra').addEventListener('change', e => { ls.set(AKEY, e.target.checked ? '1' : '0'); $('#lv_rl').disabled = !e.target.checked; $('#lv_say').textContent = e.target.checked ? 'Таймер отдыха включён' : 'Таймер отдыха выключен'; });
  $('#lv_rbtn').onclick = () => { if (S) startRest(); };
  $('#lv_min').onclick = minimize;
  $('#lv_done').onclick = finish;
  $('#lvmini').onclick = openLive;
  $('#lvbusy').addEventListener('click', e => { const b = e.target.closest('[data-lvb]'); if (b) busyAct(b.dataset.lvb); });
  $('#lv_gym').addEventListener('change', e => {
    if (e.target.value === '__new') { const n = (prompt('Название зала') || '').trim(); if (n) S.gym = n; }
    else S.gym = e.target.value;
    $('#lv_err').textContent = ''; save(); render();
  });
  $('#lv_qf').addEventListener('submit', e => { e.preventDefault(); addEx($('#lv_q').value); });
  $('#lv_q').addEventListener('keydown', e => { if (e.key === 'Escape' && replaceAt >= 0) { e.stopPropagation(); resetReplace(); } });
  $('#lv_list').addEventListener('input', e => {
    const t = e.target, li = t.closest('.lvx');
    if (!li || !t.dataset.f) return;
    const s = S.list[+li.dataset.i].sets[+t.dataset.k], v = t.value.trim();
    s[t.dataset.f] = v === '' ? '' : num(v) ?? '';
    save();
  });
  $('#lv_list').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.f !== 'w' || !S) return;
    const li = t.closest('.lvx'), i = +li.dataset.i, k = t.dataset.k;
    render();
    $('#lv_list').children[i]?.querySelector(`[data-snap][data-k="${k}"]`) && ($('#lv_say').textContent = 'Такой вес не собрать блинами — выбери ближайший');
  });
  $('#lv_list').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const li = b.closest('.lvx'), i = li ? +li.dataset.i : -1, ex = S.list[i];
    if (b.dataset.ok != null) {
      const k = b.dataset.ok, s = ex.sets[+k];
      if (!s.done && !(num(s.r) > 0)) {
        // пустые поля — берём прошлый результат из подсказки в поле
        const inR = li.querySelector(`[data-f=r][data-k="${k}"]`), inW = li.querySelector(`[data-f=w][data-k="${k}"]`);
        if (!inR.placeholder) { inR.focus(); $('#lv_say').textContent = 'Впиши повторы этого подхода'; return; }
        s.r = num(inR.placeholder); inR.value = inR.placeholder;
        if (s.w === '' && inW.placeholder) { s.w = num(inW.placeholder); inW.value = inW.placeholder; }
      }
      s.done = !s.done; save();
      b.setAttribute('aria-pressed', s.done); b.closest('tr').classList.toggle('done', s.done);
      if (s.done) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); if (s.k !== 'w' && restAuto()) startRest(); }
      $('#lv_prog').textContent = progTxt();
      return;
    }
    if (b.dataset.st != null) {
      const k = b.dataset.st, s = ex.sets[+k]; s.k = {n: 'w', w: 'd', d: 'n'}[s.k || 'n'];
      save(); render();
      $('#lv_list').children[i]?.querySelector(`[data-st="${k}"]`)?.focus();
      $('#lv_say').textContent = `Подход ${+k + 1}: ${SET_T[s.k]}`;
      return;
    }
    if (b.dataset.band) {
      const B = BANDS.find(x => x[0] === b.dataset.band);
      ex.l = bandOf(ex) === B[0] ? '' : `${B[1]} резинка (${B[2]}–${B[3]} кг)`;
      save(); render(); $('#lv_list').children[i]?.querySelector(`[data-band="${B[0]}"]`)?.focus();
      $('#lv_say').textContent = ex.l ? `Резинка: ${B[1]}` : 'Резинка не выбрана'; return;
    }
    if (b.dataset.tech != null) { C.openTech && C.openTech(ex.ex); return; }
    if (b.dataset.wd != null) {
      const k = +b.dataset.k, s = ex.sets[k], st = stepOf(ex), cur = num(s.w) || 0;
      // −/+ ведут к ближайшему собираемому весу, дальше — шагами
      const nx = +b.dataset.wd > 0 ? Math.floor(cur / st + 1e-9) * st + st : Math.ceil(cur / st - 1e-9) * st - st;
      s.w = Math.max(0, +nx.toFixed(3)); save(); render();
      $('#lv_list').children[i]?.querySelector(`[data-wd="${b.dataset.wd}"][data-k="${k}"]`)?.focus();
      $('#lv_say').textContent = `Вес ${fmt(s.w)} кг`; return;
    }
    if (b.dataset.snap != null) {
      const k = +b.dataset.k; ex.sets[k].w = +b.dataset.snap; save(); render();
      $('#lv_list').children[i]?.querySelector(`[data-f=w][data-k="${k}"]`)?.focus();
      $('#lv_say').textContent = `Вес ${fmt(+b.dataset.snap)} кг`; return;
    }
    if (b.dataset.stp != null) {
      const cur = stepOf(ex), nx = STEPS[(STEPS.indexOf(cur) + 1) % STEPS.length], m = stepsMap();
      m[stepKey(ex)] = nx; ls.set(SKEY, JSON.stringify(m)); render();
      $('#lv_list').children[i]?.querySelector('[data-stp]')?.focus();
      $('#lv_say').textContent = `Шаг веса ${fmt(nx)} кг`; return;
    }
    if (b.dataset.rec != null) {
      for (const s of ex.sets) if (!s.done && s.k === 'n') { s.w = ex.rec.w; s.r = ex.rec.r; }
      save(); render(); $('#lv_say').textContent = 'Подсказка подставлена в несделанные подходы'; return;
    }
    if (b.dataset.rep != null) {
      replaceAt = i; $('#lv_q').placeholder = `Чем заменить «${ex.ex}»?`; $('#lv_qb').textContent = 'Заменить';
      $('#lv_q').focus(); $('#lv_say').textContent = `Выбери упражнение вместо «${ex.ex}»`;
      return;
    }
    if (b.dataset.sadd != null) { const l = ex.sets[ex.sets.length - 1] || {w: '', r: ''}; ex.sets.push({w: l.w, r: l.r, done: false, k: l.k === 'w' ? 'n' : (l.k || 'n')}); }
    else if (b.dataset.sdel != null) ex.sets.pop();
    else if (b.dataset.xdel != null) { if (ex.sets.some(s => s.done) && !confirm(`Убрать «${ex.ex}» вместе с отмеченными подходами?`)) return; S.list.splice(i, 1); }
    else if (b.dataset.up != null && i > 0) [S.list[i - 1], S.list[i]] = [S.list[i], S.list[i - 1]];
    else if (b.dataset.down != null && i < S.list.length - 1) [S.list[i + 1], S.list[i]] = [S.list[i], S.list[i + 1]];
    else return;
    save(); render();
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
  setInterval(renderTimer, 1000);
  renderTimer();
}
