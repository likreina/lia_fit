// «Присед в Смите глубокий» — это «Присед в Смите» с полной амплитудой (решение владелицы 22.12.2026).
// Старые записи меняются только по кнопке и после предпросмотра. Подходы и веса не трогаются,
// прежнее название остаётся в it.orig, отмена — такая же операция в обратную сторону.
import {rowFp} from './core.js';

export const SMITH_OLD = 'Присед в Смите глубокий';
export const SMITH_NEW = 'Присед в Смите';

// программы, шаблоны и сопоставления названий: то же упражнение под новым названием
const renamed = x => {
  if (x === SMITH_OLD) return SMITH_NEW;
  if (Array.isArray(x)) { const a = x.map(renamed); return a.some((v, i) => v !== x[i]) ? a : x; }
  if (!x || typeof x !== 'object') return x;
  let changed = false;
  const o = {};
  for (const [k, v] of Object.entries(x)) {
    o[k] = k === 'src' ? v : renamed(v); // исходный текст тренера не переписывается
    if (o[k] !== v) changed = true;
  }
  if (changed && x.ex === SMITH_OLD && !x.rom) o.rom = 'deep';
  return changed ? o : x;
};

export function smithMerge(W, profile = {}) {
  const ch = [], back = [], rows = [];
  for (const w of W) (w.items || []).forEach((it, ii) => {
    if (it?.ex !== SMITH_OLD) return;
    const from = {ex: it.ex, rom: it.rom ?? null}, to = {ex: SMITH_NEW, rom: it.rom || 'deep'};
    const after = {...it, ...to}, ref = {wid: w.id, ii, ...(it.iid != null ? {iid: it.iid} : {})};
    ch.push({...ref, fp: rowFp(it), from, to, orig: it.orig ? undefined : {ex: it.ex, ...(it.rom ? {rom: it.rom} : {})}});
    back.push({...ref, fp: rowFp(after), from: to, to: from, orig: it.orig ? undefined : null});
    rows.push({date: w.date, gym: w.gym || '', item: it});
  });
  rows.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const p = {}, old = {};
  for (const key of ['programs', 'templates', 'alias']) {
    const next = renamed(profile?.[key]);
    if (next !== profile?.[key]) { p[key] = next; old[key] = profile[key]; }
  }
  const prof = Object.keys(p).length;
  return {
    rows,
    n: rows.length,
    needed: !!(rows.length || prof),
    ops: [...(ch.length ? [{t: 'fix', ch}] : []), ...(prof ? [{t: 'prof', p}] : [])],
    undo: [...(back.length ? [{t: 'fix', ch: back.reverse()}] : []), ...(prof ? [{t: 'prof', p: old}] : [])],
  };
}
