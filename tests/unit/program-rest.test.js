import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyOps} from '../../assets/js/core.js';
import {backupOk} from '../../assets/js/backup-validate.js';
import {isRestDay, restDaysOf, validRestDays} from '../../assets/js/program-schedule.js';

// UX-03 · Q3: день отдыха — явная отметка в расписании программы. Отметка не создаёт
// тренировку и не трогает слоты, даты и выполненные дни программы.
const base = () => ({workouts: [], body: [], profile: {mode: 'program', programDates: [{id: 'p1', w: 1, d: 0, date: '2026-12-21'}],
  programs: [{id: 'p1', name: 'План', weeks: 2, status: 'active', days: [{name: 'A', items: []}], done: [{w: 1, d: 0, wid: 'x', date: '2026-12-01'}]}]}});
const op = (date, on, id = 'p1') => ({t: 'program-rest', id, date, on});

test('отметить и снять день отдыха', () => {
  const s = applyOps(base(), [op('2026-12-20', true)]);
  assert.equal(isRestDay(s.profile, 'p1', '2026-12-20'), true);
  assert.deepEqual(restDaysOf(s.profile, 'p1'), ['2026-12-20']);
  const off = applyOps(s, [op('2026-12-20', false)]);
  assert.equal(isRestDay(off.profile, 'p1', '2026-12-20'), false);
});

test('повтор отметки не создаёт дубль; другие данные программы не меняются', () => {
  const s0 = base();
  const s = applyOps(s0, [op('2026-12-20', true), op('2026-12-20', true)]);
  assert.equal(s.profile.programRest.length, 1);
  assert.deepEqual(s.profile.programs, s0.profile.programs);
  assert.deepEqual(s.profile.programDates, s0.profile.programDates);
  assert.deepEqual(s.workouts, []);
});

test('неизвестная программа и неверная дата не записываются', () => {
  const s0 = base();
  assert.equal(applyOps(s0, [op('2026-12-20', true, 'nope')]), s0);
  assert.equal(applyOps(s0, [op('2026-02-30', true)]), s0);
  assert.equal(applyOps(s0, [{t: 'program-rest', id: 'p1', date: '2026-12-20'}]), s0);
});

test('проверка списка и резервной копии', () => {
  assert.equal(validRestDays([{id: 'p1', date: '2026-12-20'}]), true);
  assert.equal(validRestDays([{id: 'p1', date: '2026-12-20'}, {id: 'p1', date: '2026-12-20'}]), false);
  assert.equal(validRestDays([{id: 'p1', date: '2026-12-20', extra: 1}]), false);
  const s = applyOps(base(), [op('2026-12-20', true)]);
  assert.equal(backupOk({v: 2, workouts: [], profile: s.profile}), true);
  assert.equal(backupOk({v: 2, workouts: [], profile: {...s.profile, programRest: {}}}), false);
});
