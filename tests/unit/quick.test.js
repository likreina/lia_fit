import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wordsToNumbers, parseSet, parseQuick, matchName, matchTranslated} from '../../assets/js/quick.js';
import {CATALOG} from '../../assets/js/catalog.js';

const mine = ['Присед в Смите глубокий', 'Румынская с гантелями', 'Румынская на 1 ноге', 'Болгарские выпады', 'Ягодичный мост',
  'Верхний блок, обратный хват', 'Разведения на ягодицы, тренажёр', 'Боковые отведения'];
const names = [...mine, ...CATALOG.map(c => c.n)];

test('числа словами', () => {
  assert.equal(wordsToNumbers('три по двенадцать'), '3 по 12');
  assert.equal(wordsToNumbers('двадцать пять'), '25');
  assert.equal(wordsToNumbers('семнадцать с половиной'), '17.5');
  assert.equal(wordsToNumbers('с семнадцатью'), 'с 17');
  assert.equal(wordsToNumbers('17,5 с половиной').length > 0, true);
});

test('подходы × повторы и вес в разных записях', () => {
  assert.deepEqual(parseSet('присед 3х10 40 кг'), {name: 'присед', s: 3, r: 10, w: 40, wt: 'total'});
  assert.deepEqual(parseSet('румынская три по двенадцать семнадцать с половиной'), {name: 'румынская', s: 3, r: 12, w: 17.5, wt: 'total'});
  assert.deepEqual(parseSet('болгарские 3 подхода по 10, 5 кг на ногу'), {name: 'болгарские', s: 3, r: 10, w: 5, wt: 'leg'});
  assert.deepEqual(parseSet('жим гантелей 4x8 12,5 в каждой руке'), {name: 'жим гантелей', s: 4, r: 8, w: 12.5, wt: 'arm'});
  assert.deepEqual(parseSet('подтягивания 3 по 6'), {name: 'подтягивания', s: 3, r: 6, w: null, wt: 'total'});
  assert.deepEqual(parseSet('мост 3 подхода 12 повторов с весом 60'), {name: 'мост', s: 3, r: 12, w: 60, wt: 'total'});
});

test('название сопоставляется со своими упражнениями, потом со справочником', () => {
  assert.equal(matchName('присед глубокий', names), 'Присед в Смите глубокий');
  assert.equal(matchName('румынская на одной', names), 'Румынская на 1 ноге');
  assert.equal(matchName('мост', names), 'Ягодичный мост');
  assert.equal(matchName('верхний блок обратным', names), 'Верхний блок, обратный хват');
  assert.equal(matchName('фронтальный присед', names), 'Фронтальный присед');
  assert.equal(matchName('абракадабра', names), null);
});

test('несколько упражнений за раз', () => {
  const r = parseQuick('присед глубокий 3х10 40; мост 3 по 12 60 кг, потом разведения 3 по 15 40', names);
  assert.equal(r.length, 3);
  assert.deepEqual(r.map(x => [x.ex, x.s, x.r, x.w]), [
    ['Присед в Смите глубокий', 3, 10, 40], ['Ягодичный мост', 3, 12, 60], ['Разведения на ягодицы, тренажёр', 3, 15, 40]]);
  assert.ok(r.every(x => x.ok));
});

test('непонятое помечается, а не выдумывается', () => {
  const [x] = parseQuick('что-то непонятное', names);
  assert.equal(x.ok, false);
});

test('переведённое название связывается с упражнением дневника на en и de', () => {
  const names = ['Присед', 'Присед со штангой', 'Хип-траст', 'Жим гантелей лёжа', 'Мой секретный круг'];
  const ex = text => parseQuick(text, names).map(x => x.ex);
  assert.deepEqual(ex('squat 3x10 40; hip thrust 3x12 60 kg'), ['Присед со штангой', 'Хип-траст']);
  assert.deepEqual(ex('Kniebeuge 3x10 40; Hip Thrust 3x12 60 kg'), ['Присед со штангой', 'Хип-траст']);
  assert.deepEqual(ex('Bankdrücken mit Kurzhanteln 3x10 20; dumbbell bench press 3x10 20'), ['Жим гантелей лёжа', 'Жим гантелей лёжа']);
});

test('незнакомое и неоднозначное название остаётся как набрано', () => {
  assert.equal(parseQuick('zercher carry 3x10 40', ['Присед'])[0].ex, null);
  assert.equal(matchTranslated('crunch', ['Скручивания', 'Молитва']), null);
  assert.equal(matchTranslated('squat', ['Присед', 'squat']), 'squat');
});
