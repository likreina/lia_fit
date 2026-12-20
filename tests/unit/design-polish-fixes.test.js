import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compKey, resolve, variantsOf} from '../../assets/js/exercises.js';
import {carriedVariant, vpick} from '../../assets/js/live-core.js';

const ex = 'Болгарские со степом и поддержкой одной рукой';
const past = {ex, wt: 'total', w: 15, s: 3, r: 12};

test('новая запись берёт снаряд прошлой: прошлый результат болгарских сопоставим до ввода веса', () => {
  const entry = {ex, wt: 'total', v: '', ...vpick(past), sets: [{w: ''}]};
  assert.notEqual(compKey(entry, 'G'), compKey(past, 'G'));
  const vid = carriedVariant(entry, past);
  assert.equal(vid, 'db');
  const fixed = {...entry, vid};
  assert.equal(compKey(fixed, 'G'), compKey(past, 'G'));
  assert.equal(compKey({...fixed, sets: [{w: 17}]}, 'G'), compKey(past, 'G'));
});

test('снаряд не переносится, если прошлый раз был без веса или снаряд указан', () => {
  assert.equal(carriedVariant({ex, wt: 'total'}, {ex, wt: 'total', s: 3, r: 12}), null);
  assert.equal(carriedVariant({ex, wt: 'total', vid: 'sm'}, past), null);
  assert.equal(carriedVariant({ex: 'Планка'}, {ex: 'Скручивания', w: 5}), null);
});

test('обратные скручивания: прямая и наклонная скамья — варианты одного упражнения', () => {
  const vs = variantsOf('reverse_crunch').map(v => v.vid);
  assert.deepEqual(vs.sort(), ['bench', 'incline']);
  assert.equal(resolve({ex: 'Обратные скручивания на наклонной скамье'}).vid, 'incline');
  assert.equal(resolve({ex: 'Обратные скручивания'}).fid, 'reverse_crunch');
});

test('TR-03: смена варианта после последнего подхода — новая строка для следующего подхода, сделанное не меняется', async () => {
  const {liveItems, setCond} = await import('../../assets/js/live-core.js');
  const list = [{ex: 'Обратные скручивания на прямой скамье', wt: 'total', sets: [{r: 15, w: '', done: true}, {r: 15, w: '', done: true}]}];
  const before = liveItems(list);
  const at = setCond(list, 0, 'vid', 'incline');
  assert.equal(at, 1);
  assert.deepEqual(liveItems(list), before, 'пустая строка не попадает в запись и не меняет нагрузку');
  assert.equal(list[0].vid, undefined);
  assert.equal(list[1].vid, 'incline');
  assert.deepEqual(list[1].sets.map(s => s.done), [false]);
});

test('вес 0 кг в журнале не показывается: упражнение без веса', async () => {
  const {wTxt} = await import('../../assets/js/core.js');
  assert.equal(wTxt({ex:'Подъем ног к турнику', w:0, wt:'total'}), '');
  assert.equal(wTxt({ex:'Зашагивания', w:0, wt:'leg'}), '');
  assert.equal(wTxt({ex:'Зашагивания', w:null, wt:'leg'}), '');
  assert.match(wTxt({ex:'Зашагивания', w:5, wt:'leg'}), /^5 кг/);
});
