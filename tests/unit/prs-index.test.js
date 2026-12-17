// S3: индекс рекордов (prIndex) даёт ровно те же рекорды, что прежний полный проход по истории для каждого подхода.
// Эталон ниже — прежний алгоритм prsOf без индекса; данные выдуманные (fixtures/diary.json + синтетика).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prsOf, workoutFacts, asExt, ndAmb, e1s, E1_MAX} from '../../assets/js/core.js';
import {compKey, isAssistW} from '../../assets/js/exercises.js';

function prsRef(W, w) {
  const res = [];
  for (const it0 of (w.items || []).flatMap(workoutFacts)) {
    if (it0.wu || ndAmb(it0)) continue; const asW = isAssistW(it0), it = asW ? {...it0, w: 0} : asExt(it0);
    if (asW) {
      const ck = compKey(it0, w.gym), a = +it0.w || 0, prev = W.filter(x => x.id !== w.id && x.date < w.date).flatMap(x => (x.items || []).flatMap(workoutFacts).filter(i => !i.wu && compKey(i, x.gym) === ck && i.r > 0));
      if (!prev.length || !(it0.r > 0)) continue; const harder = prev.filter(i => i.r >= it0.r), eq = prev.filter(i => (+i.w || 0) >= a);
      if (harder.length && a < Math.min(...harder.map(i => +i.w || 0))) res.push({...it, aw: a, kind: 'assist', prev: Math.min(...harder.map(i => +i.w || 0))});
      else if (eq.length && it0.r > Math.max(...eq.map(i => i.r))) res.push({...it, aw: a, kind: 'reps', prev: Math.max(...eq.map(i => i.r))});
      continue;
    }
    const ck = compKey(it0, w.gym), prev = W.filter(x => x.id !== w.id && x.date < w.date).flatMap(x => (x.items || []).flatMap(workoutFacts).filter(i => !i.wu && !ndAmb(i) && compKey(i, x.gym) === ck).map(asExt));
    if (!prev.length) continue;
    if (it.w > 0 && it.r <= E1_MAX) { const best = Math.max(0, ...prev.map(i => e1s(i.w, i.r) || 0)), cur = e1s(it.w, it.r); if (best > 0 && cur > best + 1e-9) res.push({...it, kind: 'e1', prev: best}); }
    else if (it.w > 0 && it.r > E1_MAX) { const best = Math.max(0, ...prev.filter(i => i.r >= it.r).map(i => i.w || 0)); if (best > 0 && it.w > best) res.push({...it, kind: 'end', prev: best}); }
    else if (!prev.some(i => i.w > 0)) { const best = Math.max(0, ...prev.map(i => i.r || 0)); if (it.r > best) res.push({...it, kind: 'reps', prev: best}); }
  }
  return res;
}

const DATA = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));

test('S3 · рекорды всех тренировок дневника-примера совпадают с прежним алгоритмом', () => {
  const W = DATA.workouts;
  let n = 0;
  for (const w of W) { const a = prsOf(W, w); assert.deepEqual(a, prsRef(W, w), w.date); n += a.length; }
  assert.ok(n > 0);
});

test('S3 · синтетика: гравитрон, гантели «на руку», разминка, выносливость, тренировки в один день', () => {
  const EX = ['Подтягивания в гравитроне', 'Болгарские выпады', 'Жим гантелей лёжа', 'Тяга верхнего блока', 'Отжимания'];
  const W = [];
  let seed = 7; const rnd = k => (seed = (seed * 16807) % 2147483647) % k;
  for (let i = 0; i < 90; i++) {
    const date = '2026-' + String(1 + (i >> 3)).padStart(2, '0') + '-' + String(1 + (i % 8) * 3).padStart(2, '0');
    W.push({id: 'w' + i, date, gym: 'G' + rnd(2), items: Array.from({length: 4}, () => {
      const ex = EX[rnd(EX.length)], it = {ex, s: 1 + rnd(3), r: 4 + rnd(14), w: ex === 'Отжимания' ? 0 : 5 + rnd(30)};
      if (ex === 'Болгарские выпады') { it.wt = 'arm'; if (rnd(2)) it.nd = 1 + rnd(2); }
      if (rnd(9) === 0) it.wu = true;
      return it;
    })});
  }
  for (const w of W) assert.deepEqual(prsOf(W, w), prsRef(W, w), w.id);
  // новый массив после правки (как applyOps) — индекс строится заново, а не берётся старый
  const W2 = W.map(w => w.id === 'w0' ? {...w, items: w.items.map(it => ({...it, r: 30, w: 50}))} : w);
  for (const w of W2) assert.deepEqual(prsOf(W2, w), prsRef(W2, w), 'после правки ' + w.id);
  // правка на месте с добавлением тренировки тоже замечается
  W.push({id: 'wx', date: '2026-12-30', gym: 'G0', items: [{ex: 'Тяга верхнего блока', s: 3, r: 8, w: 99}]});
  assert.deepEqual(prsOf(W, W[W.length - 1]), prsRef(W, W[W.length - 1]));
});
