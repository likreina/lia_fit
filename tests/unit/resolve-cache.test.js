// S1 (этап 2, 06-architecture): кэш разбора упражнения. Результат тот же, что без кэша, зависит только от полей,
// влияющих на разбор, и не общий между вызовами (изменение копии не портит кэш).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve, compKey} from '../../assets/js/exercises.js';

const DATA = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));
const items = DATA.workouts.flatMap(w => (w.items || []).map(it => ({...it, gym: w.gym})));

test('S1 · повторный разбор совпадает с первым, поля вне разбора (подходы, повторы, дата) не влияют', () => {
  for (const it of items) {
    const a = resolve(it), b = resolve({...it, s: (it.s || 1) + 7, r: (it.r || 1) + 3, date: '2001-01-01', id: 'x'});
    assert.deepEqual(b, a, it.ex);
  }
});

test('S1 · наружу отдаётся копия: правка результата не меняет следующий разбор', () => {
  const it = {ex: 'Болгарские выпады', w: 6, wt: 'arm'};
  const a = resolve(it);
  a.p.nd = 2; a.amb.push('x'); a.fid = 'zzz';
  const b = resolve(it);
  assert.equal(b.fid, 'bulgarian');
  assert.equal(b.p.nd, undefined);
  assert.deepEqual(b.amb, ['nd']);
});

test('S1 · поля, от которых зависит разбор, дают разные результаты', () => {
  const base = {ex: 'Болгарские выпады', w: 6, wt: 'arm'};
  assert.deepEqual(resolve(base).amb, ['nd']);
  assert.equal(resolve({...base, nd: 2}).p.nd, 2);
  assert.deepEqual(resolve({...base, nd: 2}).amb, []);
  assert.deepEqual(resolve({...base, wt: 'total'}).amb, []);
  assert.deepEqual(resolve({...base, w: 0}).amb, []);
  assert.equal(resolve({...base, v: 'со степом'}).p.st, 1);
  assert.equal(resolve({...base, n: 'с поддержкой одной рукой'}).p.sp, 1);
  assert.equal(resolve({ex: 'Подтягивания', l: 'зелёная резинка'}).p.band, 'green');
  assert.equal(resolve({ex: 'Подтягивания', band: 'red'}).p.band, 'red');
  assert.equal(resolve({ex: 'Присед', rom: 'deep'}).p.rom, 'deep');
  assert.equal(resolve({ex: 'Тяга верхнего блока', grip: 'reverse'}).p.grip, 'reverse');
  assert.equal(resolve({ex: 'Тяга верхнего блока', fid: 'row'}).fid, 'row');
  assert.notEqual(compKey({ex: 'Жим лёжа', mc: 'm1', w: 40}, 'A'), compKey({ex: 'Жим лёжа', w: 40}, 'A'));
});
