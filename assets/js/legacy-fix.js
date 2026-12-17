// Уточнение старых записей (R-05, П-10): то же, что предлагает legacyFixes, но построчными изменениями,
// как групповое уточнение гантелей (nd-clarify.js). Раньше уточнение отправляло тренировки целиком, и при
// синхронизации они затирали правки этих тренировок с другого устройства. Теперь операция меняет только
// названные поля строки и только если они всё ещё равны прежним; отмена — такая же операция в обратную сторону.
import {legacyFixes, rowFp} from './core.js';

const FX = ['ex', 'm', 'v', 'wt'];
const pick = it => Object.fromEntries(FX.map(k => [k, it?.[k] ?? null]));
const withTo = (it, to) => { const n = {...it}; for (const k of FX) { if (to[k] == null) delete n[k]; else n[k] = to[k]; } return n; };

/** Изменения, которые предлагает legacyFixes, и предпросмотр: каждая строка с датой, залом, «было → станет». */
export function legacyChanges(W) {
  const [L, n] = legacyFixes(W);
  const ch = [], back = [], rows = [];
  L.forEach((nw, wi) => {
    const w = W[wi];
    if (nw === w) return;
    if (nw.gym !== w.gym) {
      ch.push({wid: w.id, gym: {from: w.gym ?? null, to: nw.gym}, g0: nw.gym0 ?? null});
      back.push({wid: w.id, gym: {from: nw.gym, to: w.gym ?? null}, g0: w.gym0 ?? null});
      rows.push({date: w.date, gym: w.gym || '', from: w.gym || '', to: nw.gym, kind: 'gym'});
    }
    (w.items || []).forEach((it, ii) => {
      const nt = nw.items[ii];
      if (nt === it) return;
      const ref = {wid: w.id, ii, ...(it.iid != null ? {iid: it.iid} : {})}, from = pick(it), to = pick(nt);
      ch.push({...ref, fp: rowFp(it), from, to, orig: it.orig ? undefined : nt.orig});
      back.push({...ref, fp: rowFp(withTo(it, to)), from: to, to: from, orig: it.orig ? undefined : null});
      rows.push({date: w.date, gym: nw.gym || '', from: it.ex, to: nt.ex, fromWt: it.wt || '', toWt: nt.wt || '', kind: 'row'});
    });
  });
  rows.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return {op: {t: 'fix', ch}, undo: {t: 'fix', ch: back.reverse()}, n, rows};
}

/** Сколько изменений операция действительно применит к текущему дневнику (для отмены после поздних правок). */
export function fixApplicable(W, op, findRow) {
  const byId = new Map(W.map(w => [w.id, w]));
  let k = 0;
  for (const c of op?.ch || []) {
    const w = byId.get(c.wid);
    if (!w) continue;
    if (c.gym) { if ((w.gym ?? null) === c.gym.from) k++; continue; }
    const i = findRow(w.items, c);
    if (i >= 0 && FX.every(f => (w.items[i][f] ?? null) === c.from[f])) k++;
  }
  return k;
}
