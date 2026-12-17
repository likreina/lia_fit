// Контракт данных с Codex (F4, docs/management/STREBIVO_CODEX_HANDOFF.md @ 310d159): постоянные id подходов,
// сохранение полей подходов, параметры отдельных подходов, вес тренера, правки по id подхода. Только синтетика.
import test from 'node:test';
import assert from 'node:assert/strict';
import {assignSetIds, explodeSets, insertSet, deleteSet, moveSet, patchSet, sidOf, derivedSid, setFp} from '../../../assets/js/engine/ids.js';
import {recOf, itemRecs, recsOf, planOf} from '../../../assets/js/engine/adapter.js';
import {applyFixes} from '../../../assets/js/engine/fixes.js';
import {loadOf} from '../../../assets/js/engine/load.js';
import {creditRow} from '../../../assets/js/engine/credit.js';

const W = (items, o = {}) => ({id: 'w1', date: '2030-05-01', gym: 'Зал А', items, ...o});
let u = 0; const uuid = () => 'uuid-' + (++u);
const item = () => ({ex: 'Жим гантелей лёжа', iid: 'a1b2c3d4', s: 3, w: 10, r: 10, wt: 'arm', nd: 2,
  sets: [{w: 10, r: 10}, {w: 12, r: 8, rir: 2, manual: true}, {w: 14, r: 6, rpe: 9, _x: {keep: 1}}]});

test('C1 sid назначается один раз, детерминированно: два устройства получают одинаковые id', () => {
  const a = assignSetIds(item(), 'w1'), b = assignSetIds(item(), 'w1');
  assert.deepEqual(a.sets.map(sidOf), b.sets.map(sidOf));
  assert.equal(new Set(a.sets.map(sidOf)).size, 3);
  assert.deepEqual(assignSetIds(a, 'w1'), a, 'повторное назначение ничего не меняет');
  assert.deepEqual(a.sets[2]._x, {keep: 1}); assert.equal(a.sets[1].manual, true); assert.equal(a.sets[2].rpe, 9);
});
test('C2 существующие id/sid подходов (в том числе UUID от редактора Codex) не меняются', () => {
  const it = {...item(), sets: [{w: 10, r: 10, id: 'x-1'}, {w: 12, r: 8, sid: '6f0c-uuid'}, {w: 14, r: 6}]};
  const a = assignSetIds(it, 'w1'); assert.deepEqual(a.sets.slice(0, 2).map(sidOf), ['x-1', '6f0c-uuid']); assert.ok(a.sets[2].sid);
});
test('C3 вставка, удаление, перестановка: id остальных подходов не перенумеровываются, s следует длине списка', () => {
  const a = assignSetIds(item(), 'w1'), [s1, s2, s3] = a.sets.map(sidOf);
  const b = insertSet(a, 1, {w: 11, r: 10}, uuid);
  assert.deepEqual(b.sets.map(sidOf), [s1, 'uuid-' + u, s2, s3]); assert.equal(b.s, 4);
  const c = deleteSet(b, s1); assert.deepEqual(c.sets.map(sidOf), ['uuid-' + u, s2, s3]); assert.equal(c.s, 3);
  const d = moveSet(c, s3, 0); assert.deepEqual(d.sets.map(sidOf), [s3, 'uuid-' + u, s2]);
  // скаляр w зеркалит первый подход только если раньше совпадал с ним (правило patchSets у Codex)
  assert.equal(c.w, 11); assert.equal(d.w, 14);
  const e = patchSet({...d, w: 99}, s3, {w: 15}); assert.equal(e.w, 99); assert.equal(e.sets[0].w, 15); assert.equal(e.sets[0].rpe, 9);
});
test('C4 старая строка без sets раскрывается в подходы с sid, скаляры для старых клиентов сохраняются', () => {
  const x = explodeSets({ex: 'Присед', iid: 'q', s: 3, w: 40, r: 8}, 'w1');
  assert.equal(x.sets.length, 3); assert.equal(new Set(x.sets.map(sidOf)).size, 3); assert.deepEqual([x.s, x.w, x.r], [3, 40, 8]);
});
test('C5 адаптер сохраняет поля подходов: manual, side, rL, rR, rir, rpe и неизвестные расширения', () => {
  const it = {ex: 'Тяга гантели одной рукой', iid: 'r1', wt: 'arm', nd: 1, s: 2, w: 12, r: 10,
    sets: [{w: 12, r: 10, side: 'L', manual: true, rir: 1, rpe: 9, _ext: {a: 1}, id: 's-1'}, {w: 12, r: 0, rL: 10, rR: 9, sid: 's-2', futureField: 'x'}]};
  const r = recOf(it, W([it]), 0);
  assert.deepEqual(r.sets.map(s => s.sid), ['s-1', 's-2']);
  assert.deepEqual([r.sets[0].side, r.sets[0].manual, r.sets[0].rir, r.sets[0].rpe, r.sets[0]._ext.a], ['L', true, 1, 9, 1]);
  assert.deepEqual([r.sets[1].rL, r.sets[1].rR, r.sets[1].futureField], [10, 9, 'x']);
});
test('C6 подход без своего id: временный ключ derivedSid стабилен и помечен как временный', () => {
  const it = item(), a = recOf(it, W([it]), 0), b = recOf(structuredClone(it), W([it]), 0);
  assert.deepEqual(a.sets.map(s => s.sid), b.sets.map(s => s.sid)); assert.ok(a.sets.every(s => s.sidKind === 'derived'));
  assert.equal(a.sets[0].sid, derivedSid('w1', 'a1b2c3d4', 0, it.sets[0]));
});
test('C7 параметры отдельного подхода ({...строка, ...подход}): разный способ записи веса — разные части одной строки', () => {
  const it = {ex: 'Жим гантелей лёжа', iid: 'm1', s: 3, w: 10, r: 10, wt: 'arm', nd: 2,
    sets: [{w: 10, r: 10, id: 'a'}, {w: 10, r: 10, id: 'b'}, {w: 24, r: 8, id: 'c', wt: 'total'}]};
  const R = itemRecs(it, W([it]), 0);
  assert.equal(R.length, 2); assert.deepEqual(R.map(r => r.ref.part), [0, 1]);
  assert.deepEqual(R.map(r => r.sets.map(s => s.sid)), [['a', 'b'], ['c']]);
  assert.deepEqual(R.map(r => loadOf(r, r.sets[0]).v), [20, 24]);
  assert.equal(recsOf({workouts: [W([it])]}).length, 2);
  // без параметров у подходов — одна запись, как раньше
  assert.equal(itemRecs(item(), W([item()]), 0).length, 1);
});
test('C8 правка подхода по sid переживает вставку, удаление и перестановку соседних подходов', () => {
  const base = {ex: 'Присед со штангой', iid: 'p1', s: 3, w: 40, r: 8, sets: [{w: 40, r: 8, sid: 'A'}, {w: 45, r: 8, sid: 'B'}, {w: 50, r: 6, sid: 'C'}]};
  const fix = {id: 'f1', at: 't', ref: {wid: 'w1', i: 0, iid: 'p1', sid: 'B'}, field: 'w', from: 45, to: 47.5, why: 'опечатка'};
  for (const it of [base, moveSet(base, 'B', 0), deleteSet(base, 'A'), insertSet(base, 0, {w: 20, r: 10}, uuid)]) {
    const {recs, applied} = applyFixes([recOf(it, W([it]), 0)], [fix]);
    assert.deepEqual(applied, ['f1']); assert.equal(recs[0].sets.find(s => s.sid === 'B').w, 47.5);
    assert.ok(recs[0].sets.filter(s => s.sid !== 'B').every(s => s.w !== 47.5));
  }
  // подход удалён — правка осиротела и не применилась к другому
  const gone = deleteSet(base, 'B'), r = applyFixes([recOf(gone, W([gone]), 0)], [fix]);
  assert.deepEqual([r.applied.length, r.orphans.map(f => f.id)], [0, ['f1']]);
});
test('C9 правка подхода с временным ключом: если подход изменили, это конфликт, а не правка чужих данных', () => {
  const it = {ex: 'Присед со штангой', iid: 'p2', s: 2, w: 40, r: 8, sets: [{w: 40, r: 8}, {w: 45, r: 8}]};
  const r0 = recOf(it, W([it]), 0), sid = r0.sets[1].sid;
  const fix = {id: 'f2', at: 't', ref: {wid: 'w1', i: 0, iid: 'p2', sid, fp: setFp(r0.sets[1])}, field: 'side', from: null, to: 'L'};
  assert.deepEqual(applyFixes([r0], [fix]).applied, ['f2']);
  const ed = {...it, sets: [{w: 40, r: 8}, {w: 45, r: 8, rir: 1}]};          // тот же w/r → тот же ключ, но отпечаток… совпадает
  assert.deepEqual(applyFixes([recOf(ed, W([ed]), 0)], [fix]).applied, ['f2']);
  const ch = {...it, sets: [{w: 40, r: 8}, {w: 45, r: 10}]};                  // изменены повторения → ключ другой → осиротела
  const x = applyFixes([recOf(ch, W([ch]), 0)], [fix]); assert.deepEqual([x.applied.length, x.orphans.length], [0, 1]);
  const sd = {...it, sets: [{w: 40, r: 8}, {w: 45, r: 8, side: 'R'}]};      // тот же ключ, другая сторона → конфликт, не молчаливая правка
  const y = applyFixes([recOf(sd, W([sd]), 0)], [fix]); assert.deepEqual([y.applied.length, y.conflicts.length, y.conflicts[0]?.why], [0, 1, 'подход изменён после правки']);
});
test('C10 вес тренера проходит через адаптер программы: общий, по неделям, пирамида по подходам', () => {
  const a = planOf({src: 'Присед со штангой', w: 40, plan: [{s: 3, r: 8, raw: '3×8'}]}, 1);
  assert.equal(a.w, 40);
  const b = planOf({src: 'Присед со штангой', w: 40, ws: [40, 42.5], plan: [{s: 3, r: 8, raw: '3×8'}, {s: 3, r: 8, raw: '3×8'}]}, 2);
  assert.equal(b.w, 42.5);
  const c = planOf({src: 'Присед со штангой', plan: [{s: 3, r: 10, raw: '20×10 · 30×8 · 40×6', sets: [{w: 20, r: 10}, {w: 30, r: 8}, {w: 40, r: 6}]}]}, 1);
  assert.deepEqual([c.s, c.w, c.sets.map(x => x.w)], [3, 40, [20, 30, 40]]);
  const it = {ex: 'Присед со штангой', sets: [{w: 20, r: 10}, {w: 30, r: 8}, {w: 35, r: 6}]};
  const cr = creditRow(c, [recOf(it, W([it]), 0)]); assert.deepEqual([cr.status, cr.load.ok, cr.load.of], ['partial', 2, 3]);
});
test('C11 вес только у отдельных подходов (скаляр w пуст) — не «свой вес»: нагрузка и тоннаж считаются', () => {
  const it = {ex: 'Присед со штангой', iid: 'z', sets: [{w: 20, r: 10}, {w: 30, r: 8}]};
  const r = recOf(it, W([it]), 0); assert.notEqual(r.note.wt, 'bw'); assert.deepEqual(r.sets.map(s => loadOf(r, s).v), [20, 30]);
  const g = {ex: 'Жим гантелей лёжа', wt: 'arm', nd: 2, sets: [{w: 8, r: 10}, {w: null, r: 10}]};
  const q = recOf(g, W([g]), 0); assert.deepEqual(q.sets.map(s => s.w), [8, null], 'пустой вес подхода не подменяется весом соседнего');
});
