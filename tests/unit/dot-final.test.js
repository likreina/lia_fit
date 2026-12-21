import {test} from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {reqOf, rowsFromText, parseProgram, weightFor, planFact, programResults, reportModel} from '../../assets/js/program.js';
import {buildWorkbook} from '../../assets/js/export.js';
import {loadFor, progression, digest} from '../../assets/js/summary.js';
import {muscleTonnage} from '../../assets/js/muscles.js';
const date = '2026-12-01', ex = 'Болгарские выпады';
const session = items => [{date, id: 'w', items}];
const plan = fields => ({weeks: 1, name: 'Тест', days: [{items: [{ex, id: 'A', plan: [{s: 2, r: 8}], ...fields}]}], done: [{d: 0, w: 1, wid: 'w', date}]});
const item = {ex, s: 1, r: 8, w: 10, wt: 'arm', nd: 2, pi: 'A'};

test('F-02/R-02: 75 кг, помощь 20 × 8 не даёт 440 кг, в том числе в Excel', () => {
  const B = [{date, w: 75}], g = {ex: 'Подтягивания в гравитроне', s: 1, w: 20, r: 8};
  for (const mixed of [false, true]) {
    const W = session(mixed ? [g, {ex: 'Жим лёжа', w: 40, s: 1, r: 8}] : [g]);
    const kg = mixed ? 320 : 0;
    assert.equal(digest(W, B, {}, [], date, date).tonnage, kg);
    assert.equal(muscleTonnage(W, B).total, kg);
    assert.equal(programResults(plan({}), W).tonnage, kg);
    const wb = buildWorkbook(ExcelJS, {W, B, today: date});
    for (const [sheet, col, val] of [['Журнал', 't', null], ['Тренировки', 't', kg || null], ['Недели', 't', kg || null]]) {
      assert.equal(wb.getWorksheet(sheet).getRow(2).getCell(col).value, val);
    }
  }
});

for (const [key, expected, actual] of [['st', 0, 1], ['sp', 0, 1], ['grip', 'norm', 'wide'], ['rom', 'norm', 'deep'], ['nd', 2, 1], ['mc', 'a', 'b'], ['vid', 'db', 'sm']]) {
  test('R-06: два рабочих подхода, один по назначению — ' + key, () => {
    const p = plan({req: {[key]: expected}});
    const W = session([{...item, [key]: expected}, {...item, [key]: actual}, {...item, wu: true}]);
    const f = planFact(p, W);
    assert.equal(f.volume, 2);
    assert.equal(f.volumePct, 1);
    assert.equal(f.setsDone, 1);
    assert.equal(f.setsPct, 0.5);
    assert.equal(f.sessions[0].status, 'part');
    const model = reportModel(programResults(p, W), f);
    assert.ok(model.tiles.some(([l, v]) => l === 'Рабочие подходы' && v === '100 %'));
    assert.ok(model.tiles.some(([l, v]) => l === 'По условиям тренера' && v === '50 %'));
  });
}
test('R-06: недобор веса или повторов не отменяет фактически сделанные подходы', () => {
  for (const change of [{r: 7}, {w: 9}, {w: 0}]) {
    const f = planFact(plan({w: 20}), session([item, {...item, ...change}]));
    assert.equal(f.volume, 2);
    assert.equal(f.setsDone, 1);
    assert.equal(f.sessions[0].status, 'part');
  }
});
test('V-06/R-08: два варианта в одной тренировке и разовая замена без ложной динамики', () => {
  for (const items of [[item, {...item, st: 1}], [{...item, ex: 'Жим ногами', was: ex}]]) {
    const p = plan({}), W = session(items);
    const [row] = reportModel(programResults(p, W), planFact(p, W)).items;
    assert.equal(row.single, true);
    assert.equal(row.last, '');
    assert.equal(row.vars.length, items.length);
    assert.ok(row.vars.every(v => v.last === ''));
  }
});

test('R-02: рекомендации не строят максимум по длинной серии и не увеличивают противовес', () => {
  const long = {date, ex: 'Жим лёжа', w: 30, r: 15};
  assert.equal(loadFor([long], 18), null);
  assert.equal(weightFor(long, 8), null);
  const help = {date, ex: 'Подтягивания в гравитроне', w: 20, r: 12};
  assert.equal(loadFor([help], 8), null);
  assert.equal(progression([help, help]), null);
  assert.equal(weightFor(help, 8), 20);
});

test('R-10: OCR короткого плана с явной схемой и шумом', () => {
  const text = 'День 1\nПриседания 3x10\nЖим штанги лёжа 4х12\nФото 800 600';
  const p = parseProgram(rowsFromText(text, true), {ocr: true});
  assert.deepEqual(p.days[0].items.map(i => i.plan[0].raw), ['3×10', '4×12']);
});

for (const [text, key, yes, no] of [['с опорой', 'sp', 1, 0], ['неполная амплитуда', 'rom', 'partial', 'deep'],
  ['обычный хват', 'grip', 'norm', 'wide'], ['с пола', 'st', 0, 1], ['в Смите', 'vid', 'sm', 'db']]) {
  test('R-06: условие в исходной строке тренера — ' + text, () => {
    const p = plan({src: ex + ' ' + text, w: 10});
    assert.equal(reqOf(p.days[0].items[0])[key], yes);
    const f = planFact(p, session([{...item, [key]: yes}, {...item, [key]: no}]));
    assert.equal(f.volume, 2);
    assert.equal(f.setsDone, 1);
    assert.equal(f.sessions[0].status, 'part');
  });
}

test('V-06: две отдельные тренировки в один день сохраняют оба результата', () => {
  const p = plan({});
  p.weeks = 2;
  p.done.push({d: 0, w: 2, wid: 'w2', date});
  const W = [...session([item]), {date, id: 'w2', items: [{...item, w: 12}]}];
  const [row] = reportModel(programResults(p, W), planFact(p, W)).items;
  assert.equal(row.vars[0].n, 2);
  assert.notEqual(row.first, row.last);
});
