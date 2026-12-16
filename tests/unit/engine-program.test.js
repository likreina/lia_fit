// Интеграция ядра в «План и факт» (П-3): оси зачёта ядра в planFact приложения. Синтетические данные.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planFact} from '../../assets/js/program.js';

const prog = (row, s, r) => ({weeks: 1, days: [{name: 'Д1', items: [{id: 'a', plan: [{s, r, raw: `${s}×${r}`}], ...row}]}], done: [{w: 1, d: 0, wid: 'w1', date: '2026-12-15'}]});
const day = items => [{id: 'w1', date: '2026-12-15', gym: 'G1', items}];
const one = (P, W) => planFact(P, W).sessions[0];

test('П-3 · 3×5 при плане 3×6: подходы сделаны, но «меньше плана» с причиной про повторения', () => {
  const s = one(prog({ex: 'Жим гантелей лёжа'}, 3, 6), day([{ex: 'Жим гантелей лёжа', pi: 'a', s: 3, r: 5, w: 14, wt: 'arm', nd: 2}]));
  const r = s.rows[0];
  assert.equal(r.sets.total, 3);
  assert.equal(r.st, 'under');
  assert.match(r.why.join(' '), /повторения ниже плана в 3 из 3/);
  assert.equal(s.status, 'part');
  assert.match(s.reasons[0].why.join(' '), /повторения/);
});

test('П-3 · замена другим семейством видна и не равна «по плану»', () => {
  const r = one(prog({ex: 'Фрогги (лягушачий мост)'}, 3, 20), day([{ex: 'Разведения на ягодицы, тренажёр', was: 'Фрогги (лягушачий мост)', s: 3, r: 20, w: 40}])).rows[0];
  assert.ok(r.fact.sub);
  assert.notEqual(r.st, 'ok');
});

test('П-3 · эквивалентный тренажёр не даёт ложного «другого оборудования»', () => {
  const r = one(prog({ex: 'Нижний блок'}, 3, 12), day([{ex: 'Рычажная горизонтальная тяга', pi: 'a', s: 3, r: 12, w: 40}])).rows[0];
  assert.ok(!r.offVar);
  assert.equal(r.st, 'ok');
  assert.equal(r.sets.done, 3);
});

test('Граничный случай 1 · тренер: 20 кг всего, запись 10 кг на гантель × 2 — вес по плану', () => {
  const r = one(prog({ex: 'Болгарские выпады', w: 20, wt: 'total'}, 3, 10), day([{ex: 'Болгарские выпады', pi: 'a', s: 3, r: 10, w: 10, wt: 'arm', nd: 2}])).rows[0];
  assert.equal(r.st, 'ok', JSON.stringify(r.why));
  // 8 кг на гантель — меньше назначенных 20 кг всего
  const low = one(prog({ex: 'Болгарские выпады', w: 20, wt: 'total'}, 3, 10), day([{ex: 'Болгарские выпады', pi: 'a', s: 3, r: 10, w: 8, wt: 'arm', nd: 2}])).rows[0];
  assert.equal(low.st, 'under');
  assert.match(low.why.join(' '), /вес по плану в 0 из 3/);
});

test('Граничный случай 2 · гравитрон без записанной помощи не подтверждает назначенную помощь', () => {
  const r = one(prog({ex: 'Подтягивания в гравитроне', w: 30}, 3, 8), day([{ex: 'Подтягивания в гравитроне', pi: 'a', s: 3, r: 8}])).rows[0];
  assert.notEqual(r.st, 'ok');
  const ok = one(prog({ex: 'Подтягивания в гравитроне', w: 30}, 3, 8), day([{ex: 'Подтягивания в гравитроне', pi: 'a', s: 3, r: 8, w: 25}])).rows[0];
  assert.equal(ok.st, 'ok', 'меньшая помощь, чем в плане, — выполнено');
});

test('Граничный случай 1 · в поле тренировки — 10 кг на гантель, без числа гантелей — уточнение', async () => {
  const {planWorkout, coachWeight} = await import('../../assets/js/program.js');
  const P = {weeks: 1, days: [{name: 'Д1', items: [{id: 'a', ex: 'Болгарские выпады', w: 20, wt: 'total', plan: [{s: 3, r: 10, raw: '3×10'}]}]}], done: []};
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Болгарские выпады', w: 20, nd: 2}).w, 10);
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Болгарские выпады', w: 20, nd: 1}).w, 20);
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Болгарские выпады', w: 20}).w, null);
  assert.equal(coachWeight({w: 20}, {ex: 'Болгарские выпады', w: 20, nd: 2}).w, 20, 'способ тренера не указан — как раньше');
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Жим лёжа', w: 20}).w, 20, 'поле в способе «всего» — без перевода');
  const unk = planWorkout(P, {w: 1, d: 0}, [], 'G1')[0];
  assert.equal(unk.w, null);
  assert.match(unk.n, /укажи число гантелей/);
});
