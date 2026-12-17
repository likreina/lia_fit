// A1 · границы расчёта тоннажа (проверка Codex 17.12, docs/management/A1_INTEGRATION.md, приложение).
// Ожидания — фиксированные ручные суммы, не вызовы эталона: эталон проверяется ими же отдельно.
// Части, которые требуют патча ядра (A1-D04: разминка и наследование веса подхода, счёт рабочих подходов,
// признак неполного тоннажа), помечены todo, пока ядро без патча; с патчем 0006 они проходят.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../assets/js/core.js';
import {muscleTonnage} from '../../assets/js/muscles.js';
import {tonOracle, workoutTonOracle, workoutTonUnsureOracle} from '../fixtures/a1/oracle.js';

const bench = it => ({ex: 'Жим штанги лёжа', wt: 'total', ...it});
const one = it => ({id: 'probe', date: '2026-01-01', gym: 'Зал A', items: [it]});

// вход, тоннаж вручную, рабочих подходов вручную
const CASES = [
  ['вес подхода не указан — берётся из строки: 40 × 8', bench({w: 40, sets: [{r: 8}]}), 320, 1],
  ['повторы подхода не указаны — берутся из строки: 40 × 8', bench({r: 8, sets: [{w: 40}]}), 320, 1],
  ['явный ноль в подходе — не пропуск: 0 кг', bench({w: 40, sets: [{w: 0, r: 8}]}), 0, 1],
  ['разминка строкой (wu) — 0 кг', bench({wu: true, sets: [{w: 40, r: 8}]}), 0, 0],
  ['разминка в подходе (wu) — 0 кг', bench({sets: [{wu: true, w: 40, r: 8}]}), 0, 0],
  ['разминка k: w 20 × 10 и рабочий 40 × 8 — 320 кг, один рабочий подход', bench({sets: [{k: 'w', w: 20, r: 10}, {w: 40, r: 8}]}), 320, 1],
  ['без sets: 3 × 10 × 50 — 1500 кг', bench({s: 3, r: 10, w: 50}), 1500, 3],
  ['число подходов не указано, вес и повторы есть — один подход: 40 × 8', bench({w: 40, r: 8}), 320, 1],
  ['s: 0 при весе и повторах — один подход, как в движке: 40 × 8', bench({s: 0, w: 40, r: 8}), 320, 1],
];

const inherits = C.tonOf(bench({w: 40, sets: [{r: 8}]})) === 320;
const warmOut = C.tonOf(bench({sets: [{wu: true, w: 40, r: 8}]})) === 0 && C.tonOf(bench({wu: true, sets: [{w: 40, r: 8}]})) === 0;
const coreReady = inherits && warmOut && typeof C.workSets === 'function' && typeof C.workoutTonUnsure === 'function';
const TODO = coreReady ? false : 'нужен патч ядра A1-D04 (0006): разминка, наследование веса подхода, workSets, workoutTonUnsure';

test('A1 · границы: эталон даёт ручные суммы', () => {
  for (const [name, it, ton] of CASES) assert.equal(tonOracle(it), ton, name);
});

test('A1 · границы: ядро даёт те же ручные суммы', {todo: TODO}, () => {
  for (const [name, it, ton] of CASES) assert.equal(C.tonOf(it), ton, name);
});

test('A1 · границы: рабочие подходы считаются одной функцией ядра', {todo: TODO}, () => {
  for (const [name, it, , n] of CASES) assert.equal(C.workSets(it).length, n, name);
});

test('A1 · границы: неизвестное число гантелей — не ноль, а неполный тоннаж', {todo: TODO}, () => {
  const db = {ex: 'Жим гантелей лёжа', wt: 'arm', sets: [{w: 10, r: 8}]};
  const w = {id: 'probe-db', date: '2026-01-01', gym: 'Зал A', items: [db, bench({s: 1, r: 8, w: 40})]};
  assert.equal(C.ndAmb(db), true);
  assert.equal(C.tonOf(db), null, 'запись без числа гантелей — тоннаж неизвестен');
  assert.equal(C.workoutTon(w), 320, 'сумма — только по известным записям');
  assert.equal(C.workoutTonUnsure(w), 1, 'и рядом признак: одна запись не вошла');
  assert.equal(workoutTonOracle(w), 320);
  assert.equal(workoutTonUnsureOracle(w), 1);
});

test('A1 · границы: своё упражнение без разметки — 0 по мышцам + 160 без разметки = 160 журнала', () => {
  const w = one({ex: 'QA-XYZ', s: 2, w: 10, r: 8, wt: 'total'});
  const m = muscleTonnage([w], []);
  assert.equal(m.total, 0);
  assert.equal(m.unalloc, 160);
  assert.equal(m.journal, 160);
  assert.equal(C.workoutTon(w), 160);
});

test('A1 · границы: архивная тренировка не входит в мышцы, даже если её передали', () => {
  const w = {...one({ex: 'QA-XYZ', s: 2, w: 10, r: 8, wt: 'total'}), arch: true};
  assert.equal(muscleTonnage([w], []).journal, 0);
});
