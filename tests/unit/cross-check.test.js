import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {WORKOUTS as W, BODY as B, PROGRAM as P} from '../fixtures/a1/reference-diary.js';
import {crossCheck} from '../../scripts/cross-check.mjs';

// План работ v9, раздел 6: «Сегодня», журнал, «Прогресс», «Мышцы», итоги программы, отчёт и XLSX
// показывают одни и те же итоги на эталонном синтетическом дневнике.
const ExcelJS = () => {
  const g = {console, setTimeout, clearTimeout, setImmediate, clearImmediate, Buffer, process, TextEncoder, TextDecoder, URL};
  g.window = g; g.self = g; vm.createContext(g);
  vm.runInContext(fs.readFileSync(new URL('../../assets/vendor/exceljs.min.js', import.meta.url), 'utf8'), g);
  return g.ExcelJS;
};

test('сквозная сверка: все разделы сходятся на эталонном дневнике', () => {
  const data = {workouts: W, body: B, profile: {programs: [P]}};
  assert.deepEqual(crossCheck(data, {from: '2026-10-01', to: '2026-11-09', ExcelJS: ExcelJS()}), []);
});

