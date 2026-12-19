// П-5 (решение владелицы 16.12): единая история гравитрона при любой величине помощи.
// Помощь — нагрузка (противовес): меньше помощи — тяжелее. Сравнение — по помощи и повторам, а не по «весу».
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groups, prsOf, prTxt} from '../../assets/js/core.js';
import {digest} from '../../assets/js/summary.js';

const G = {ex: 'Подтягивания в гравитроне', s: 3};
const wo = (id, date, items, gym = 'Зал') => ({id, date, gym, items});

test('П-5: одна карточка и один ряд при помощи 40, 30 и 20 кг', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 8, w: 40}]), wo('b', '2026-10-08', [{...G, r: 8, w: 30}]), wo('c', '2026-10-15', [{...G, r: 6, w: 20}])];
  const gs = groups(W);
  assert.equal(gs.length, 1);
  assert.equal(gs[0].series.length, 1);
  assert.deepEqual(gs[0].series[0].rows.map(r => r.aw), [40, 30, 20], 'помощь сохраняется в ряду');
  assert.ok(gs[0].series[0].rows.every(r => r.w === 0), 'противовес не считается весом в силовых расчётах');
  assert.equal(gs[0].chg, null, 'процент повторов при разной помощи не показывается');
});

test('П-5: процент повторов — только при одинаковой помощи', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 6, w: 30}]), wo('b', '2026-10-08', [{...G, r: 9, w: 30}])];
  assert.ok(Math.abs(groups(W)[0].chg - 0.5) < 1e-9);
});

test('П-5: рекорд помощи — меньше помощи на это или большее число повторов (огибающая)', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 10, w: 30}]), wo('b', '2026-10-08', [{...G, r: 8, w: 25}])];
  const pr = prsOf(W, W[1]);
  assert.equal(pr.length, 1);
  assert.deepEqual([pr[0].kind, pr[0].aw, pr[0].prev], ['assist', 25, 30]);
  assert.equal(prTxt(pr[0]), 'помощь 25 кг × 8');
});

test('П-5: меньше помощи, но и меньше повторов, чем при прежней меньшей помощи — не рекорд', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 8, w: 20}]), wo('b', '2026-10-08', [{...G, r: 10, w: 30}]), wo('c', '2026-10-15', [{...G, r: 6, w: 25}])];
  assert.deepEqual(prsOf(W, W[2]), []);
});

test('П-5: рекорд повторов — больше повторов при той же или меньшей помощи', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 8, w: 30}]), wo('b', '2026-10-08', [{...G, r: 10, w: 30}])];
  const pr = prsOf(W, W[1]);
  assert.deepEqual([pr[0].kind, pr[0].r, pr[0].prev, pr[0].aw], ['reps', 10, 8, 30]);
  assert.equal(prTxt(pr[0]), '10 повт. с помощью 30 кг');
});

test('П-5: больше помощи и больше повторов — не рекорд (легче)', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 8, w: 20}]), wo('b', '2026-10-08', [{...G, r: 12, w: 40}])];
  assert.deepEqual(prsOf(W, W[1]), []);
});

test('П-4: гравитрон в другом зале без указанного тренажёра — отдельный ряд', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 8, w: 30}], 'А'), wo('b', '2026-10-08', [{...G, r: 8, w: 20}], 'Б')];
  assert.equal(groups(W)[0].series.length, 2);
  assert.deepEqual(prsOf(W, W[1]), []);
});

test('П-5: в сводке за период процент повторов — только при одинаковой помощи', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 6, w: 30}]), wo('b', '2026-10-08', [{...G, r: 9, w: 20}])];
  const d = digest(W, [], {}, {}, '2026-10-01', '2026-10-31');
  assert.equal(d.all.filter(x => /гравитрон/i.test(x.ex)).length, 0, '6 → 9 повторов при разной помощи — не «+50 %»');
  const same = [wo('a', '2026-10-01', [{...G, r: 6, w: 30}]), wo('b', '2026-10-08', [{...G, r: 9, w: 30}])];
  assert.ok(Math.abs(digest(same, [], {}, {}, '2026-10-01', '2026-10-31').all.find(x => /гравитрон/i.test(x.ex)).pct - 0.5) < 1e-9);
});

import {assistView, seriesView, marksView} from '../../assets/js/engine-view.js';
import {readFileSync} from 'node:fs';

test('П-5: карточка гравитрона берёт прогресс и рекорды из ядра — по помощи и повторам', () => {
  const W = [wo('a', '2026-10-01', [{...G, r: 8, w: 40}]), wo('b', '2026-10-08', [{...G, r: 8, w: 30}, {...G, s: 1, r: 6, w: 25}]), wo('c', '2026-10-15', [{...G, r: 10, w: 30}])];
  const ser = groups(W)[0].series[0];
  const A = assistView(W, ser.rows);
  assert.deepEqual(A.facts.map(f => [f.kind, f.dir]), [['assist', 1], ['reps', 1], ['maxReps', 1]]);
  assert.equal(A.facts[0].text, 'подтверждённый уровень помощи на 8+ повт.: 40 → 30 кг');
  assert.deepEqual(A.records.map(r => [r.r, r.v]), [[6, 25], [8, 30], [10, 30]], 'точный рекорд — наименьшая помощь на ровно r повторов');
  assert.deepEqual(A.points.map(p => [p.date, p.as]), [['2026-10-01', 40], ['2026-10-08', 25], ['2026-10-15', 30]]);
  assert.equal(A.prelim, true, 'тренажёр не указан — сравнение предварительное');
  const P = assistView(W, ser.rows, {from: '2026-10-08', to: '2026-10-15'});
  assert.equal(P.points.length, 2, 'период ограничивает точки и факты');
});

test('П-5: карточка упражнения подключена к ядру для гравитрона', () => {
  const app = readFileSync(new URL('../../assets/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /const strengthDetail=createStrengthDetail\(/, 'приложение подключает карточку');
  const src = readFileSync(new URL('../../assets/js/strength-detail-ui.js', import.meta.url), 'utf8');
  assert.match(src, /const SV=cs\?seriesView\(W,rs,\{from:gF,to:gT\}\):null,AV=SV&&cs\.rows\.some\(r=>r\.asW\)\?SV:null/);
  assert.match(src, /const MK=marksView\(W,all,\{from:gF,to:gT\}\)/, 'отметки смены условий П-6 — в карточке');
  assert.match(src, /AV\?assistHTML\(AV\):insightHTML\(g,rsP\)/);
  assert.doesNotMatch(src, /r\.asW\?`помощь \$\{fmt/, 'ряды больше не делятся по величине помощи');
});

test('П-6: отметка смены условий — вес, повторения и изменение рядом, без общего вывода', () => {
  const B = {ex: 'Болгарские выпады', wt: 'arm', nd: 2, s: 3};
  const W = [wo('a', '2026-10-01', [{...B, r: 10, w: 6}]), wo('b', '2026-10-08', [{...B, r: 10, w: 6, n: 'со степа'}])];
  const g = groups(W)[0], M = marksView(W, g.rows);
  assert.equal(M.length, 1);
  assert.equal(M[0].date, '2026-10-08');
  assert.deepEqual(M[0].lines, ['Рабочий вес: 12 → 12 кг', 'Повторения: 10 → 10', 'Добавлен степ (больше амплитуда)']);
  assert.deepEqual(marksView(W, g.rows, {from: '2026-10-09', to: '2026-10-31'}), [], 'период ограничивает отметки');
});

test('Огибающая рекордов: больше веса на большее число повторов видна рядом с точным рекордом', () => {
  const P = {ex: 'Жим ногами 45°', mc: 'qa', s: 3};
  const W = [wo('a', '2026-10-01', [{...P, r: 8, w: 100}]), wo('b', '2026-10-08', [{...P, r: 10, w: 110}])];
  const V = seriesView(W, groups(W)[0].series[0].rows);
  assert.deepEqual(V.records.map(r => [r.r, r.v]), [[8, 100], [10, 110]], 'точные рекорды R(r)');
  assert.deepEqual(V.env.map(e => [e.r, e.v, e.exactAt]), [[8, 110, 10], [10, 110, 10]], 'E(8) = 110 кг, достигнуто на 10 повторах');
  assert.equal(V.prelim, false, 'тренажёр с номером — сравнение подтверждённое');
});
