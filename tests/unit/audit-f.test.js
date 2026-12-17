// Итоговая приёмка 12b95f6, F-01…F-04: неизвестное число гантелей, гравитрон, длинные подходы, сброс условий.
// Каждый тест падает на прежнем коде.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {repProgress, tonOf, e1Rec, csv, groups} from '../../assets/js/core.js';
import {resolve, compKey} from '../../assets/js/exercises.js';
import {setCond} from '../../assets/js/live-core.js';
import {programResults, resTxt} from '../../assets/js/program.js';
import {digest} from '../../assets/js/summary.js';

const prog = (items, n) => ({weeks: n, days: [{name: 'A', items}], done: Array.from({length: n}, (_, k) => ({w: k + 1, d: 0, wid: 'w' + k}))});
const wk = (k, items, gym = 'HM') => ({id: 'w' + k, date: `2026-11-0${k + 1}`, gym, items});

test('F-01: болгарские 5 → 8 кг, число гантелей неизвестно — без процента силы и ≈1ПМ', () => {
  const B = {ex: 'Болгарские выпады', wt: 'arm', s: 3, r: 8};
  const W = [wk(0, [{...B, w: 5}]), wk(1, [{...B, w: 8}])];
  const r = programResults(prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 8, raw: '3×8'}]}], 2), W);
  assert.equal(r.avgPct, null, 'в отчёте программы нет «+60 %»');
  assert.equal(r.items[0].n, 2, 'записи видны как факт');
  const d = digest(W, [], {}, [], '2026-11-01', '2026-11-07');
  assert.equal(d.avgPct, null, 'в итогах периода нет «силы»');
  assert.deepEqual(d.all, []);
  assert.equal(e1Rec({...B, w: 8}), null);
  assert.ok(!csv(W).split('\n')[1].includes('10.1'), 'в CSV нет ≈1ПМ по неизвестному весу');
});

test('F-01: неизвестное число гантелей, тот же вес 12 × 10 → 12 × 12 — «+2 повт.» как факт, без процента', () => {
  const B = {ex: 'Болгарские выпады', wt: 'arm', s: 3};
  const r = programResults(prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 10, raw: '3×10'}]}], 2), [wk(0, [{...B, w: 12, r: 10}]), wk(1, [{...B, w: 12, r: 12}])]);
  const v = r.items[0].vars[0];
  assert.equal(v.kind, 'reps');
  assert.equal(v.pct, null);
  assert.equal(r.avgPct, null);
});

test('F-01: итоги периода — внешний вес и ключ с залом', () => {
  const B = {ex: 'Болгарские выпады', wt: 'arm', nd: 2, s: 3, r: 8};
  // тренажёр без модели в разных залах — разные ряды, сравнивать не с чем
  const S = {ex: 'Присед в Смите', s: 3, r: 8};
  let d = digest([wk(0, [{...S, w: 40}], 'HM'), wk(1, [{...S, w: 60}], 'GY')], [], {}, [], '2026-11-01', '2026-11-07');
  assert.deepEqual(d.all, []);
  // один зал, две гантели: 2×5 → 2×6 = +20 %
  d = digest([wk(0, [{...B, w: 5}]), wk(1, [{...B, w: 6}])], [], {}, [], '2026-11-01', '2026-11-07');
  assert.equal(d.all.length, 1);
  assert.ok(Math.abs(d.all[0].pct - 0.2) < 1e-9);
  assert.equal(d.all[0].last.w, 12, 'вес — внешний, обе гантели');
});

test('F-02: гравитрон 30 кг, 8 → 10 повторов — +2 повтора, без ≈1ПМ и тоннажа', () => {
  const G = {ex: 'Подтягивания в гравитроне', s: 3};
  const W = [wk(0, [{...G, w: 30, r: 8}]), wk(1, [{...G, w: 30, r: 10}])];
  assert.equal(tonOf(W[1].items[0]), 0);
  assert.equal(e1Rec(W[1].items[0]), null);
  const r = programResults(prog([{ex: 'Подтягивания в гравитроне', plan: [{s: 3, r: 10, raw: '3×10'}]}], 2), W);
  const it = r.items[0];
  assert.equal(r.tonnage, 0);
  assert.equal(it.ton, null);
  assert.equal(it.e1a ?? null, null);
  assert.equal(it.last.w, 0);
  assert.equal(resTxt(it.last), '10 повт. · помощь 30 кг');
  assert.equal(r.avgPct, null, 'противовес не входит в «силу»');
  const d = digest(W, [], {}, [], '2026-11-01', '2026-11-07');
  assert.equal(d.avgPct, null);
  assert.equal(d.all[0].weighted, false);
  assert.ok(Math.abs(d.all[0].pct - 0.25) < 1e-9, 'сравниваются повторы');
  const [g] = groups(W);
  assert.ok(g.rows.every(x => x.asW), 'в журнале ≈1ПМ не показывается');
});

test('F-02: помощь 30 → 20 кг — освоен более сложный вариант', () => {
  const G = {ex: 'Подтягивания в гравитроне', s: 3, r: 8};
  // П-5 (решение владелицы 16.12): одна история при любой помощи; помощь — нагрузка, а не условие
  assert.equal(compKey({...G, w: 30}), compKey({...G, w: 20}));
  const r = programResults(prog([{ex: 'Подтягивания в гравитроне', plan: [{s: 3, r: 8, raw: '3×8'}]}], 2), [wk(0, [{...G, w: 30}]), wk(1, [{...G, w: 20}])]);
  assert.equal(r.items[0].steps[0].kind, 'tech');
  assert.equal(r.items[0].pct, null);
});

test('F-03: 20 × 15 → 30 × 11 — сравнение при равных повторах или без процента', () => {
  const rows = [{ex: 'Жим ногами', w: 20, r: 15, s: 3, date: '2026-11-01'}, {ex: 'Жим ногами', w: 30, r: 11, s: 3, date: '2026-11-08'}];
  assert.equal(repProgress(rows, 1).pct, null, 'не «+50 %»');
  const eq = [...rows, {ex: 'Жим ногами', w: 25, r: 15, s: 1, date: '2026-11-08'}];
  assert.ok(Math.abs(repProgress(eq, 1).pct - 0.25) < 1e-9, 'по 15 повторам: 20 → 25 кг');
});

test('F-04: «Обычная» амплитуда важнее названия «глубокий», и после сохранения тоже', () => {
  const list = [{ex: 'Присед в Смите глубокий', sets: [{w: 40, r: 8, done: false}]}];
  assert.equal(resolve(list[0]).p.rom, 'deep');
  setCond(list, 0, 'rom', 'norm');
  const saved = JSON.parse(JSON.stringify(list[0]));
  assert.equal(resolve(saved).p.rom, undefined);
  assert.notEqual(compKey(saved), compKey({ex: 'Присед в Смите глубокий'}));
  assert.equal(compKey(saved), compKey({ex: 'Присед в Смите'}));
});

test('F-04: «Обычный» хват важнее названия «обратным хватом»', () => {
  const list = [{ex: 'Подтягивания обратным хватом', sets: [{r: 6, done: false}]}];
  assert.equal(resolve(list[0]).p.grip, 'reverse');
  setCond(list, 0, 'grip', 'norm');
  assert.equal(resolve(JSON.parse(JSON.stringify(list[0]))).p.grip, undefined);
});
