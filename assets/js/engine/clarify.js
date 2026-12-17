// Универсальное уточнение исторических данных (П-10). Один механизм для любых вопросов:
// число гантелей, тренажёр, оборудование, замена, исключение из аналитики.
// Правила: предпросмотр до применения; вариант по умолчанию не выбран; объяснение влияния на рекорды и тоннаж;
// применение к одной записи или группой; отмена; исходные данные сохраняются (правки — отдельный слой).
import {detect, preview, batchFix, undoBatch} from './fixes.js';
import {n as fmt} from './load.js';

const refKey = r => r.iid ? r.wid + '/' + r.iid : r.wid + '#' + r.i;

/**
 * Вопросы на уточнение: группируются так, чтобы 60 записей с одной неизвестной были одним вопросом, а не 60.
 * @returns {Array<{id: string, kind: string, count: number, text: string, refs: object[], choice: null, options: Array<{id: string, label: string, field: string, to: any, impact: object}>}>}
 */
export function questions(recs, ctx = {}, fixes = []) {
  const Q = [];
  for (const d of detect(recs, ctx)) {
    if (!d.options.length) { Q.push({id: d.kind + ':' + (d.key || refKey(d.refs[0])), kind: d.kind, count: d.refs.length, text: d.explain, refs: d.refs, choice: null, options: [], check: true}); continue; }
    const keys = new Set(d.refs.map(refKey));
    const opts = d.options.map((o, i) => {
      const to = o.to === 'ask' ? (r => '?' + refKey(r.ref)) : o.to;
      const fx = batchFix(recs, r => keys.has(refKey(r.ref)), o.field, to, d.explain, 'preview-' + i);
      return {id: 'o' + i, label: o.label, field: o.field, to: o.to, impact: impactText(preview(recs, [...fixes, ...fx], ctx))};
    });
    Q.push({id: d.kind + ':' + (d.key || refKey(d.refs[0])), kind: d.kind, count: d.refs.length, text: d.explain, refs: d.refs, choice: null, options: opts});
  }
  return Q;
}

/** Влияние правки словами: что изменится в тоннаже, рекордах и историях. */
export function impactText(p) {
  const a = p.tonnage.before, b = p.tonnage.after, out = [];
  if (Math.round(a.exact) !== Math.round(b.exact)) out.push(`точный тоннаж: ${fmt(Math.round(a.exact))} → ${fmt(Math.round(b.exact))} кг`);
  if (a.unsureRecs !== b.unsureRecs) out.push(`записей с неточным тоннажем: ${a.unsureRecs} → ${b.unsureRecs}`);
  if (p.recordsChanged.length) out.push(`изменятся рекорды в ${p.recordsChanged.length} ${p.recordsChanged.length === 1 ? 'группе' : 'группах'}`);
  if (p.histories.before !== p.histories.after) out.push(`историй упражнений: ${p.histories.before} → ${p.histories.after}`);
  if (p.conflicts.length) out.push(`конфликтов: ${p.conflicts.length}`);
  return {lines: out.length ? out : ['рекорды и тоннаж не изменятся'], recordsChanged: p.recordsChanged, touched: p.touched, raw: p};
}

/**
 * Применить выбранный вариант: ко всем записям вопроса или к выбранным (refs).
 * Без явного выбора ничего не применяется.
 */
export function answer(recs, q, optId, {refs, value, at} = {}) {
  const o = q.options.find(x => x.id === optId);
  if (!o) throw new Error('вариант не выбран');
  const to = o.to === 'ask' ? value : o.to;
  if (to == null) throw new Error('нужно значение');
  const keys = new Set((refs || q.refs).map(refKey));
  return batchFix(recs, r => keys.has(refKey(r.ref)), o.field, to, q.text, at);
}
export {undoBatch};
