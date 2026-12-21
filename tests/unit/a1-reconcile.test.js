// A1 · сквозная сверка расчётов на синтетическом эталонном дневнике (tests/fixtures/a1).
// Ожидания — из независимого эталона oracle.js и ручного расчёта, а не из проверяемых функций.
// Открытые дефекты из реестра A1 оформлены как todo: тест показывает расхождение, но не роняет CI.
// Когда дефект исправлен, todo снимается вместе с исправлением.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {WORKOUTS as W, BODY as B, PROGRAM as P} from '../fixtures/a1/reference-diary.js';
import {tonOracle, e1Oracle, workoutTonOracle, muscleOracle, muscleSetsOracle} from '../fixtures/a1/oracle.js';
import {MUSCLES} from '../../assets/js/muscles.js';
const MUSCLE_ROWS = MUSCLES.length + 1;   // допуск округления: каждая строка округляется до кг
import {tonOf, e1Rec, e1Row, asExt, ndAmb, prsOf, workoutTon, live} from '../../assets/js/core.js';
import {periodStats, staleMuscles, digest} from '../../assets/js/summary.js';
import {muscleTonnage, weeklyMuscle, muscleSets, weeklyMuscleSets} from '../../assets/js/muscles.js';
import {planFact, programResults, reportModel} from '../../assets/js/program.js';
import {itemRecs} from '../../assets/js/engine/adapter.js';
import {tonnage, loadOf, modeOf} from '../../assets/js/engine/load.js';
import {buildWorkbook} from '../../assets/js/export.js';

const byId = Object.fromEntries(W.map(w => [w.id, w]));
const item = (id, ex, k = 0) => byId[id].items.filter(i => i.ex === ex)[k];
const facts = (id, ex, k = 0) => { const it = item(id, ex, k), w = byId[id]; return itemRecs(it, w, w.items.indexOf(it)); };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} ≠ ${b}`);
const ExcelJS = () => {
  const g = {console, setTimeout, clearTimeout, setImmediate, clearImmediate, Buffer, process, TextEncoder, TextDecoder, URL};
  g.window = g; g.self = g; vm.createContext(g);
  vm.runInContext(fs.readFileSync(new URL('../../assets/vendor/exceljs.min.js', import.meta.url), 'utf8'), g);
  return g.ExcelJS;
};
const sheetRows = (wb, name) => { const ws = wb.getWorksheet(name), head = ws.getRow(1).values; const out = [];
  ws.eachRow((r, n) => { if (n > 1) out.push(Object.fromEntries(head.map((h, i) => [h, r.values[i]]).filter(([h]) => h))); }); return out; };

test('A1 · тоннаж записей без разминки совпадает с эталоном (журнал и ядро)', () => {
  for (const id of ['a1-01', 'a1-04', 'a1-05']) assert.equal(workoutTon(byId[id]), workoutTonOracle(byId[id]), id);
  assert.equal(tonOf(item('a1-01', 'Жим гантелей лёжа')), 750);          // 2 × 12,5 × 10 × 3
  assert.equal(tonOf(item('a1-01', 'Болгарские выпады')), 1200);         // одна гантель, обе ноги
  assert.equal(tonOf(item('a1-01', 'Подтягивания в гравитроне')), 0);
  assert.equal(tonOf(item('a1-04', 'Отведения вбок')), 360);
});

test('A1 · неизвестное число гантелей: тоннаж и ≈1ПМ не считаются, ядро движка даёт диапазон', () => {
  const it = item('a1-02', 'Выпады с гантелями');
  assert.equal(ndAmb(it), true);
  assert.equal(tonOf(it), null);
  assert.equal(e1Rec(it), null);
  assert.equal(tonOracle(it), null);
  const t = tonnage(facts('a1-02', 'Выпады с гантелями')[0], {});
  assert.deepEqual([t.kg, t.kgLo, t.kgHi, t.exact], [null, 600, 1200, false]);
  assert.equal(periodStats(live(W), B, {}, {}, '2026-10-18', 7).tonUnsure, 1);
});

test('A1 · ядро движка: пирамида считает рабочий тоннаж, тренажёр — в единицах записи', () => {
  assert.equal(tonnage(facts('a1-02', 'Присед со штангой')[0], {}).kg, tonOracle(item('a1-02', 'Присед со штангой')));
  const mc = tonnage(facts('a1-01', 'Разгибания на квадрицепс')[0], {});
  assert.deepEqual([mc.kg, mc.rec], [null, 1440]);
});

test('A1 · рекорды по тренировкам совпадают с ручным расчётом', () => {
  const exp = {'a1-01': [], 'a1-02': ['Жим штанги лёжа', 'Жим гантелей лёжа', 'Болгарские выпады', 'Подтягивания в гравитроне', 'Отжимания'],
    'a1-03': ['Присед со штангой'], 'a1-04': [], 'a1-05': ['Сгибания голени лежа', 'Подтягивания в гравитроне']};
  for (const [id, ex] of Object.entries(exp)) assert.deepEqual(prsOf(W, byId[id]).map(p => p.ex).sort(), [...ex].sort(), id);
});

test('A1-D01 · программа: тренажёр с весом тренера без варианта засчитывается при факте = плану', () => {
  const pf = planFact(P, W);
  const rows = pf.sessions.flatMap(s => s.rows).filter(r => ['Разгибания на квадрицепс', 'Сгибания голени лежа'].includes(r.ex) && r.sets?.done);
  assert.equal(rows.length, 2);
  for (const r of rows) assert.equal(r.st, 'ok', `${r.ex}: ${JSON.stringify(r.sets)}`);
  assert.deepEqual([pf.n, pf.ok, pf.setsDone, pf.setsPlan, pf.volume], [17, 15, 45, 51, 48]);
});

test('A1-D02 · пирамида в sets[]: ≈1ПМ записи — по лучшему рабочему подходу', () => {
  const sq = item('a1-02', 'Присед со штангой');
  near(e1Rec(sq), e1Oracle(sq), '≈1ПМ пирамиды');
  near(e1Rec(sq), 80 * 36 / 33, '80 кг × 4, а не 60 × 8 из записи');
  near(e1Row(asExt(sq)), e1Oracle(sq), 'строка карточки (вес уже внешний)');
  assert.equal(e1Rec(item('a1-03', 'Присед со штангой', 0)), null, 'разминка отдельной записью — без ≈1ПМ');
  const db = {ex: 'Жим гантелей лёжа', wt: 'arm', nd: 2, sets: [{w: 10, r: 12, k: 'w'}, {w: 14, r: 10}, {w: 18, r: 6}]};
  near(e1Rec(db), 36 * 36 / 31, 'гантели: 2 × 18 кг × 6 (41,8) сильнее 2 × 14 × 10 (37,3)');
  near(e1Row(asExt(db)), 36 * 36 / 31, 'строка карточки не удваивает вес второй раз');
  assert.equal(e1Rec({ex: 'Присед со штангой', wt: 'total', sets: [{w: 40, r: 10, k: 'w'}]}), null, 'только разминка — нет ≈1ПМ');
});

test('A1-D03 · «на руку» без nd у жима гантелей: запись просит уточнить, оба слоя не угадывают число гантелей', () => {
  const it = item('a1-05', 'Жим гантелей лёжа'), f = facts('a1-05', 'Жим гантелей лёжа')[0], L = loadOf(modeOf(f), f.sets[0], {});
  assert.equal(ndAmb(it), true, 'журнал помечает «уточнить»');
  assert.equal(tonOf(it), null, 'тоннаж не угадывается');
  assert.equal(e1Rec(it), null, '≈1ПМ не считается');
  assert.deepEqual([L.v, L.lo, L.hi, L.exact], [null, 14, 28, false], 'движок: диапазон 1–2 гантели');
});

test('A1-D03 · вес только в подходах sets[] без общего w: журнал и движок одинаково просят уточнить', () => {
  const it = {ex: 'Жим гантелей лёжа', wt: 'arm', sets: [{w: 14, r: 10}, {w: 14, r: 10}, {w: 14, r: 10}]};
  const w = {id: 'x-sets', date: '2026-11-02', gym: 'Зал A', items: [it]};
  const f = itemRecs(it, w, 0)[0], L = loadOf(modeOf(f), f.sets[0], {});
  assert.equal(ndAmb(it), true, 'журнал: «уточнить»');
  assert.equal(tonOf(it), null, 'журнал: тоннаж не угадывается');
  assert.deepEqual([L.v, L.lo, L.hi], [null, 14, 28], 'движок: диапазон');
  assert.equal(tonOf({...it, nd: 2}), 3 * 10 * 14 * 2, 'с явным nd: 2 — 840 кг');
});

test('A1-D03 · «на руку» с явным nd: две гантели — 28 кг в обоих слоях, без пометки', () => {
  const it = {...item('a1-05', 'Жим гантелей лёжа'), nd: 2};
  assert.equal(ndAmb(it), false);
  assert.equal(tonOf(it), 3 * 10 * 28);
});

test('A1-D04 · разминка не входит в тоннаж журнала', () => {
  for (const id of ['a1-02', 'a1-03']) assert.equal(workoutTon(byId[id]), workoutTonOracle(byId[id]), id);
});

test('A1-D04 · XLSX: «Подходов» в листе тренировок — только рабочие подходы', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const row = sheetRows(wb, 'Тренировки').find(r => +new Date(r['Дата']) === Date.parse('2026-10-12') || String(r['Дата']).includes('2026-10-12'));
  const want = byId['a1-02'].items.reduce((a, it) => a + (it.wu ? 0 : it.sets?.length ? it.sets.filter(x => x.k !== 'w').length : it.s), 0);
  assert.ok(row, 'строка тренировки a1-02');
  assert.equal(row['Подходов'], want);
});

test('A1-D05 · архивная тренировка не входит в сводку, мышцы, недели мышц, «давно не нагружались» и дайджест', () => {
  const s = periodStats(W, B, {}, {}, '2026-11-09', 7);
  assert.deepEqual([s.workouts, s.tonnage], [0, 0], 'сводка за неделю архива');
  assert.equal(muscleTonnage(W, B, {}, '2026-11-09', '2026-11-09', {}).journal, 0, 'мышцы в день архива');
  assert.equal(weeklyMuscle(W, B, {}, 'chest', '2026-11-09', 1, {}).at(-1).v, 0, 'грудь в неделю архива');
  const stale = staleMuscles(W, {}, '2026-11-20').find(x => x.k === 'chest');
  assert.equal(stale.last, '2026-11-02', 'грудь последний раз — 02.11 (жим гантелей), не архив 09.11');
  const d = digest(W, B, {}, {}, '2026-11-09', '2026-11-09');
  assert.deepEqual([d.workouts, d.tonnage, d.all.length], [0, 0, 0], 'дайджест дня архива');
});
const muscleOf = (W0, from = '', to = '') => muscleTonnage(W0, B, {}, from, to, {});
const warmFixed = workoutTon(byId['a1-02']) === workoutTonOracle(byId['a1-02']);   // ядро без разминки (A1-D04, патч 0006)
const near6 = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} ≠ ${b}`);

test('A1-D06 · мышцы: распределённое + нераспределённое = тоннаж журнала за тот же период (между разделами)', () => {
  const L = live(W), r = muscleOf(L);
  near6(r.total + r.unalloc, r.journal, 'journal = total + unalloc');
  near6(Object.values(r.per).reduce((a, b) => a + b, 0), r.total, 'Σ мышц = распределённое');
  near6(r.journal, L.reduce((a, w) => a + (workoutTon(w) || 0), 0), 'мышцы = журнал (workoutTon)');
  const s = periodStats(L, B, {}, {}, '2026-11-02', 35);
  near6(muscleOf(L, s.from, s.to).journal, s.tonnage, 'мышцы = сводка за период');
});

test('A1-D06 · своё упражнение без разметки: 600 кг в журнале, 0 в мышцах, 600 нераспределено, мышцы не назначены', () => {
  const it = item('a1-07', 'Моё упражнение на петлях'), r = muscleOf([byId['a1-07']]);
  assert.equal(tonOf(it), 600);
  assert.equal(r.unalloc, 600);
  assert.deepEqual(r.unallocBy, {'Моё упражнение на петлях': 600});
  assert.equal(r.total, 600, 'распределены только 600 кг разгибаний');
  assert.deepEqual(Object.entries(r.per).filter(([, v]) => v > 0), [['quads', 600]]);
  assert.ok(r.unknown.includes('Моё упражнение на петлях'));
});

test('A1-D06 · мышцы по мышцам совпадают с независимым эталоном', {todo: warmFixed ? false : 'ядро ещё считает разминку: нужен патч A1-D04 (0006)'}, () => {
  const L = live(W), r = muscleOf(L), o = muscleOracle(W);
  near6(r.total, o.alloc, 'распределённое');
  near6(r.unalloc, o.unalloc, 'нераспределённое');
  near6(r.journal, o.journal, 'журнал');
  for (const [k, v] of Object.entries(o.per)) near6(r.per[k], v, k);
  for (const [k, v] of Object.entries(r.per)) if (v) assert.ok(k in o.per, `лишняя мышца ${k}`);
});

test('A1-D06 · подходы на мышцы в эталонном дневнике: ручные суммы и независимый эталон', () => {
  const r = muscleSets(live(W)), o = muscleSetsOracle(W);
  // вручную: грудь = жим штанги 3+3 (a1-06 в архиве) + жим гантелей 3+3+3 + отжимания 3+3 = 21;
  // квадрицепс = болгарские (равные доли) 3+3 + разгибания 3+3+2 + выпады 3 + присед 3+3 (разминка a1-03 не в счёт) = 23
  assert.equal(r.per.chest, 21);
  assert.equal(r.per.quads, 23);
  assert.equal(r.total, 80, 'рабочих подходов в журнале без архива');
  assert.equal(r.unalloc, 3, 'своё упражнение без разметки');
  assert.equal(o.total, 80);
  assert.equal(o.unalloc, 3);
  for (const [k] of MUSCLES) assert.equal(r.per[k] || 0, o.per[k] || 0, k);
  const wk = weeklyMuscleSets(W, {}, 'chest', '2026-11-09', 6);
  assert.equal(wk.reduce((a, x) => a + x.v, 0), 21, 'по неделям — та же сумма, архивная неделя пустая');
});

test('A1-D06 · XLSX «Мышцы»: подходы — основная мера, килограммы второй цифрой; «Без разметки» и «Итого по журналу»', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const rows = sheetRows(wb, 'Мышцы'), un = rows.find(x => x['Мышца'] === 'Без разметки мышц'), tot = rows.find(x => x['Мышца'] === 'Итого по журналу');
  const L = live(W), j = L.reduce((a, w) => a + (workoutTon(w) || 0), 0);
  assert.equal(rows.find(x => x['Мышца'] === 'Грудь')['Подходов за всё время'], 21);
  assert.equal(rows.find(x => x['Мышца'] === 'Квадрицепс')['Подходов за всё время'], 23);
  assert.equal(rows[0]['Мышца'], 'Квадрицепс', 'порядок — по подходам');
  assert.equal(un['Подходов за всё время'], 3);
  assert.equal(tot['Подходов за всё время'], 80);
  assert.equal(un['Тоннаж за всё время, кг'], 600);
  assert.equal(tot['Тоннаж за всё время, кг'], Math.round(j));
  const sum = rows.filter(x => x !== tot).reduce((a, x) => a + (x['Тоннаж за всё время, кг'] || 0), 0);
  assert.ok(Math.abs(sum - Math.round(j)) <= MUSCLE_ROWS, `Σ строк ${sum} ≈ ${Math.round(j)}`);
});

test('A1-D10 · XLSX «Упражнения»: тренировок — разных, вес — внешний и подписан, архив не входит', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const rows = sheetRows(wb, 'Упражнения'), by = n => rows.find(r => r['Упражнение'] === n);
  const nW = ex => new Set(live(W).filter(w => w.items.some(i => i.ex === ex)).map(w => w.id)).size;
  assert.equal(by('Присед со штангой')['Тренировок'], nW('Присед со штангой'));
  // «Жим от груди»: штанга — a1-01, a1-02 (a1-06 в архиве), две строки одной тренировки — одна тренировка
  const bb = by('Жим от груди · со штангой');
  assert.equal(bb['Тренировок'], 2, 'архив a1-06 не считается');
  assert.equal(+new Date(bb['Последняя']), +new Date('2026-10-12'), 'последняя — не архивная 2026-11-09');
  assert.equal(by('Боковые отведения')['Лучший внешний вес, кг'], 10, '2 гантели × 5 кг');
  assert.ok(!('Раз' in by('Присед со штангой')) && !('Лучший вес, кг' in by('Присед со штангой')));
});

test('A1-D09 · XLSX «Упражнения»: штанга и гантели — отдельные строки, все цифры строки из одной вариации', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const rows = sheetRows(wb, 'Упражнения'), by = n => rows.find(r => r['Упражнение'] === n);
  assert.equal(by('Жим от груди'), undefined, 'одной смешанной строки нет');
  const bb = by('Жим от груди · со штангой'), db = by('Жим от груди · две гантели'), amb = by('Жим от груди · с гантелями, число гантелей не указано');
  // вручную: штанга 60×8 (a1-01), 70×6 (a1-02) → лучший 70, ≈1ПМ 70·36/31 = 81,3; последний раз 3×6 · 70 кг
  assert.equal(bb['Лучший внешний вес, кг'], 70);
  near(bb['Лучшая сила ≈1ПМ'], 81.3, '≈1ПМ штанги');
  assert.equal(bb['Последний раз'], '3×6 · 70 кг');
  // гантели: 2 × 12,5 × 10 (a1-01), 2 × 14 × 10 (a1-02) → лучший 28, ≈1ПМ 28·36/27 = 37,3
  assert.equal(db['Лучший внешний вес, кг'], 28);
  near(db['Лучшая сила ≈1ПМ'], 37.3, '≈1ПМ гантелей');
  assert.equal(db['Последний раз'], '3×10 · 28 кг');
  // a1-05: 14 кг «на руку» без числа гантелей — своя строка, в лучший вес и силу не входит
  assert.equal(amb['Лучший внешний вес, кг'] ?? null, null);
  assert.equal(amb['Последний раз'], '3×10 · 14 кг — уточнить число гантелей');
  // тренажёр без номера в двух залах и гравитрон с резинкой — тоже разные вариации
  assert.ok(by('Разгибания на квадрицепс · в тренажёре, Зал A') && by('Разгибания на квадрицепс · в тренажёре, Зал B'));
  assert.ok(by('Подтягивания · в гравитроне, Зал A') && by('Подтягивания · с резинкой'));
});

test('A1-D11 · XLSX «Последний раз»: все рабочие подходы последней тренировки, без разминки', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const rows = sheetRows(wb, 'Упражнения'), by = n => rows.find(r => r['Упражнение'] === n);
  // a1-03: разминка 40 → 65×8 → 75×6 → 85×4 записями
  assert.equal(by('Присед со штангой')['Последний раз'], '65×8, 75×6, 85×4 кг');
  assert.equal(by('Подтягивания · в гравитроне, Зал A')['Последний раз'], '3×10 · помощь 25 кг');
  assert.equal(by('Планка')['Последний раз'], '3×1 мин');
  // a1-02: пирамида в sets[] — 40×10 (k: 'w', разминка) → 60×8 → 70×6 → 80×4; лучший вес — по подходам, не по записи
  const sq = sheetRows(buildWorkbook(ExcelJS(), {W: [byId['a1-02']], B, PR: {programs: [P]}, today: '2026-11-09'}), 'Упражнения').find(r => r['Упражнение'] === 'Присед со штангой');
  assert.equal(sq['Последний раз'], '60×8, 70×6, 80×4 кг');
  assert.equal(sq['Лучший внешний вес, кг'], 80);
});

test('A1-D07 · XLSX: разминка не отмечена рекордом', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const warm = sheetRows(wb, 'Журнал').find(r => r['Упражнение'] === 'Присед со штангой' && r['Вес, кг'] === 40);
  assert.equal(warm['Рекорд'] || '', '');
});

test('A1-D02 · сводка (digest): пирамида в sets[] — по рабочим подходам, а не по строке записи', () => {
  // a1-02: sets 40×10 (разминка), 60×8, 70×6, 80×4 при w: 60, r: 8 → первая точка 80×4 (≈1ПМ 87,27);
  // a1-03: 85×4 записью → 92,73; рост 92,73 / 87,27 − 1 = 6,25 %. По строке записи было бы 60×8 → +24,5 %.
  const d = digest(W, B, {}, {}, '2026-10-12', '2026-10-25'), sq = d.all.find(x => x.ex === 'Присед со штангой');
  assert.deepEqual([sq.first.w, sq.first.r], [80, 4]);
  assert.deepEqual([sq.last.w, sq.last.r], [85, 4]);
  near(sq.pct, (85 * 36 / 33) / (80 * 36 / 33) - 1, 'рост силы приседа');
});

test('A1-D02 · XLSX: ≈1ПМ пирамиды в журнале — по лучшему рабочему подходу', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  // Реестр A20: запись с отдельными подходами выгружается строкой на подход; лучший ≈1ПМ — максимум по её строкам
  const rows = sheetRows(wb, 'Журнал').filter(r => r['Упражнение'] === 'Присед со штангой' && +r['Дата'] === Date.UTC(2026, 9, 12));
  const row = {'≈1ПМ, кг': Math.max(...rows.map(r => r['≈1ПМ, кг'] || 0))};
  near(row['≈1ПМ, кг'], Math.round(e1Oracle(item('a1-02', 'Присед со штангой')) * 10) / 10, '≈1ПМ пирамиды в журнале');
});

test('A1-D05 · XLSX: архивная тренировка не входит в недели и мышцы', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const weeks = sheetRows(wb, 'Недели');
  assert.equal(weeks.reduce((a, r) => a + r['Тренировок'], 0), live(W).length);
  assert.equal(weeks.find(r => +r['Неделя с'] === Date.UTC(2026, 10, 9)), undefined);
  const chest = sheetRows(wb, 'Мышцы').find(r => r['Мышца'] === 'Грудь');
  assert.equal(chest['Тоннаж за 4 недели, кг'], Math.round(muscleTonnage(live(W), B, {}, '2026-10-13', '2026-11-09', {}).per.chest));
});

test('A1 · XLSX: тоннаж листа «Тренировки» равен тоннажу журнала, «Упражнения» — по группам', () => {
  const wb = buildWorkbook(ExcelJS(), {W, B, PR: {programs: [P]}, today: '2026-11-09'});
  const tw = sheetRows(wb, 'Тренировки');
  assert.equal(tw.reduce((a, r) => a + (r['Тоннаж, кг'] || 0), 0), W.reduce((a, w) => a + Math.round(workoutTon(w)), 0));
  const ex = Object.fromEntries(sheetRows(wb, 'Упражнения').map(r => [r['Упражнение'], r]));
  assert.equal(ex['Присед со штангой']['Лучший внешний вес, кг'], 85);
  near(ex['Присед со штангой']['Лучшая сила ≈1ПМ'], 92.7, '≈1ПМ приседа');
});

test('A1-D08 · отчёт программы: строка гравитрона показывает меньше помощи как прогресс, как и итог', () => {
  const M = reportModel(programResults(P, W, {bands: []}), planFact(P, W));
  const g = M.items.find(i => i.name === 'Подтягивания в гравитроне'), v = g.vars[0];
  assert.notEqual(v.change, 'без изменений');
  assert.match(v.change, /помощь 30 → 25 кг/);
  assert.equal(v.cls, 'up');
});
