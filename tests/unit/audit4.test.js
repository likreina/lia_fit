// Контрольные сценарии повторного аудита: учёт веса, замены в программе, подходы, длительность
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extW, tonOf, ndOf, ndAmb, groups} from '../../assets/js/core.js';
import {planFact, programResults, progressOf, sessProgress} from '../../assets/js/program.js';
import {fromWorkout, totals} from '../../assets/js/session.js';

test('болгарские: 2 гантели по 5 кг — 10 кг внешнего веса, 4×12 на обе ноги — 960 кг', () => {
  const it = {ex: 'Болгарские выпады', s: 4, r: 12, w: 5, wt: 'arm', nd: 2};
  assert.equal(ndOf(it), 2); assert.equal(extW(it), 10); assert.equal(tonOf(it), 960);
  // число гантелей не указано — вес не удваивается, запись просит уточнения (повторный аудит, DATA-03)
  const unk = {ex: 'Болгарские выпады', s: 4, r: 12, w: 5, wt: 'arm'};
  assert.equal(extW(unk), 5); assert.equal(ndAmb(unk), true); assert.equal(ndAmb(it), false);
  // с опорой рукой — одна гантель
  const one = {ex: 'Болгарские выпады', v: 'со степом и поддержкой', s: 4, r: 6, w: 20, wt: 'arm'};
  assert.equal(extW(one), 20);
  // явно указанное число гантелей важнее догадки
  assert.equal(extW({...it, nd: 1}), 5);
  // тяга одной гантели «на руку» — вес не удваивается, тоннаж — на две руки
  const row = {ex: 'Тяга гантели в наклоне', s: 3, r: 10, w: 20, wt: 'arm'};
  assert.equal(extW(row), 20); assert.equal(tonOf(row), 1200);
  // история упражнения считает силу по внешнему весу, а показывает вписанный
  const g = groups([{id: 'a', date: '2026-11-01', items: [it]}])[0];
  assert.equal(g.rows[0].w, 10); assert.equal(g.rows[0].w1, 5);
});

test('переход на 20 кг: виден новый результат и смена варианта, без «Сила 0%»', () => {
  const P = {weeks: 4, days: [{name: 'A', items: [{ex: 'Болгарские выпады', plan: [{s: 4, r: 12, raw: '4×12'}]}]}],
    done: [{w: 1, d: 0, wid: 'a'}, {w: 2, d: 0, wid: 'b'}, {w: 3, d: 0, wid: 'c'}]};
  const W = [{id: 'a', date: '2026-11-01', items: [{ex: 'Болгарские выпады', s: 4, r: 12, w: 5, wt: 'arm', nd: 2}]},
    {id: 'b', date: '2026-11-08', items: [{ex: 'Болгарские выпады', s: 4, r: 12, w: 5, wt: 'arm', nd: 2}]},
    {id: 'c', date: '2026-12-10', items: [{ex: 'Болгарские выпады', v: 'со степом и поддержкой', s: 4, r: 6, w: 20, wt: 'arm'}]}];
  const it = programResults(P, W).items[0];
  assert.equal(it.n, 3);
  assert.equal(it.last.w, 20); assert.equal(it.last.r, 6);
  assert.ok(it.vchg, 'смена варианта отмечена');
  assert.equal(it.vchg.from.w, 10); assert.equal(it.vchg.to.w, 20); assert.equal(Math.round(it.vchg.dw * 100), 100);
  assert.equal(it.pct, null, 'прирост силы нового варианта пока не считается');
});

test('ягодичный мост: 1 подход на тренажёре + 3 подхода замены — 4 из 4', () => {
  const P = {weeks: 1, days: [{name: 'A', items: [{ex: 'Ягодичный мост', alt: ['Ягодичный мост в тренажёре'], plan: [{s: 4, r: 15, raw: '4×15'}]}]}],
    done: [{w: 1, d: 0, wid: 'a', date: '2026-12-10'}]};
  const W = [{id: 'a', date: '2026-12-10', items: [{ex: 'Ягодичный мост в тренажёре', s: 1, r: 15, w: 40}, {ex: 'Ягодичный мост со штангой', was: 'Ягодичный мост', s: 3, r: 15, w: 60}]}];
  const F = planFact(P, W), r = F.sessions[0].rows[0];
  assert.deepEqual(r.sets, {done: 4, met: 4, dev: 0, nodata: 0, plan: 4, total: 4});
  assert.equal(r.st, 'ok'); assert.equal(r.parts.length, 2);
  assert.deepEqual(F.sessions[0].extra, []);
  assert.equal(F.sessions[0].status, 'done');
});

test('каждый подход сравнивается с планом: 15, 5, 5, 5 при плане 4×15 — 1 из 4', () => {
  const P = {weeks: 1, days: [{name: 'A', items: [{ex: 'Присед', plan: [{s: 4, r: 15, raw: '4×15'}]}]}], done: [{w: 1, d: 0, wid: 'a'}]};
  const W = [{id: 'a', date: '2026-12-01', items: [{ex: 'Присед', s: 1, r: 15, w: 20}, {ex: 'Присед', s: 3, r: 5, w: 20}]}];
  const r = planFact(P, W).sessions[0].rows[0];
  assert.equal(r.sets.done, 4); assert.equal(r.sets.met, 1); assert.equal(r.st, 'under');
  // пирамида тренера: вес каждого подхода тоже сравнивается
  const P2 = {weeks: 1, days: [{name: 'A', items: [{ex: 'Присед', plan: [{s: 2, r: 8, raw: '40×8 · 50×8', sets: [{w: 40, r: 8}, {w: 50, r: 8}]}]}]}], done: [{w: 1, d: 0, wid: 'b'}]};
  const W2 = [{id: 'b', date: '2026-12-02', items: [{ex: 'Присед', s: 2, r: 8, w: 40}]}];
  const pyramid=planFact(P2, W2).sessions[0].rows[0];
  assert.equal(pyramid.sets.done, 2); assert.equal(pyramid.sets.met, 1);
});

test('пропущенная тренировка не считается выполненной', () => {
  const p = {weeks: 2, days: [{items: []}, {items: []}], done: [{w: 1, d: 0, wid: 'a'}, {w: 1, d: 1, skip: true}]};
  assert.deepEqual(progressOf(p), {done: 1, skipped: 1, passed: 2, all: 4, pct: 0.25});
});

test('длительность старых силовых тренировок (dur в минутах) учитывается', () => {
  assert.equal(fromWorkout({id: 'x', date: '2026-12-01', dur: 90, items: []}).dur, 5400);
  assert.equal(fromWorkout({id: 'x', date: '2026-12-01', items: []}).dur, null);
  const s = fromWorkout({id: 'y', date: '2026-12-01', items: [{ex: 'Болгарские выпады', s: 4, r: 12, w: 5, wt: 'arm', nd: 2}]});
  assert.equal(totals(s).ton, 960);
});

test('1ПМ одинаковый везде: подходы длиннее 10 повторов не дают расчётный максимум', () => {
  const rp = sessProgress([{date: '2026-11-01', s: 3, r: 15, w: 20}, {date: '2026-11-08', s: 3, r: 15, w: 25}]);
  assert.equal(rp.e1a, null); assert.equal(Math.round(rp.pct * 100), 25);
  assert.equal(sessProgress([{date: '2026-11-01', s: 3, r: 15, w: 20}, {date: '2026-11-08', s: 3, r: 12, w: 22}]).pct, null);
});
