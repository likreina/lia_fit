// A1 · замер расчётных путей на искусственных дневниках (без браузера).
// Запуск: node --expose-gc scripts/perf/a1-bench.mjs [размеры через запятую] [--json путь]
// Время — медиана из нескольких прогонов, «холодный» — первый вызов на новом массиве (кэши пусты).
import {performance} from 'node:perf_hooks';
import fs from 'node:fs';
import {syntheticDiary, syntheticProgram} from '../../tests/fixtures/a1/synthetic.js';
import {migrate, groups, prsOf, workoutTon, live} from '../../assets/js/core.js';
import {periodStats, digest} from '../../assets/js/summary.js';
import {muscleTonnage, muscleSets} from '../../assets/js/muscles.js';
import {seriesView, marksView, recForExercise} from '../../assets/js/engine-view.js';
import {planFact, programResults, reportModel} from '../../assets/js/program.js';
import {buildWorkbook} from '../../assets/js/export.js';

const args = process.argv.slice(2), jsonAt = args.indexOf('--json');
const sizes = (args.find(a => /^\d/.test(a)) || '250,1000,3000,10000').split(',').map(Number);
const ExcelJS = process.env.A1_NO_XLSX ? null : await import('exceljs').then(m => m.default || m).catch(() => null);
const gc = () => globalThis.gc?.();
const mb = () => { gc(); return process.memoryUsage().heapUsed / 2 ** 20; };
function time(fn, runs = 3) {
  const t = []; let out;
  for (let i = 0; i < runs; i++) { const a = performance.now(); out = fn(i); t.push(performance.now() - a); }
  t.sort((x, y) => x - y);
  return {ms: +t[Math.floor(t.length / 2)].toFixed(1), out};
}
const fresh = W => W.map(w => ({...w}));                         // новый массив и записи: кэши по ссылке пусты
const results = [];
for (const n of sizes) {
  const base = mb();
  const W0 = syntheticDiary(n), raw = JSON.stringify({v: 2, workouts: W0, body: [{date: W0[0].date, w: 60}]});
  const B = [{date: W0[0].date, w: 60}], today = W0.at(-1).date, P = syntheticProgram(W0);
  const r = {n, items: W0.reduce((a, w) => a + w.items.length, 0), kb: Math.round(raw.length / 1024)};
  r.load = time(() => migrate(JSON.parse(raw).workouts)[0]).ms;
  const W = migrate(JSON.parse(raw).workouts)[0];
  r.heapDiaryMb = +(mb() - base).toFixed(1);
  r.progressList = time(i => groups(i ? W : fresh(W))).ms;
  const G = groups(W), top = G.reduce((a, g) => (g.rows.length > a.rows.length ? g : a));
  r.journal50Cold = time(() => { const X = fresh(W); return X.slice(-50).map(w => [prsOf(X, w).length, workoutTon(w)]); }).ms;
  r.journal50Warm = time(() => W.slice(-50).map(w => [prsOf(W, w).length, workoutTon(w)])).ms;
  r.journalAllRecords = time(() => W.reduce((a, w) => a + prsOf(W, w).length, 0), 1).ms;
  for (const len of [7, 30, 90, 365]) r['period' + len] = time(() => periodStats(W, B, {}, {}, today, len)).ms;
  r.digest365 = time(() => digest(W, B, {}, [], W.find(w => w.date >= today.slice(0, 4) - 1 + today.slice(4))?.date || W[0].date, today), 1).ms;
  r.musclesAll = time(() => muscleTonnage(live(W), B, {}, '', '', {})).ms;
  r.muscleSetsAll = time(() => muscleSets(live(W), {}, '', '')).ms;              // D06: подходы на мышцы
  r.chartTop = time(() => [seriesView(W, top.rows), marksView(W, top.rows)]).ms;
  r.exerciseHistory = time(() => { const g = groups(W).find(x => x.key === top.key); return recForExercise(W, g.ex); }).ms;
  r.programReport = time(() => reportModel(programResults(P, W, {bands: []}), planFact(P, W)), 1).ms;
  if (ExcelJS) {
    r.xlsxBuild = time(() => buildWorkbook(ExcelJS, {W, B, PR: {programs: [P]}, today}), 1).ms;
    const wb = buildWorkbook(ExcelJS, {W, B, PR: {programs: [P]}, today});
    const a = performance.now(), buf = await wb.xlsx.writeBuffer();
    r.xlsxWrite = +(performance.now() - a).toFixed(1); r.xlsxKb = Math.round(buf.byteLength / 1024);
  }
  r.heapPeakMb = +(process.memoryUsage().heapUsed / 2 ** 20).toFixed(1);
  results.push(r);
  console.log(JSON.stringify(r));
}
if (jsonAt >= 0) fs.writeFileSync(args[jsonAt + 1], JSON.stringify({node: process.version, at: new Date().toISOString(), results}, null, 2));
