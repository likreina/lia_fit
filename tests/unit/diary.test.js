import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDiary, dateAt, fixYear} from '../../assets/js/diary.js';
import {rowsFromText} from '../../assets/js/program.js';
import {applyOps} from '../../assets/js/core.js';

test('даты в разных форматах', () => {
  assert.equal(dateAt('12.09.2026 HM').date, '2026-09-12');
  assert.equal(dateAt('12.09 HM').noYear, true);
  assert.equal(dateAt('15 сентября, BF').date, '????-09-15');
  assert.equal(dateAt('2026-11-27').date, '2026-11-27');
  assert.equal(dateAt('Присед 3х10'), null);
});

test('дневник из текста: даты, залы, подходы, вес на ногу, непонятные строки', () => {
  const r = parseDiary(rowsFromText('12.09 HM\nПрисед в Смите 3х15\nБолгарские выпады 3*12 7,5 кг на ногу; Верхний блок 3 по 12 25\n\n15 сентября, BF\nРумынская с гантелями 4x6 25кг\nчто-то непонятное'));
  assert.equal(r.workouts.length, 2);
  assert.equal(r.noYear, true);
  const [a, b] = fixYear(r.workouts, 2026).sort((x, y) => (x.date < y.date ? -1 : 1));
  assert.equal(a.date, '2026-09-12'); assert.equal(a.gym, 'HM'); assert.equal(a.items.length, 3);
  assert.deepEqual(a.items[1], {name: 'Болгарские выпады', s: 3, r: 12, w: 7.5, wt: 'leg', l: '', n: ''});
  assert.equal(b.items[0].name, 'Румынская с гантелями');
  assert.deepEqual(r.bad, ['что-то непонятное']);
});

test('выгрузка дневника в Excel читается обратно', () => {
  const rows = [['Дата', 'День', 'Зал', 'Упражнение', 'Подходы', 'Повторы', 'Вес, кг', 'Вес считается', 'Тоннаж, кг'],
    ['2026-09-16T00:00:00.000Z', 'ср', 'HM', 'Ягодичный мост', '3', '8', '30', 'общий', '720'],
    ['2026-09-16T00:00:00.000Z', 'ср', 'HM', 'Болгарские выпады', '3', '10', '5', 'на ногу', '300'],
    [], ['Дата', 'Зал', 'Упражнения'], ['2026-09-16', 'HM', 'что-то']];
  const r = parseDiary(rows);
  assert.equal(r.workouts.length, 1);
  assert.equal(r.workouts[0].items[1].wt, 'leg');
});

test('пачка тренировок с заменой', () => {
  const S = applyOps({workouts: [{id: 'x', date: '2026-01-01'}, {id: 'y', date: '2026-01-02'}], body: []}, [{t: 'ups', list: [{id: 'z', date: '2026-01-02'}], del: ['y']}]);
  assert.deepEqual(S.workouts.map(w => w.id), ['x', 'z']);
});
