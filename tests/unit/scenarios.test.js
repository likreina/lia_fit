// Контрольные сценарии повторного аудита 1А.2 (EX, PG, DATA): справочник, варианты, программа
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extW, tonOf, ndAmb, prsOf} from '../../assets/js/core.js';
import {planFact, programResults, setsDone, planWorkout, ensureIds, planId, matchDayAll} from '../../assets/js/program.js';
import {resolve, compKey, changeKind, stepKind, unmapped, catalogEntry, assistOf, condText} from '../../assets/js/exercises.js';
import {liveItems, replaceEntry} from '../../assets/js/live-core.js';
import {CATALOG} from '../../assets/js/catalog.js';

const B = {ex: 'Болгарские выпады', wt: 'arm'};

test('справочник: все 156 записей распределены по основным упражнениям и вариантам', () => {
  assert.deepEqual(unmapped(), []);
  assert.ok(CATALOG.length >= 156);
  // П-1: «Отведения вбок» — отведения в наклоне (задняя дельта), не дубль «Боковых отведений»
  assert.notEqual(compKey({ex: 'Боковые отведения'}), compKey({ex: 'Отведения вбок'}));
  assert.equal(resolve({ex: 'Отведения вбок'}).fid, 'rear_delt');
  assert.equal(catalogEntry('Болгарские в Смите').fid, 'bulgarian');
  // подтягивания — одно семейство, резинка и гравитрон — варианты помощи
  for (const n of ['Подтягивания', 'Подтягивания обратным хватом', 'Подтягивания с резинкой', 'Подтягивания в гравитроне']) assert.equal(resolve({ex: n}).fid, 'pullup', n);
  // австралийские — отдельное упражнение (горизонтальная тяга)
  assert.notEqual(resolve({ex: 'Австралийские подтягивания'}).fid, 'pullup');
});

test('EX-01: болгарские с двумя гантелями по 5 кг — 10 кг внешнего отягощения', () => {
  assert.equal(extW({...B, w: 5, nd: 2}), 10);
  assert.equal(extW({...B, v: 'с двумя гантелями', w: 5}), 10);
});

test('EX-02: одна гантель 5 кг без поддержки — 5 кг, а не 10', () => {
  assert.equal(extW({...B, w: 5, nd: 1}), 5);
  assert.equal(extW({...B, v: 'одна гантель', w: 5}), 5);
});

test('EX-03: со степа, с поддержкой, гантель 20 кг — 20 кг, то же основное упражнение', () => {
  const it = {...B, v: 'со степа, с поддержкой', w: 20};
  assert.equal(extW(it), 20);
  assert.equal(resolve(it).fid, 'bulgarian');
  assert.equal(condText(it), 'одна гантель, со степа, с опорой рукой');
});

test('EX-04: болгарские в Смите 20 кг — учтены обе стороны', () => {
  const it = {ex: 'Болгарские в Смите', s: 3, r: 10, w: 20};
  assert.equal(extW(it), 20);
  assert.equal(tonOf(it), 20 * 3 * 10 * 2);
});

const prog = (items, n) => ({weeks: n, days: [{name: 'A', items}], done: Array.from({length: n}, (_, k) => ({w: k + 1, d: 0, wid: 'w' + k}))});
const wk = (k, items) => ({id: 'w' + k, date: `2026-1${k < 9 ? '0' : '1'}-${String((k % 9) + 1).padStart(2, '0')}`, items});

test('EX-05: переход на степ с 10 на 8 кг — увеличение амплитуды, не силовой регресс', () => {
  const a = {...B, w: 10, nd: 2, s: 3, r: 8}, b = {...a, w: 8, st: 1};
  assert.equal(stepKind(a, b), 'rom');
  const r = programResults(prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 8, raw: '3×8'}]}], 2), [wk(0, [a]), wk(1, [b])]).items[0];
  assert.equal(r.pct, null, 'процент силы не считается');
  assert.equal(r.steps[0].kind, 'rom');
  assert.equal(r.vars.length, 2);
});

test('EX-06: тот же вариант, 10 → 6 кг на 8 повторов — снижение на 40 %', () => {
  const a = {...B, w: 10, nd: 2, s: 3, r: 8}, b = {...a, w: 6};
  const r = programResults(prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 8, raw: '3×8'}]}], 2), [wk(0, [a]), wk(1, [b])]).items[0];
  assert.equal(Math.round(r.pct * 100), -40);
  assert.equal(r.vars.length, 1);
});

test('EX-07 / EX-08: подтягивания — слабее резинка = меньше помощи, без резинки = самостоятельно', () => {
  const g = {ex: 'Подтягивания с резинкой', l: 'Зелёная резинка', s: 3, r: 8}, p = {...g, l: 'Фиолетовая резинка'}, red = {...g, l: 'Красная резинка'}, own = {ex: 'Подтягивания', s: 3, r: 5};
  assert.ok(assistOf(g) > assistOf(p));
  assert.equal(stepKind(g, p), 'tech');
  assert.equal(stepKind(red, own), 'self');
  // свой справочник резинок важнее цвета
  assert.equal(assistOf({...g, band: 'b1'}, [{id: 'b1', lo: 10, hi: 20}]), 15);
  const r = programResults(prog([{ex: 'Подтягивания', plan: [{s: 3, r: 8, raw: '3×8'}]}], 4), [wk(0, [g]), wk(1, [p]), wk(2, [red]), wk(3, [own])]).items[0];
  assert.deepEqual(r.steps.map(x => x.kind), ['tech', 'tech', 'self']);
  assert.equal(r.subs.length, 0, 'резинка — не замена');
});

test('EX-09: нижний блок → Хаммер — смена оборудования в рамках одного упражнения', () => {
  assert.equal(changeKind({ex: 'Тяга нижнего блока'}, {ex: 'Тяга в Хаммере'}), 'variant');
  assert.equal(changeKind({ex: 'Тяга горизонтального блока'}, {ex: 'Тяга в Хаммере'}), 'variant');
});

test('EX-10: одно название, разные тренажёры — независимые рекорды', () => {
  const W = [{id: 'a', date: '2026-11-01', items: [{ex: 'Жим ногами 45°', mc: 'm1', s: 3, r: 8, w: 200}]}];
  const w2 = {id: 'b', date: '2026-11-08', items: [{ex: 'Жим ногами 45°', mc: 'm2', s: 3, r: 8, w: 120}]};
  const w3 = {id: 'c', date: '2026-11-15', items: [{ex: 'Жим ногами 45°', mc: 'm2', s: 3, r: 8, w: 130}]};
  assert.equal(prsOf([...W, w2], w2).length, 0, 'первый раз на другом тренажёре — не рекорд и не регресс');
  assert.equal(prsOf([...W, w2, w3], w3).length, 1, 'рекорд на своём тренажёре');
  assert.notEqual(compKey(W[0].items[0]), compKey(w2.items[0]));
});

test('PG-01 / PG-02: болгарские → в Смите не замена, выпады → жим одной ногой — замена', () => {
  assert.equal(changeKind({ex: 'Болгарские выпады'}, {ex: 'Болгарские в Смите'}), 'variant');
  assert.equal(changeKind({ex: 'Выпады с гантелями'}, {ex: 'Жим одной ногой'}), 'sub');
});

test('PG-03: возврат к выпадам после 4 недель жима — исходное назначение сохранено', () => {
  const pl = {ex: 'Выпады с гантелями', plan: [{s: 3, r: 10, raw: '3×10'}]};
  const L = {ex: 'Выпады с гантелями', wt: 'leg', s: 3, r: 10, w: 8}, S = {ex: 'Жим одной ногой', was: 'Выпады с гантелями', s: 3, r: 10, w: 40};
  const W = [wk(0, [L]), wk(1, [S]), wk(2, [S]), wk(3, [S]), wk(4, [S]), wk(5, [L])];
  const r = programResults(prog([pl], 6), W).items[0];
  assert.equal(r.ex, 'Выпады с гантелями');
  assert.deepEqual(r.subs, ['Жим одной ногой']);
  assert.equal(r.subN['Жим одной ногой'], 4);
  assert.equal(r.back, true);
});

test('PG-04: мост — 1 подход в тренажёре + 3 со штангой = 4 подхода', () => {
  const P = {weeks: 1, days: [{name: 'A', items: [{ex: 'Ягодичный мост', plan: [{s: 4, r: 15, raw: '4×15'}]}]}], done: [{w: 1, d: 0, wid: 'a', date: '2026-12-10'}]};
  const W = [{id: 'a', date: '2026-12-10', items: [{ex: 'Ягодичный мост (тренажёр)', s: 1, r: 15, w: 40}, {ex: 'Ягодичный мост', s: 3, r: 15, w: 60}]}];
  const row = planFact(P, W).sessions[0].rows[0];
  assert.equal(row.sets.done, 4);
  assert.equal(row.parts.length, 2);
});

test('PG-05: смена варианта посреди тренировки — выполненные подходы сохранены', () => {
  const set = (w, done) => ({w, r: 15, done, k: 'n'});
  const list = [{ex: 'Ягодичный мост (тренажёр)', wt: 'total', pi: 'p0-0-x', plan: [{s: 4, r: 15}], sets: [set(40, true), set(40, false), set(40, false), set(40, false)]}];
  const ne = {ex: 'Ягодичный мост', wt: 'total', sets: [set(60, false)]};
  const {at, kept} = replaceEntry(list, 0, ne);
  assert.equal(kept, 1); assert.equal(at, 1);
  assert.equal(list.length, 2);
  assert.equal(list[0].sets.length, 1); assert.equal(list[0].sets[0].w, 40);
  assert.equal(list[1].sets.length, 3); assert.equal(list[1].pi, 'p0-0-x');
  assert.equal(list[1].was, undefined, 'другой вариант того же упражнения — не замена');
  // все подходы сделаны → 4 подхода в журнале, одна строка программы
  for (const s of list[1].sets) s.done = true;
  const items = liveItems(list);
  assert.equal(items.reduce((n, i) => n + i.s, 0), 4);
  assert.ok(items.every(i => i.pi === 'p0-0-x'));
  // замена на другое упражнение — помнит исходное назначение
  const L2 = [{ex: 'Выпады с гантелями', pi: 'p0-1-y', plan: [{s: 3, r: 10}], sets: [set(8, false), set(8, false), set(8, false)]}];
  replaceEntry(L2, 0, {ex: 'Жим одной ногой', sets: [set(40, false)]});
  assert.equal(L2.length, 1); assert.equal(L2[0].was, 'Выпады с гантелями'); assert.equal(L2[0].sets.length, 3);
});

test('PG-06: разминка не засчитывается как рабочий подход', () => {
  const sd = setsDone({s: 3, r: 10}, [{ex: 'Присед', s: 1, r: 10, w: 20, wu: true}, {ex: 'Присед', s: 2, r: 10, w: 60}], 60);
  assert.equal(sd.done, 2); assert.equal(sd.wu, 1);
});

test('PG-07: план 50 кг, факт 0 кг — весовой план не выполнен', () => {
  const sd = setsDone({s: 3, r: 10}, [{ex: 'Присед', s: 3, r: 10, w: 0}], 50, {cmp: () => true});
  assert.equal(sd.done, 0);
  assert.equal(sd.nodata, 3);
});

test('PG-08: пирамида 40 и 50 кг — подходы сопоставляются в любом порядке', () => {
  const pl = {sets: [{w: 40, r: 8}, {w: 50, r: 8}]};
  const sd = setsDone(pl, [{ex: 'Присед', sets: [{w: 50, r: 8}, {w: 40, r: 8}]}], 0, {cmp: () => true});
  assert.equal(sd.done, 2);
});

test('PG-09: одно упражнение назначено дважды — подходы не задваиваются', () => {
  const day = {items: [{ex: 'Присед', id: 'a', plan: [{s: 3, r: 5}]}, {ex: 'Присед', id: 'b', plan: [{s: 3, r: 10}]}]};
  const w = {items: [{ex: 'Присед', s: 3, r: 5, w: 80, pi: 'a'}, {ex: 'Присед', s: 3, r: 10, w: 60, pi: 'b'}]};
  const m = matchDayAll(day, w);
  assert.deepEqual(m.get(0), [0]); assert.deepEqual(m.get(1), [1]);
  // без pi — каждая строка берёт по одной записи
  const m2 = matchDayAll({items: day.items.map(({id, ...i}) => i)}, {items: w.items.map(({pi, ...i}) => i)});
  assert.equal(m2.get(0).length + m2.get(1).length, 2);
  assert.notDeepEqual(m2.get(0), m2.get(1));
});

test('PG-10: тренер указал конкретное оборудование — отклонение фиксируется', () => {
  const P = {weeks: 1, days: [{name: 'A', items: [{ex: 'Болгарские в Смите', plan: [{s: 3, r: 10, raw: '3×10'}]}]}], done: [{w: 1, d: 0, wid: 'a', date: '2026-12-10'}]};
  const W = [{id: 'a', date: '2026-12-10', items: [{ex: 'Болгарские выпады', wt: 'arm', nd: 2, s: 3, r: 10, w: 8}]}];
  const row = planFact(P, W).sessions[0].rows[0];
  assert.equal(row.offVar, true);
  assert.equal(row.st, 'dev');
});

test('PG-11: за программу три варианта — история всех вариантов', () => {
  const a = {...B, nd: 2, s: 3, r: 8, w: 10}, a2 = {...a, w: 12}, b = {...a, st: 1, w: 8}, b2 = {...b, w: 10}, c = {...B, v: 'со степа, с поддержкой', s: 3, r: 6, w: 20};
  const r = programResults(prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 12, raw: '3×12'}]}], 5), [wk(0, [a]), wk(1, [a2]), wk(2, [b]), wk(3, [b2]), wk(4, [c])]);
  const it = r.items[0];
  assert.equal(it.vars.length, 3);
  assert.equal(Math.round(it.vars[0].dw * 10) / 10, 4, 'ранний прогресс сохраняется: 20 → 24 кг');
  assert.equal(it.vars[1].n, 2);
  assert.equal(it.vars[2].kind, null, 'один раз — без динамики');
  assert.equal(it.pct, null, 'общий процент силы при смене варианта не считается');
  assert.equal(r.newVars, 1, 'R-08: освоен один более сложный вариант (со степа); переход «с поддержкой» — смена способа, не освоение');
  assert.equal(r.avgN, 1); assert.equal(r.avgOf, 1);
});

test('DATA-01: после тренировки число гантелей и условия варианта сохранены', () => {
  const list = [{ex: 'Болгарские выпады', wt: 'arm', nd: 2, st: 1, sp: 0, pi: 'p0-0-z', sets: [{w: 8, r: 10, done: true, k: 'n'}, {w: 8, r: 10, done: true, k: 'n'}]}];
  const [it] = liveItems(list);
  assert.equal(it.nd, 2); assert.equal(it.st, 1); assert.equal(it.sp, 0); assert.equal(it.pi, 'p0-0-z'); assert.equal(it.s, 2);
  assert.equal(extW(it), 16);
});

test('DATA-02: строкам программы присваиваются постоянные planItemId, назначение тренера не теряется', () => {
  const p = {days: [{items: [{ex: 'Выпады с гантелями', src: 'Выпады'}, {ex: 'Присед'}]}]};
  ensureIds(p);
  const ids = p.days[0].items.map(i => i.id);
  assert.ok(ids.every(Boolean)); assert.notEqual(ids[0], ids[1]);
  ensureIds(p);
  assert.deepEqual(p.days[0].items.map(i => i.id), ids, 'повторный вызов не меняет id');
  assert.equal(p.days[0].items[0].src, 'Выпады');
  assert.equal(planId({}, 3), 'i3');
});

test('DATA-03: неоднозначная историческая запись — уточнение, вес не меняется автоматически', () => {
  const it = {...B, s: 3, r: 10, w: 6};
  assert.equal(ndAmb(it), true);
  assert.equal(extW(it), 6);
  assert.equal(ndAmb({...it, nd: 2}), false);
});

test('подсказка веса: только по тому же варианту, условия копируются', () => {
  const p = {weeks: 2, days: [{name: 'A', items: [{ex: 'Болгарские выпады', plan: [{s: 3, r: 10, raw: '3×10'}]}]}], done: []};
  const W = [{id: 'a', date: '2026-11-01', items: [{ex: 'Болгарские выпады', wt: 'arm', nd: 2, st: 1, s: 3, r: 10, w: 8}]}];
  const [it] = planWorkout(p, {w: 1, d: 0}, W);
  assert.equal(it.nd, 2); assert.equal(it.st, 1); assert.ok(it.pi);
});

test('UI-02: Excel и экран строятся из одной модели отчёта — цифры совпадают', async () => {
  const {default: ExcelJS} = await import('exceljs');
  const {buildWorkbook} = await import('../../assets/js/export.js');
  const {reportModel} = await import('../../assets/js/program.js');
  const a = {...B, nd: 2, s: 3, r: 8, w: 10}, c = {...B, v: 'со степа, с поддержкой', s: 3, r: 6, w: 20};
  const P = {...prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 8, raw: '3×8'}]}], 3), name: 'Тест'};
  const W = [wk(0, [a]), wk(1, [{...a, w: 12}]), wk(2, [c])];
  const M = reportModel(programResults(P, W), planFact(P, W));
  const wb = buildWorkbook(ExcelJS, {W, PR: {programs: [P]}, today: '2026-12-12'});
  const ws = wb.getWorksheet('Итоги программ');
  assert.ok(ws, 'лист есть');
  const rows = [];
  ws.eachRow((r, n) => { if (n > 1) rows.push(r.values.slice(1)); });
  const main = rows.find(r => r[1] === 'Болгарские выпады' && r[2] === M.items[0].head);
  assert.equal(main[4], M.items[0].first); assert.equal(main[5], M.items[0].last); assert.equal(main[6], M.items[0].verdict);
  assert.equal(rows.filter(r => r[1] === 'Болгарские выпады').length, 1 + M.items[0].vars.length);
});

test('смена условий посреди упражнения: сделанные подходы с прежними условиями', async () => {
  const {setCond} = await import('../../assets/js/live-core.js');
  const s = (done) => ({w: 8, r: 10, done, k: 'n'});
  const L = [{ex: 'Болгарские выпады', wt: 'arm', nd: 2, sets: [s(true), s(false), s(false)]}];
  const at = setCond(L, 0, 'st', 1);
  assert.equal(at, 1); assert.equal(L.length, 2);
  assert.equal(L[0].st, undefined); assert.equal(L[0].sets.length, 1);
  assert.equal(L[1].st, 1); assert.equal(L[1].nd, 2); assert.equal(L[1].sets.length, 2);
  // ничего не сделано — условия меняются у всей записи; снять условие — null
  assert.equal(setCond(L, 1, 'st', null), 1); assert.equal(L[1].st, undefined); assert.equal(L.length, 2);
  // возврат к варианту программы снимает отметки
  const R = [{ex: 'Ягодичный мост', src: 'Ягодичный мост (тренажёр)', pi: 'x', sets: [s(false)]}];
  replaceEntry(R, 0, {ex: 'Ягодичный мост (тренажёр)', sets: [s(false)]});
  assert.equal(R[0].src, undefined); assert.equal(R[0].was, undefined); assert.equal(R[0].pi, 'x');
  // пустой новый вариант получает подход
  const E2 = [{ex: 'Присед со штангой', sets: [s(false)]}];
  replaceEntry(E2, 0, {ex: 'Присед в Смите', sets: []});
  assert.equal(E2[0].sets.length, 1);
});

test('V-06: единственный результат — одна строка «Первый результат», без повтора последнего и пояснений', async () => {
  const {reportModel} = await import('../../assets/js/program.js');
  const P = {...prog([{ex: 'Болгарские выпады', plan: [{s: 3, r: 8, raw: '3×8'}]}], 3), name: 'Тест'};
  const W = [wk(0, [{...B, nd: 2, s: 3, r: 8, w: 10}])];
  const [it] = reportModel(programResults(P, W), planFact(P, W)).items;
  assert.equal(it.single, true);
  assert.equal(it.last, '', 'последний результат не дублирует первый');
  assert.ok(it.first);
  assert.ok(it.vars.every(v => !v.note && !v.last), 'пояснение об отсутствии динамики не повторяется');
});
