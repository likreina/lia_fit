import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planFact} from '../../assets/js/program.js';

// UX-10: перевыполнение по всем осям (подходы, повторы, вес) видно отдельно от «по плану».
// Зачёт, объём и соблюдение условий не меняются: объём по-прежнему в пределах плана.
const prog = (item) => ({weeks: 1, days: [{name: 'A', items: [{id: 'a', ...item}]}], done: [{w: 1, d: 0, wid: 'w1', date: '2026-12-01'}]});
const row = (item, fact) => {
  const F = planFact(prog(item), [{id: 'w1', date: '2026-12-01', items: fact.map(f => ({pi: 'a', ...f}))}]);
  return {F, r: F.sessions[0].rows[0], s: F.sessions[0]};
};
const leg = {ex: 'Жим ногами', plan: [{s: 3, r: 10, raw: '3×10'}]};

test('5×12 при плане 3×10 — по плану и сверх плана: лишние подходы и повторы, объём в пределах плана', () => {
  const {F, r, s} = row(leg, [{ex: 'Жим ногами', w: 100, r: 12, s: 5}]);
  assert.equal(r.st, 'ok');
  assert.deepEqual(r.over, {sets: 2, reps: true, w: false});
  assert.equal(s.over, 1);
  assert.equal(F.volume, 3);
  assert.equal(F.setsDone, 3);
});

test('ровно по плану и меньше плана — без отметки перевыполнения', () => {
  assert.equal(row(leg, [{ex: 'Жим ногами', w: 100, r: 10, s: 3}]).r.over, undefined);
  const under = row(leg, [{ex: 'Жим ногами', w: 100, r: 12, s: 2}]).r;
  assert.equal(under.st, 'under');
  assert.equal(under.over, undefined);
});

test('вес тренера: больше килограммов — вес выше плана', () => {
  const item = {ex: 'Жим ногами', w: 100, plan: [{s: 3, r: 10, raw: '3×10'}]};
  const {r} = row(item, [{ex: 'Жим ногами', w: 110, r: 10, s: 3}]);
  assert.equal(r.st, 'ok');
  assert.deepEqual(r.over, {sets: 0, reps: false, w: true});
  assert.equal(row(item, [{ex: 'Жим ногами', w: 100, r: 10, s: 3}]).r.over, undefined);
});

test('без веса тренера вес не сравнивается', () => {
  assert.equal(row(leg, [{ex: 'Жим ногами', w: 140, r: 10, s: 3}]).r.over, undefined);
});
