// Исправление исторических данных (П-10, П-12): слой правок поверх исходных записей.
// Конфликт: если исходное значение уже не равно from (запись отредактировали после правки), правка не применяется
// и показывается как конфликт. Правка без найденной записи — «осиротевшая» (orphans).
// Исходные записи не меняются. Каждая правка обратима. Массового автоисправления нет:
// детекторы только предлагают, применяет владелица (по одной или группой) после предпросмотра.
import {buildHistories} from './history.js';
import {tonnageSummary, pl} from './load.js';
const zap = k => `${k} ${pl(k, 'запись', 'записи', 'записей')}`;
import {envelope} from './metrics.js';
import {EQ} from './catalog-map.js';
import {setFp} from './ids.js';

/**
 * Правка: {id, batch, at, ref:{wid,i,iid?,sid?,fp?}, field, from, to, why}. Отмена: {id, undo: <id правки>, at}.
 * ref.sid — правка одного подхода: field относится к подходу ('w', 'r', 'side'…). Подход ищется по sid, а не по номеру,
 * поэтому вставка, удаление и перестановка соседних подходов правку не сдвигают. Для временного ключа (derivedSid)
 * хранится отпечаток fp: если подход изменили, правка становится конфликтом, а не применяется к чужим данным.
 * field — путь в канонической записи: 'note.nd', 'note.wt', 'vid', 'fid', 'machine', 'cond.rom' и т. п.
 * @typedef {{id: string, batch?: string, at: string, ref: {wid: string, i: number, iid?: string}, field: string, from: any, to: any, why?: string, undo?: string}} Fix
 */
const refKey = r => r.iid ? r.wid + '/' + r.iid : r.wid + '#' + r.i;
const get = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
const set = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); let x = o; for (const k of ks) x = x[k] = {...(x[k] || {})}; x[last] = v; };

/**
 * Применить правки к копиям записей. Возвращает новые записи и конфликты
 * (правка не применяется, если исходное значение уже не совпадает с from).
 */
export function applyFixes(recs, fixes) {
  const undone = new Set(fixes.filter(f => f.undo).map(f => f.undo));
  const byRef = new Map();
  for (const f of fixes) if (!f.undo && !undone.has(f.id)) (byRef.get(refKey(f.ref)) || byRef.set(refKey(f.ref), []).get(refKey(f.ref))).push(f);
  const conflicts = [], applied = [], seen = new Set(), setMiss = [];
  const out = recs.map(rec => {
    seen.add(refKey(rec.ref));
    const fs = byRef.get(refKey(rec.ref)); if (!fs) return rec;
    const c = structuredClone(rec);
    for (const f of fs) {
      let tgt = c;
      if (f.ref.sid) {
        tgt = c.sets.find(x => x.sid === f.ref.sid);
        if (!tgt) { if (!f.ref.part || f.ref.part === rec.ref.part) setMiss.push(f); continue; }
        if (tgt.sidKind === 'derived' && f.ref.fp && setFp(tgt) !== f.ref.fp) { conflicts.push({fix: f, now: get(tgt, f.field), why: 'подход изменён после правки'}); continue; }
      }
      if (JSON.stringify(get(tgt, f.field) ?? null) !== JSON.stringify(f.from ?? null)) { conflicts.push({fix: f, now: get(tgt, f.field)}); continue; }
      set(tgt, f.field, f.to); (c.fixed ||= []).push(f.id); applied.push(f.id);
    }
    return c;
  });
  // правка подхода, чей sid не нашёлся ни в одной части строки, — осиротевшая (подход удалён)
  const hit = new Set(applied.concat(conflicts.map(x => x.fix.id)));
  const orphans = [...byRef.keys()].filter(k => !seen.has(k)).flatMap(k => byRef.get(k)).concat([...new Set(setMiss)].filter(f => !hit.has(f.id)));
  return {recs: out, conflicts, applied, orphans};
}

/** Предпросмотр последствий набора правок: тоннаж, рекорды, число историй. Ничего не сохраняет. */
export function preview(recs, fixes, ctx) {
  const before = summarize(recs, ctx), {recs: after, conflicts} = applyFixes(recs, fixes), b = summarize(after, ctx);
  const changed = [];
  for (const [k, e] of b.env) { const a = before.env.get(k); if (JSON.stringify(a) !== JSON.stringify(e)) changed.push(k); }
  return {tonnage: {before: before.ton, after: b.ton}, histories: {before: before.H.size, after: b.H.size}, recordsChanged: changed, conflicts, touched: new Set(fixes.map(f => refKey(f.ref))).size};
}
function summarize(recs, ctx) {
  const H = buildHistories(recs, ctx), env = new Map();
  for (const [k, h] of H) for (const [ck, g] of h.groups) env.set(k + '#' + ck, envelope(g.sessions).map(x => [x.r, x.v]));
  return {H, env, ton: tonnageSummary(recs.filter(r => !r.arch && !r.excl), ctx)};
}

/** Групповое уточнение: одна правка на каждую подходящую запись, общий batch — отменяется целиком. */
export function batchFix(recs, pick, field, to, why, at = new Date().toISOString()) {
  const batch = 'b-' + at;
  return recs.filter(pick).map((r, k) => ({id: batch + '-' + k, batch, at, ref: r.ref, field, from: get(r, field) ?? null, to: typeof to === 'function' ? to(r) : to, why}));
}
export const undoBatch = (fixes, batch, at = new Date().toISOString()) => fixes.filter(f => f.batch === batch && !f.undo).map(f => ({id: 'u-' + f.id, undo: f.id, at}));

/**
 * Детекторы ошибок сопоставления. Каждый возвращает находки с объяснением и вариантами правки;
 * ничего не применяет.
 * @returns {Array<{kind: string, refs: object[], key?: string, explain: string, options: Array<{label: string, field: string, to: any}>}>}
 */
export function detect(recs, ctx = {}) {
  const out = [], live = recs.filter(r => !r.arch && !r.excl);
  // 1. неизвестное число гантелей
  const nd = live.filter(r => r.note.wt === 'arm' && r.limbs !== 'each' && r.note.nd == null && r.sets.some(s => s.w > 0));
  const byH = groupBy(nd, r => r.fid + '|' + r.eq);
  for (const [k, rs] of byH) out.push({kind: 'nd-unknown', key: k, refs: rs.map(r => r.ref), explain: `${zap(rs.length)} «вес на руку» без числа гантелей: тоннаж и рекорды между ×1 и ×2`, options: [{label: 'одна гантель', field: 'note.nd', to: 1}, {label: 'две гантели', field: 'note.nd', to: 2}]});
  // 2. название тренера и своё упражнение из разных семейств — скрытая замена
  for (const r of live) if (r.srcFid && r.srcFid !== r.fid) out.push({kind: 'hidden-sub', refs: [r.ref], explain: 'название тренера относится к другому упражнению: это замена, а не выполнение по плану', options: [{label: 'отметить как замену', field: 'linked', to: true}]});
  // 3. вариант противоречит названию (вариант унаследован от названия тренера)
  for (const r of live) if (r.nameEq && r.eq !== r.nameEq) out.push({kind: 'vid-conflict', refs: [r.ref], explain: `оборудование в записи («${r.eq}») не совпадает с названием («${r.nameEq}»): запись попадает в чужую группу сопоставимости`, options: [{label: 'оборудование по названию', field: 'eq', to: r.nameEq}, {label: 'оставить как записано', field: 'eq', to: r.eq}]});
  // 4. смена способа записи веса с кратным скачком — вероятно, та же нагрузка, записанная иначе
  for (const [k, rs] of groupBy(live, r => r.fid + '|' + r.eq)) {
    const s = rs.sort((a, b) => a.date < b.date ? -1 : 1);
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i], wa = top(a), wb = top(b);
      if (a.note.wt !== b.note.wt && wa > 0 && wb > 0 && (near(wb / wa, 2) || near(wb / wa, .5))) out.push({kind: 'notation-jump', key: k, refs: [a.ref, b.ref], explain: `способ записи веса сменился (${a.note.wt} → ${b.note.wt}), а вес изменился ровно в 2 раза — проверить, не одна ли это нагрузка`, options: []});
    }
  }
  // 5. тренажёр не указан
  const um = live.filter(r => ['machine', 'assist'].includes(EQ[r.eq]?.k) && !r.machine);
  // один вопрос на зал, а не на каждое упражнение: «в этом зале каждый вид тренажёра один?»
  for (const [k, rs] of groupBy(um, r => r.gym)) { const kinds = new Set(rs.map(r => r.fid + '|' + r.eq)).size;
    out.push({kind: 'machine-unknown', key: k, refs: rs.map(r => r.ref), explain: `${zap(rs.length)} на тренажёрах (${kinds} ${pl(kinds, 'вид', 'вида', 'видов')} упражнений) без указания конкретной машины: сейчас они сравниваются как «вероятно тот же тренажёр в этом зале», рекомендации предварительные`,
      options: [{label: 'в этом зале для каждого упражнения один и тот же тренажёр', field: 'machine', to: r => `${r.gym}:${r.fid}:${r.eq}`}, {label: 'указать тренажёр по каждой записи', field: 'machine', to: 'ask'}]}); }
  // 6. резкий скачок веса внутри сопоставимой группы (возможна опечатка)
  const H = buildHistories(live, ctx);
  for (const [k, h] of H) for (const G of h.groups.values()) { const g = G.sessions; for (let i = 1; i < g.length; i++) {
    const a = maxL(g[i - 1]), b = maxL(g[i]);
    if (a > 0 && b > 0 && (b / a >= 1.6 || b / a <= .6)) out.push({kind: 'weight-jump', key: k, refs: g[i].recs.map(r => r.ref), explain: `вес в тех же условиях изменился с ${fmtN(a)} до ${fmtN(b)} кг от тренировки к тренировке — проверить запись`, options: []});
  } }
  return out;
}
const fmtN = x => String(Math.round(x * 100) / 100).replace('.', ',');
const groupBy = (a, f) => { const m = new Map(); for (const x of a) { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); } return m; };
const top = r => Math.max(0, ...r.sets.map(s => +s.w || 0));
const near = (x, y) => Math.abs(x - y) < .02;
const maxL = s => Math.max(0, ...s.sets.flatMap(x => x.pts).filter(p => p.L.exact && p.L.kind === 'ext').map(p => p.L.v));
