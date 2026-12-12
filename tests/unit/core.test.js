import {test, describe} from 'node:test';
import assert from 'node:assert/strict';
import {
  esc, num, fmt, dShort, dLong, e1, raz, sr, wtOf, wTxt, recsOf, lastTxt, badge,
  groups, csv, b64e, b64d, migrate, legacyFixes, up, applyOps,
} from '../../assets/js/core.js';

const item = (o = {}) => ({ex: 'Жим', m: false, s: 3, r: 10, w: 20, v: '', l: '', n: '', wt: 'total', ...o});
const wo = (date, items, gym = 'HM') => ({id: 'w-' + date, date, gym, items});

describe('форматирование', () => {
  test('esc экранирует HTML', () => {
    assert.equal(esc('<a href="x">\'&'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
    assert.equal(esc(null), '');
  });
  test('num понимает запятую и пустые значения', () => {
    assert.equal(num('12,5'), 12.5);
    assert.equal(num('7'), 7);
    assert.equal(num(''), null);
    assert.equal(num(null), null);
    assert.equal(num('abc'), null);
  });
  test('fmt округляет до сотых и ставит запятую', () => {
    assert.equal(fmt(12.345), '12,35');
    assert.equal(fmt(20), '20');
    assert.equal(fmt(null), '');
  });
  test('даты', () => {
    assert.equal(dShort('2026-09-16'), '16.09');
    assert.equal(dLong('2026-09-01'), '1 сентября');
    assert.equal(dLong('2026-12-31'), '31 декабря');
  });
  test('raz склоняет «раз/раза»', () => {
    assert.deepEqual([1, 2, 4, 5, 11, 12, 14, 22, 112].map(raz),
      ['раз', 'раза', 'раза', 'раз', 'раз', 'раз', 'раз', 'раза', 'раз']);
  });
  test('sr, wTxt, lastTxt', () => {
    assert.equal(sr(item()), '3×10');
    assert.equal(wTxt(item({w: 12.5, wt: 'leg'})), '12,5 кг на ногу');
    assert.equal(wTxt(item({w: null})), '');
    assert.equal(lastTxt(item({w: 5, wt: 'arm', l: 'резинка'})), '3×10 · 5 кг на руку · резинка');
  });
  test('badge показывает знак и класс', () => {
    assert.match(badge(0.25), /class="up">\+25%/);
    assert.match(badge(-0.1), /class="down">-10%/);
    assert.match(badge(0), /class="flat">0%/);
    assert.match(badge(null), /—/);
  });
});

describe('расчёты силы', () => {
  test('e1 — оценка 1ПМ по Бжицки, повторы ограничены 50', () => {
    assert.equal(e1(30, 10), 40);
    assert.equal(e1(10, 60), e1(10, 50));
    assert.ok(e1(15, 15) > e1(20, 6), '15×15 кг сильнее, чем 6×20 кг');
    assert.equal(e1(50, 1), 50);
    assert.equal(e1(0, 10), null);
    assert.equal(e1(20, 0), null);
  });
  test('wtOf: явное поле важнее эвристик', () => {
    assert.equal(wtOf({wt: 'arm', n: 'на ногу'}), 'arm');
    assert.equal(wtOf({n: 'по 5 кг на ногу'}), 'leg');
    assert.equal(wtOf({n: 'на каждую руку'}), 'arm');
    assert.equal(wtOf({ex: 'Болгарские выпады', w: 8}), 'arm');
    assert.equal(wtOf({ex: 'Болгарские выпады', w: null}), 'total');
    assert.equal(wtOf({}), 'total');
  });
  test('recsOf: лучший вес на каждое число повторов, раньшая дата при равенстве', () => {
    const rows = [
      {r: 10, w: 20, date: '2026-01-02'}, {r: 10, w: 25, date: '2026-01-05'},
      {r: 10, w: 25, date: '2026-01-03'}, {r: 8, w: 30, date: '2026-01-04'}, {r: 12, w: null, date: '2026-01-06'},
    ];
    assert.deepEqual(recsOf(rows), [{r: 8, w: 30, date: '2026-01-04'}, {r: 10, w: 25, date: '2026-01-03'}]);
  });
  test('groups собирает упражнение по всем тренировкам и считает прогресс', () => {
    const W = [
      wo('2026-01-10', [item({w: 30})], 'DDX'),
      wo('2026-01-01', [item({w: 20}), item({ex: 'Планка', w: null, r: 60})]),
      wo('2026-01-05', [item({w: 25})]),
    ];
    const G = groups(W);
    // R-01: группа — семейство упражнения; у неизвестных названий семейство — само название
    assert.deepEqual(G.map(g => g.ex), ['Жим', 'Планка']);
    const press = G[0];
    assert.deepEqual(press.rows.map(r => r.date), ['2026-01-01', '2026-01-05', '2026-01-10']);
    assert.deepEqual(press.gyms, ['HM', 'DDX']);
    assert.equal(press.weighted, true);
    assert.equal(press.first.w, 20);
    assert.equal(press.last.w, 30);
    assert.equal(press.best, e1(30, 10));
    assert.ok(Math.abs(press.chg - 0.5) < 1e-9);
    const plank = G[1];
    assert.equal(plank.weighted, false);
    assert.equal(plank.chg, null);
  });
});

describe('данные и синхронизация', () => {
  test('b64e/b64d — обратимы для кириллицы и больших строк', () => {
    const s = 'Ягодичный мост 💪 ' + 'ж'.repeat(100000);
    assert.equal(b64d(b64e(s)), s);
    assert.equal(b64d(b64e('Жим').replace(/(.{2})/g, '$1\n')), 'Жим');
  });
  test('migrate переименовывает упражнения и сообщает об изменениях', () => {
    const W = [
      wo('2026-01-01', [item({ex: 'Присед в Смите узкие ноги'})]),
      wo('2026-01-02', [item({ex: 'Молитва на пресс'})], 'DDX'),
      wo('2026-01-03', [item({ex: 'Жим одной ногой'})], 'BF'),
    ];
    // R-05: общая миграция — только переименования справочника; правила по залам — отдельно, с согласия
    const [out, changed] = migrate(W);
    assert.equal(changed, true);
    assert.deepEqual(out.map(w => w.items[0].ex), ['Присед в Смите', 'Молитва на пресс', 'Жим одной ногой']);
    assert.deepEqual(out[0].items[0].orig, {ex: 'Присед в Смите узкие ноги'}, 'исходное название сохранено');
    const [fx, n] = legacyFixes(out);
    assert.equal(n, 2);
    assert.deepEqual(fx.map(w => w.items[0].ex), ['Присед в Смите', 'Молитва на пресс, блочный тренажёр', 'Жим одной ногой, тренажёр 45° с блинами']);
    assert.equal(fx[1].items[0].m, true);
    assert.equal(fx[1].items[0].orig.ex, 'Молитва на пресс');
    assert.equal(W[0].items[0].ex, 'Присед в Смите узкие ноги', 'исходные данные не мутируются');
  });
  test('уточнение по залам: «Зал 1» → HM, правила по залу работают после переименования; общая миграция зал не трогает', () => {
    const W = [wo('2026-01-01', [item({ex: 'Молитва на пресс'})], 'Зал 1'), wo('2026-01-02', [item()], 'DDX')];
    assert.equal(migrate(W)[1], false);
    const [out, changed] = legacyFixes(W);
    assert.ok(changed > 0);
    assert.equal(out[0].gym0, 'Зал 1');
    assert.equal(out[0].gym, 'HM');
    assert.equal(out[0].items[0].ex, 'Молитва на пресс, кроссовер');
    assert.equal(out[1], W[1], 'другие залы не меняются');
    assert.equal(W[0].gym, 'Зал 1', 'исходные данные не мутируются');
  });
  test('migrate не трогает актуальные данные', () => {
    const W = [wo('2026-01-01', [item()])];
    const [out, changed] = migrate(W);
    assert.equal(changed, false);
    assert.equal(out[0], W[0]);
  });
  test('up заменяет запись по id и добавляет новую', () => {
    const l = [{id: 'a', x: 1}, {id: 'b', x: 2}];
    assert.deepEqual(up(l, {id: 'a', x: 3}), [{id: 'b', x: 2}, {id: 'a', x: 3}]);
    assert.equal(up(l, {id: 'c'}).length, 3);
  });
  test('applyOps применяет очередь операций поверх удалённого состояния', () => {
    const st = {workouts: [wo('2026-01-01', [item()])], body: [{id: 'm1', date: '2026-01-01', w: 60}]};
    const ops = [
      {t: 'up', w: wo('2026-01-02', [item()])},
      {t: 'del', id: 'w-2026-01-01'},
      {t: 'bup', m: {id: 'm2', date: '2026-01-02', w: 59}},
      {t: 'bdel', id: 'm1'},
      {t: 'unknown'},
    ];
    const r = applyOps(st, ops);
    assert.deepEqual(r.workouts.map(w => w.id), ['w-2026-01-02']);
    assert.deepEqual(r.body.map(m => m.id), ['m2']);
    assert.equal(st.workouts.length, 1, 'исходное состояние не мутируется');
  });
  test('applyOps: «all» заменяет всё, тело сохраняется, если в копии его нет', () => {
    const st = {workouts: [], body: [{id: 'm1'}]};
    assert.deepEqual(applyOps(st, [{t: 'all', list: [{id: 'x'}], body: null}]), {workouts: [{id: 'x'}], body: [{id: 'm1'}]});
    assert.deepEqual(applyOps(st, [{t: 'all', list: [], body: [{id: 'm9'}]}]).body, [{id: 'm9'}]);
  });
});

describe('экспорт CSV', () => {
  test('сортирует по дате, экранирует ; и кавычки, начинается с BOM', () => {
    const W = [
      wo('2026-02-01', [item({ex: 'Тяга; узкая', n: 'с "паузой"', wt: 'leg'})]),
      wo('2026-01-01', [item({m: true})]),
    ];
    const out = csv(W);
    assert.ok(out.startsWith('﻿'));
    const lines = out.slice(1).split('\r\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[1], '01.01.2026;HM;Жим;да;3;10;20;общий;26,7;;');
    assert.equal(lines[2], '01.02.2026;HM;"Тяга; узкая";;3;10;20;на ногу;26,7;;"с ""паузой"""');
  });
});

import {niceTicks} from '../../assets/js/core.js';

describe('деления осей графиков', () => {
  test('повторы — только целые круглые деления', () => {
    const t = niceTicks(7.3, 12.6, 5, true);
    assert.ok(t.ticks.every(Number.isInteger), t.ticks.join());
    assert.ok(t.lo <= 7.3 && t.hi >= 12.6);
    assert.deepEqual(t.ticks, [6, 8, 10, 12, 14]);
  });
  test('вес — шаг из ряда 1, 2, 2,5, 5', () => {
    const t = niceTicks(55.2, 71.4, 5);
    assert.equal(t.step, 5);
    assert.deepEqual(t.ticks, [55, 60, 65, 70, 75]);
    assert.deepEqual(niceTicks(0, 1, 5).ticks, [0, 0.25, 0.5, 0.75, 1]);
  });
  test('одно значение и маленький диапазон', () => {
    const t = niceTicks(10, 10, 5, true);
    assert.ok(t.lo < 10 && t.hi > 10);
    assert.ok(t.ticks.length >= 2 && t.ticks.length <= 6);
  });
  test('без ошибок округления', () => {
    for (const t of niceTicks(0.1, 0.7, 5).ticks) assert.equal(String(t).length <= 5, true, String(t));
  });
});

import {plural, perWeek} from '../../assets/js/core.js';

describe('показатели в шапке', () => {
  test('plural склоняет по-русски', () => {
    const f = n => plural(n, 'тренировка', 'тренировки', 'тренировок');
    assert.deepEqual([1, 2, 5, 11, 21, 22, 36, 42, 111, 0].map(f),
      ['тренировка', 'тренировки', 'тренировок', 'тренировок', 'тренировка', 'тренировки', 'тренировок', 'тренировки', 'тренировок', 'тренировок']);
  });
  test('perWeek — среднее за последние 4 недели', () => {
    const W = ['2026-11-30', '2026-11-28', '2026-11-20', '2026-11-10', '2026-11-03', '2026-11-02', '2026-10-01'].map(date => ({date}));
    assert.equal(perWeek(W, '2026-11-30'), 5 / 4);
    assert.equal(perWeek([], '2026-11-30'), 0);
  });
});

describe('разметка мышц в состоянии', () => {
  test('операция mus добавляет и удаляет свою разметку, не трогая остальное', () => {
    const st = {workouts: [{id: 'a'}], body: []};
    const a = applyOps(st, [{t: 'mus', ex: 'Жим', map: {m: {chest: 100}}}]);
    assert.deepEqual(a.muscles, {'Жим': {m: {chest: 100}}});
    assert.equal(a.workouts, st.workouts);
    const b = applyOps(a, [{t: 'up', w: {id: 'b'}}, {t: 'mus', ex: 'Жим', map: null}]);
    assert.deepEqual(b.muscles, {});
    assert.equal(b.workouts.length, 2);
  });
});

import {prsOf} from '../../assets/js/core.js';
describe('рекорды', () => {
  test('новый рекорд по расчётной силе и по повторам без веса; первая тренировка — не рекорд', () => {
    const W = [
      wo('2026-01-01', [item({w: 20, r: 10}), item({ex: 'Подтягивания', w: null, r: 5})]),
      wo('2026-01-05', [item({w: 22.5, r: 8}), item({ex: 'Подтягивания', w: null, r: 6}), item({ex: 'Новое', w: 10})]),
    ];
    const prs = prsOf(W, W[1]);
    assert.deepEqual(prs.map(p => [p.ex, p.kind]), [['Жим', 'e1'], ['Подтягивания', 'reps']]);
    assert.deepEqual(prsOf(W, W[0]), []);
    const W2 = [...W, wo('2026-01-09', [item({w: 20, r: 10})])];
    assert.deepEqual(prsOf(W2, W2[2]), [], 'повтор старого результата — не рекорд');
  });
});

describe('тип веса в гантельных упражнениях', () => {
  test('сохранённый «общий» вес не перезаписывается при синхронизации', () => {
    const W = [wo('2026-10-10', [item({ex: 'Скорпион', w: 8, wt: 'total'}), item({ex: 'Боковые отведения', wt: 'arm'})])];
    const [out, changed] = migrate(W);
    assert.equal(changed, false);
    assert.deepEqual(out[0].items.map(i => i.wt), ['total', 'arm']);
  });
  test('в groups у строки есть индекс записи в тренировке', () => {
    const G = groups([wo('2026-01-01', [item({ex: 'А'}), item({ex: 'Б'})])]);
    assert.equal(G.find(g => g.ex === 'Б').rows[0].ii, 1);
  });
});

test('периодизация: тяжёлые на 4 и лёгкие на 12 сравниваются по ≈1ПМ, рядом — тоннаж', async () => {
  const {repProgress} = await import('../../assets/js/core.js');
  // 47×4 (≈51,3) → 40×10 (≈53,3): по весу «минус 7 кг», по ≈1ПМ — небольшой рост
  const a = repProgress([{date: '2026-11-27', w: 47, r: 4, s: 3}, {date: '2026-12-04', w: 40, r: 10, s: 3}], 1);
  expect_(a.pct > 0.03 && a.pct < 0.05).toBe(true);
  expect_(Math.round(a.ton * 100)).toBe(Math.round((1200 / 564 - 1) * 100));
  // давний подход на 8 повторов не влияет: сравнивается первая тренировка с последней
  const b = repProgress([{date: '2026-09-01', w: 30, r: 8}, {date: '2026-10-01', w: 50, r: 4}, {date: '2026-11-01', w: 40, r: 12}], 1);
  expect_(b.first.w).toBe(30);
  // 40×12 — подход на выносливость: силу сравниваем по подходам до 10 повторов
  expect_(b.last.w).toBe(50);
  expect_(repProgress([{date: '2026-11-27', w: 47, r: 4}], 1)).toBe(null);
});
test('рекорды: 1ПМ только до 10 повторов, многоповторные — выносливость', async () => {
  const {prsOf, prTxt, e1s} = await import('../../assets/js/core.js');
  assert.equal(e1s(40, 15), null);
  assert.ok(e1s(40, 10) > 40);
  const W = [{id: 'a', date: '2026-11-01', items: [{ex: 'Присед', w: 50, r: 5}, {ex: 'Мост', w: 40, r: 15}]}];
  // 30×20 по формуле «сильнее» 50×5, но силовым рекордом не считается
  const p1 = prsOf(W, {id: 'b', date: '2026-11-08', items: [{ex: 'Присед', w: 30, r: 20}, {ex: 'Мост', w: 45, r: 15}]});
  assert.deepEqual(p1.map(p => [p.ex, p.kind]), [['Мост', 'end']]);
  assert.equal(prTxt(p1[0]), '45 кг × 15');
  const p2 = prsOf(W, {id: 'c', date: '2026-11-08', items: [{ex: 'Присед', w: 52.5, r: 5}]});
  assert.deepEqual(p2.map(p => p.kind), ['e1']);
});
function expect_(v) { return {toBe: x => assert.deepStrictEqual(v, x)}; }

test('замеры: доп. поля и пакетные операции', async () => {
  const {applyOps, MEAS_KEYS} = await import('../../assets/js/core.js');
  const {backupPlan} = await import('../../assets/js/diary-ui.js').catch(() => ({}));
  assert.ok(MEAS_KEYS.includes('chest') && MEAS_KEYS.includes('calf'));
  const S = applyOps({workouts: [], body: [{id: 'a', date: '2021-01-05', w: 60}]}, [
    {t: 'bups', list: [{id: 'a', date: '2021-01-05', w: 61}, {id: 'b', date: '2021-01-18', waist: 66, calf: 35}]},
    {t: 'aups', list: [{id: 'x', date: '2025-05-01', kind: 'stepper', min: 20}]}]);
  assert.equal(S.body.length, 2); assert.equal(S.body.find(m => m.id === 'a').w, 61);
  assert.equal(S.profile.acts.length, 1);
  if (backupPlan) {
    const p = backupPlan({workouts: [{id: 'w1', date: '2021-07-29', items: []}, {id: 'old', date: '2021-07-30', items: []}], body: [{id: 'b', date: '2021-01-18'}]}, {W: [{id: 'old'}], B: [{id: 'b'}], A: []});
    assert.deepEqual(p.ws.map(w => w.id), ['w1']); assert.equal(p.bs.length, 0);
  }
});

import {live, groups as groupsA} from '../../assets/js/core.js';
test('архив: виден в истории, но не участвует в рекордах', () => {
  const W = [
    {id: 'a', date: '2021-08-01', arch: true, items: [{ex: 'Присед со штангой', s: 3, r: 10, w: 60}]},
    {id: 'b', date: '2025-10-01', items: [{ex: 'Присед со штангой', s: 3, r: 10, w: 40}]},
  ];
  assert.deepEqual(live(W).map(w => w.id), ['b']);
  const [g] = groupsA(W);
  assert.equal(g.rows.length, 2);
  assert.equal(g.rows[0].arch, true);
  assert.equal(g.last.w, 40);
  assert.ok(Math.abs(g.best - 40 * 36 / 27) < 1e-6);
  const [h] = groupsA([W[0]]);
  assert.equal(h.arch, true);
});

import {migrate as mig2, legacyFixes as fix2, wTxt as wTxt2} from '../../assets/js/core.js';
test('болгарские: гантель — на руку (на ногу вдвое больше), прежний «общий» вес — это Смит с упором (только по согласию)', () => {
  const [L, ch] = fix2([{id: 'a', date: '2026-11-01', gym: 'BF', items: [{ex: 'Болгарские выпады', s: 3, r: 10, w: 5, wt: 'leg'}, {ex: 'Болгарские выпады', s: 3, r: 10, w: 20, wt: 'total'}]}]);
  assert.equal(ch, 2);
  assert.deepEqual(L[0].items.map(i => [i.ex, i.wt]), [['Болгарские выпады', 'arm'], ['Болгарские в Смите', 'total']]);
  // число гантелей не указано — вес не удваивается (повторный аудит 1А/1Б, раздел 16)
  assert.equal(wTxt2(L[0].items[0]), '5 кг на руку');
  assert.equal(wTxt2({...L[0].items[0], nd: 2}), '5 кг × 2 гантели = 10 кг');
  assert.equal(wTxt2(L[0].items[1]), '20 кг');
  assert.equal(fix2(L)[1], 0, 'повтор ничего не меняет');
  assert.equal(mig2(L)[1], false);
});
