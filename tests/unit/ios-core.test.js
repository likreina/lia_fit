import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {bundle} from '../../native-ios/build-core.mjs';
import {groups, tonOf} from '../../assets/js/core.js';

// Голый контекст без DOM, crypto и structuredClone — как JavaScriptCore на iPhone
async function core() {
  const dir = await mkdtemp(join(tmpdir(), 'ios-core-'));
  try {
    await bundle(join(dir, 'core.js'));
    const context = vm.createContext({});
    vm.runInContext(await readFile(join(dir, 'core.js'), 'utf8'), context);
    return (method, data, args) => JSON.parse(context.StrebivoCore.call(method, data ? JSON.stringify(data) : '', args ? JSON.stringify(args) : ''));
  } finally { await rm(dir, {recursive: true, force: true}); }
}

test('iPhone: тренировка по программе записывается в дневник и отмечает день программы', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const view = call('today', data, {today: '2026-12-25'});
  assert.deepEqual([typeof view.program.progress.done, typeof view.program.progress.all], ['number', 'number']); // поля из Models.swift
  const {w, d} = view.program.next;
  const session = call('start', data, {w, d, today: '2026-12-25', now: 1800000000000});
  assert.equal(session.exercises.length, view.program.next.exercises.length);
  const e = session.exercises[0];
  assert.ok(e.previous, 'прошлый результат виден');
  e.sets[0] = {...e.sets[0], w: '42,5', r: '8', done: true};
  e.sets[1] = {...e.sets[1], w: '', r: '', done: true}; // подсказка принята отметкой
  const out = call('finish', data, {session, minutes: 40});
  const saved = out.data.workouts.find(x => x.id === session.id);
  assert.equal(saved.items[0].w, 42.5);
  assert.equal(saved.items[0].pi, JSON.parse(e.fields).pi);
  assert.match(saved.items[0].iid, /^[0-9a-f-]{36}$/);
  assert.equal(out.workout.tonnage, Math.round(saved.items.reduce((n, i) => n + tonOf(i), 0)));
  assert.ok(out.data.profile.programs[0].done.some(x => x.wid === session.id && x.w === w && x.d === d));
  assert.throws(() => call('finish', out.data, {session, minutes: 40}), /duplicate/);
});

test('iPhone: пустая тренировка не сохраняется, прогресс и копия совпадают с сайтом', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const free = call('start', data, {today: '2026-12-25', now: 1800000000000});
  free.exercises.push(call('addExercise', data, {name: 'Присед со штангой'}));
  assert.throws(() => call('finish', data, {session: free, minutes: 1}), /empty/);
  const list = call('progress', data);
  assert.equal(list.length, groups(data.workouts).length);
  assert.ok(list.every(x => x.name && (x.points.length || x.note)));
  assert.ok(list.some(x => x.points.length > 1));
  const {text} = call('exportBackup', data);
  const back = call('importBackup', null, {text});
  assert.equal(back.workouts, data.workouts.length);
  assert.equal(back.programs, 1);
  assert.equal(call('journal', back.data).length, data.workouts.length);
});
