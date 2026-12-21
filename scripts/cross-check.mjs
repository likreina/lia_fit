// Сквозная сверка итогов между разделами (план работ v9, раздел 6 «Сквозная сверка»).
// Не пересчитывает ничего по-своему: сравнивает, что разные экраны и выгрузки, построенные
// на общих функциях, показывают одно и то же. Возвращает список расхождений; пустой — всё сошлось.
// Запуск на копии дневника: node scripts/cross-check.mjs <копия.json> [от] [до]. Копия не меняется,
// в вывод попадают только названия проверок и числа, без записей дневника.
import {live, workoutTon} from '../assets/js/core.js';
import {periodStats} from '../assets/js/summary.js';
import {muscleTonnage, fmtTon} from '../assets/js/muscles.js';
import {planFact, programResults, reportModel} from '../assets/js/program.js';
import {todayTrainingFacts} from '../assets/js/today-summary.js';
import {projectJournalWeeks, journalCivilWeek} from '../assets/js/v2/journal-week-groups.js';
import {buildWorkbook} from '../assets/js/export.js';

const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const days = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 864e5) + 1;
const near = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-6;

/**
 * @param {{workouts:any[], body?:any[], muscles?:object, profile?:any}} data
 * @param {{from?:string, to?:string, ExcelJS?:any}} opts
 */
export function crossCheck(data, opts = {}) {
  const W = data.workouts || [], B = data.body || [], M = data.muscles || {}, PR = data.profile || {};
  const L = live(W), dates = L.map(w => w.date).sort();
  const to = opts.to || dates.at(-1) || '2026-01-01', from = opts.from || addDays(to, -27);
  const inRange = L.filter(w => w.date >= from && w.date <= to);
  const bad = [];
  const check = (name, ok, detail) => { if (!ok) bad.push({name, detail}); };

  // 1. «Прогресс → сводка периода» = сумма тоннажа тренировок журнала за те же даты
  const ps = periodStats(L, B, M, {}, to, days(from, to));
  const journalTon = inRange.reduce((a, w) => a + (workoutTon(w) || 0), 0);
  check('сводка периода = журнал', near(ps.tonnage, journalTon) && ps.workouts === inRange.length,
    {period: [ps.tonnage, ps.workouts], journal: [journalTon, inRange.length]});

  // 2. «Мышцы»: распределённое + без разметки = тоннаж журнала за период
  const mt = muscleTonnage(L, B, M, from, to, {});
  check('мышцы = журнал', near(mt.total + mt.unalloc, mt.journal) && near(mt.journal, journalTon),
    {muscles: [mt.total, mt.unalloc, mt.journal], journal: journalTon});

  // 3. «Сегодня»: объём каждой тренировки дня совпадает с журналом
  for (const day of [...new Set(inRange.map(w => w.date))]) {
    const wTon = w => workoutTon(w) || 0;
    const shown = todayTrainingFacts(W, PR.acts || [], 'strength', day, wTon).completed
      .map(c => c.details.find(d => d.startsWith('Объём: ')) || '').sort();
    const expected = inRange.filter(w => w.date === day).map(w => wTon(w) > 0 ? 'Объём: ' + fmtTon(wTon(w)) : '').sort();
    check('«Сегодня» = журнал · ' + day, JSON.stringify(shown) === JSON.stringify(expected), {shown, expected});
  }

  // 4. Журнал по неделям: в итоге недели столько же тренировок, сколько в журнале
  const weeks = projectJournalWeeks(inRange.map(w => ({date: w.date, durationSeconds: w.dur ? w.dur * 60 : null})));
  for (const g of weeks) {
    const n = inRange.filter(w => journalCivilWeek(w.date)?.start === g.week?.start).length;
    check('неделя журнала · ' + (g.week?.start || ''), g.count === n, {group: g.count, journal: n});
  }

  // 5. Программы: экран «План и факт», плитки отчёта (PDF и XLSX строятся из той же модели) и итоги
  for (const p of PR.programs || []) {
    const F = planFact(p, W), r = programResults(p, W), m = reportModel(r, F);
    const tile = name => m.tiles.find(t => t[0] === name);
    check('программа · сессии', F.sessions.length === r.sessions, {planFact: F.sessions.length, results: r.sessions, id: p.id});
    if (F.setsPlan) {
      check('программа · объём в отчёте', tile('Рабочие подходы')?.[2] === `${F.volume} из ${F.setsPlan}`, {tile: tile('Рабочие подходы')?.[2], id: p.id});
      check('программа · условия в отчёте', tile('По условиям тренера')?.[2] === `${F.setsDone} из ${F.setsPlan}`, {tile: tile('По условиям тренера')?.[2], id: p.id});
      check('программа · объём не выше плана', F.volume <= F.setsPlan && F.setsDone <= F.setsPlan, {volume: F.volume, done: F.setsDone, plan: F.setsPlan, id: p.id});
    }
  }

  // 6. XLSX «Тренировки»: тоннаж листа = журнал (по округлённым значениям строк). Лист — полный журнал,
  // включая архивные записи; недели и мышцы архив не учитывают (A1-D05)
  if (opts.ExcelJS) {
    const wb = buildWorkbook(opts.ExcelJS, {W, B, M, PR, today: to});
    const ws = wb.getWorksheet('Тренировки'), head = ws.getRow(1).values, col = head.indexOf('Тоннаж, кг');
    let sheet = 0;
    ws.eachRow((row, n) => { if (n > 1) sheet += row.values[col] || 0; });
    const expected = W.reduce((a, w) => a + Math.round(workoutTon(w) || 0), 0);
    check('XLSX «Тренировки» = журнал', sheet === expected, {sheet, journal: expected});
  }
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const {readFile} = await import('node:fs/promises');
  const vm = await import('node:vm');
  const [file, from, to] = process.argv.slice(2);
  const data = JSON.parse(await readFile(file, 'utf8'));
  const g = {console, setTimeout, clearTimeout, setImmediate, clearImmediate, Buffer, process, TextEncoder, TextDecoder, URL};
  g.window = g; g.self = g; vm.createContext(g);
  vm.runInContext(await readFile(new URL('../assets/vendor/exceljs.min.js', import.meta.url), 'utf8'), g);
  const bad = crossCheck(data, {from, to, ExcelJS: g.ExcelJS});
  console.log(bad.length ? JSON.stringify(bad, null, 1) : 'Расхождений нет');
  process.exitCode = bad.length ? 1 : 0;
}
