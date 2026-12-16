// Импорт исторических тренировок: проверка, дубликаты, конфликты, партия и отмена. Только синтетика.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV, parseJSON, parseXlsx, plan, undo} from '../../../assets/js/engine/importer.js';
import {createRequire} from 'node:module';
const STREBIVO = new URL('../../../', import.meta.url).pathname;
const {applyOps} = await import((await import('node:path')).resolve(STREBIVO) + '/assets/js/core.js');

const CSV = `Дата;Зал;Упражнение;Подходы;Повторы;Вес;Запись веса
2024-03-01;Зал А;Присед в Смите;3;10;40;всего
2024-03-01;Зал А;Тяга гантели одной рукой;3;10;12,5;на руку
2024-03-03;Зал А;Гравитрон;3;8;30;всего
2024-03-03;Зал А;Совсем новое упражнение;2;12;5;всего
2024-13-40;Зал А;Присед;3;10;40;всего
2024-03-05;Зал А;Присед;0;10;40;всего
2024-03-05;Зал А;Присед;3;10;40;непонятно`;
const empty = () => ({v: 2, workouts: [{id: 'w-own', date: '2026-01-01', gym: 'Зал Б', items: [{ex: 'Присед в Смите', s: 3, r: 8, w: 50}]}], body: [], profile: {}});

test('IM1 проверка строк: ошибки с номером строки, хорошие строки не теряются', () => {
  const p = parseCSV(CSV);
  assert.equal(p.rows.length, 4); assert.deepEqual(p.errors.map(e => e.line), [6, 7, 8]);
  assert.equal(p.rows[1].item.w, 12.5); assert.equal(p.rows[1].item.wt, 'arm');
  assert.match(parseCSV('Дата;Упражнение\n2024-01-01;Присед').errors[0].msg, /нет столбца «подходы»/);
});
test('IM2 предпросмотр: тренировки по дате и залу, неизвестное упражнение — вопрос, а не отказ', () => {
  const P = plan(empty(), parseCSV(CSV));
  assert.equal(P.add.length, 2); assert.equal(P.effect.items, 4); assert.deepEqual(P.unknown, ['Совсем новое упражнение']);
  assert.ok(P.add.every(w => w.arch && w.imp === P.batch)); assert.equal(P.ops[0].t, 'ups');
});
test('IM3 повторный импорт того же файла ничего не добавляет', () => {
  const d = empty(), P = plan(d, parseCSV(CSV)), d2 = applyOps(d, P.ops), P2 = plan(d2, parseCSV(CSV));
  assert.equal(P2.add.length, 0); assert.equal(P2.dup.length, 2); assert.equal(P2.batch, P.batch, 'тот же файл — та же партия');
});
test('IM4 частичное совпадение в тот же день — конфликт без автослияния', () => {
  const d = empty(); d.workouts.push({id: 'w-x', date: '2024-03-01', gym: 'Зал А', items: [{ex: 'Присед в Смите', s: 3, r: 10, w: 40, wt: 'total'}]});
  const P = plan(d, parseCSV(CSV)); assert.equal(P.conflict.length, 1); assert.deepEqual(P.conflict[0].existing, ['w-x']);
});
test('IM5 отмена партии; изменённая после импорта тренировка не удаляется молча', () => {
  const d = empty(), P = plan(d, parseCSV(CSV)); let d2 = applyOps(d, P.ops);
  const ch = structuredClone(d2.workouts.find(w => w.imp)); ch.items[0].r = 12; d2 = applyOps(d2, [{t: 'up', w: ch}]);
  const U = undo(d2, P.batch, P.add); assert.equal(U.del.length, 1); assert.deepEqual(U.edited, [ch.id]);
  const d3 = applyOps(d2, U.ops); assert.equal(d3.workouts.filter(w => w.imp).length, 1); assert.ok(d3.workouts.some(w => w.id === 'w-own'));
});
test('IM6 импорт не трогает существующие тренировки и чужие поля', () => {
  const d = empty(); d.workouts[0].zz = 1; const d2 = applyOps(d, plan(d, parseCSV(CSV)).ops);
  assert.deepEqual(d2.workouts[0], d.workouts[0]);
});
test('IM7 JSON-копия: тренировки с полями приложения; ошибки — понятные', () => {
  const P = parseJSON(JSON.stringify([{date: '2023-05-01', gym: 'Зал А', items: [{ex: 'Присед в Смите', s: 3, r: 10, w: 30, rom: 'deep'}, {ex: '', s: 1, r: 1}]}]));
  assert.equal(P.rows.length, 1); assert.equal(P.rows[0].item.rom, 'deep'); assert.equal(P.errors.length, 1);
  assert.match(parseJSON('{').errors[0].msg, /не JSON/);
});
test('IM8 импортированное входит в рекорды «за всё время», но не в текущий рабочий вес', async () => {
  const {recsOf} = await import('../../../assets/js/engine/adapter.js'), {buildHistories} = await import('../../../assets/js/engine/history.js');
  const d = empty(), d2 = applyOps(d, plan(d, parseCSV(CSV)).ops), R = recsOf(d2);
  const cur = buildHistories(R, {scope: 'current'}), all = buildHistories(R, {scope: 'all'});
  assert.ok(all.size > cur.size);
});

// ---------- XLSX через механизм приложения (readXlsx из assets/js/readers.js + ExcelJS из assets/vendor)
const A = (await import('node:path')).resolve(STREBIVO) + '/assets/';
const X0 = createRequire(import.meta.url)(A + 'vendor/exceljs.min.js'), X = X0.Workbook ? X0 : (X0.default || globalThis.ExcelJS);
globalThis.window ??= {}; globalThis.window.ExcelJS = X;
const {readXlsx} = await import(A + 'js/readers.js');
async function book(sheets) { const wb = new X.Workbook(); for (const [name, rows] of Object.entries(sheets)) { const ws = wb.addWorksheet(name); rows.forEach(r => ws.addRow(r)); } return wb.xlsx.writeBuffer(); }
const H = ['Дата', 'Зал', 'Упражнение', 'Подходы', 'Повторы', 'Вес', 'Запись веса'];

test('IM9 XLSX читается тем же readXlsx, что и программа: даты-ячейки, ДД.ММ.ГГГГ, дробный вес, заголовок на каждом листе', async () => {
  const buf = await book({'Март': [H, [new Date(Date.UTC(2024, 2, 1)), 'Зал А', 'Присед в Смите', 3, 10, 40, 'всего'], ['01.03.2024', 'Зал А', 'Тяга гантели одной рукой', 3, 10, 12.5, 'на руку']],
    'Апрель': [H, [new Date(Date.UTC(2024, 3, 2)), 'Зал А', 'Гравитрон', 3, 8, 30, 'всего'], ['2024-04-31', 'Зал А', 'Присед', 3, 10, 40, 'всего']]});
  const p = await parseXlsx(buf, readXlsx);
  assert.deepEqual(p.rows.map(r => [r.date, r.item.w, r.item.wt]), [['2024-03-01', 40, 'total'], ['2024-03-01', 12.5, 'arm'], ['2024-04-02', 30, 'total']]);
  assert.equal(p.errors.length, 1); assert.match(p.errors[0].msg, /дата/);
  const P = plan(empty(), p); assert.equal(P.add.length, 2); assert.equal(P.ops[0].t, 'ups');
});
test('IM10 строки до заголовка и лист без нужных столбцов — понятные ошибки, остальные листы читаются', async () => {
  const buf = await book({'Шапка': [['Мой дневник'], ['Дата', 'Комментарий']], 'Данные': [H, ['2024-05-01', 'Зал А', 'Присед в Смите', 3, 10, 40, 'всего']]});
  const p = await parseXlsx(buf, readXlsx);
  assert.equal(p.rows.length, 1); assert.ok(p.errors.some(e => /до заголовка/.test(e.msg)));
});
test('IM11 несколько независимых тренировок в одном зале за день: столбец «тренировка» разделяет их, id разные', () => {
  const csv = `Дата;Зал;Тренировка;Упражнение;Подходы;Повторы;Вес
2024-06-01;Зал А;1;Присед в Смите;3;10;40
2024-06-01;Зал А;1;Жим лёжа;3;10;30
2024-06-01;Зал А;2;Присед в Смите;3;10;40
2024-06-01;Зал Б;1;Присед в Смите;3;8;45`;
  const P = plan(empty(), parseCSV(csv));
  assert.equal(P.add.length, 3); assert.equal(new Set(P.add.map(w => w.id)).size, 3);
  assert.deepEqual(P.add.map(w => [w.gym, w.items.length]), [['Зал А', 2], ['Зал А', 1], ['Зал Б', 1]]);
  // повторный импорт: обе тренировки зала А — дубликаты, хотя одна из них состоит из той же строки, что и часть другой
  const d2 = applyOps(empty(), P.ops), P2 = plan(d2, parseCSV(csv)); assert.deepEqual([P2.add.length, P2.dup.length], [0, 3]);
});
test('IM12 две одинаковые тренировки за день: обе добавляются, повторный импорт ничего не добавляет (учёт как мультимножества)', () => {
  const csv = `Дата;Зал;Время;Упражнение;Подходы;Повторы;Вес
2024-06-02;Зал А;08:00;Присед в Смите;3;10;40
2024-06-02;Зал А;19:00;Присед в Смите;3;10;40`;
  const P = plan(empty(), parseCSV(csv)); assert.equal(P.add.length, 2);
  const d2 = applyOps(empty(), P.ops); assert.equal(plan(d2, parseCSV(csv)).add.length, 0);
  // в дневнике уже одна такая тренировка (без времени): одна — дубликат, про вторую спрашиваем, а не добавляем и не теряем
  const one = applyOps(empty(), [{t: 'ups', list: [P.add[0]]}]), P3 = plan(one, parseCSV(csv));
  assert.deepEqual([P3.add.length, P3.dup.length, P3.conflict.length], [0, 1, 1]); assert.match(P3.conflict[0].why, /вторая тренировка или та же самая/);
});
test('IM13 в дневнике две тренировки в одном зале за день: дубликат и конфликт определяются по каждой отдельно', () => {
  const d = {...empty(), workouts: [...empty().workouts,
    {id: 'w-m', date: '2024-06-03', gym: 'Зал А', items: [{ex: 'Присед в Смите', s: 3, r: 10, w: 40, wt: 'total'}]},
    {id: 'w-e', date: '2024-06-03', gym: 'Зал А', items: [{ex: 'Жим лёжа', s: 3, r: 10, w: 30, wt: 'total'}]}]};
  const dupe = plan(d, parseCSV('Дата;Зал;Упражнение;Подходы;Повторы;Вес\n2024-06-03;Зал А;Жим лёжа;3;10;30'));
  assert.deepEqual([dupe.add.length, dupe.dup.length, dupe.conflict.length], [0, 1, 0]);
  const part = plan(d, parseCSV('Дата;Зал;Упражнение;Подходы;Повторы;Вес\n2024-06-03;Зал А;Жим лёжа;3;10;30\n2024-06-03;Зал А;Тяга;3;10;20'));
  assert.deepEqual([part.add.length, part.conflict.length, part.conflict[0].existing], [0, 1, ['w-e']]);
  const other = plan(d, parseCSV('Дата;Зал;Упражнение;Подходы;Повторы;Вес\n2024-06-03;Зал Б;Жим лёжа;3;10;30'));
  assert.equal(other.add.length, 1, 'другой зал — отдельная тренировка, не конфликт');
});
test('IM14 без столбца «тренировка» повтор упражнения за день — подсказка, а не молчаливое объединение', () => {
  const P = plan(empty(), parseCSV('Дата;Зал;Упражнение;Подходы;Повторы;Вес\n2024-06-04;Зал А;Присед в Смите;3;10;40\n2024-06-04;Зал А;Жим лёжа;3;10;30\n2024-06-04;Зал А;Присед в Смите;3;8;45'));
  assert.equal(P.add.length, 1); assert.equal(P.hints.length, 1); assert.match(P.hints[0].why, /столбец «тренировка»/);
});
