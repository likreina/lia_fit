// Активная тренировка без интерфейса: превращение подходов в записи журнала и замена упражнения.
// Вынесено из live-ui.js, чтобы проверять тестами (DATA-01, PG-04, PG-05).
import {num, ndAmb} from './core.js';
import {changeKind, resolve, weightPolicy} from './exercises.js';

// условия варианта, которые переходят из записи в запись: число гантелей, стороны, степ, опора, амплитуда, хват, резинка
export const VKEYS = ['nd', 'sd', 'sp', 'st', 'rom', 'grip', 'band', 'fid', 'vid'];
export const vpick = o => { const r = {}; if (o) for (const k of VKEYS) if (o[k] != null && o[k] !== '') r[k] = o[k]; return r; };
// «Изменить вариант»: у каких упражнений спрашивают амплитуду и хват
export const ROM = new Set(['squat', 'front_squat', 'plie_squat', 'hack_squat', 'leg_press', 'bulgarian', 'lunge', 'reverse_lunge', 'split_squat', 'step_up', 'romanian_dl', 'single_leg_rdl', 'stiff_leg_dl', 'hip_thrust', 'glute_bridge', 'calf_raise', 'pushup', 'dip', 'bench_press', 'incline_press', 'chest_fly']);
export const GRIP = new Set(['pullup', 'lat_pulldown', 'seated_row', 'bent_row', 'tbar_row', 'australian_row', 'biceps_curl', 'bench_press', 'upright_row']);
// Какие условия варианта показывать у записи и что в них выбрано (одинаково на сайте и в приложении)
export function variantConditions(e) {
  const r = resolve(e), p = r.p, policy = weightPolicy(e);
  return {
    count: policy.countSelectable && policy.wt !== 'total' ? {nd: p.nd ?? null, oneOnly: p.sp === 1} : null,
    uni: r.uni ? {st: p.st ? 1 : 0, sp: p.sp === 1 ? 1 : 0} : null,
    rom: ROM.has(r.fid) ? p.rom || '' : null,
    grip: GRIP.has(r.fid) ? p.grip || '' : null,
  };
}

// Под каким ключом запоминается отдых для упражнения: вариант и тренажёр (без номера — вариант и зал)
export function restVariantKey(e, gym) {
  const r = resolve(e);
  return JSON.stringify([r.fid, r.vid, e.mc || '', e.mc ? '' : gym || '']);
}

// Снаряд из прошлой записи. Если в названии снаряд не указан («Болгарские со степом и поддержкой одной рукой»),
// он угадывается по весу: запись с весом — гантели, новая тренировка до ввода веса — «без веса».
// Тогда прошлый результат и совет по весу пропадали. Новая запись берёт снаряд последней записи того же упражнения.
const loaded = it => Number(it?.w) > 0 || (Array.isArray(it?.sets) && it.sets.some(s => Number(s?.w) > 0));
export function carriedVariant(entry, last) {
  if (!last || entry?.vid || !loaded(last) || loaded(entry)) return null;
  const was = resolve(last), now = resolve(entry);
  if (!was.known || was.fid !== now.fid || now.vid !== 'bw' || was.vid === 'bw' || was.vid === 'any') return null;
  return was.vid;
}

// Подходы → строки записи: подряд одинаковые (вес, повторы, тип) складываются в «3×10».
// Число гантелей, условия варианта и строка программы (pi) сохраняются в записи (раздел 11.1).
export function liveItems(list) {
  const items = [];
  for (const e of list) {
    let cur = null;
    for (const s of e.sets.filter(x => x.done && num(x.r) > 0)) {
      const w = num(s.w) || 0, r = Math.round(num(s.r)), k = s.k || 'n';
      if (cur && cur.w === w && cur.r === r && cur._k === k) cur.s++;
      else {
        cur = {ex: e.ex, m: e.m, s: 1, r, w, wt: e.wt, ...(e.mc ? {mc: e.mc} : {}), ...(e.was ? {was: e.was} : {}), ...(e.src ? {src: e.src} : {}), ...vpick(e), ...(e.pi ? {pi: e.pi} : {}),
          l: e.l || '', v: e.v || '', n: '', _k: k, ...(k === 'w' ? {wu: true} : k === 'd' ? {dr: true} : {})};
        items.push(cur);
      }
    }
  }
  return items.map(({_k, ...it}) => it);
}

// Замена упражнения посреди тренировки (раздел 9, PG-04/PG-05).
// Выполненные подходы не трогаем: они остаются записью прежнего упражнения, новое получает
// только оставшиеся подходы. Строка программы (pi) и план — те же.
// Другое основное упражнение — замена (was: исходное назначение); другой вариант того же — src.
// Возвращает индекс нового упражнения в списке и число сохранённых подходов.
export function replaceEntry(list, at, ne) {
  const old = list[at], doneN = old.sets.filter(s => s.done).length, left = Math.max(1, old.sets.length - doneN);
  if (!ne.sets.length) ne.sets.push({w: '', r: '', done: false, k: 'n'});
  while (ne.sets.length < left) ne.sets.push({...ne.sets[ne.sets.length - 1]});
  ne.sets.length = left;
  if (old.pi) ne.pi = old.pi;
  if (old.plan && !ne.plan) ne.plan = old.plan;
  const orig = old.was || old.src || old.ex;
  // возврат к упражнению по программе: ни «вместо», ни «вариант» больше не нужны
  if (ne.ex === orig && (old.was || old.src)) { delete ne.was; delete ne.src; }
  else if (changeKind({ex: orig}, {ex: ne.ex}) === 'sub') { if (old.plan || old.was || old.pi) ne.was = orig; }
  else if (old.src || old.plan || old.pi) ne.src = old.src || old.ex;
  if (doneN) { old.sets = old.sets.filter(s => s.done); list.splice(at + 1, 0, ne); return {at: at + 1, kept: doneN}; }
  list[at] = ne;
  return {at, kept: 0};
}

// Смена условий (число гантелей, степ, опора) посреди упражнения: сделанные подходы остаются
// с прежними условиями, новые условия — только для оставшихся (параметры на уровне подходов, раздел 9).
export function setCond(list, at, key, val) {
  const e = list[at], done = e.sets.filter(s => s.done), left = e.sets.filter(s => !s.done);
  const apply = o => { if (val == null) delete o[key]; else o[key] = val; return o; };
  // Уточнение неизвестного числа гантелей относится к самой записи.
  if (!done.length || (!left.length && key === 'nd' && done.some(s => ndAmb({...e, w: s.w})))) { apply(e); return at; }
  // После последнего подхода смена условий относится только к следующему.
  if (!left.length) left.push({w: '', r: '', done: false, k: 'n'});
  const ne = apply({...e, sets: left.map(s => ({...s}))});
  e.sets = done;
  list.splice(at + 1, 0, ne);
  return at + 1;
}
