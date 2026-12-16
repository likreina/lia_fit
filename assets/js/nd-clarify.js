// Групповое уточнение числа гантелей (П-10). Владелица выбирает «одна» или «две» для записей одного упражнения,
// где число гантелей неизвестно; меняется только поле nd этих строк (структура данных та же, миграции нет).
// Ничего не выбирается по умолчанию: изменение — только по её нажатию, после вопроса с числом записей и датами,
// и сразу после него его можно отменить (возвращаются прежние тренировки целиком).
import {ndAmb} from './core.js';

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
  return out;
}

/** Новые версии тренировок с nd = 1 или 2 в выбранных строках и прежние версии для отмены. */
export function ndApply(targets, nd) {
  if (nd !== 1 && nd !== 2) throw new Error('nd должно быть 1 или 2');
  const next = [], prev = [];
  let n = 0;
  for (const {w, idx} of targets) {
    const items = w.items.map((it, i) => idx.includes(i) ? (n++, {...it, nd}) : it);
    next.push({...w, items});
    prev.push(w);
  }
  return {next, prev, n};
}

/** Текст вопроса перед изменением: что меняется, сколько записей, за какие даты и что это затронет. */
export function ndQuestion(ex, targets, nd, t, dShort) {
  const n = targets.reduce((s, x) => s + x.idx.length, 0);
  const dates = targets.map(x => x.w.date).sort();
  const span = dates.length > 1 ? `${dShort(dates[0])} – ${dShort(dates[dates.length - 1])}` : dShort(dates[0]);
  return [
    t(nd === 2 ? 'Записать «две гантели» в {0} записях упражнения «{1}»?' : 'Записать «одна гантель» в {0} записях упражнения «{1}»?', n, ex),
    t('Даты: {0}.', span),
    t('Пересчитаются сила, рекорды и тоннаж этих записей.'),
    t('Сразу после изменения его можно отменить.'),
  ].join('\n');
}
