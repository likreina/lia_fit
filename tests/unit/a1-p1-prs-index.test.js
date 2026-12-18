// A1 · P-1: индекс рекордов в core.prsOf обязан давать ровно те же рекорды, что прежний линейный алгоритм
// (его дословная копия — tests/fixtures/a1/prs-reference.js, без кэша). Проверяются сценарии, где индекс мог бы
// устареть или ошибиться: тренировки одной даты, архив, удаление, правка истории, смена условий упражнения,
// синхронизация и замена тренировки в том же массиве.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WORKOUTS} from '../fixtures/a1/reference-diary.js';
import {syntheticDiary} from '../fixtures/a1/synthetic.js';
import {prsOfReference} from '../fixtures/a1/prs-reference.js';
import {prsOf, migrate, applyOps, applyRemoteOps} from '../../assets/js/core.js';

const SYN = migrate(syntheticDiary(300, 23))[0];
/** Все рекорды дневника по индексу и по эталону; возвращает число рекордов. */
function same(W, label, extra = []) {
  let n = 0;
  for (const w of [...W, ...extra]) { const a = prsOfReference(W, w); assert.deepEqual(prsOf(W, w), a, `${label}: ${w.id}`); n += a.length; }
  return n;
}
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
const pick = (W, f) => W.find(f);
const state = W => ({workouts: W, body: []});

test('A1-P1 · эталонный и искусственный дневники: индекс = прежний алгоритм', () => {
  assert.ok(same(WORKOUTS, 'эталон') > 0);
  assert.ok(same(SYN, 'искусственный 300') > 50);
  const kinds = new Set(SYN.flatMap(w => prsOf(SYN, w).map(r => r.kind)));
  assert.deepEqual([...kinds].sort(), ['assist', 'e1', 'end', 'reps'], 'проверены все виды рекордов');
});

test('A1-P1 · тренировки одной даты не сравниваются друг с другом', () => {
  const base = SYN.slice(0, 120), w0 = base[100];
  const twin = {...w0, id: 'twin-same-date', items: w0.items.map(i => (i.w > 0 ? {...i, w: i.w + 50} : i))};
  const W = [...base, twin];
  same(W, 'одна дата');
  assert.equal(prsOf(W, w0).length, prsOfReference(W, w0).length);
});

test('A1-P1 · архивирование, удаление и правка истории пересобирают индекс', () => {
  let S = state(SYN.slice(0, 150));
  same(S.workouts, 'до правок');
  const a = S.workouts[40];
  S = applyOps(S, [{t: 'up', w: {...a, arch: true}}]); same(S.workouts, 'архив');
  S = applyOps(S, [{t: 'del', id: S.workouts[10].id}]); same(S.workouts, 'удаление');
  const e = S.workouts[60], heavy = {...e, items: e.items.map(i => (i.w > 0 ? {...i, w: i.w * 2} : i))};
  S = applyOps(S, [{t: 'up', w: heavy}]); same(S.workouts, 'правка веса в прошлом');
  const moved = {...S.workouts[5], date: '2030-01-01'};
  S = applyOps(S, [{t: 'up', w: moved}]); same(S.workouts, 'перенос даты');
});

test('A1-P1 · смена условий упражнения (число гантелей, зал, тренажёр) — другой ряд', () => {
  let S = state(SYN.slice(0, 150));
  const w = pick(S.workouts, x => x.items.some(i => i.wt === 'arm' && i.nd === 2));
  const nd1 = {...w, items: w.items.map(i => (i.wt === 'arm' && i.nd === 2 ? {...i, nd: 1} : i))};
  S = applyOps(S, [{t: 'up', w: nd1}]); same(S.workouts, 'nd 2 → 1');
  const g = S.workouts[30];
  S = applyOps(S, [{t: 'up', w: {...g, gym: g.gym === 'Зал A' ? 'Зал B' : 'Зал A'}}]); same(S.workouts, 'другой зал');
  const m = pick(S.workouts, x => x.items.some(i => i.m));
  S = applyOps(S, [{t: 'up', w: {...m, items: m.items.map(i => (i.m ? {...i, m: false} : i))}}]); same(S.workouts, 'без тренажёра');
  const amb = pick(S.workouts, x => x.items.some(i => i.wt === 'arm' && i.nd === 2));
  S = applyOps(S, [{t: 'up', w: {...amb, items: amb.items.map(i => (i.wt === 'arm' ? {...i, nd: undefined} : i))}}]);
  same(S.workouts, 'гантели стали неуточнёнными');
});

test('A1-P1 · синхронизация: удалённая правка и пачка тренировок', () => {
  let S = state(SYN.slice(0, 100));
  same(S.workouts, 'до синхронизации');
  const b = S.workouts[50], remote = {...b, items: b.items.map(i => (i.w > 0 ? {...i, w: i.w + 10} : i))};
  S = applyRemoteOps(S, [{t: 'up', w: remote}]); same(S.workouts, 'удалённая правка');
  S = applyOps(S, [{t: 'ups', list: SYN.slice(100, 160)}]); same(S.workouts, 'пачка');
  S = applyOps(S, [{t: 'all', list: SYN.slice(20, 140), body: []}]); same(S.workouts, 'полная замена');
});

test('A1-P1 · черновик: новая тренировка и правка даты сохранённой', () => {
  const W = SYN.slice(0, 120), last = W[W.length - 1];
  const draft = {id: 'draft-new', date: '2099-01-01', gym: last.gym, items: last.items.map(i => (i.w > 0 ? {...i, w: i.w + 100} : i))};
  const later = {...W[20], date: '2099-02-01'};          // та же тренировка, перенесённая позже: прежняя версия не в счёт
  const earlier = {...W[80], date: '2014-01-01'};
  same(W, 'черновики', [draft, later, earlier]);
  assert.ok(prsOf(W, draft).length > 0);
  // тренировка с рекордом, дата сдвинута на день позже: прежняя версия — не история
  const rec = W.find(w => prsOfReference(W, w).length), next = new Date(Date.parse(rec.date) + 864e5).toISOString().slice(0, 10);
  const shifted = {...rec, date: next};
  assert.ok(prsOfReference(W, shifted).length > 0, 'эталон: рекорд остаётся');
  assert.deepEqual(prsOf(W, shifted), prsOfReference(W, shifted), 'индекс не сравнивает тренировку с её прежней версией');
});

test('A1-P1 · кэш: замена тренировки в том же массиве не оставляет старый индекс', async () => {
  const W = SYN.slice(0, 120);
  same(W, 'до замены');
  await null;   // правка приходит отдельным событием: сверка ссылок — один раз за синхронный проход
  const i = 30, w = W[i];
  W[i] = {...w, items: w.items.map(it => (it.w > 0 ? {...it, w: it.w + 40} : it))};   // длина и последний элемент те же
  same(W, 'после замены на месте');
});

test('A1-P1 · операции дневника не меняют прежний массив и тренировки на месте', () => {
  const S0 = deepFreeze(state(structuredClone(SYN.slice(0, 60))));
  const w = S0.workouts[10];
  assert.doesNotThrow(() => {
    applyOps(S0, [{t: 'up', w: {...w, arch: true}}]);
    applyOps(S0, [{t: 'del', id: w.id}]);
    applyOps(S0, [{t: 'ups', list: [{...w, id: 'x-new'}]}]);
    applyRemoteOps(S0, [{t: 'up', w: {...w, gym: 'Зал B'}}]);
  });
});
