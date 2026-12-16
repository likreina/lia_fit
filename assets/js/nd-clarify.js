// Групповое уточнение числа гантелей (П-10). Владелица выбирает «одна» или «две» для записей одного упражнения,
// где число гантелей неизвестно. Меняется только поле nd этих строк (структура данных та же, миграции нет).
// Ничего не выбирается по умолчанию: изменение — только по её нажатию, после предпросмотра со списком записей.
// Применение — одна операция в очереди (одна запись на устройство, всё или ничего). Отмена — такая же операция
// в обратную сторону: возвращает nd только тем строкам, где оно всё ещё равно уточнённому значению, поэтому
// правки, сделанные после уточнения (на этом или другом устройстве), не затираются.
import {ndAmb, rowFp, findRow} from './core.js';

/** Строки с неизвестным числом гантелей: refs [{wid, ii}] → тренировки и даты. */
export function ndTargets(W, refs) {
  const want = new Map();
  for (const r of refs || []) if (r && r.wid && Number.isInteger(r.ii)) (want.get(r.wid) || want.set(r.wid, new Set()).get(r.wid)).add(r.ii);
  const out = [];
  for (const w of W) {
    const ii = want.get(w.id);
    if (!ii) continue;
    const idx = [...ii].filter(i => w.items?.[i] && !w.items[i].wu && ndAmb(w.items[i])).sort((a, b) => a - b);
    if (idx.length) out.push({w, idx});
  }
  return out.sort((a, b) => a.w.date < b.w.date ? -1 : a.w.date > b.w.date ? 1 : 0);
}

/** Операция уточнения и операция отмены. Каждая строка — своя ссылка (iid или место + отпечаток) и прежнее значение. */
export function ndChanges(targets, nd) {
  if (nd !== 1 && nd !== 2) throw new Error('nd должно быть 1 или 2');
  const ch = [];
  for (const {w, idx} of targets) for (const ii of idx) {
    const it = w.items[ii];
    const ref = {wid: w.id, ii, ex: it.ex, fp: rowFp(it), ...(it.iid != null ? {iid: it.iid} : {})};
    ch.push({...ref, from: it.nd ?? null, to: nd});
  }
  return {
    op: {t: 'nd', ch},
    undo: {t: 'nd', ch: ch.map(c => ({...c, from: c.to, to: c.from}))},
    n: ch.length,
  };
}

/** Сколько строк операция действительно изменит в текущем дневнике (для отмены после поздних правок). */
export function ndApplicable(W, op) {
  const byId = new Map(W.map(w => [w.id, w]));
  let n = 0;
  for (const c of op?.ch || []) {
    const w = byId.get(c.wid), i = findRow(w?.items, c);
    if (i >= 0 && w.items[i].ex === c.ex && (w.items[i].nd ?? null) === (c.from ?? null)) n++;
  }
  return n;
}

/** Предпросмотр: заголовок, что пересчитается, и конкретные записи (дата, зал, подходы, вес). */
export function ndPreview(ex, targets, nd, t, fmt) {
  const rows = targets.flatMap(({w, idx}) => idx.map(ii => {
    const it = w.items[ii];
    return {date: w.date, gym: w.gym || '', sets: fmt.sets(it), weight: fmt.weight(it), wid: w.id, ii};
  }));
  return {
    title: t(nd === 2 ? 'Записать «две гантели» в {0} записях упражнения «{1}»?' : 'Записать «одна гантель» в {0} записях упражнения «{1}»?', rows.length, ex),
    effect: t('Пересчитаются сила, рекорды и тоннаж этих записей.') + ' ' + t('Сразу после изменения его можно отменить.'),
    rows,
  };
}
