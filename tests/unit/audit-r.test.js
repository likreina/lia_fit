// Контрольная приёмка 459c354, R-01…R-07: аналитика по сопоставимым рядам, вес считается один раз,
// ключ сопоставимости с залом и помощью, отрицания в условиях. Каждый тест падает на прежнем коде.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groups, prsOf, prTxt, recsOf, repProgress, csv, asExt} from '../../assets/js/core.js';
import {compKey, changeKind, paramsOfText, resolve} from '../../assets/js/exercises.js';
import {setCond} from '../../assets/js/live-core.js';
import {planFact, planWorkout, programResults, matchDayAll, reportModel} from '../../assets/js/program.js';

const wo = (id, date, items, gym = 'HM') => ({id, date, gym, items});

test('R-01: 10 кг × 8 без степа → 8 кг × 8 со степа — нигде нет «−20 % силы»', () => {
  const B = {ex: 'Болгарские выпады', wt: 'arm', nd: 2, s: 3, r: 8};
  const W = [wo('a', '2026-11-01', [{...B, w: 10, st: 0}]), wo('b', '2026-11-08', [{...B, w: 10, st: 0}]),
    wo('c', '2026-11-15', [{...B, w: 8, st: 1}])];
  const [g] = groups(W);
  assert.equal(g.series.length, 2, 'со степа и без — два ряда');
  assert.equal(g.chg, null, 'по свежему ряду (со степа) пока не с чем сравнивать');
  assert.ok(!(g.chg < 0));
  assert.deepEqual(prsOf(W, W[2]), [], 'первая запись нового ряда — не рекорд и не падение');
});

test('R-01: два синонима одного варианта — общая история, общие рекорды', () => {
  const W = [wo('a', '2026-11-01', [{ex: 'Ягодичный мост', s: 3, r: 8, w: 60}]),
    wo('b', '2026-11-08', [{ex: 'Хип-траст', s: 3, r: 8, w: 70}])];
  const G = groups(W);
  assert.equal(G.length, 1, 'одна карточка на семейство');
  assert.equal(G[0].rows.length, 2);
  assert.ok(G[0].chg > 0, 'рост считается по обеим записям');
  assert.equal(prsOf(W, W[1]).length, 1, 'рекорд сравнивается с синонимом');
});

test('R-02: две гантели по 5 кг — рекорд 10 кг, не 20, сколько бы раз ни нормализовали', () => {
  const it = {ex: 'Болгарские выпады', wt: 'arm', nd: 2, s: 3, r: 10, w: 5};
  const once = asExt(it), twice = asExt(once);
  assert.equal(once.w, 10);
  assert.equal(twice.w, 10, 'повторная нормализация не умножает вес');
  const [g] = groups([wo('a', '2026-11-01', [it])]);
  assert.deepEqual(recsOf(g.rows).map(r => r.w), [10]);
});

test('R-02: подходы на 15 повторов не дают ≈1ПМ — ни в динамике, ни в CSV', () => {
  const rows = [{date: '2026-11-01', s: 3, r: 15, w: 20}, {date: '2026-11-08', s: 3, r: 15, w: 22.5}];
  const p = repProgress(rows);
  assert.equal(p.by, 'w', 'сравнение по рабочему весу');
  assert.equal(p.e1a, null); assert.equal(p.e1z, null);
  const line = csv([wo('a', '2026-11-01', [{ex: 'Разведения ног', s: 3, r: 15, w: 20}])]).split('\r\n')[1].split(';');
  assert.equal(line[8], '', 'колонка ≈1ПМ пустая');
});

test('R-03: тренажёр без модели в двух залах — разные ряды, без прямого сравнения', () => {
  const it = {ex: 'Ягодичный мост (тренажёр)', s: 3, r: 10, w: 40};
  assert.notEqual(compKey(it, 'HM'), compKey(it, 'DDX'));
  assert.equal(compKey({...it, mc: 'm1'}, 'HM'), compKey({...it, mc: 'm1'}, 'DDX'), 'с указанным тренажёром зал не важен');
});

test('R-03: гравитрон 30 → 20 кг помощи — усложнение, не регресс', () => {
  const a = {ex: 'Подтягивания в гравитроне', s: 3, r: 8, w: 30}, b = {...a, w: 20};
  assert.equal(resolve(a).vid, 'gravitron');
  assert.equal(changeKind(a, b), 'harder');
  // П-5 (решение владелицы 16.12): история гравитрона одна при любой помощи
  assert.equal(compKey(a), compKey(b), 'разная помощь — одна история');
  const W = [wo('a', '2026-11-01', [a]), wo('b', '2026-11-08', [b])];
  const g = groups(W)[0];
  assert.equal(g.series.length, 1, 'один ряд, а не ряд на каждую помощь');
  assert.ok(!(g.chg < 0), 'меньше помощи не показывается падением');
  const pr = prsOf(W, W[1]);
  assert.equal(pr.length, 1);
  assert.equal(pr[0].kind, 'assist', 'меньше помощи на те же повторы — рекорд помощи, а не «рекорд веса»');
  assert.equal(pr[0].aw, 20);
  assert.equal(pr[0].prev, 30);
  assert.equal(prTxt(pr[0]), 'помощь 20 кг × 8');
});

test('R-03: неуточнённые 5 кг (одна или две гантели — неизвестно) не дают ложного рекорда', () => {
  const amb = {ex: 'Болгарские выпады', wt: 'arm', s: 3, r: 10, w: 5};
  const known = {...amb, nd: 1, w: 4};
  const W = [wo('a', '2026-11-01', [known]), wo('b', '2026-11-08', [amb])];
  assert.deepEqual(prsOf(W, W[1]), []);
  const [g] = groups(W);
  assert.equal(g.best, known.w * 36 / 27, 'лучший результат — только подтверждённый');
});

test('R-04: «без поддержки», «без степа» дают 0, а не 1', () => {
  assert.equal(paramsOfText('болгарские без поддержки').sp, 0);
  assert.equal(paramsOfText('болгарские без опоры').sp, 0);
  assert.equal(paramsOfText('болгарские без степа').st, 0);
  assert.equal(paramsOfText('со степа').st, 1);
  assert.equal(paramsOfText('с поддержкой').sp, 1);
});

test('R-04: со степа на пол — явный 0 сохраняется и важнее старого текста; сделанные подходы не меняются', () => {
  const s = (done) => ({w: 8, r: 10, done, k: 'n'});
  const L = [{ex: 'Болгарские выпады', v: 'со степа', wt: 'arm', nd: 2, st: 1, sets: [s(true), s(false)]}];
  const at = setCond(L, 0, 'st', 0);
  assert.equal(L[at].st, 0, 'ноль не удаляется');
  assert.equal(resolve(L[at]).p.st, 0, 'после перезагрузки текст «со степа» не включает степ обратно');
  const back = JSON.parse(JSON.stringify(L));
  assert.equal(resolve(back[at]).p.st, 0);
  assert.equal(L[0].st, 1, 'сделанный подход остался со степа');
});

import {migrate, legacyFixes} from '../../assets/js/core.js';
test('R-05: копия с болгарскими «общий вес 10 кг, две гантели» не превращается в Смит; миграция идемпотентна', () => {
  const W = [wo('a', '2026-11-01', [{ex: 'Болгарские выпады', s: 3, r: 10, w: 10, wt: 'total', nd: 2}], 'BF')];
  const [m1, ch1] = migrate(W);
  assert.equal(ch1, false);
  assert.equal(m1[0].items[0].ex, 'Болгарские выпады', 'оборудование не меняется без подтверждения');
  assert.equal(m1[0].items[0].wt, 'total', 'формат веса не меняется');
  assert.equal(m1[0].gym, 'BF');
  const [m2, ch2] = migrate(m1);
  assert.equal(ch2, false); assert.equal(m2[0], m1[0]);
  // уточнение по залам доступно, но только как отдельное действие — и с исходными значениями
  const [f, n] = legacyFixes(W);
  assert.equal(n, 1);
  assert.deepEqual(f[0].items[0].orig, {ex: 'Болгарские выпады', m: undefined, v: undefined, wt: 'total'});
});

// ---------- R-06: обязательные условия тренера ----------
const prog = items => ({weeks: 1, start: '2026-11-01', days: [{items}], done: []});
const fact = (p, W) => planFact({...p, done: W.map((w, i) => ({w: 1, d: 0, wid: w.id, date: w.date, i}))}, W);

test('R-06: «Болгарские выпады без степа» сделаны со степом — отклонение, не «выполнено»', () => {
  const p = prog([{ex: 'Болгарские выпады', src: 'Болгарские выпады без степа', plan: [{s: 3, r: 10, raw: '3×10'}]}]);
  const W = [wo('a', '2026-11-02', [{ex: 'Болгарские выпады', s: 3, r: 10, w: 8, wt: 'arm', nd: 2, st: 1}])];
  const row = fact(p, W).sessions[0].rows[0];
  assert.equal(row.st, 'dev');
  assert.ok(row.offVar && row.miss.includes('st'));
  // без степа — выполнено
  const W2 = [wo('a', '2026-11-02', [{ex: 'Болгарские выпады', s: 3, r: 10, w: 8, wt: 'arm', nd: 2, st: 0}])];
  assert.equal(fact(p, W2).sessions[0].rows[0].st, 'ok');
});

test('R-06: план 50 кг на одном тренажёре, факт 50 кг на другом — не «выполнено»', () => {
  const p = prog([{ex: 'Жим ногами', src: 'Жим ногами в тренажёре', mc: 'm1', w: 50, plan: [{s: 3, r: 10, raw: '3×10'}]}]);
  const W = [wo('a', '2026-11-02', [{ex: 'Жим ногами', s: 3, r: 10, w: 50, mc: 'm2'}])];
  const row = fact(p, W).sessions[0].rows[0];
  assert.notEqual(row.st, 'ok');
  assert.equal(row.sets.done, 3);
  assert.equal(row.sets.met, 0);
  const W2 = [wo('a', '2026-11-02', [{ex: 'Жим ногами', s: 3, r: 10, w: 50, mc: 'm1'}])];
  assert.equal(fact(p, W2).sessions[0].rows[0].st, 'ok');
});

test('R-06: общее назначение допускает любой вариант', () => {
  const p = prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 10, raw: '3×10'}]}]);
  const W = [wo('a', '2026-11-02', [{ex: 'Болгарские выпады в Смите', s: 3, r: 10, w: 20, st: 1}])];
  const row = fact(p, W).sessions[0].rows[0];
  assert.equal(row.st, 'ok');
  assert.ok(!row.offVar);
});

test('R-06: вес не переносится с другого тренажёра и не пересчитывается у помощи гравитрона', () => {
  const p = prog([{ex: 'Жим ногами', src: 'Жим ногами в тренажёре', mc: 'm1', plan: [{s: 3, r: 10, raw: '3×10'}]}]);
  const W = [wo('a', '2026-11-02', [{ex: 'Жим ногами', s: 3, r: 10, w: 120, mc: 'm2'}])];
  const [it] = planWorkout(p, {w: 1, d: 0}, W);
  assert.equal(it.w, null, '120 кг с тренажёра m2 не подставляются в план для m1');
  assert.equal(it.mc, 'm1');
  // тренажёр без номера в другом зале — другая машина
  const p2 = prog([{ex: 'Разгибание ног', plan: [{s: 3, r: 12, raw: '3×12'}]}]);
  const W2 = [wo('a', '2026-11-02', [{ex: 'Разгибание ног', s: 3, r: 12, w: 40}], 'DDX')];
  assert.equal(planWorkout(p2, {w: 1, d: 0}, W2, 'BF')[0].w, null);
  assert.equal(planWorkout(p2, {w: 1, d: 0}, W2, 'DDX')[0].w, 40);
  // гравитрон: 30 кг помощи на 8 повторов остаются 30 кг и на 12 по плану
  const p3 = prog([{ex: 'Подтягивания в гравитроне', plan: [{s: 3, r: 12, raw: '3×12'}]}]);
  const W3 = [wo('a', '2026-11-02', [{ex: 'Подтягивания в гравитроне', s: 3, r: 8, w: 30}])];
  assert.equal(planWorkout(p3, {w: 1, d: 0}, W3)[0].w, 30);
});

// ---------- R-07: несколько записей на одну строку плана ----------
test('R-07: два одинаковых назначения A и B: A = 1 подход на тренажёре + 3 со штангой, B = 2 подхода', () => {
  const A = {id: 'A', ex: 'Тяга в наклоне', plan: [{s: 4, r: 10, raw: '4×10'}]}, B = {id: 'B', ex: 'Тяга в наклоне', plan: [{s: 2, r: 10, raw: '2×10'}]};
  const p = {weeks: 1, start: '2026-11-01', days: [{items: [A, B]}], done: [{w: 1, d: 0, wid: 'a', date: '2026-11-02'}]};
  const W = [wo('a', '2026-11-02', [
    {ex: 'Тяга в наклоне в тренажёре', s: 1, r: 10, w: 40, pi: 'A'},
    {ex: 'Тяга в наклоне', s: 3, r: 10, w: 30, pi: 'A'},
    {ex: 'Тяга в наклоне', s: 2, r: 10, w: 30, pi: 'B'}])];
  const M = matchDayAll(p.days[0], W[0]);
  assert.deepEqual(M.get(0), [0, 1]);
  assert.deepEqual(M.get(1), [2]);
  const F = planFact(p, W).sessions[0];
  assert.equal(F.rows[0].sets.total, 4);
  assert.equal(F.rows[1].sets.total, 2);
  assert.deepEqual(F.extra, [], 'лишних упражнений нет');
  const R = programResults(p, W);
  assert.equal(R.items.length, 2, 'две строки отчёта — по назначениям, не одна по названию');
  assert.deepEqual(R.items.map(i => i.sets), [4, 2]);
  assert.equal(reportModel(R).items.length, 2);
});

// ---------- R-08: счётчик новых вариантов ----------
test('R-08: смена способа и возврат к прежнему варианту не считаются «освоенным новым вариантом»', () => {
  const B = {ex: 'Болгарские выпады', wt: 'arm', nd: 2, s: 3, r: 10, w: 8};
  const p = {weeks: 4, start: '2026-11-01', days: [{items: [{ex: 'Болгарские выпады', plan: [{s: 3, r: 10, raw: '3×10'}]}]}], done: []};
  const W = [wo('a', '2026-11-02', [{...B, st: 0}]), wo('b', '2026-11-09', [{...B, st: 1}]), wo('c', '2026-11-16', [{...B, st: 0}]),
    wo('d', '2026-11-23', [{...B, st: 1}]), wo('e', '2026-11-30', [{ex: 'Болгарские выпады в Смите', s: 3, r: 10, w: 20}])];
  p.done = W.map((w, i) => ({w: i + 1, d: 0, wid: w.id, date: w.date}));
  const R = programResults(p, W);
  assert.equal(R.newVars, 1, 'со степа — один раз; повторный переход и Смит (смена способа) не считаются');
});
