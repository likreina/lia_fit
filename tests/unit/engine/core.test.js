// Регрессионные тесты ядра (этап 3). Только синтетические данные. Номера — по решениям П-1…П-12 и CALC-SPEC.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rec, S} from './fx.js';
import {loadOf, loadText, tonnage, tonnageSummary, avgSetTonnage, repsOf} from '../../../assets/js/engine/load.js';
import {historyKey, compareKey, resOf, programMatch} from '../../../assets/js/engine/identity.js';
import {splitVid, familyEq} from '../../../assets/js/engine/catalog-map.js';
import {buildHistories} from '../../../assets/js/engine/history.js';
import {envelope, exactRecords, e1rmOf, e1rmOfPt, brzycki, progressFacts, markLines, assistFacts, scopeSessions, sessionStats} from '../../../assets/js/engine/metrics.js';
import {recommend, stepsFor, snapSafe, nextUp, nextDown} from '../../../assets/js/engine/recommend.js';
import {creditRow, creditDay} from '../../../assets/js/engine/credit.js';

const one = (recs, ctx) => { const H = buildHistories(recs, ctx); assert.equal(H.size, 1, 'одна история'); return [...H.values()][0]; };
const g1 = h => [...h.groups.values()];
const L0 = x => loadOf(x, x.sets[0]);

// ---------- П-2. Нагрузка: двусторонние и односторонние, без двойного умножения
test('L1 две гантели в двустороннем: L = сумма, подпись «на гантель · всего»', () => {
  const x = rec({wt: 'arm', nd: 2, w: 8, s: 3, r: 10});
  assert.equal(L0(x).v, 16);
  assert.equal(loadText(x, x.sets[0]), '8 кг на гантель · всего 16 кг');
  assert.equal(tonnage(x).kg, 16 * 10 * 3);
});
test('L2 одна рука за повтор (тяга гантели одной рукой): L = вес гантели, повторы по сторонам', () => {
  const x = rec({fid: 'bent_row', limbs: 'each', wt: 'arm', nd: 1, w: 12, s: 3, r: 10});
  assert.equal(L0(x).v, 12);
  assert.equal(loadText(x, x.sets[0]), '12 кг · на каждую сторону');
  assert.equal(tonnage(x).kg, 12 * 10 * 2 * 3);
});
test('L3 выпады с двумя гантелями: L = весь несомый вес, повторы на каждую ногу', () => {
  const x = rec({fid: 'lunge', limbs: 'carry', wt: 'arm', nd: 2, w: 6, s: 2, r: 10});
  assert.equal(L0(x).v, 12); assert.equal(tonnage(x).kg, 12 * 10 * 2 * 2);
});
test('L4 выпады, число гантелей неизвестно: диапазон, а не молчаливое ×1', () => {
  const x = rec({fid: 'bulgarian', limbs: 'carry', wt: 'arm', nd: null, w: 8, s: 3, r: 10});
  assert.deepEqual([L0(x).exact, L0(x).lo, L0(x).hi, L0(x).why], [false, 8, 16, 'nd']);
  const t = tonnage(x); assert.equal(t.kg, null); assert.equal(t.kgLo, 8 * 10 * 2 * 3); assert.equal(t.kgHi, 16 * 10 * 2 * 3);
});
test('L5 повторения записаны всего (поочерёдно): 20 всего = 10 на сторону, тоннаж не удваивается', () => {
  const x = rec({fid: 'curl', limbs: 'each', wt: 'arm', nd: 2, w: 8, s: 1, r: 20, repsMode: 'total'});
  assert.deepEqual(repsOf(x, x.sets[0]).map(p => p.r), [10, 10]);
  assert.equal(tonnage(x).kg, 8 * 20);
});
test('L6 только одна сторона', () => {
  const x = rec({fid: 'bent_row', limbs: 'each', wt: 'arm', nd: 1, sets: S([10, 12, {side: 'L'}])});
  assert.equal(tonnage(x).kg, 10 * 12);
});
test('L7 разные повторы слева и справа', () => {
  const x = rec({fid: 'lunge', limbs: 'carry', wt: 'arm', nd: 2, sets: S([5, 0, {rL: 10, rR: 8}])});
  assert.equal(tonnage(x).kg, 10 * 18);
  const h = one([x]), R = exactRecords(h.sessions); assert.equal(R.get(10).v, 10); assert.equal(R.get(8).v, 10);
});
test('L8 вес на ногу: L на ногу × повторы по ногам, без ×nd', () => {
  const x = rec({fid: 'single_leg_press_free', limbs: 'each', wt: 'leg', nd: 2, w: 20, s: 1, r: 10});
  assert.equal(L0(x).v, 20); assert.equal(tonnage(x).kg, 20 * 20);
});
test('L9 штанга: с грифом — как записано; блины без веса грифа — не предполагается', () => {
  const a = rec({eq: 'bb', wt: 'bar', w: 60}), b = rec({eq: 'bb', wt: 'plates', w: 40}), c = rec({eq: 'bb', wt: 'plates', w: 40, gym: 'Зал Б'});
  assert.equal(L0(a).v, 60);
  assert.deepEqual([L0(b).exact, L0(b).why, L0(b).hi], [false, 'bar', null]);
  assert.equal(loadOf(c, c.sets[0], {bars: {'Зал Б:bb': 20}}).v, 60);
});
test('L10 Смит, рычажный под блины, блок: единицы записи, не смешиваются с кг', () => {
  const sm = rec({eq: 'sm', wt: 'reading', w: 40, s: 2, r: 10}), fr = rec({eq: 'db', wt: 'total', w: 10, s: 1, r: 10});
  assert.equal(L0(sm).unit, 'rec'); assert.equal(loadText(sm, sm.sets[0]), '40 по записи тренажёра');
  const t = tonnageSummary([sm, fr]); assert.equal(t.exact, 100); assert.equal(t.machineRec, 800);
});
test('L11 тренажёр с калибровкой: кг = база + k × показание', () => {
  const x = rec({eq: 'stack', machine: 'M1', wt: 'reading', w: 10});
  const L = loadOf(x, x.sets[0], {machines: {M1: {k: 2.5, base: 5}}}); assert.deepEqual([L.unit, L.v], ['kg', 30]);
});
test('L12 свой вес: тоннаж null (не 0); отягощение — внешний вес', () => {
  const bw = rec({fid: 'pullup', eq: 'bw', wt: 'bw', w: null}), ad = rec({fid: 'pullup', eq: 'bw', wt: 'added', w: 5, s: 1, r: 5});
  const t = tonnage(bw); assert.equal(t.kg, null); assert.equal(t.noExt, true);
  assert.equal(tonnage(ad).kg, 25);
  assert.equal(tonnageSummary([bw, ad]).noExtRecs, 1);
});
test('L13 средний тоннаж подхода: только точные подходы, иначе диапазон', () => {
  const a = rec({w: 10, s: 2, r: 10}); assert.equal(avgSetTonnage(a).v, 100);
  const b = rec({fid: 'lunge', limbs: 'carry', wt: 'arm', nd: null, w: 5, s: 2, r: 10});
  const m = avgSetTonnage(b); assert.equal(m.v, null); assert.equal(m.lo, 100); assert.equal(m.hi, 200);
});

// ---------- П-1. Идентичность: одна история при смене амплитуды, техники, оборудования
test('I1 глубокий и обычный присед — одна история, две группы, отметка «Амплитуда увеличена»', () => {
  const a = rec({fid: 'squat', eq: 'sm', date: '2030-02-01'}), b = rec({fid: 'squat', eq: 'sm', date: '2030-02-08', cond: {rom: 'deep'}});
  const h = one([a, b]); assert.equal(h.groups.size, 2); assert.equal(h.marks.length, 1);
  assert.deepEqual(h.marks[0].changes.map(c => c.text), ['Амплитуда увеличена']);
});
test('I2 отжимания от пола и от возвышения — одна история (vid справочника раскладывается на условия)', () => {
  const f = splitVid('pushup', 'floor'), e = splitVid('pushup', 'elev');
  const a = rec({fid: 'pushup', eq: f.eq, cond: f.cond, wt: 'bw', w: null, date: '2030-02-01'}), b = rec({fid: 'pushup', eq: e.eq, cond: e.cond, wt: 'bw', w: null, date: '2030-02-02'});
  const h = one([a, b]); assert.equal(h.groups.size, 2); assert.match(h.marks[0].changes[0].text, /Положение: от пола → от возвышения/);
});
test('I3 тяга гантели одной и двумя руками — одна история, разные группы', () => {
  const s1 = splitVid('bent_row', 'db1'), s2 = splitVid('bent_row', 'db2');
  assert.deepEqual([s1.eq, s1.limbs, s2.eq, s2.nd], ['db', 'each', 'db', 2]);
  const a = rec({fid: 'bent_row', eq: 'db', limbs: 'each', date: '2030-02-01'}), b = rec({fid: 'bent_row', eq: 'db', limbs: 'both', date: '2030-02-02'});
  assert.equal(one([a, b]).groups.size, 2);
});
test('I4 смена оборудования — одна история, отдельный анализ сопротивления', () => {
  const a = rec({fid: 'squat', eq: 'bb', date: '2030-02-01'}), b = rec({fid: 'squat', eq: 'sm', date: '2030-02-02'});
  const h = one([a, b]); assert.equal(h.groups.size, 2); assert.equal(h.marks[0].changes[0].text, 'Оборудование: штанга → Смит');
});
test('I5 вес, способ записи и число гантелей не входят в ключи', () => {
  const a = rec({w: 10, wt: 'arm', nd: 2}), b = rec({w: 22.5, wt: 'sum'});
  assert.equal(historyKey(a), historyKey(b)); assert.equal(compareKey(a), compareKey(b));
});

// ---------- П-4. Уровни сопоставимости
test('C1 свободные веса в разных залах — одна группа, подтверждено', () => {
  const a = rec({gym: 'Зал А'}), b = rec({gym: 'Зал Б'});
  assert.equal(compareKey(a), compareKey(b)); assert.equal(resOf(a).level, 'confirmed');
});
test('C2 тренажёр без id: в одном зале — предположительно тот же, в другом — несопоставимо', () => {
  const a = rec({eq: 'stack', gym: 'Зал А'}), b = rec({eq: 'stack', gym: 'Зал А'}), c = rec({eq: 'stack', gym: 'Зал Б'});
  assert.equal(resOf(a).level, 'presumed'); assert.equal(compareKey(a), compareKey(b)); assert.notEqual(compareKey(a), compareKey(c));
});
test('C3 тренажёр с id и объявленная эквивалентность — подтверждено', () => {
  const a = rec({eq: 'stack', machine: 'M1', gym: 'Зал А'}), b = rec({eq: 'stack', machine: 'M2', gym: 'Зал Б'});
  const ctx = {machines: {M1: {eq: 'rowA'}, M2: {eq: 'rowA'}}};
  assert.equal(compareKey(a, ctx), compareKey(b, ctx)); assert.equal(resOf(a, ctx).level, 'confirmed');
});
test('C4 смена тренажёра: история сохраняется, сопротивление отдельно', () => {
  const a = rec({fid: 'seated_row', eq: 'stack', machine: 'M1', date: '2030-03-01'}), b = rec({fid: 'seated_row', eq: 'stack', machine: 'M2', date: '2030-03-02'});
  const h = one([a, b]); assert.equal(h.groups.size, 2); assert.equal(h.marks[0].changes[0].text, 'Другой тренажёр');
});

// ---------- П-3. Зачёт программы: эквивалентность по семейству; подходы, упражнение и условия раздельно
const plan = o => ({fid: 'seated_row', eq: 'cb', s: 3, r: 10, ...o});
test('P1 тяга к поясу: блок и рычажный — эквивалентны для зачёта', () => {
  assert.equal(familyEq('seated_row', 'cb', 'lever'), true);
  const m = programMatch(plan(), rec({fid: 'seated_row', eq: 'lever'})); assert.deepEqual([m.kind, m.assigned], ['equivalent', true]);
});
test('P2 присед: Смит вместо штанги — другой вариант, назначенное не выполнено, подходы засчитаны', () => {
  assert.equal(familyEq('squat', 'bb', 'sm'), false);
  const c = creditRow(plan({fid: 'squat', eq: 'bb'}), [rec({fid: 'squat', eq: 'sm', s: 3, r: 10})]);
  assert.equal(c.status, 'partial'); assert.equal(c.sets.done, 3); assert.equal(c.exercise.assigned, false);
  assert.match(c.text, /другое оборудование: Смит вместо штанга/);
});
test('P3 вариант, разрешённый тренером', () => {
  const c = creditRow(plan({fid: 'squat', eq: 'bb', alt: [{fid: 'squat', eq: 'sm'}]}), [rec({fid: 'squat', eq: 'sm'})]);
  assert.equal(c.status, 'full'); assert.match(c.text, /разрешённый тренером/);
});
test('P4 замена, подтверждённая владелицей, засчитывается как назначенное', () => {
  const c = creditRow(plan({fid: 'squat', eq: 'bb', subOk: [{fid: 'leg_press'}]}), [rec({fid: 'leg_press', eq: 'p45'})]);
  assert.equal(c.exercise.assigned, true);
});
test('P5 замена другим упражнением: работа не обнуляется, но видна', () => {
  const c = creditRow(plan({fid: 'squat', eq: 'bb'}), [rec({fid: 'leg_press', eq: 'p45', linked: true})]);
  assert.equal(c.status, 'partial'); assert.equal(c.sets.done, 3); assert.match(c.text, /замена другим упражнением/);
});
test('P6 условие тренера не выполнено — частично с конкретной причиной', () => {
  const c = creditRow(plan({fid: 'squat', eq: 'sm', req: {rom: 'deep'}}), [rec({fid: 'squat', eq: 'sm'})]);
  assert.equal(c.status, 'partial'); assert.match(c.text, /условие тренера «амплитуда: полная\/глубокая» — сделано «обычная»/);
});
test('P7 контрольный сценарий: 21 из 21 подхода — ещё не полное выполнение', () => {
  const rows = [
    creditRow(plan({s: 3, r: 6}), [rec({fid: 'seated_row', eq: 'cb', sets: S([30, 5], [30, 5], [30, 6])})]),
    ...Array.from({length: 6}, () => creditRow(plan({s: 3, r: 10}), [rec({fid: 'seated_row', eq: 'cb', s: 3, r: 10})])),
  ];
  const d = creditDay(rows);
  assert.equal(d.setsDone, 21); assert.equal(d.setsPlan, 21); assert.equal(d.full, 6); assert.equal(d.partial, 1);
  assert.match(rows[0].text, /повторения ниже плана в 2 из 3 подходов \(план 6, сделано 5–6\)/);
});
test('P8 вес ниже плана и неуточнённый вес — разные причины', () => {
  const a = creditRow(plan({fid: 'press', eq: 'db', w: 20}), [rec({wt: 'total', w: 16})]);
  assert.match(a.text, /вес по плану в 0 из 3 подходов \(план 20 кг; сделано 16, 16, 16 кг\)/);
  const b = creditRow(plan({fid: 'lunge', eq: 'db', w: 20}), [rec({fid: 'lunge', limbs: 'carry', wt: 'arm', nd: null, w: 10})]);
  assert.match(b.text, /вес требует уточнения/);
});

// ---------- П-5. Гравитрон
const grav = (date, a, r = 8) => rec({fid: 'pullup', eq: 'gravitron', wt: 'assist', date, machine: 'G1', sets: S([a, r], [a, r])});
test('G1 меньше помощи — прогресс; тоннажа и 1ПМ нет', () => {
  const h = one([grav('2030-01-01', 40), grav('2030-01-15', 30)]);
  const f = progressFacts(g1(h)[0]); assert.equal(f[0].kind, 'assist'); assert.equal(f[0].dir, 1);
  assert.equal(tonnage(grav('2030-01-01', 40)).noExt, true); assert.equal(e1rmOf(h.sessions), null);
});
test('G2 «масса − помощь» — только приближение, масса не старше 14 дней', () => {
  const h = one([grav('2030-01-15', 30)]), s = h.sessions[0];
  assert.match(assistFacts(s, {bodyOn: () => ({kg: 60, date: '2030-01-05'})}).approx.text, /≈30 кг \(масса тела 60 кг на 2030-01-05; приближение\)/);
  assert.equal(assistFacts(s, {bodyOn: () => ({kg: 60, date: '2029-12-20'})}).approx, null);
});

// ---------- П-6. Отметки изменений: факты и качественные пояснения без вердикта
test('M1 «Рабочий вес: 12,5 → 15 кг (+20%) · Повторения: 10 → 10 · Амплитуда увеличена»', () => {
  const a = rec({fid: 'rdl', date: '2030-04-01', w: 12.5, r: 10}), b = rec({fid: 'rdl', date: '2030-04-08', w: 15, r: 10, cond: {rom: 'deep'}});
  assert.deepEqual(markLines(one([a, b]).marks[0]), ['Рабочий вес: 12,5 → 15 кг (+20%)', 'Повторения: 10 → 10', 'Амплитуда увеличена']);
});
test('M2 несколько изменений — каждое отдельно, без общего вывода', () => {
  const a = rec({fid: 'bulgarian', limbs: 'carry', date: '2030-04-01'}), b = rec({fid: 'bulgarian', limbs: 'carry', date: '2030-04-08', cond: {st: 1, sp: 1}});
  const L = markLines(one([a, b]).marks[0]);
  assert.ok(L.includes('Добавлен степ (больше амплитуда)')); assert.ok(L.includes('Добавлена опора рукой'));
  assert.ok(L.includes('Изменилось несколько условий — общий вывод о силе не делается'));
});
test('M3 смена оборудования — без процента', () => {
  const a = rec({fid: 'squat', eq: 'bb', wt: 'bar', w: 40, date: '2030-04-01'}), b = rec({fid: 'squat', eq: 'sm', wt: 'reading', w: 50, date: '2030-04-02'});
  assert.equal(markLines(one([a, b]).marks[0])[0], 'Рабочий вес: 40 → 50 (ед. тренажёра)');
});

// ---------- П-7 / П-8. Рекомендация: четыре значения, шаги снаряда, округление
const DB = {equip: {db: {weights: [6, 7, 8, 9, 10, 12, 14]}}, today: '2030-05-10'};
const grp = (recs, ctx = DB) => g1(one(recs, ctx))[0];
const row = (date, w, reps, x = {}) => rec({fid: 'press', eq: 'db', wt: 'arm', nd: 2, date, sets: reps.map(r => ({w, r, ...x})), ...x.rec});
test('R1 диапазон выполнен в верхней границе — следующий доступный вес; автозаполнение = рекомендация', () => {
  const o = recommend(grp([row('2030-05-08', 8, [12, 12, 12])]), {rLo: 8, rHi: 12, sets: 3}, DB);
  assert.equal(o.prev.w, 8); assert.equal(o.rec.v, 9); assert.deepEqual([o.autofill.v, o.autofill.source], [9, 'recommendation']);
  assert.match(o.rec.basis, /следующий доступный вес/);
});
test('R2 диапазон не добран — остаться; рекомендация и предыдущий вес совпадают', () => {
  const o = recommend(grp([row('2030-05-08', 8, [12, 10, 9])]), {rLo: 8, rHi: 12, sets: 3}, DB);
  assert.equal(o.rec.v, 8); assert.match(o.rec.basis, /добирать повторения/);
});
test('R3 фиксированные повторения: одного выполнения мало, двух подряд — достаточно', () => {
  const p = {rLo: 10, sets: 3};
  assert.equal(recommend(grp([row('2030-05-08', 8, [10, 10, 10])]), p, DB).rec.rule, 'stay');
  assert.equal(recommend(grp([row('2030-05-01', 8, [10, 10, 10]), row('2030-05-08', 8, [10, 10, 10])]), p, DB).rec.v, 9);
});
test('R4 фиксированные повторения с запасом ≥2 — повышение', () => {
  const o = recommend(grp([row('2030-05-08', 8, [10, 10, 10], {rir: 2})]), {rLo: 10, sets: 3}, DB); assert.equal(o.rec.v, 9);
});
test('R5 вес тренера никогда не заменяется автоматически', () => {
  const o = recommend(grp([row('2030-05-08', 8, [12, 12, 12])]), {rLo: 8, rHi: 12, sets: 3, w: 8, fixedW: true}, DB);
  assert.deepEqual([o.autofill.v, o.autofill.source], [8, 'coach']); assert.equal(o.rec.v, 9); assert.match(o.notes[0], /вес тренера не заменяется/);
});
test('R6 ручной ввод сохраняется', () => {
  const o = recommend(grp([row('2030-05-08', 8, [12, 12, 12])]), {rLo: 8, rHi: 12, sets: 3}, {...DB, manual: 7});
  assert.deepEqual([o.autofill.v, o.autofill.source], [7, 'manual']);
});
test('R7 тренажёр не подтверждён — повышение предварительное, автозаполнение = предыдущий вес', () => {
  const ctx = {equip: {stack: {step: 5}}, today: '2030-05-10'};
  const o = recommend(grp([rec({fid: 'seated_row', eq: 'stack', wt: 'reading', date: '2030-05-08', sets: S([40, 12], [40, 12], [40, 12])})], ctx), {rLo: 8, rHi: 12, sets: 3}, ctx);
  assert.equal(o.rec.v, 45); assert.equal(o.rec.prelim, true); assert.deepEqual([o.autofill.v, o.autofill.source], [40, 'previous']);
});
test('R8 перерыв больше 21 дня — вес не повышается', () => {
  const o = recommend(grp([row('2030-04-01', 8, [12, 12, 12])]), {rLo: 8, rHi: 12, sets: 3}, DB); assert.match(o.rec.basis, /перерыв 39 дн/);
});
test('R9 выполнены не все рабочие подходы — вес не повышается', () => {
  const o = recommend(grp([row('2030-05-08', 8, [12, 12])]), {rLo: 8, rHi: 12, sets: 3}, DB); assert.match(o.rec.basis, /2 из 3/);
});
test('R10 пирамида: оцениваются только подходы на верхнем весе', () => {
  const x = rec({fid: 'press', eq: 'db', wt: 'arm', nd: 2, date: '2030-05-08', sets: S([6, 15], [7, 12], [8, 12], [8, 12])});
  const o = recommend(grp([x]), {rLo: 8, rHi: 12, sets: 2}, DB); assert.equal(o.prev.w, 8); assert.equal(o.rec.v, 9);
});
test('R11 смена условий: прошлый результат — только справка', () => {
  const H = buildHistories([row('2030-05-08', 8, [12, 12, 12])], DB);
  const o = recommend(null, {rLo: 8, rHi: 12, sets: 3}, {...DB, other: g1([...H.values()][0])});
  assert.equal(o.autofill.source, 'none'); assert.match(o.notes[0], /только для справки, вес не переносится/);
});
test('R12 шаг снаряда неизвестен — просьба указать, без выдуманного шага', () => {
  const ctx = {today: '2030-05-10'};
  const o = recommend(grp([row('2030-05-08', 8, [12, 12, 12])], ctx), {rLo: 8, rHi: 12, sets: 3}, ctx);
  assert.equal(o.rec.v, null); assert.equal(o.rec.ask, true); assert.equal(stepsFor(rec({}), {}).kind, 'unknown');
});
test('R13 помощь гравитрона: следующее меньшее значение; округление расчёта — к большей помощи', () => {
  const st = {kind: 'list', weights: [10, 15, 20, 25, 30]};
  assert.equal(nextDown(25, st), 20); assert.equal(snapSafe(22, st, true), 25); assert.equal(snapSafe(22, st, false), 20);
  const ctx = {equip: {gravitron: {weights: st.weights}}, today: '2030-05-10'};
  const g = grp([rec({fid: 'pullup', eq: 'gravitron', machine: 'G1', wt: 'assist', date: '2030-05-08', sets: S([25, 8], [25, 8])})], ctx);
  assert.equal(recommend(g, {rLo: 6, rHi: 8, sets: 2}, ctx).rec.v, 20);
});
test('R14 шаг в способе записи (вес одной гантели); записанные значения не меняются', () => {
  const x = row('2030-05-08', 8.5, [12, 12, 12]), before = JSON.stringify(x);
  const o = recommend(grp([x]), {rLo: 8, rHi: 12, sets: 3}, DB);
  assert.equal(o.rec.v, 9); assert.equal(JSON.stringify(x), before); assert.equal(nextUp(8.5, {kind: 'step', step: 2.5}), 10);
});
test('R15 подходы до отказа — вес не повышается', () => {
  const o = recommend(grp([row('2030-05-08', 8, [12, 12, 12], {rir: 0})]), {rLo: 8, rHi: 12, sets: 3}, DB); assert.match(o.rec.basis, /до отказа/);
});

// ---------- П-9. Архив, области рекордов, исключение
test('A1 исторический импорт: в рекордах «за всё время» — да, в рабочем весе — нет', () => {
  const old = rec({date: '2024-01-01', w: 20, r: 10, arch: true}), now = rec({date: '2030-05-08', w: 14, r: 10});
  const H = buildHistories([old, now], {scope: 'all'}), S0 = [...H.values()][0].sessions;
  assert.equal(envelope(scopeSessions(S0, {scope: 'all'}))[0].v, 20);
  assert.equal(envelope(scopeSessions(S0, {scope: 'current'}))[0].v, 14);
  const o = recommend(g1([...H.values()][0])[0], {rLo: 8, rHi: 12, sets: 3}, {equip: {db: {step: 1}}, today: '2030-05-10'});
  assert.equal(o.prev.w, 14);
});
test('A2 исключённое из аналитики не входит ни в одну область, но запись не удаляется', () => {
  const a = rec({w: 50, excl: true}), b = rec({w: 10});
  const H = buildHistories([a, b], {scope: 'all'}); assert.equal([...H.values()][0].sessions.length, 1);
});
test('A3 рекорды периода и программы', () => {
  const recs = [rec({date: '2030-01-10', w: 10, wid: 'a'}), rec({date: '2030-02-10', w: 12, wid: 'b'}), rec({date: '2030-03-10', w: 11, wid: 'c'})];
  const S0 = one(recs).sessions;
  assert.equal(envelope(scopeSessions(S0, {scope: 'period', from: '2030-03-01', to: '2030-03-31'}))[0].v, 11);
  assert.equal(envelope(scopeSessions(S0, {scope: 'program', wids: new Set(['a', 'c'])}))[0].v, 11);
});

// ---------- П-11. Свой вес
test('B1 свой вес: повторения, лучший подход, удержание; ноль тоннажа — не ноль работы', () => {
  const a = rec({fid: 'plank', eq: 'bw', wt: 'bw', w: null, date: '2030-01-01', sets: S([null, 1, {t: 40}])}), b = rec({fid: 'plank', eq: 'bw', wt: 'bw', w: null, date: '2030-01-08', sets: S([null, 1, {t: 60}])});
  const f = progressFacts(g1(one([a, b]))[0]); assert.ok(f.some(x => x.text === 'удержание: 40 → 60 с' && x.dir === 1));
  const c = rec({fid: 'pushup', eq: 'bw', wt: 'bw', w: null, date: '2030-01-01', sets: S([null, 8], [null, 8])}), d = rec({fid: 'pushup', eq: 'bw', wt: 'bw', w: null, date: '2030-01-08', sets: S([null, 10], [null, 9])});
  const g = progressFacts(g1(one([c, d]))[0]); assert.ok(g.some(x => x.text === 'повторений всего: 16 → 19'));
});

// ---------- Прогресс: независимые показатели
test('E1 Brzycki только для 1–10 повторений', () => { assert.equal(brzycki(100, 11), null); assert.equal(brzycki(100, 0), null); assert.equal(Math.round(brzycki(100, 10)), 133); });
test('E2 без RIR — «оценка по выполненному подходу»; с RIR — по повторам до отказа', () => {
  const L = {kind: 'ext', unit: 'kg', v: 50, exact: true};
  assert.equal(e1rmOfPt({L, r: 8}).basis, 'оценка по выполненному подходу');
  const x = e1rmOfPt({L, r: 8, rir: 2}); assert.equal(Math.round(x.v), Math.round(brzycki(50, 10))); assert.match(x.basis, /запаса 2/);
  assert.equal(e1rmOfPt({L, r: 9, rir: 3}), null);
});
test('E3 отсутствие попытки на какое-то число повторений — не снижение', () => {
  const a = rec({date: '2030-01-01', sets: S([50, 8])}), b = rec({date: '2030-01-08', sets: S([45, 12])});
  const f = progressFacts(g1(one([a, b]))[0]);
  assert.ok(!f.some(x => x.kind === 'weight' && x.dir === -1));
});
test('E4 одна и та же группа: сравнение веса на одинаковом числе повторений', () => {
  const a = rec({date: '2030-01-01', sets: S([40, 8])}), b = rec({date: '2030-01-08', sets: S([45, 8])});
  assert.ok(progressFacts(g1(one([a, b]))[0]).some(x => x.text === '8 повт.: 40 → 45 кг' && x.dir === 1));
});
test('E5 сессия: показатели отдельно, тоннаж null при неуточнённых', () => {
  const x = rec({fid: 'lunge', limbs: 'carry', wt: 'arm', nd: null, w: 8});
  assert.equal(sessionStats(one([x]).sessions[0]).tonnageKg, null);
});
test('P9 15.12: в записи «резинка», в названии — Смит: причина названа как вероятная ошибка записи', () => {
  const c = creditRow(plan({fid: 'squat', eq: 'sm'}), [rec({fid: 'squat', eq: 'band', nameEq: 'sm'})]);
  assert.equal(c.status, 'partial'); assert.match(c.text, /похоже на ошибку записи/);
});
test('E6 оценка 1ПМ не считается в единицах показаний тренажёра', () => {
  const a = rec({fid: 'leg_curl', eq: 'stack', wt: 'reading', date: '2030-06-01', sets: S([20, 8])}), b = rec({fid: 'leg_curl', eq: 'stack', wt: 'reading', date: '2030-06-08', sets: S([25, 8])});
  const f = progressFacts(g1(one([a, b]))[0]); assert.ok(!f.some(x => x.kind === 'e1rm')); assert.ok(f.some(x => x.text === '8 повт.: 20 → 25 (ед. тренажёра)'));
});
test('M4 показания разных тренажёров (лёжа → сидя) — без процента; одинаковый вес — без «0%»', () => {
  const a = rec({fid: 'leg_curl', eq: 'stack', wt: 'reading', date: '2030-06-01', cond: {pos: 'lying'}, sets: S([20, 8])}), b = rec({fid: 'leg_curl', eq: 'stack', wt: 'reading', date: '2030-06-08', cond: {pos: 'seated'}, sets: S([30, 8])});
  assert.equal(markLines(one([a, b]).marks[0])[0], 'Рабочий вес: 20 → 30 (ед. тренажёра)');
  const c = rec({fid: 'rdl', date: '2030-06-01', w: 20}), d = rec({fid: 'rdl', date: '2030-06-08', w: 20, cond: {rom: 'deep'}});
  assert.equal(markLines(one([c, d]).marks[0])[0], 'Рабочий вес: 20 → 20 кг');
});
test('G3 гравитрон: разные повторения — факт о помощи и о повторениях отдельно', () => {
  const a = rec({fid: 'pullup', eq: 'gravitron', wt: 'assist', machine: 'G1', date: '2030-01-01', sets: S([40, 6], [40, 6])}), b = rec({fid: 'pullup', eq: 'gravitron', wt: 'assist', machine: 'G1', date: '2030-01-15', sets: S([35, 8], [35, 8])});
  const f = progressFacts(g1(one([a, b]))[0]);
  assert.ok(f.some(x => x.kind === 'assist' && /помощ.*40 → 35/.test(x.text) && x.dir === 1)); assert.ok(f.some(x => x.text === 'повторений всего: 12 → 16'));
});

test('T1 тексты: числительные согласуются («все 3 подхода», «5 записей»)', async () => {
  const {pl} = await import('../../../assets/js/engine/load.js');
  assert.deepEqual([1, 3, 5, 11, 21, 22, 112].map(k => pl(k, 'подход', 'подхода', 'подходов')), ['подход', 'подхода', 'подходов', 'подходов', 'подход', 'подхода', 'подходов']);
  const o = recommend(grp([row('2030-05-08', 8, [12, 12, 12])]), {rLo: 8, rHi: 12, sets: 3}, DB);
  assert.match(o.rec.basis, /все 3 подхода на 8/);
});

// ---------- Замечания проверки этапа 3 (16.12): воспроизводящие регрессии
test('V1 прогресс по огибающей: 3×15×20 → 3×12×25 — вес на 12+ вырос на 25%, тоннаж тот же, повторений меньше, 1ПМ не определён', () => {
  const a = rec({date: '2030-06-01', sets: S([20, 15], [20, 15], [20, 15])}), b = rec({date: '2030-06-08', sets: S([25, 12], [25, 12], [25, 12])});
  const f = progressFacts(g1(one([a, b]))[0]), T = f.map(x => x.text);
  assert.ok(f.some(x => x.kind === 'weight' && x.dir === 1 && x.text === 'подтверждённый рабочий вес на 12+ повт.: 20 → 25 кг (+25%)'), T.join(' | '));
  assert.ok(T.includes('тоннаж не изменился: 900 кг'));
  assert.ok(f.some(x => x.text === 'повторений всего: 45 → 36' && x.dir === -1));
  assert.ok(f.some(x => x.kind === 'e1rm' && x.dir === 0 && /не определён/.test(x.text)));
});
test('V2 пирамида: повторения на верхнем весе считаются только по подходам на этом весе', () => {
  const a = rec({date: '2030-06-01', sets: S([10, 12], [10, 12], [20, 8])}), b = rec({date: '2030-06-08', sets: S([10, 12], [10, 12], [20, 10])});
  const f = progressFacts(g1(one([a, b]))[0]);
  assert.ok(f.some(x => x.text === 'повторений на верхнем весе 20 кг: 8 → 10'), f.map(x => x.text).join(' | '));
  assert.ok(!f.some(x => /на верхнем весе.*32 → 34/.test(x.text)));
});
test('V3 пирамида 10×12, 10×12, 20×12 при плане 3×8–12: вес всей пирамиды не повышается, предложение по подходам', () => {
  const ctx = {equip: {bb: {step: 2.5}}, today: '2030-06-10'};
  const x = rec({fid: 'squat', eq: 'bb', date: '2030-06-08', sets: S([10, 12], [10, 12], [20, 12])});
  const o = recommend(grp([x], ctx), {rLo: 8, rHi: 12, sets: 3}, ctx);
  assert.equal(o.rec.rule, 'pyramid'); assert.equal(o.rec.v, 20); assert.doesNotMatch(o.rec.basis, /все 3/);
  assert.match(o.rec.basis, /на верхнем весе 20 1 из 3 подходов/);
  assert.deepEqual(o.rec.sets.map(s => [s.w, s.next]), [[10, 12.5], [10, 12.5], [20, 22.5]]);
  assert.deepEqual([o.autofill.source, o.autofill.sets], ['previous', [10, 10, 20]]);
});
test('V4 нагрузка: сумма двух гантелей при работе одной стороной и неизвестном числе гантелей — диапазон, не точное значение', () => {
  const x = rec({limbs: 'each', wt: 'sum', nd: null, w: 20});
  const L = loadOf(x, x.sets[0]); assert.equal(L.exact, false); assert.deepEqual([L.lo, L.hi, L.why], [10, 20, 'nd']);
  const y = rec({limbs: 'each', wt: 'sum', nd: 2, w: 20}); assert.deepEqual([loadOf(y, y.sets[0]).v, loadOf(y, y.sets[0]).exact], [10, true]);
});
test('V5 рекомендация в способе записи текущего упражнения: «всего 20» → «10 на гантель» и обратно', async () => {
  const {fromLoad, modeOf} = await import('../../../assets/js/engine/load.js');
  const ctx = {...DB, equip: {db: {weights: [8, 9, 10, 12, 14, 16, 18, 20, 22, 24]}}};
  const tot = rec({fid: 'press', eq: 'db', wt: 'total', date: '2030-05-08', sets: S([20, 12], [20, 12], [20, 12])});
  const a = recommend(grp([tot], ctx), {rLo: 8, rHi: 12, sets: 3}, {...ctx, target: {note: {wt: 'arm', nd: 2}}});
  assert.deepEqual([a.prev.w, a.prev.raw.w, a.rec.v], [10, 20, 12]);
  const arm = rec({fid: 'press', eq: 'db', wt: 'arm', nd: 2, date: '2030-05-08', sets: S([10, 12], [10, 12], [10, 12])});
  const b = recommend(grp([arm], ctx), {rLo: 8, rHi: 12, sets: 3}, {...ctx, target: {note: {wt: 'total', nd: null}}});
  assert.deepEqual([b.prev.w, b.rec.v], [20, 22]);
  // число гантелей в целевом способе неизвестно — перевод не выдумывается
  const c = recommend(grp([tot], ctx), {rLo: 8, rHi: 12, sets: 3}, {...ctx, target: {note: {wt: 'arm', nd: null}}});
  assert.deepEqual([c.rec.v, c.rec.ask, c.rec.rule], [null, true, 'convert']);
  assert.equal(fromLoad(10, modeOf(rec({limbs: 'each', wt: 'sum', nd: 2}))), 20);
  assert.equal(fromLoad(10, modeOf(rec({limbs: 'each', wt: 'sum', nd: null}))), null);
});

test('V6 зачёт веса по каждому подходу: план 3×10×20, факт 10×10, 10×10, 10×20 → подходы 3/3, повторения 3/3, вес 1/3, частично', () => {
  const c = creditRow(plan({fid: 'squat', eq: 'bb', w: 20}), [rec({fid: 'squat', eq: 'bb', wt: 'total', sets: S([10, 10], [10, 10], [20, 10])})]);
  assert.deepEqual([c.sets.done, c.sets.plan, c.reps.ok, c.reps.of, c.load.ok, c.load.of, c.status], [3, 3, 3, 3, 1, 3, 'partial']);
  assert.match(c.text, /вес по плану в 1 из 3 подходов \(план 20 кг; сделано 10, 10, 20 кг\)/);
});
test('V7 пирамида тренера: план по подходам 10/15/20, факт такой же → полностью; верхний подход легче → частично', () => {
  const p = plan({fid: 'squat', eq: 'bb', w: 20, sets: [{w: 10, r: 10}, {w: 15, r: 10}, {w: 20, r: 8}]});
  assert.equal(creditRow(p, [rec({fid: 'squat', eq: 'bb', sets: S([10, 10], [15, 10], [20, 8])})]).status, 'full');
  const c = creditRow(p, [rec({fid: 'squat', eq: 'bb', sets: S([10, 10], [15, 10], [17.5, 8])})]);
  assert.deepEqual([c.status, c.load.ok, c.load.of], ['partial', 2, 3]); assert.match(c.text, /план 10, 15, 20 кг; сделано 10, 15, 17,5 кг/);
});
test('V8 вес тренера в его способе записи: «10 кг на гантель» = «всего 20» — засчитан; «всего 16» — нет', () => {
  const p = plan({fid: 'press', eq: 'db', w: 10, wt: 'arm', nd: 2});
  assert.equal(creditRow(p, [rec({wt: 'total', s: 3, r: 10, w: 20})]).status, 'full');
  assert.equal(creditRow(p, [rec({wt: 'arm', nd: 2, s: 3, r: 10, w: 10})]).status, 'full');
  const c = creditRow(p, [rec({wt: 'total', s: 3, r: 10, w: 16})]); assert.match(c.text, /вес по плану в 0 из 3 подходов \(план 20 кг; сделано 16, 16, 16 кг\)/);
  // число гантелей у тренера неизвестно — не выдумываем, просим уточнить
  assert.match(creditRow(plan({fid: 'press', eq: 'db', w: 10, wt: 'arm', nd: null}), [rec({wt: 'total', s: 3, r: 10, w: 20})]).text, /вес требует уточнения/);
});
test('V9 компенсирующая помощь гравитрона: меньше помощи плана — засчитано, больше — нет', () => {
  const p = plan({fid: 'pullup', eq: 'gravitron', w: 30, s: 2, r: 8});
  assert.equal(creditRow(p, [grav('2030-01-01', 25)]).status, 'full');
  const c = creditRow(p, [grav('2030-01-01', 35)]); assert.equal(c.status, 'partial'); assert.match(c.text, /помощь по плану в 0 из 2 подходов \(план — не больше 30 кг помощи; сделано 35, 35 кг\)/);
});
test('V10 тренажёр: вес тренера в единицах тренажёра сравнивается только на том же тренажёре', () => {
  const p = plan({fid: 'leg_press', eq: 'p45', w: 100, machine: 'LP1'});
  assert.equal(creditRow(p, [rec({fid: 'leg_press', eq: 'p45', machine: 'LP1', s: 3, r: 10, w: 100})]).status, 'full');
  assert.match(creditRow(p, [rec({fid: 'leg_press', eq: 'p45', machine: 'LP2', s: 3, r: 10, w: 100})]).text, /вес требует уточнения/);
});
test('V11 смешанная запись: часть подходов на назначенном, часть на замене — видно и не засчитывается полностью', () => {
  const p = plan({fid: 'squat', eq: 'bb', w: 20});
  const c = creditRow(p, [rec({fid: 'squat', eq: 'bb', sets: S([20, 10], [20, 10])}), rec({fid: 'leg_press', eq: 'p45', linked: true, sets: S([60, 10])})]);
  assert.deepEqual([c.status, c.sets.done, c.exercise.assigned, c.load.ok, c.load.of], ['partial', 3, true, 2, 3]);
  assert.match(c.text, /на назначенном упражнении 2 из 3 подходов, 1 — замена другим упражнением/);
});

test('V12 вес тренера «всего 20 кг» при записи «на гантель» с двумя гантелями → в поле 10, а не 20', async () => {
  const {coachInField} = await import('../../../assets/js/engine/recommend.js');
  const coach = {rLo: 10, sets: 3, w: 20, fixedW: true, wt: 'sum', eq: 'db'};
  // есть история в способе «на гантель», две гантели
  const a = recommend(grp([row('2030-05-08', 9, [10, 10, 10])]), coach, DB);
  assert.equal(a.autofill.v, 10); assert.equal(a.autofill.source, 'coach');
  assert.match(a.autofill.why, /20 кг всего = 10 кг на гантель/);
  // без истории — способ поля из ctx.target
  const b = recommend(null, coach, {...DB, target: {eq: 'db', note: {wt: 'arm', nd: 2}}});
  assert.equal(b.autofill.v, 10);
  // число гантелей в поле неизвестно — значение не подставляется, нужно уточнение
  const c = recommend(null, coach, {...DB, target: {eq: 'db', note: {wt: 'arm', nd: null}}});
  assert.deepEqual([c.autofill.v, c.autofill.source], [null, 'coach']); assert.match(c.notes.join(' '), /нужно число гантелей/);
  // одинаковый способ — без перевода; вес тренера без способа записи — как раньше
  assert.equal(coachInField(coach, {eq: 'db', note: {wt: 'sum', nd: null}}).v, 20);
  assert.equal(coachInField({w: 8, fixedW: true}, {eq: 'db', note: {wt: 'arm', nd: 2}}).v, 8);
  // зачёт: план тренера «всего 20», запись «10 на гантель» × 2 гантели — вес выполнен
  assert.equal(creditRow(plan({fid: 'press', eq: 'db', w: 20, wt: 'sum'}), [rec({fid: 'press', eq: 'db', wt: 'arm', nd: 2, s: 3, r: 10, w: 10})]).status, 'full');
});
test('V13 гравитрон: неизвестная фактическая помощь не засчитывает назначенный вес', () => {
  const p = plan({fid: 'pullup', eq: 'gravitron', wt: 'assist', w: 30, machine: 'G1'});
  const known = creditRow(p, [rec({fid: 'pullup', eq: 'gravitron', wt: 'assist', machine: 'G1', sets: S([25, 10], [30, 10], [35, 10])})]);
  assert.deepEqual([known.load.ok, known.load.low, known.load.of], [2, 1, 3]);
  const blank = creditRow(p, [rec({fid: 'pullup', eq: 'gravitron', wt: 'assist', machine: 'G1', sets: S([null, 10], [null, 10], [null, 10])})]);
  assert.deepEqual([blank.load.ok, blank.load.unsure, blank.status], [0, 3, 'partial']);
  assert.match(blank.text, /вес требует уточнения/); assert.match(blank.load.text, /сделано \?, \?, \? кг/);
});
