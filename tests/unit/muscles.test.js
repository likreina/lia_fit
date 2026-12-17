import {test, describe} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CATALOG, EQ} from '../../assets/js/catalog.js';
import {catalogOf, MUSCLES, MNAME, profileOf, defaultProfile, bodyWeightAt, itemTonnage, muscleTonnage, weekStart, weeklyMuscle, validMap, fmtTon} from '../../assets/js/muscles.js';
import {migrate, tonOf} from '../../assets/js/core.js';

const data = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));
const W = migrate(data.workouts)[0];
const it = o => ({ex: 'Ягодичный мост', s: 3, r: 10, w: 40, wt: 'total', n: '', ...o});

describe('разметка мышц', () => {
  test('у каждого упражнения из дневника есть профиль, доли в сумме 100 %', () => {
    const names = [...new Set(W.flatMap(w => w.items.map(i => i.ex)))];
    for (const ex of names) {
      const p = defaultProfile(ex);
      assert.ok(p, `нет разметки: ${ex}`);
      assert.ok(validMap(p.m), `${ex}: ${JSON.stringify(p.m)}`);
    }
  });
  test('справочник: доли в сумме 100 %, известные мышцы и оборудование, без повторов', () => {
    assert.ok(CATALOG.length >= 140, String(CATALOG.length));
    const seen = new Set();
    for (const e of CATALOG) {
      assert.ok(validMap(e.m), `${e.n}: ${JSON.stringify(e.m)}`);
      assert.ok(e.eq in EQ, `${e.n}: ${e.eq}`);
      for (const n of [e.n, ...(e.a || [])]) {
        const k = n.toLowerCase().replace(/ё/g, 'е');
        assert.ok(!seen.has(k), `повтор названия: ${n}`);
        seen.add(k);
      }
    }
    for (const [k] of MUSCLES) assert.ok(CATALOG.some(e => e.m[k]), `нет упражнений на ${k}`);
  });
  test('поиск по справочнику не зависит от регистра, ё/е и других названий', () => {
    assert.equal(catalogOf('ЖИМ ЛЁЖА').n, 'Жим штанги лёжа');
    assert.equal(catalogOf('жим лежа').n, 'Жим штанги лёжа');
    assert.equal(catalogOf('Хип-траст').n, 'Ягодичный мост');
  });
  test('гравитрон: помощь не нагрузка, вес тела не добавляется (A1-D06, как тоннаж журнала)', () => {
    const p = defaultProfile('Подтягивания в гравитроне');
    assert.equal(itemTonnage(it({ex: 'Подтягивания в гравитроне', s: 3, r: 8, w: 20}), p, 60), 0);
  });
  test('новые упражнения угадываются по названию', () => {
    assert.ok(defaultProfile('Присед со штангой').m.quads > 0);
    assert.ok(defaultProfile('Выпады назад с гантелями').uni);
    assert.ok(defaultProfile('Жим штанги лёжа').m.chest > 0);
    assert.ok(defaultProfile('Сгибания рук со штангой').m.biceps === 100);
    assert.equal(defaultProfile('Что-то непонятное'), null);
  });
  test('своя разметка важнее стандартной', () => {
    const o = {'Ягодичный мост': {m: {glutes: 100}}};
    assert.deepEqual(profileOf('Ягодичный мост', o).m, {glutes: 100});
    assert.equal(profileOf('Ягодичный мост', o).custom, true);
    assert.equal(profileOf('Ягодичный мост').custom, false);
  });
  test('validMap', () => {
    assert.ok(validMap({glutes: 60, hams: 40}));
    assert.ok(!validMap({glutes: 60, hams: 30}));
    assert.ok(!validMap({nope: 100}));
    assert.ok(!validMap({}));
  });
});

describe('тоннаж', () => {
  test('подходы × повторы × вес', () => {
    assert.equal(itemTonnage(it(), defaultProfile('Ягодичный мост'), 60), 1200);
  });
  test('вес на ногу/руку и упражнения на одну сторону — ×2', () => {
    assert.equal(itemTonnage(it({ex: 'Болгарские выпады', w: 5, wt: 'leg'}), defaultProfile('Болгарские выпады'), 60), 300);
    assert.equal(itemTonnage(it({ex: 'Румынская на 1 ноге', w: 10}), defaultProfile('Румынская на 1 ноге'), 60), 600);
    assert.equal(itemTonnage(it({ex: 'Жим гантелей 45°', w: 8, wt: 'arm', nd: 2}), defaultProfile('Жим гантелей 45°'), 60), 480);
  });
  test('без веса — 0: вес тела не добавляется (A1-D06, как тоннаж журнала)', () => {
    assert.equal(itemTonnage(it({ex: 'Подтягивания', w: null, s: 3, r: 5}), defaultProfile('Подтягивания'), 60), 0);
    assert.equal(itemTonnage(it({ex: 'Сгибания голени лежа', w: null}), defaultProfile('Сгибания голени лежа'), 60), 0);
  });
  test('пирамида и разминка — как тоннаж журнала (A1-D06)', () => {
    const p = defaultProfile('Присед со штангой'), x = {ex: 'Присед со штангой', wt: 'total', sets: [{w: 60, r: 10}, {w: 80, r: 5}]};
    assert.equal(itemTonnage(x, p, 60), tonOf(x));
    assert.equal(itemTonnage(x, p, 60), 60 * 10 + 80 * 5);
  });
  test('вес тела на дату', () => {
    const B = [{date: '2026-01-10', w: 60}, {date: '2026-02-10', w: 58}, {date: '2026-03-01', w: null}];
    assert.equal(bodyWeightAt(B, '2026-01-01'), 60);
    assert.equal(bodyWeightAt(B, '2026-02-20'), 58);
    assert.equal(bodyWeightAt([], '2026-02-20'), null);
  });
  test('сумма по мышцам равна общему тоннажу, период фильтрует', () => {
    const r = muscleTonnage(W, data.body);
    const sum = Object.values(r.per).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - r.total) < 1e-6);
    assert.ok(r.total > 0);
    assert.deepEqual(r.unknown, []);
    const part = muscleTonnage(W, data.body, {}, '2026-11-01', '2026-11-30');
    assert.ok(part.total > 0 && part.total < r.total);
  });
  test('по неделям', () => {
    assert.equal(weekStart('2026-11-30'), '2026-11-30'); // понедельник
    assert.equal(weekStart('2026-12-06'), '2026-11-30'); // воскресенье
    const w = weeklyMuscle(W, data.body, {}, 'glutes', '2026-11-30', 12);
    assert.equal(w.length, 12);
    assert.equal(w.at(-1).d, '2026-11-30');
    assert.ok(w.some(x => x.v > 0));
  });
  test('fmtTon', () => {
    assert.equal(fmtTon(850), '850 кг');
    assert.equal(fmtTon(12480), '12,5 т');
    assert.equal(fmtTon(0), '0');
  });
  test('у каждой мышцы есть название', () => {
    for (const [k] of MUSCLES) assert.ok(MNAME[k]);
  });
});

import {MAPPED, bodyMap} from '../../assets/js/bodymap.js';
test('на схеме тела есть все мышцы, выбранные и «горячие» помечены', () => {
  for (const [k] of MUSCLES) assert.ok(MAPPED.has(k), `нет на схеме: ${k}`);
  const svg = bodyMap({glutes: 1, quads: .5}, new Set(['hams']));
  assert.match(svg, /class="bm hot" data-bm="glutes" style="--v:1\.000"/);
  assert.match(svg, /class="bm on" data-bm="hams"/);
  assert.equal((svg.match(/data-bm="calves"/g) || []).length, 4, 'икры: спереди и сзади, слева и справа');
});
