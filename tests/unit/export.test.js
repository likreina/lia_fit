import {assistance} from '../fixtures/assistance.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ExcelJS from 'exceljs';
import {buildWorkbook} from '../../assets/js/export.js';
import {migrate} from '../../assets/js/core.js';

const data = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));
const W = migrate(data.workouts)[0];
const FD = [{id: 'f1', date: '2026-11-30', meal: 'lunch', g: 200, k100: 110, p100: 4, f100: 1, c100: 21}];

test('выгрузка в Excel: все листы с оформленной шапкой, фильтрами и закреплённой строкой', async () => {
  const wb = buildWorkbook(ExcelJS, {W, B: data.body, FD, WA: {'2026-11-30': 1500}, M: {}, MC: [], PR: {}, today: '2026-11-30'});
  assert.deepEqual(wb.worksheets.map(s => s.name), ['Журнал', 'Тренировки', 'Недели', 'Упражнения', 'Мышцы', 'Тело', 'Питание']);
  for (const ws of wb.worksheets) {
    assert.equal(ws.views[0].state, 'frozen', ws.name);
    assert.ok(ws.autoFilter, ws.name);
    assert.equal(ws.getRow(1).getCell(1).fill.fgColor.argb, 'FF0E100E', ws.name);
    assert.ok(ws.rowCount > 1, `${ws.name}: есть строки`);
  }
  const j = wb.getWorksheet('Журнал');
  assert.equal(j.rowCount - 1, W.reduce((s, w) => s + w.items.length, 0), 'строка на каждое упражнение');
  assert.equal(j.getRow(1).getCell(1).value, 'Дата');
  assert.ok(j.getRow(2).getCell(1).value instanceof Date, 'даты — настоящие даты Excel');
  assert.equal(j.getColumn('date').numFmt, 'dd.mm.yyyy');
  const ex = wb.getWorksheet('Упражнения');
  assert.ok([...Array(ex.rowCount - 1)].some((_, i) => ex.getRow(i + 2).getCell('ex').value.startsWith('Ягодичный мост')));
  assert.equal(wb.getWorksheet('Питание').getRow(2).getCell('k').value, 220);
  // файл читается обратно
  const buf = await wb.xlsx.writeBuffer();
  const back = new ExcelJS.Workbook();
  await back.xlsx.load(buf);
  assert.equal(back.worksheets.length, 7);
});

test('B03 · Excel identifies assistance and excludes it from tonnage and 1RM',async()=>{
  const ex='Подтягивания в гравитроне';
  const wb=buildWorkbook(ExcelJS,{W:[{id:'a',date:'2026-12-08',items:[{ex,s:2,r:8,w:25}]}],PR:{},today:'2026-12-08'});
  const file=new ExcelJS.Workbook();
  await file.xlsx.load(await wb.xlsx.writeBuffer());
  const row=file.getWorksheet('Журнал').getSheetValues().find(r=>r?.includes(ex));
  assert.equal(row[7],25);
  assert.equal(row[8],'помощь');
  assert.ok(!row[9]&&!row[10]);
});

for (const w of [25, 30, 35]) test('B02 · помощь ' + w + ' кг в XLSX', async () => {
  const {workouts, programs} = assistance(w);
  const wb = buildWorkbook(ExcelJS, {W: workouts, B: [], FD: [], WA: {}, M: {}, MC: [], PR: {programs}, today: '2026-12-08'});
  const saved = await new ExcelJS.Workbook().xlsx.load(await wb.xlsx.writeBuffer());
  const summary = saved.worksheets.at(-1).getRow(2).values.join(' ');
  assert.ok(summary.includes('По условиям тренера: ' + (w > 30 ? '0 % (0 из 2' : '100 % (2 из 2')), summary);
  assert.equal(summary.includes('Подходов с помощью выше плана — 2'), w > 30);
  assert.doesNotMatch(summary, /с меньшим весом/);
});
