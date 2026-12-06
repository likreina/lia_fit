import {test} from 'node:test';
import assert from 'node:assert/strict';
import {insightOf} from '../../assets/js/summary.js';

const R = (date, w, r, extra = {}) => ({date, w, r, ...extra});

test('insightOf: пусто — null', () => {
  assert.equal(insightOf([], true), null);
});

test('insightOf: одна тренировка — нужно ещё', () => {
  assert.deepEqual(insightOf([R('2026-01-01', 40, 8)], true), {kind: 'need', need: 1, cmp: true});
  assert.deepEqual(insightOf([R('2026-01-01', 0, 10)], false), {kind: 'need', need: 1});
});

test('insightOf: рост веса при одинаковых повторах', () => {
  const I = insightOf([R('2026-01-01', 40, 8), R('2026-01-08', 42.5, 8), R('2026-01-15', 45, 8), R('2026-01-15', 50, 5)], true);
  assert.equal(I.kind, 'weight');
  assert.equal(I.reps, 8);
  assert.equal(I.from, 40);
  assert.equal(I.to, 45);
  assert.ok(Math.abs(I.pct - 0.125) < 1e-9);
});

test('insightOf: разные повторы — сравнения нет', () => {
  const I = insightOf([R('2026-01-01', 40, 8), R('2026-01-08', 45, 6)], true);
  assert.equal(I.kind, 'need');
});

test('insightOf: плато три тренировки подряд', () => {
  const I = insightOf([R('2026-01-01', 40, 8), R('2026-01-08', 40, 8), R('2026-01-15', 40, 8)], true);
  assert.equal(I.kind, 'flat');
  assert.equal(I.to, 40);
});

test('insightOf: другой вариант (тренажёр) не смешивается', () => {
  const I = insightOf([R('2026-01-01', 80, 8, {mc: 'A'}), R('2026-01-08', 40, 8, {mc: 'B'}), R('2026-01-15', 45, 8, {mc: 'B'})], true);
  assert.equal(I.from, 40);
  assert.equal(I.to, 45);
});

test('insightOf: без веса — повторы', () => {
  const I = insightOf([R('2026-01-01', 0, 8), R('2026-01-08', 0, 12)], false);
  assert.equal(I.kind, 'reps');
  assert.equal(I.from, 8);
  assert.equal(I.to, 12);
  assert.ok(Math.abs(I.pct - 0.5) < 1e-9);
});
