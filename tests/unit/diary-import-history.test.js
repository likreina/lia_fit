// План работ v9 · загрузка истории из XLSX/CSV: несколько тренировок в день и повторная загрузка без дублей.
// Только выдуманные данные: выгрузка приложения → чтение файла → разбор → решение по датам, которые уже есть.
import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {buildWorkbook} from '../../assets/js/export.js';
import {parseDiary, importPlan} from '../../assets/js/diary.js';

globalThis.window ??= {};
window.ExcelJS = ExcelJS.default || ExcelJS;
const {readXlsx} = await import('../../assets/js/readers.js');

const W = [
  {id: 'a', date: '2026-12-01', gym: 'DDX', items: [{ex: 'Присед со штангой', s: 3, r: 8, w: 60}]},
  {id: 'c', date: '2026-12-02', gym: 'DDX', items: [{ex: 'Тяга верхнего блока', s: 3, r: 10, w: 35}]},
  {id: 'd', date: '2026-12-02', gym: 'BF', items: [{ex: 'Ягодичный мост', s: 3, r: 12, w: 50}, {ex: 'Жим гантелей лёжа', s: 3, r: 10, w: 12, wt: 'arm', nd: 2}]},
];
const fromFile = async workouts => parseDiary(await readXlsx(await buildWorkbook(ExcelJS, {W: workouts, B: [], PR: {}, today: '2026-12-03'}).xlsx.writeBuffer()));

test('XLSX приложения читается обратно: две тренировки в один день в разных залах остаются двумя', async () => {
  const r = await fromFile(W);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(r.workouts.map(w => [w.date, w.gym, w.items.length]).sort(), [['2026-12-01', 'DDX', 1], ['2026-12-02', 'BF', 2], ['2026-12-02', 'DDX', 1]]);
  const bench = r.workouts.find(w => w.gym === 'BF').items.find(i => i.name === 'Жим гантелей лёжа');
  assert.deepEqual([bench.s, bench.r, bench.w, bench.wt], [3, 10, 12, 'arm']);
});

test('CSV с двумя тренировками в один день: разные залы — две тренировки', () => {
  const csv = 'Дата;Зал;Упражнение;Подходы;Повторы;Вес, кг\n2026-12-05;DDX;Присед;3;8;60\n2026-12-05;BF;Ягодичный мост;3;12;50';
  const r = parseDiary(csv.split('\n').map(l => l.split(';')));
  assert.deepEqual(r.workouts.map(w => [w.date, w.gym]), [['2026-12-05', 'DDX'], ['2026-12-05', 'BF']]);
});

test('повторная загрузка того же файла: «Пропустить» ничего не добавляет', async () => {
  const r = await fromFile(W);
  const p = importPlan(W, r.workouts, 'skip');
  assert.equal(p.add.length, 0);
  assert.equal(p.skipped.length, 3);
  assert.deepEqual(p.del, []);
});

test('повторная загрузка: «Заменить» удаляет каждую записанную тренировку даты один раз', async () => {
  const r = await fromFile(W);
  const p = importPlan(W, r.workouts, 'replace');
  assert.equal(p.add.length, 3);
  assert.deepEqual(p.del.map(x => x.id).sort(), ['a', 'c', 'd'], 'без повторов, хотя на 02.12 загружаются две тренировки');
});

test('новые даты добавляются, уже записанные — по выбору; «Добавить» кладёт рядом', () => {
  const incoming = [{date: '2026-12-01', gym: 'DDX', items: []}, {date: '2026-12-09', gym: 'DDX', items: []}];
  assert.deepEqual(importPlan(W, incoming, 'skip').add.map(w => w.date), ['2026-12-09']);
  assert.deepEqual(importPlan(W, incoming, 'add').add.map(w => w.date), ['2026-12-01', '2026-12-09']);
  assert.deepEqual(importPlan([], incoming, 'replace'), {add: incoming, del: [], skipped: []});
});

test('две тренировки в один день в одном зале остаются двумя после выгрузки и загрузки', async () => {
  const same = [W[0], {id: 'b', date: '2026-12-01', gym: 'DDX', items: [{ex: 'Жим штанги лёжа', s: 3, r: 8, w: 40}]}];
  assert.equal((await fromFile(same)).workouts.length, 2);
});

// Реестр A20: тип подхода переживает выгрузку и повторную загрузку; отдельные подходы (sets) не теряются.
test('XLSX: разминка, рабочий и дроп-сет возвращаются с теми же типами, подходы из sets не пропадают', async () => {
  const typed = [{id: 'k', date: '2026-12-05', gym: 'DDX', items: [
    {ex: 'Присед со штангой', s: 1, r: 10, w: 30, wu: true},
    {ex: 'Присед со штангой', s: 3, r: 8, w: 60},
    {ex: 'Присед со штангой', s: 1, r: 12, w: 40, dr: true},
    {ex: 'Жим лёжа', sets: [{w: 20, r: 10, k: 'w'}, {w: 40, r: 8, k: 'n'}, {w: 30, r: 10, k: 'd'}]}]}];
  const r = await fromFile(typed);
  const rows = r.workouts[0].items.map(i => [i.name, i.s, i.r, i.w, i.wu ? 'w' : i.dr ? 'd' : 'n']);
  assert.deepEqual(rows, [
    ['Присед со штангой', 1, 10, 30, 'w'], ['Присед со штангой', 3, 8, 60, 'n'], ['Присед со штангой', 1, 12, 40, 'd'],
    ['Жим лёжа', 1, 10, 20, 'w'], ['Жим лёжа', 1, 8, 40, 'n'], ['Жим лёжа', 1, 10, 30, 'd']]);
  // рабочих подходов столько же, сколько было: компактная строка 3×8 не превратилась в лишние подходы
  assert.equal(rows.filter(x => x[4] === 'n').reduce((n, x) => n + x[1], 0), 4);
});
