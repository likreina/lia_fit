import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOps} from '../../assets/js/core.js';
import {smithMerge, SMITH_OLD, SMITH_NEW} from '../../assets/js/smith-merge.js';
import {PICKABLE} from '../../assets/js/catalog.js';

const state = () => ({
  workouts: [{id: 'w1', date: '2026-01-10', gym: 'A', items: [{ex: SMITH_OLD, s: 3, r: 10, w: 20}, {ex: SMITH_NEW, s: 3, r: 8, w: 30}]}],
  profile: {programs: [{id: 'p', days: [{items: [{ex: SMITH_OLD, src: SMITH_OLD, s: 3, r: 10}]}]}]},
});

test('присед в Смите: записи и программа получают одно название и полную амплитуду, отмена возвращает прежнее', () => {
  const S = state(), m = smithMerge(S.workouts, S.profile);
  assert.equal(m.n, 1);
  const after = applyOps(S, m.ops);
  assert.deepEqual(after.workouts[0].items[0], {ex: SMITH_NEW, rom: 'deep', s: 3, r: 10, w: 20, orig: {ex: SMITH_OLD}});
  assert.deepEqual(after.workouts[0].items[1], S.workouts[0].items[1]);
  assert.deepEqual(after.profile.programs[0].days[0].items[0], {ex: SMITH_NEW, rom: 'deep', src: SMITH_OLD, s: 3, r: 10});
  assert.equal(smithMerge(after.workouts, after.profile).needed, false);
  assert.deepEqual(applyOps(after, m.undo), S);
});

test('присед в Смите: старое название не предлагается в списках выбора', () => {
  assert.ok(!PICKABLE.some(c => c.n === SMITH_OLD));
  assert.ok(PICKABLE.some(c => c.n === SMITH_NEW && c.legband));
});
