import {test} from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {csv, migrate, repProgress} from '../../assets/js/core.js';
import {buildWorkbook} from '../../assets/js/export.js';
import {liveItems, setCond} from '../../assets/js/live-core.js';
import {resolve} from '../../assets/js/exercises.js';
import {ensureIds} from '../../assets/js/program.js';
import {fromWorkout, fromAct} from '../../assets/js/session.js';
import {migrateWell} from '../../assets/js/wellness.js';

const roundTrip = x => JSON.parse(JSON.stringify(x));

test('F-01/F-02: CSV и сохранённый XLSX не выводят ≈1ПМ для неясного веса и помощи', async () => {
  const b = {ex: 'Болгарские выпады', wt: 'arm', w: 5, s: 2, r: 1};
  const W = [{date: '2026-11-01', id: 'a', gym: 'A', items: [
    b, {ex: 'Подтягивания в гравитроне', w: 30, s: 2, r: 8}, {...b, nd: 2},
  ]}];
  const before = structuredClone(W);
  const rows = csv(W).split('\n').slice(1);
  assert.deepEqual(rows.map(row => row.split(';')[8]), ['', '', '10']);
  const wb = buildWorkbook(ExcelJS, {W, today: W[0].date});
  const read = new ExcelJS.Workbook();
  await read.xlsx.load(await wb.xlsx.writeBuffer());
  const sheet = read.getWorksheet('Журнал');
  assert.deepEqual(['J2', 'J3', 'J4'].map(c => sheet.getCell(c).value), [null, null, 10]);
  assert.deepEqual(W, before);
});

test('F-03: наибольшее общее число повторов, независимо от порядка подходов', () => {
  const rows = [[1, 15, 20], [1, 12, 40], [2, 15, 25], [2, 12, 45], [2, 11, 50]]
    .map(([d, r, w]) => ({date: '2026-11-0' + d, ex: 'Жим ногами', r, w, s: 1}));
  for (const list of [rows, [...rows].reverse()]) {
    const p = repProgress(list);
    assert.equal(p.pct, 0.25);
    assert.equal(p.by, 'w');
    assert.equal(p.e1a, null);
  }
});

for (const [ex, key, old] of [['Присед в Смите глубокий', 'rom', 'deep'], ['Подтягивания обратным хватом', 'grip', 'reverse']]) {
  test('F-04: сброс после первого подхода, журнал и повторное чтение — ' + key, () => {
    const list = [{ex, pi: 'line', sets: [{r: 8, done: true}, {r: 8, done: false}]}];
    const at = setCond(list, 0, key, 'norm');
    list[at].sets[0].done = true;
    const items = roundTrip(liveItems(list));
    assert.deepEqual(items.map(i => i.pi), ['line', 'line']);
    assert.equal(resolve(items[0]).p[key], old);
    assert.equal(items[1][key], 'norm');
    assert.equal(resolve(items[1]).p[key], undefined);
  });
}

test('Старая копия: повторная миграция сохраняет исходные данные и идентификаторы', () => {
  const ex = 'Присед в Смите узкие ноги', date = '2026-10-01';
  const raw = [{id: 'w', date, dur: 12, items: [{ex, s: 1, r: 8, w: 30, note: 'test'}]}];
  const input = roundTrip(raw);
  const [first] = migrate(input);
  assert.deepEqual(input, raw);
  assert.deepEqual(first[0].items[0], {...raw[0].items[0], ex: 'Присед в Смите', orig: {ex}});
  assert.deepEqual(migrate(roundTrip(first)), [first, false]);
  assert.equal(fromWorkout(first[0]).dur, 720);
  assert.equal(fromAct({min: 9, type: 'run', km: 1}).dur, 540);
  const plan = ensureIds({days: [{items: [{ex, src: ex}, {ex, id: 'existing'}]}]});
  assert.ok(plan.days[0].items[0].id);
  assert.equal(plan.days[0].items[0].src, ex);
  assert.equal(plan.days[0].items[1].id, 'existing');
  assert.deepEqual(ensureIds(roundTrip(plan)), plan);
  const legacy = {days: {[date]: {mood: '1'}}};
  const well = migrateWell(legacy, {days: {[date]: {mood: '3', sleep: '2'}}});
  assert.deepEqual(well.days[date], {mood: '3', sleep: '2'});
  assert.deepEqual(migrateWell(legacy, roundTrip(well)), well);
});
