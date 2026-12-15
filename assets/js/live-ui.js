// «Тренировка идёт»: подходы с галочками, прошлый результат и план напротив каждого подхода,
// типы подходов (разминка / рабочий / дроп-сет), таймер отдыха, черновик на устройстве
// (IndexedDB + копия в localStorage, отдельно для каждого профиля), свёрнутая панель внизу экрана.
// При завершении подходы складываются в обычную запись тренировки.
import {gymName, esc, fmt, num, dShort, prsOf, prTxt, live as liveW, wtOf, BANDS, bandOf} from './core.js';
import {compKey, resolve, condText, variantsOf} from './exercises.js';
import {liveItems, vpick, replaceEntry, setCond} from './live-core.js';
export {liveItems};
import {progression, loadFor} from './summary.js';
import {parseSet} from './quick.js';
import {catalogOf} from './muscles.js';
import {shareWorkout} from './share.js';
import {tr,t} from './i18n.js';
import {profile} from './profiles.js';

const KEY = 'lia_live', RKEY = 'lia_rest', AKEY = 'lia_restauto', SKEY = 'lia_steps', IDB_KEY = () => (document.documentElement.dataset.channel === 'test' ? 'live:T:' : 'live:') + profile(); // тестовая сборка — свой ключ (D-01)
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
// в кнопке — четыре основных шага; любой другой (0,5, 2, 4, 4,5, 7 …) — через «Другой»
export const STEPS = [1, 1.25, 2.5, 5];
const stepKey = e => e.ex + '|' + (e.mc || '');
function stepsMap() { try { return JSON.parse(ls.get(SKEY) || '{}') || {}; } catch (e) { return {}; } }
// Таблица «снаряд → шаг по умолчанию» (её же показывает справка)
export const STEP_TABLE = [
  ['Штанга, Смит, гакк и жим ногами с блинами', 2.5, 'блины по 1,25 кг с двух сторон'],
  ['Рычажный тренажёр с одной точкой навески', 1.25, 'один блин 1,25 кг'],
  ['Блок, кроссовер', 2.5, 'плиты стека по 2,5 кг'],
  ['Блочный тренажёр', 5, 'плиты стека по 5 кг'],
  ['Гантели', 1, 'ряд гантелей через 1 кг'],
  ['Гиря', 4, 'гири через 4 кг'],
  ['Свой вес, резинка, остальное', 1, ''],
];
export function defaultStep(ex) {
  const c = catalogOf(ex), eq = c?.eq, mt = c?.mt;
  if (eq === 'bb' || eq === 'sm' || mt === 'hack' || mt === 'legpress') return 2.5; // блины с двух сторон
  if (eq === 'pl') return 1.25;                                                    // одна точка навески
  return eq === 'db' ? 1 : eq === 'kb' ? 4 : eq === 'cb' || mt === 'cable' ? 2.5 : eq === 'mc' ? 5 : 1;
}
// подпись колонки веса: на одну руку, на одну ногу или общий
export const WT_HEAD = {arm: 'кг на руку', leg: 'кг на ногу', total: 'кг всего'};
const stepOf = e => stepsMap()[stepKey(e)] || defaultStep(e.ex);
// ближайшие собираемые веса: 31 при шаге 2,5 → [30, 32.5]; кратный шагу → null
export function snapPair(w, step) {
  if (!(w > 0) || !(step > 0)) return null;
  const q = w / step, lo = Math.floor(q + 1e-9) * step, hi = Math.ceil(q - 1e-9) * step;
  return Math.abs(q - Math.round(q)) < 1e-6 ? null : [+lo.toFixed(3), +hi.toFixed(3)];
}
// Выбранный подход известен только в текущей вкладке; в сохранённом черновике нет курсора.
const overviewSelection = new WeakMap();
function selectOverviewExercise(target) {
  if(!S) return;
  const control=target.closest('[data-f], [data-ok]');
  const index=control?.closest('.lvx')?.dataset.i;
  const selected=S.list[index];
  if(selected) overviewSelection.set(S,selected);
}
export const liveActive = () => !!S;
export function liveOverview() {
  if(!S) return null;
  const sets=S.list.flatMap(ex=>ex.sets), selected=overviewSelection.get(S);
  const exercise=selected&&S.list.includes(selected)&&selected.sets.some(set=>!set.done)?selected.ex:'';
  return {title:S.title||'Тренировка',elapsed:mmss(activeSec()),
    done:sets.filter(set=>set.done).length,total:sets.length,exercise};
}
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
  // сопоставимо — тот же вариант и условия (тренажёр, число гантелей, степ, опора, резинка) и тот же зал
  const ck = compKey(e), same = all.filter(r => (!gym || r.gym === gym) && compKey(r) === ck && (r.v || '') === (e.v || ''));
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
// С планом тренера — под его число повторов (лучший подход на столько же повторов или пересчёт через 1ПМ),
// без плана — двойная прогрессия по двум последним тренировкам.
function recFor(e) {
  const h = hist(e);
  if (!h.exact || !h.rows.length) return null;
  const pr = e.plan?.r || planSets(e.plan)?.[0]?.r;
  if (pr > 0) { const s = loadFor(h.rows, pr, stepOf(e), C.today()); return s ? {w: s.w, r: s.r, why: whyTxt(s)} : null; }
  const p = progression(h.rows);
  return p ? {w: p.w, r: p.r, why: p.why} : null;
}
function whyTxt(s) {
  const src = `${fmt(s.src.w)} кг × ${s.src.r}, ${dShort(s.src.date)}`;
  if (s.kind === 'up') return `в прошлый раз ${src} — повторов с запасом, можно на шаг тяжелее`;
  if (s.kind === 'e1') return `по расчётному максимуму из подхода ${src}`;
  return `лучший подход на ${s.r}+ повт.: ${src}`;
}
// план тренера по подходам: пирамида {sets:[{w,r}]} или «12 / 10 / 8»
function planSets(plan) {
  if (!plan) return null;
  if (Array.isArray(plan.sets) && plan.sets.length) return plan.sets.map(x => ({w: x.w ?? plan.w ?? null, r: x.r || plan.r}));
  const m = String(plan.raw || '').match(/^\s*\d{1,2}(?:\s*[/\-–,]\s*\d{1,2}){1,9}\s*$/);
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
    m: last ? !!last.m : ['mc', 'pl', 'cb', 'sm'].includes(catalogOf(ex)?.eq), plan: it?.plan || null, rec: null, ...(it?.src ? {src: it.src} : {}),
    // условия последнего раза запоминаются — форму не нужно заполнять перед каждой тренировкой
    ...vpick(it ? {...vpick(last), ...it} : last), ...(it?.pi ? {pi: it.pi} : {})};
  e.rec = it && 'rec' in it ? it.rec : recFor(e);
  // подсказка всегда собираемая: вверх до шага (16 при шаге 2,5 → 17,5), чтобы не было «Не собрать»
  if (e.rec && e.rec.w > 0) { const st = stepOf(e), w = Math.ceil(e.rec.w / st - 1e-9) * st; e.rec = {...e.rec, w: +(w > 0 ? w : st).toFixed(3)}; }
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
  const tr = Number(e.plan?.r || e.sets.find(s => s.k !== 'w')?.r); // число: в разметку не попадёт строка из данных
  if (!(tr > 0)) return '';
  let best = 0;
  for (const r of hist(e).rows) if (r.w > 0 && r.r >= tr) best = Math.max(best, r.w);
  return best ? `<div><dt>Рекорд на ${tr} повт.</dt><dd>${esc(fmt(best))} кг</dd></div>` : '';
}
const repsW = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'повтор' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'повтора' : 'повторов'}`;
function planTxt(e) {
  const out = [];
  if (e.plan) out.push(`<div><dt>По программе</dt><dd>${esc(e.plan.raw || `${e.plan.s} × ${e.plan.r}`)}${e.plan.w != null ? ` · ${esc(fmt(e.plan.w))} кг` : ''}</dd></div>`);
  if (e.rec) out.push(`<div class="lvrc"><dt>Подсказка</dt><dd>${esc(fmt(e.rec.w))} кг × ${e.rec.r}${e.rec.why ? `<small>${esc(e.rec.why)}</small>` : ''}</dd></div>`);
  return out.join('');
}
const wtOfE = e => e.wt === 'leg' || e.wt === 'arm' ? e.wt : 'total';
function stepHTML(e, i, step) {
  const other = !STEPS.includes(step);
  return `<div class="lvsteps" id="lvsteps-${i}" role="group" aria-label="Шаг веса для «${esc(e.ex)}»" hidden>
    ${STEPS.map(v => `<button type="button" class="chip" data-stv="${v}" aria-pressed="${v === step}">${esc(fmt(v))} кг</button>`).join('')}
    <button type="button" class="chip" data-stother="${i}" aria-pressed="${other}">${other ? `${esc(fmt(step))} кг` : 'Другой'}</button>
    <form class="lvstf" data-stf="${i}" hidden><label class="sr" for="lvstin-${i}">Свой шаг, кг</label><input id="lvstin-${i}" inputmode="decimal" placeholder="напр. 4,5" value="${other ? esc(fmt(step)) : ''}"><button type="submit" class="ghost sm">ОК</button></form>
    <button type="button" class="link lvhelp" data-help="step">Какой шаг у какого снаряда</button></div>`;
}
// Компактная форма варианта (раздел 8): варианты того же упражнения и условия, влияющие на расчёт.
// «Изменить вариант» не делает замену; «Заменить упражнение» — другое основное упражнение.
const ROM = new Set(['squat', 'front_squat', 'plie_squat', 'hack_squat', 'leg_press', 'bulgarian', 'lunge', 'reverse_lunge', 'split_squat', 'step_up', 'romanian_dl', 'single_leg_rdl', 'stiff_leg_dl', 'hip_thrust', 'glute_bridge', 'calf_raise', 'pushup', 'dip', 'bench_press', 'incline_press', 'chest_fly']);
const GRIP = new Set(['pullup', 'lat_pulldown', 'seated_row', 'bent_row', 'tbar_row', 'australian_row', 'biceps_curl', 'bench_press', 'upright_row']);
const ARMPAIR = new Set(['bulgarian', 'lunge', 'reverse_lunge', 'walking_lunge', 'lateral_lunge', 'curtsy_lunge', 'step_up', 'single_leg_rdl', 'romanian_dl', 'squat', 'shrug']);
function varHTML(e, i) {
  const r = resolve(e), vs = variantsOf(r.fid), uni = r.uni, p = r.p;
  const chip = (k, v, t, on) => `<button type="button" class="chip" data-cond="${k}" data-cv="${v}" aria-pressed="${on}">${t}</button>`;
  const schip = (k, v, t, on) => `<button type="button" class="chip" data-cond="${k}" data-cs="${v}" aria-pressed="${on}">${t}</button>`;
  const names = vs.flatMap(v => v.names.slice(0, 1).map(n => ({n, on: resolve({ex: n}).vid === r.vid && n === e.ex})));
  const rows = [
    names.length > 1 ? `<div class="lvvr"><span>Вариант</span><div class="chips">${names.map(x => `<button type="button" class="chip" data-vex="${esc(x.n)}" aria-pressed="${x.on}">${esc(x.n)}</button>`).join('')}</div></div>` : '',
    r.vid === 'db' && wtOfE(e) === 'arm' ? `<div class="lvvr"><span>Гантели</span><div class="chips">${chip('nd', 1, 'Одна', p.nd === 1)}${p.sp === 1 ? `<button type="button" class="chip" disabled aria-disabled="true" title="С опорой рукой — только одна гантель">Две</button>` : chip('nd', 2, 'Две', p.nd === 2)}</div></div>` : '',
    uni ? `<div class="lvvr"><span>Степ</span><div class="chips">${chip('st', 0, 'Без степа', !p.st)}${chip('st', 1, 'Со степа', !!p.st)}</div></div>` : '',
    uni ? `<div class="lvvr"><span>Опора рукой</span><div class="chips">${chip('sp', 0, 'Без опоры', p.sp !== 1)}${chip('sp', 1, 'С опорой', p.sp === 1)}</div></div>` : '',
    // R-08: амплитуда и хват — тоже условия варианта (входят в ключ сопоставимости)
    ROM.has(r.fid) ? `<div class="lvvr"><span>Амплитуда</span><div class="chips">${schip('rom', '', 'Обычная', !p.rom)}${schip('rom', 'deep', 'Полная', p.rom === 'deep')}${schip('rom', 'partial', 'Неполная', p.rom === 'partial')}</div></div>` : '',
    GRIP.has(r.fid) ? `<div class="lvvr"><span>Хват</span><div class="chips">${schip('grip', '', 'Обычный', !p.grip)}${schip('grip', 'wide', 'Широкий', p.grip === 'wide')}${schip('grip', 'neutral', 'Параллельный', p.grip === 'neutral')}${schip('grip', 'reverse', 'Обратный', p.grip === 'reverse')}</div></div>` : ''].filter(Boolean);
  if (!rows.length) return `<div class="lvvar" id="lvvar-${i}" hidden><p class="note">У этого упражнения нет вариантов в справочнике. Чтобы сделать другое упражнение, выбери «Заменить упражнение».</p></div>`;
  return `<div class="lvvar" id="lvvar-${i}" hidden role="group" aria-label="Вариант: ${esc(e.ex)}">${rows.join('')}
    <p class="note">Уже сделанные подходы сохранятся с прежними условиями.</p></div>`;
}
function exHTML(e, i) {
  const h = hist(e), lw = lastWorkout(h.rows), prev = h.exact ? flatSets(lw) : [], pl = planTxt(e), rec = recordTxt(e), step = stepOf(e), free = ['bw', 'rb'].includes(catalogOf(e.ex)?.eq);
  const pset = planSets(e.plan) || (e.plan ? Array.from({length: e.plan.s || 0}, () => ({w: e.plan.w ?? null, r: e.plan.r})) : []);
  const tech = C.hasTech ? C.hasTech(e.ex) : false, sub = [S.gym, e.mc && C.mcName ? C.mcName(e.mc) : '', e.v].filter(Boolean).join(' · ');
  const wt = wtOfE(e), r0 = resolve(e), cond = condText({...e, v: ''}).replace(/^./, c => c.toUpperCase());
  // число гантелей влияет на вес, а в записи его нет — просим уточнить, сами не удваиваем (DATA-03)
  const amb = wt === 'arm' && r0.vid === 'db' && e.nd !== 1 && e.nd !== 2 && ARMPAIR.has(r0.fid);
  let wn = 0;
  return `<li class="lvx" data-i="${i}">
    <div class="lvh"><h3>${esc(e.ex)}</h3><span class="lvmv">
      ${tech ? `<button type="button" class="ghost ic" data-tech="${i}" aria-label="Техника: ${esc(e.ex)}" title="Техника">?</button>` : ''}
      <button type="button" class="ghost ic" data-more="${i}" aria-expanded="false" aria-controls="lvmenu-${i}" aria-label="Ещё: ${esc(e.ex)}">⋯</button></span></div>
    <div class="lvmenu" id="lvmenu-${i}" hidden>
      <button type="button" class="ghost sm" data-up="${i}" ${i ? '' : 'disabled'}>Выше</button>
      <button type="button" class="ghost sm" data-down="${i}" ${i < S.list.length - 1 ? '' : 'disabled'}>Ниже</button>
      <button type="button" class="ghost sm" data-var="${i}" aria-expanded="false" aria-controls="lvvar-${i}">Изменить вариант</button>
      <button type="button" class="ghost sm" data-rep="${i}">Заменить упражнение</button>
      <button type="button" class="ghost sm" data-xdel="${i}">Убрать</button></div>
    ${varHTML(e, i)}
    ${sub || cond ? `<p class="lvsub">${esc([sub, cond].filter(Boolean).join(' · '))}</p>` : ''}
    ${amb ? `<div class="lvamb" role="group" aria-label="Сколько гантелей: ${esc(e.ex)}"><span>Уточни: одна или две гантели?</span><button type="button" class="chip" data-cond="nd" data-cv="1">Одна</button><button type="button" class="chip" data-cond="nd" data-cv="2">Две</button></div>` : ''}
    ${e.was ? `<p class="lvwas">Замена: вместо «${esc(e.was)}» из программы <button type="button" class="link" data-ret="${i}">Вернуться к «${esc(e.was)}»</button></p>`
      : e.src && e.src !== e.ex ? `<p class="lvwas">Другой вариант: по программе «${esc(e.src)}» <button type="button" class="link" data-ret="${i}">Вернуться к варианту программы</button></p>` : ''}
    ${catalogOf(e.ex)?.band ? `<div class="lvband" role="group" aria-label="Резинка: ${esc(e.ex)}">${(C.PR().bands || []).length
      ? C.PR().bands.map(x => `<button type="button" class="chip" data-band="${esc(x.id)}" aria-pressed="${e.band === x.id}" title="${esc(x.n)}: ${x.lo ? esc(fmt(x.lo)) + '–' : 'до '}${esc(fmt(x.hi))} кг">${esc(x.n)}</button>`).join('')
      : BANDS.map(([k, n, lo, hi, c]) => `<button type="button" class="chip" data-band="${k}" aria-pressed="${(e.band || bandOf(e)) === k}" title="${esc(n)}: помощь ${lo}–${hi} кг"><i style="background:${c}"></i>${esc(n.split(' ')[0])}</button>`).join('')}</div>` : ''}
    ${pl || rec ? `<dl class="lvinfo">${pl}${rec}</dl>` : ''}
    <p class="note lvnote">${lw ? (h.exact ? '' : `Справочно: ${esc(dShort(lw.date))}${lw.gym && lw.gym !== S.gym ? ` · ${esc(gymName(lw.gym))}` : ''} — ${esc(flatSets(lw).map(sx).join(', '))}. Это другой зал или тренажёр, поэтому веса не подставлены.`) : 'Первый раз — запиши, как получится.'}</p>
    ${free ? '' : `<div class="lvtool"><button type="button" class="ghost sm lvstep" data-stp="${i}" aria-expanded="false" aria-controls="lvsteps-${i}">Шаг ${esc(fmt(step))} кг</button></div>${stepHTML(e, i, step)}`}
    <table class="lvs"><thead><tr><th scope="col">Подход</th><th scope="col">${free ? 'Кг' : WT_HEAD[wt]}</th><th scope="col">Повт.</th><th scope="col"><span class="sr">Сделано</span></th></tr></thead><tbody>
    ${e.sets.map((s, k) => {
      const lab = s.k === 'w' ? 'Р' : s.k === 'd' ? 'Д' : String(++wn), pv = prev[k], pp = pset[k];
      const cap = [pv ? `в прошлый раз: ${pv.w > 0 ? `${fmt(pv.w)} кг × ${pv.r}` : repsW(pv.r)}` : '', pp ? `по программе: ${pp.w != null ? `${fmt(pp.w)} кг × ${pp.r}` : repsW(pp.r)}` : ''].filter(Boolean).join(' · ');
      const sp = free ? null : snapPair(num(s.w), step), back = e.rec && s.w === '' && !s.done && s.k !== 'w';
      const extra = sp ? `<small class="lvsnap">Не собрать: <button type="button" class="link" data-snap="${sp[0]}" data-k="${k}">${esc(fmt(sp[0]))}</button> или <button type="button" class="link" data-snap="${sp[1]}" data-k="${k}">${esc(fmt(sp[1]))}</button>?</small>`
        : back ? `<small class="lvcap"><button type="button" class="link" data-back="${k}">Вернуть подсказку: ${esc(fmt(e.rec.w))} кг</button>${cap ? ` · ${esc(cap)}` : ''}</small>`
        : cap ? `<small class="lvcap">${esc(cap)}</small>` : '';
      const sk = Object.hasOwn(SET_T, s.k) ? s.k : 'n';
      return `<tr class="${s.done ? 'done' : ''} st-${sk}"><th scope="row"><button type="button" class="lvst" data-st="${k}" aria-label="Подход ${k + 1}: ${esc(SET_T[sk])}. Сменить тип">${lab}</button></th>
      <td class="lvwc"><div class="lvw"><button type="button" class="lvpm" data-wd="-1" data-k="${k}" aria-label="Вес −${esc(fmt(step))} кг, подход ${k + 1}">−</button><input inputmode="decimal" data-f="w" data-k="${k}" value="${esc(s.w === '' ? '' : fmt(s.w))}" placeholder="${esc(pv?.w > 0 ? fmt(pv.w) : '')}" aria-label="Вес, подход ${k + 1}, ${esc(e.ex)}"><button type="button" class="lvpm" data-wd="1" data-k="${k}" aria-label="Вес +${esc(fmt(step))} кг, подход ${k + 1}">+</button></div></td>
      <td class="lvrc"><input inputmode="numeric" data-f="r" data-k="${k}" value="${esc(s.r)}" placeholder="${esc(pv?.r || '')}" aria-label="Повторы, подход ${k + 1}, ${esc(e.ex)}"></td>
      <td><button type="button" class="lvok" data-ok="${k}" aria-pressed="${!!s.done}" aria-label="Подход ${k + 1} сделан">✓</button></td></tr>${extra ? `<tr class="lvcr"><td></td><td colspan="3">${extra}</td></tr>` : ''}`;
    }).join('')}
    </tbody></table>
    <div class="lvsa"><button type="button" class="ghost sm" data-sadd="${i}">+ Подход</button>${e.sets.length > 1 ? `<button type="button" class="ghost sm" data-sdel="${i}">− Подход</button>` : ''}<button type="button" class="ghost sm" data-all="${i}">Отметить все подходы</button><button type="button" class="ghost sm" data-line="${i}" aria-expanded="false" aria-controls="lvline-${i}">Ввести все подходы сразу</button></div>
    <form class="lvline" id="lvline-${i}" data-lf="${i}" hidden><label for="lvlin-${i}">Все подходы одной строкой</label><div class="lvlr"><input id="lvlin-${i}" autocomplete="off" placeholder="3 × 10 по 40"><button type="submit">Записать</button></div><p class="note" id="lvlerr-${i}" role="alert"></p></form></li>`;
}
function setStep(ex, v) {
  const m = stepsMap(); m[stepKey(ex)] = v; ls.set(SKEY, JSON.stringify(m));
  // подсказку и ещё не сделанные подходы с ней — под новый шаг
  if (ex.rec && ex.rec.w > 0) { const old = ex.rec.w, w = Math.ceil(old / v - 1e-9) * v; ex.rec = {...ex.rec, w: +(w > 0 ? w : v).toFixed(3)}; for (const s of ex.sets) if (!s.done && num(s.w) === old) s.w = ex.rec.w; save(); }
  render();
  $('#lv_say').textContent = `Шаг веса ${fmt(v)} кг`;
}
const focusIn = (i, sel) => $('#lv_list').children[i]?.querySelector(sel)?.focus();
function progTxt() {
  const done = S.list.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0), all = S.list.reduce((n, e) => n + e.sets.length, 0);
  return all ? `${done} из ${all} подходов` : '';
}
function render() {
  if (!S) return;
  const gyms = C.gyms();
  $('#lv_h').textContent = S.title || 'Тренировка идёт';
  $('#lv_gym').innerHTML = [...new Set([S.gym, ...gyms].filter(Boolean))].map(g => `<option value="${esc(g)}" ${g === S.gym ? 'selected' : ''}>${esc(gymName(g))}</option>`).join('') + '<option value="__new">+ Новый зал</option>';
  $('#lv_prog').textContent = progTxt();
  $('#lv_list').innerHTML = S.list.map(exHTML).join('');
  $('#lv_empty').hidden = !!S.list.length;
  warnSave(saveErr);
  renderTimer();
}

export function renderTimer() {
  if (!S) { $('#lvmini').hidden = true; return; }
  const el = Math.floor(activeSec()), rest = S.restEnd ? Math.ceil((S.restEnd - Date.now()) / 1000) : 0;
  $('#lv_time').textContent = mmss(el);
  const todayTime=$('#today-running-time'), todaySets=$('#today-running-sets');
  if(todayTime&&todaySets&&!document.querySelector('#tab-progress')?.hidden){
    const card=liveOverview(), progress=t('{0} из {1} подходов',card.done,card.total);
    if(todayTime.textContent!==card.elapsed) todayTime.textContent=card.elapsed;
    if(todaySets.textContent!==progress) todaySets.textContent=progress;
    const detail=$('#today-running-exercise');
    if(detail){
      const name=card.exercise?t('Сейчас: {0}',card.exercise):'';
      const exercise=detail.querySelector('[data-current-live-exercise]');
      if(exercise&&exercise.textContent!==name) exercise.textContent=name;
      detail.hidden=!name;
    }
  }
  const rb = $('#lv_rest'), paused = S.restPause > 0, left = paused ? S.restPause : rest;
  rb.hidden = !(left > 0);
  $('#lv_rbtn').hidden = left > 0;
  if (left > 0) {
    $('#lv_rsel').hidden = true;
    $('#lv_rv').textContent = mmss(left);
    $('#lv_rl2').textContent = paused ? tr('Пауза') : tr('Отдых');
    $('#lv_rpause').textContent = paused ? tr('Продолжить') : tr('Пауза');
    $('#lv_rbar').style.width = Math.max(0, Math.min(100, left / (S.restFor || restLen()) * 100)) + '%';
  }
  if (S.restEnd && rest <= 0) {
    S.restEnd = 0; save(); rb.hidden = true;
    $('#lv_say').textContent = tr('Отдых закончился — следующий подход');
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* без вибрации */ }
    if (!$('#lv').classList.contains('on')) C.flash(tr('Отдых закончился — следующий подход'));
    // системное уведомление, если вкладка свёрнута и уведомления разрешены (в мобильной сборке — нативные)
    try { if (document.visibilityState === 'hidden' && window.Notification?.permission === 'granted') new Notification(tr('Отдых закончился'), {body: tr('Следующий подход'), tag: 'lia-rest'}); } catch (e) { /* нет уведомлений */ }
  }
  const mini = $('#lvmini'), open = $('#lv').classList.contains('on');
  mini.hidden = open;
  if (!open) $('#lvm_t').textContent = paused ? t('Пауза {0}',mmss(left)) : rest > 0 ? `${tr('Отдых')} ${mmss(rest)}` : mmss(el);
}

function startRest(sec) {
  S.restPause = 0; S.restFor = sec || restLen(); S.restEnd = Date.now() + S.restFor * 1000; save(); renderTimer();
  $('#lv_say').textContent = `${tr('Отдых')} ${mmss(S.restFor)}`;
}

export function openLive() {
  if (!S) return;
  $('#lv_names').innerHTML = C.names().map(n => `<option value="${esc(n)}"></option>`).join('');
  render();
  if (!$('#lv').classList.contains('on')) C.openOv($('#lv'));
  renderTimer();
  $('#lv_h').focus({preventScroll: true});
}
function minimize() { C.dismiss($('#lv')); }

// Ничего не отмечено («Завершить») или «Отменить тренировку»: своё окно вместо confirm
let endMode = 'finish';
function asIs() { return S.list.map(e => ({...e, sets: e.sets.map(s => ({...s, done: s.done || num(s.r) > 0}))})); }
function askEnd(mode) {
  endMode = mode;
  const can = liveItems(asIs()).length > 0;
  $('#lve_h').textContent = mode === 'cancel' ? 'Отменить тренировку?' : 'Ни один подход не отмечен';
  $('#lve_t').textContent = mode === 'cancel' ? 'Тренировка не попадёт в журнал. Сразу после отмены её можно вернуть.'
    : can ? 'Можно сохранить подходы, где вписаны повторы, или выйти без записи.' : 'Повторы нигде не вписаны, сохранять пока нечего.';
  $('#lve_asis').hidden = mode === 'cancel' || !can;
  $('#lve_drop').textContent = mode === 'cancel' ? 'Отменить тренировку' : 'Выйти без сохранения';
  C.openOv($('#lvend'));
  $('#lve_h').focus();
}
function endAct(a) {
  C.closeOv($('#lvend'));
  if (a === 'back' || !S) return;
  if (a === 'asis') { S.list = asIs(); setTimeout(finish, 0); return; }
  const was = S;
  stop();
  C.flash(endMode === 'cancel' ? 'Тренировка отменена' : 'Тренировка не записана', {label: 'Вернуть', fn: () => {
    if (S) { DR = [shelve(was), ...DR].slice(0, 5); save(); C.onLocal(); C.flash('Тренировка в черновиках'); return; }
    S = {...was}; save(); openLive(); C.onLocal(); keepAwake();
  }});
}
function finish() {
  const items = liveItems(S.list);
  if (!items.length) { askEnd('finish'); return; }
  if (!S.gym) { $('#lv_err').textContent = 'Выбери зал — от него зависит прогресс на тренажёрах'; $('#lv_gym').focus(); return; }
  // дата — день начала тренировки; длительность — только активное время (без паузы в черновиках)
  const date = S.day || C.today(), id = 'w-' + date + '-' + Date.now().toString(36), mins = Math.max(1, Math.round(activeSec() / 60));
  const kc = num($('#lv_kc').value), hr = num($('#lv_hr').value), hm = num($('#lv_hm').value);
  const w = {id, date, gym: S.gym, items, dur: mins, ...(kc > 0 ? {kcal: Math.round(kc)} : {}), ...(hr > 0 ? {hr: Math.round(hr)} : {}), ...(hm > 0 ? {hrmax: Math.round(hm)} : {})};
  try { if (!C.record({t: 'up', w}, $('#lv_err'))) return; }
  catch (e) { $('#lv_err').textContent = 'Не получилось записать тренировку. Черновик сохранён — попробуй ещё раз.'; return; }
  const prog = S.prog, prs = prsOf(liveW(C.W()), w);
  stop();
  if (prog && C.progDone) C.progDone(prog, w);
  location.hash = 'journal';
  C.receipt(`Тренировка записана 💪 · ${mins} мин`, {label: 'Поделиться', fn: () => shareWorkout(w, C.W(), C.flash, C.ton ? C.ton(w) : 0)});
  for (const p of prs.slice(0, 3)) C.flash(`🏆 Рекорд: ${p.ex} — ${prTxt(p)}`);
}
function stop() { S = null; for (const id of ['#lv_kc', '#lv_hr', '#lv_hm']) $(id).value = ''; save(); letSleep(); C.closeOv($('#lv')); renderTimer(); C.onLocal(); }

function addEx(name) {
  name = name.trim();
  if (!name) return;
  const all = C.names(), hit = all.find(n => n.toLowerCase() === name.toLowerCase()) || name.replace(/^./, c => c.toUpperCase());
  let at;
  if (replaceAt >= 0 && S.list[replaceAt]) {
    const ne = exEntry(hit), oldName = S.list[replaceAt].ex, ownPlan = !!ne.plan;
    const {at: k, kept} = replaceEntry(S.list, replaceAt, ne);
    if (!ownPlan && ne.plan) ne.rec = recFor(ne);
    at = k;
    $('#lv_say').textContent = kept ? `${oldName}: ${kept} подх. сохранено, дальше — ${hit}` : `${oldName} заменено на ${hit}`;
  } else { S.list.push(exEntry(hit)); at = S.list.length - 1; $('#lv_say').textContent = `Добавлено: ${hit}`; }
  resetReplace();
  save(); render();
  $('#lv_q').value = '';
  const li = $('#lv_list').children[at];
  li && li.scrollIntoView({block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
function resetReplace() { replaceAt = -1; $('#lv_q').placeholder = 'Поиск: присед, жим, мост…'; $('#lv_qb').textContent = 'Добавить упражнение'; }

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
  $('#lv_rbtn').onclick = e => { const on = $('#lv_rsel').hidden; $('#lv_rsel').hidden = !on; e.currentTarget.setAttribute('aria-expanded', on); if (on) $('#lv_rsel button').focus(); };
  $('#lv_rsel').addEventListener('click', e => {
    const b = e.target.closest('[data-rs]');
    if (!b || !S) return;
    ls.set(RKEY, b.dataset.rs); $('#lv_rl').value = b.dataset.rs;
    $('#lv_rbtn').setAttribute('aria-expanded', 'false'); startRest(+b.dataset.rs); $('#lv_rpause').focus();
  });
  $('#lv_cancel').onclick = () => { $('#lv .lvset').open = false; S && askEnd('cancel'); };
  $('#lvend').addEventListener('click', e => { const b = e.target.closest('[data-lve]'); if (b) endAct(b.dataset.lve); });
  $('#lv_min').onclick = minimize;
  $('#lv_done').onclick = finish;
  $('#lvmini').onclick = openLive;
  $('#lvbusy').addEventListener('click', e => { const b = e.target.closest('[data-lvb]'); if (b) busyAct(b.dataset.lvb); });
  $('#lv_gym').addEventListener('change', e => {
    if (e.target.value === '__new') { const n = (prompt('Название зала') || '').trim(); if (n) S.gym = n; }
    else S.gym = e.target.value;
    $('#lv_err').textContent = ''; save(); render();
  });
  // Safari при открытых подсказках (datalist) по Enter только выбирает подсказку и форму не отправляет —
  // упражнение добавлялось лишь со второго нажатия. Если отправки не было, отправляем сами.
  let qSent = false;
  $('#lv_qf').addEventListener('submit', e => { e.preventDefault(); qSent = true; addEx($('#lv_q').value); });
  $('#lv_q').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    qSent = false;
    setTimeout(() => { if (!qSent && $('#lv_q').value.trim()) $('#lv_qf').requestSubmit(); }, 0);
  });
  $('#lv_q').addEventListener('keydown', e => { if (e.key === 'Escape' && replaceAt >= 0) { e.stopPropagation(); resetReplace(); } });
  $('#lv_list').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, li = f.closest('.lvx'), i = +li.dataset.i, ex = S.list[i];
    if (f.dataset.stf != null) {
      const v = num(f.querySelector('input').value);
      if (!(v > 0 && v <= 50)) { f.querySelector('input').focus(); $('#lv_say').textContent = 'Шаг — число от 0,5 до 50 кг'; return; }
      setStep(ex, v); focusIn(i, '[data-stp]'); return;
    }
    if (f.dataset.lf != null) {
      const inp = f.querySelector('input'), p = parseSet(inp.value);
      if (!(p.s > 0 && p.r > 0)) { $(`#lvlerr-${i}`).textContent = 'Не поняла. Пример: 3 × 10 по 40'; inp.focus(); return; }
      const n = Math.min(20, p.s), w = p.w ?? (ex.sets.find(x => x.w !== '')?.w ?? '');
      // подходы, которые уже отмечены, остаются; несделанные заменяются строкой
      const kept = ex.sets.filter(x => x.done);
      ex.sets = [...kept, ...Array.from({length: n}, () => ({w, r: p.r, done: true, k: 'n'}))];
      if (p.wt !== 'total') ex.wt = p.wt;
      save(); render(); focusIn(i, '[data-all]');
      $('#lv_say').textContent = `Записано: ${n} × ${p.r}${w !== '' ? ` по ${fmt(w)} кг` : ''}`;
      $('#lv_prog').textContent = progTxt();
    }
  });
  $('#lv_list').addEventListener('focusin', e => selectOverviewExercise(e.target));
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
    selectOverviewExercise(e.target);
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
      // своя резинка (из профиля) или цвет по умолчанию; сделанные подходы остаются с прежней резинкой
      const own = (C.PR().bands || []).find(x => x.id === b.dataset.band), B = own ? null : BANDS.find(x => x[0] === b.dataset.band);
      const key = own ? own.id : B[0], off = (ex.band || bandOf(ex)) === key;
      const at = setCond(S.list, i, 'band', off ? null : key), e2 = S.list[at];
      e2.l = off ? '' : own ? `${own.n} (${own.lo ? fmt(own.lo) + '–' : 'до '}${fmt(own.hi)} кг)` : `${B[1]} резинка (${B[2]}–${B[3]} кг)`;
      save(); render(); $('#lv_list').children[at]?.querySelector(`[data-band="${key}"]`)?.focus();
      $('#lv_say').textContent = e2.l ? `Резинка: ${own ? own.n : B[1]}${at !== i ? ' · сделанные подходы сохранены' : ''}` : 'Резинка не выбрана'; return;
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
    if (b.dataset.stp != null || b.dataset.more != null || b.dataset.line != null) {
      const box = li.querySelector(b.dataset.stp != null ? '.lvsteps' : b.dataset.more != null ? '.lvmenu' : '.lvline'), on = box.hidden;
      box.hidden = !on; b.setAttribute('aria-expanded', on);
      if (on && b.dataset.line != null) box.querySelector('input').focus();
      return;
    }
    if (b.dataset.stv != null) { setStep(ex, +b.dataset.stv); focusIn(i, '[data-stp]'); return; }
    if (b.dataset.stother != null) { const f = li.querySelector('.lvstf'); f.hidden = false; f.querySelector('input').focus(); return; }
    if (b.dataset.help != null) { C.openHelp && C.openHelp(b.dataset.help); return; }
    if (b.dataset.back != null) {
      const k = +b.dataset.back; ex.sets[k].w = ex.rec.w; if (!(num(ex.sets[k].r) > 0)) ex.sets[k].r = ex.rec.r;
      save(); render(); focusIn(i, `[data-f=w][data-k="${k}"]`); $('#lv_say').textContent = `Вес ${fmt(ex.rec.w)} кг`; return;
    }
    if (b.dataset.all != null) {
      let n = 0;
      for (const s of ex.sets) {
        if (s.done) continue;
        // пустые повторы — из прошлого раза (как у галочки), без повторов подход не отмечаем
        const k = ex.sets.indexOf(s), inR = li.querySelector(`[data-f=r][data-k="${k}"]`), inW = li.querySelector(`[data-f=w][data-k="${k}"]`);
        if (!(num(s.r) > 0) && inR?.placeholder) s.r = num(inR.placeholder);
        if (s.w === '' && inW?.placeholder) s.w = num(inW.placeholder);
        if (num(s.r) > 0) { s.done = true; n++; }
      }
      save(); render();
      $('#lv_say').textContent = n ? `Отмечено подходов: ${n}` : 'Нечего отмечать — впиши повторы';
      if (n && restAuto()) startRest();
      return;
    }
    if (b.dataset.var != null) {
      const pn = li.querySelector('.lvvar'), open = pn.hidden; pn.hidden = !open; b.setAttribute('aria-expanded', open);
      if (open) li.querySelector('.lvmenu').hidden = true;
      return;
    }
    if (b.dataset.cond != null) {
      const key = b.dataset.cond, str = b.dataset.cs != null, v = str ? b.dataset.cs || null : +b.dataset.cv, cur = resolve(ex).p[key] ?? (key === 'nd' ? null : str ? null : 0);
      if (str && cur === v) return;
      if (cur === v && key === 'nd' && ex.nd === v) return;
      // R-04: «без степа» / «без опоры» хранится явным 0 — иначе старый текст снова включит условие
      // F-04: «Обычная»/«Обычный» хранится явным 'norm' — иначе название снова включит условие
      const at = setCond(S.list, i, key, v == null && (key === 'rom' || key === 'grip') ? 'norm' : v);
      if (key === 'nd') S.list[at].nd = v;
      if (key === 'sp' && v === 1 && resolve(S.list[at]).vid === 'db') S.list[at].nd = 1;
      save(); render();
      $('#lv_say').textContent = at !== i ? 'Новые условия — для оставшихся подходов, сделанные сохранены' : 'Условия варианта изменены';
      focusIn(at, str ? `[data-cond="${key}"][data-cs="${v || ''}"]` : `[data-cond="${key}"][data-cv="${v}"]`);
      return;
    }
    if (b.dataset.vex != null || b.dataset.ret != null) {
      const name = b.dataset.vex ?? (ex.was || ex.src);
      if (!name || name === ex.ex) return;
      // условия переносятся, если имеют смысл для нового варианта: степ и опора — всегда, число гантелей — только для гантелей
      const keep = {}, nv = resolve({ex: name});
      for (const k of ['st', 'sp', 'rom']) if (ex[k] != null) keep[k] = ex[k];
      if (nv.vid === 'db' && (ex.nd === 1 || ex.nd === 2)) keep.nd = ex.nd;
      const ne = exEntry(name, Object.keys(keep).length ? keep : null), ownPlan = !!ne.plan;
      const {at, kept} = replaceEntry(S.list, i, ne);
      if (!ownPlan && ne.plan) ne.rec = recFor(ne);
      save(); render();
      $('#lv_say').textContent = `${b.dataset.ret != null ? 'Возврат' : 'Вариант'}: ${name}${kept ? ` · ${kept} подх. сохранено` : ''}`;
      focusIn(at, '[data-more]');
      return;
    }
    if (b.dataset.rep != null) {
      replaceAt = i; li.querySelector('.lvmenu').hidden = true; $('#lv_q').placeholder = `Чем заменить «${ex.ex}»?`; $('#lv_qb').textContent = 'Заменить';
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
    if (b.dataset.rd) {
      if (S.restPause > 0) S.restPause += +b.dataset.rd;
      else S.restEnd = Math.max(Date.now() + 1000, S.restEnd + +b.dataset.rd * 1000);
      S.restFor = Math.max(S.restFor, S.restPause || Math.ceil((S.restEnd - Date.now()) / 1000));
    } else if (b.dataset.rpause != null) {
      if (S.restPause > 0) { S.restEnd = Date.now() + S.restPause * 1000; S.restPause = 0; $('#lv_say').textContent = tr('Отдых продолжается'); }
      else { S.restPause = Math.max(1, Math.ceil((S.restEnd - Date.now()) / 1000)); S.restEnd = 0; $('#lv_say').textContent = tr('Отдых на паузе'); }
    } else if (b.dataset.rskip != null) { S.restEnd = 0; S.restPause = 0; $('#lv_say').textContent = tr('Отдых остановлен'); setTimeout(() => $('#lv_rbtn').focus(), 0); }
    save(); renderTimer();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  keepAwake();
  setInterval(renderTimer, 1000);
  renderTimer();
}
