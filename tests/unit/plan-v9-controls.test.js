// План работ v9, §6 · контрольные примеры на прежние ошибки, которых не было отдельными тестами.
// Остальные строки §6 уже закрыты тестами — карта в docs/qa/PLAN-V9-CONTROLS.md. Только выдуманные данные.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planFact} from '../../assets/js/program.js';
import {workoutTon, prsOf} from '../../assets/js/core.js';

const prog = (row, s, r) => ({weeks: 1, days: [{name: 'Д1', items: [{id: 'a', plan: [{s, r, raw: `${s}×${r}`}], ...row}]}], done: [{w: 1, d: 0, wid: 'w1', date: '2026-12-15'}]});
const day = items => [{id: 'w1', date: '2026-12-15', gym: 'G1', items}];
const row = (P, W) => planFact(P, W).sessions[0].rows[0];

test('v9 §6 · «Отведения вбок» не засчитываются за назначенные «Боковые отведения»', () => {
  const plan = prog({ex: 'Боковые отведения'}, 3, 12);
  const free = row(plan, day([{ex: 'Отведения вбок', s: 3, r: 12, w: 5, wt: 'arm', nd: 2}]));
  assert.equal(free.st, 'miss', 'история другого упражнения не подменяет назначение');
  assert.equal(free.sets.done, 0);
  const linked = row(plan, day([{ex: 'Отведения вбок', pi: 'a', s: 3, r: 12, w: 5, wt: 'arm', nd: 2}]));
  assert.notEqual(linked.st, 'ok', 'выполнено по строке плана, но это другое упражнение');
  assert.equal(linked.fact.sub, 'Отведения вбок');
  assert.match(linked.why.join(' '), /другое упражнение/);
});

test('v9 §6 · смена хвата у того же упражнения — не пропуск', () => {
  const r = row(prog({ex: 'Жим штанги лёжа'}, 3, 8), day([{ex: 'Жим штанги лёжа', pi: 'a', v: 'узким хватом', s: 3, r: 8, w: 40}]));
  assert.notEqual(r.st, 'miss');
  assert.equal(r.sets.done, 3);
});

test('v9 §6 · гравитрон: помощь не идёт в тоннаж, рекорд — меньшая помощь, а не больший вес', () => {
  const ex = 'Подтягивания в гравитроне';
  const W = [30, 25, 35].map((w, i) => ({id: 'g' + i, date: `2026-12-0${i * 3 + 1}`, items: [{ex, s: 3, r: 8, w}]}));
  assert.deepEqual(W.map(workoutTon), [0, 0, 0]);
  const less = prsOf(W, W[1]);
  assert.equal(less.length, 1);
  assert.equal(less[0].kind, 'assist');
  assert.equal(less[0].aw, 25);
  assert.equal(less[0].w, 0, 'помощь не превращается в вес');
  assert.deepEqual(prsOf(W, W[2]), [], 'больше помощи — не рекорд');
});
