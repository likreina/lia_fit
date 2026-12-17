// Тесты слоя данных: правки и уточнения (П-10), идентификаторы и совместимость (П-12),
// адаптер текущего формата, инкрементальный пересчёт = полная перестройка (S1–S3). Только синтетика.
import test from 'node:test';
import assert from 'node:assert/strict';
import {rec, rng} from './fx.js';
import {applyFixes, preview, batchFix, undoBatch, detect} from '../../../assets/js/engine/fixes.js';
import {questions, answer} from '../../../assets/js/engine/clarify.js';
import {assignIds, checkIds} from '../../../assets/js/engine/ids.js';
import {collectFixes, storeFix, canWrite, heartbeat, allAtLeast} from '../../../assets/js/engine/compat.js';
import {buildHistories, Index, snapshot} from '../../../assets/js/engine/history.js';
import {recOf, recsOf, planOf} from '../../../assets/js/engine/adapter.js';
import {creditRow} from '../../../assets/js/engine/credit.js';

// ---------- П-10. Уточнение исторических данных
const ndRecs = () => [1, 2, 3].map(k => rec({fid: 'lunge', limbs: 'carry', wt: 'arm', nd: null, w: 8, date: '2030-02-0' + k}));
test('F1 вопрос группируется: три записи — один вопрос, вариант по умолчанию не выбран', () => {
  const Q = questions(ndRecs()).filter(q => q.kind === 'nd-unknown');
  assert.equal(Q.length, 1); assert.equal(Q[0].count, 3); assert.equal(Q[0].choice, null);
  assert.deepEqual(Q[0].options.map(o => o.label), ['одна гантель', 'две гантели']);
  assert.ok(Q[0].options[1].impact.lines.some(l => /записей с неточным тоннажем: 3 → 0/.test(l)));
});
test('F2 без выбора ничего не применяется', () => {
  const q = questions(ndRecs()).find(q => q.kind === 'nd-unknown');
  assert.throws(() => answer(ndRecs(), q, undefined), /вариант не выбран/);
});
test('F3 применение к части записей, исходные не меняются, групповая отмена', () => {
  const R = ndRecs(), orig = JSON.stringify(R), q = questions(R).find(q => q.kind === 'nd-unknown');
  const fx = answer(R, q, 'o1', {refs: q.refs.slice(0, 2), at: 't1'});
  assert.equal(fx.length, 2);
  const a = applyFixes(R, fx); assert.deepEqual(a.recs.map(r => r.note.nd), [2, 2, null]); assert.equal(JSON.stringify(R), orig);
  const u = undoBatch(fx, fx[0].batch, 't2'); assert.deepEqual(applyFixes(R, [...fx, ...u]).recs.map(r => r.note.nd), [null, null, null]);
});
test('F4 последовательные правки одного поля и отмена средней', () => {
  const R = [rec({machine: null, eq: 'stack', wt: 'reading'})];
  const f1 = {id: 'a', at: '1', ref: R[0].ref, field: 'machine', from: null, to: 'M1'};
  const f2 = {id: 'b', at: '2', ref: R[0].ref, field: 'machine', from: 'M1', to: 'M2'};
  assert.equal(applyFixes(R, [f1, f2]).recs[0].machine, 'M2');
  const r = applyFixes(R, [f1, f2, {id: 'u', undo: 'a', at: '3'}]);
  assert.equal(r.recs[0].machine, null); assert.equal(r.conflicts.length, 1, 'вторая правка теряет основание и становится конфликтом, а не применяется вслепую');
});
test('F5 конфликт: исходная запись изменена после правки — правка не применяется и показывается', () => {
  const R = [rec({w: 10})], f = {id: 'a', at: '1', ref: R[0].ref, field: 'note.nd', from: 2, to: 1};
  const r = applyFixes(R, [f]); assert.equal(r.applied.length, 0); assert.equal(r.conflicts[0].fix.id, 'a');
});
test('F6 правка без записи — «осиротевшая», не теряется молча', () => {
  const r = applyFixes([rec({})], [{id: 'x', at: '1', ref: {wid: 'нет', i: 0}, field: 'eq', from: 'db', to: 'bb'}]);
  assert.equal(r.orphans.length, 1);
});
test('F7 предпросмотр ничего не сохраняет и считает рекорды', () => {
  const R = ndRecs(), fx = batchFix(R, () => true, 'note.nd', 2, 'тест', 't');
  const p = preview(R, fx); assert.equal(p.touched, 3); assert.equal(R[0].note.nd, null);
  assert.equal(p.tonnage.after.unsureRecs, 0);
});
test('F8 исключение из аналитики — тем же механизмом', () => {
  const R = [rec({w: 100, date: '2030-03-01'}), rec({w: 10, date: '2030-03-02'})];
  const fx = batchFix(R, r => r.sets[0].w === 100, 'excl', true, 'ошибка ввода', 't');
  const H = buildHistories(applyFixes(R, fx).recs); assert.equal([...H.values()][0].sessions.length, 1);
});
test('F9 детекторы: скрытая замена и противоречие названия', () => {
  const d = detect([rec({srcFid: 'squat', fid: 'leg_press', eq: 'p45'}), rec({fid: 'squat', eq: 'band', nameEq: 'sm'})]);
  assert.ok(d.some(x => x.kind === 'hidden-sub')); assert.ok(d.some(x => x.kind === 'vid-conflict' && x.options.length === 2));
});

// ---------- П-12. Идентификаторы
const diary = () => ({v: 2, workouts: [
  {date: '2030-01-01', gym: 'Зал А', items: [{ex: 'Присед', s: 3, r: 10, w: 40, zz: {x: 1}}, {ex: 'Присед', s: 3, r: 10, w: 40}], arch: true, foo: 1},
  {date: '2030-01-01', gym: 'Зал А', items: [{ex: 'Жим', s: 3, r: 8, w: 20}]},
  {id: 'given', date: '2030-01-03', items: [{ex: 'Тяга', s: 1, r: 1, iid: 'keep'}, {ex: 'Тяга', s: 2, r: 2}]},
], body: [], profile: {x: {y: 1}}, extra: 7});
test('ID1 детерминированно: два устройства независимо получают одинаковые id', () => {
  const a = assignIds(diary()).diary, b = assignIds(diary()).diary; assert.deepEqual(a, b);
});
test('ID2 идемпотентно, существующие id не трогаются, повторы получают разные id', () => {
  const a = assignIds(diary()), b = assignIds(a.diary);
  assert.equal(b.changed, false); assert.deepEqual(b.diary, a.diary);
  const w = a.diary.workouts; assert.equal(w[2].id, 'given'); assert.equal(w[2].items[0].iid, 'keep');
  assert.notEqual(w[0].items[0].iid, w[0].items[1].iid); assert.notEqual(w[0].id, w[1].id);
  assert.deepEqual(checkIds(diary(), a.diary), []);
});
test('ID3 неизвестные поля сохраняются на всех уровнях', () => {
  const a = assignIds(diary()).diary; assert.equal(a.extra, 7); assert.equal(a.workouts[0].foo, 1); assert.deepEqual(a.workouts[0].items[0].zz, {x: 1}); assert.deepEqual(a.profile, {x: {y: 1}});
});
test('ID4 устройство добавило тренировку до миграции: после слияния коллизий нет', () => {
  const A = assignIds(diary()).diary, d2 = diary(); d2.workouts.push({date: '2030-01-04', items: [{ex: 'Жим', s: 3, r: 8, w: 20}]});
  const B = assignIds(d2).diary, ids = B.workouts.map(w => w.id);
  assert.deepEqual(ids.slice(0, 3), A.workouts.map(w => w.id)); assert.equal(new Set(ids).size, ids.length);
});

// ---------- П-12. Совместимость: правки в тренировке, повторная привязка, запрет записи
test('CP1 правка хранится в тренировке и привязывается по iid', () => {
  const d = assignIds(diary()).diary, w = d.workouts[1];
  const d2 = storeFix(d, {id: 'f1', at: '1', ref: {wid: w.id, i: 0, iid: w.items[0].iid}, field: 'note.nd', from: null, to: 2});
  const c = collectFixes(d2); assert.equal(c.fixes.length, 1); assert.equal(c.fixes[0].ref.iid, w.items[0].iid);
});
test('CP2 старый клиент пересобрал строку и потерял iid: правка возвращается по отпечатку', () => {
  const d = assignIds(diary()).diary, w = d.workouts[1];
  const d2 = storeFix(d, {id: 'f1', at: '1', ref: {wid: w.id, i: 0, iid: w.items[0].iid}, field: 'note.nd', from: null, to: 2});
  delete d2.workouts[1].items[0].iid; d2.workouts[1].items.unshift({ex: 'Новая', s: 1, r: 1});
  const c = collectFixes(d2); assert.deepEqual(c.reattached, ['f1']); assert.equal(c.fixes[0].ref.i, 1);
});
test('CP3 строку изменили (другой вес): правка не привязывается молча — «осиротевшая»', () => {
  const d = assignIds(diary()).diary, w = d.workouts[1];
  const d2 = storeFix(d, {id: 'f1', at: '1', ref: {wid: w.id, i: 0, iid: w.items[0].iid}, field: 'note.nd', from: null, to: 2});
  delete d2.workouts[1].items[0].iid; d2.workouts[1].items[0].w = 22;
  assert.equal(collectFixes(d2).orphans.length, 1);
});
test('CP4 минимальная версия и отметки устройств', () => {
  let d = heartbeat(diary(), 'phone', '3.0.0', 't'); d = heartbeat(d, 'ipad', '2.9.1', 't');
  assert.equal(allAtLeast(d, '3.0.0'), false); d.profile._sys.minApp = '3.0.0';
  assert.equal(canWrite(d, '2.9.1'), false); assert.equal(canWrite(d, '3.0.1'), true); assert.deepEqual(d.profile.x, {y: 1});
});

// ---------- Адаптер текущего формата (каталог и разбор названий из кода приложения)
const W = (items, o = {}) => ({id: 'w1', date: '2030-05-01', gym: 'Зал А', items, ...o});
test('AD1 «Глубокий присед в Смите» и «Присед в Смите» — одна история, условие амплитуды', () => {
  const R = recsOf({workouts: [W([{ex: 'Присед в Смите', s: 3, r: 10, w: 40}]), W([{ex: 'Глубокий присед в Смите', s: 3, r: 10, w: 40}], {id: 'w2', date: '2030-05-08'})]});
  assert.equal(R[0].fid, R[1].fid); assert.equal(R[1].cond.rom, 'deep'); assert.equal(R[0].eq, 'sm'); assert.equal(R[0].note.wt, 'reading');
  const H = buildHistories(R); assert.equal(H.size, 1); assert.equal([...H.values()][0].marks[0].changes[0].text, 'Амплитуда увеличена');
});
test('AD2 гравитрон: помощь, не тоннаж; тяга одной рукой: каждая сторона', () => {
  const [g, b] = recsOf({workouts: [W([{ex: 'Гравитрон', s: 3, r: 8, w: 30}, {ex: 'Тяга гантели одной рукой', s: 3, r: 10, w: 12, wt: 'arm'}])]});
  assert.equal(g.note.wt, 'assist'); assert.equal(b.limbs, 'each'); assert.equal(b.eq, 'db');
});
test('AD3 выпады с гантелями: несомый вес, число гантелей неизвестно без явной пометки', () => {
  const [x] = recsOf({workouts: [W([{ex: 'Выпады с гантелями', s: 3, r: 10, w: 8, wt: 'arm'}])]});
  assert.equal(x.limbs, 'carry');
});
test('AD4 «Отведения вбок» исправляется на задние дельты', () => {
  assert.equal(recOf({ex: 'Отведения вбок', s: 3, r: 12, w: 4}, W([]), 0).fid, 'rear_delt');
});
test('AD5 строка программы: диапазон повторений и условие тренера', () => {
  const p = planOf({src: 'Глубокий присед в Смите', plan: [{s: 3, r: 8, raw: '3×8–10'}]}, 1);
  assert.deepEqual([p.fid, p.eq, p.s, p.r, p.rHi, p.req.rom], ['squat', 'sm', 3, 8, 10, 'deep']);
  const [x] = recsOf({workouts: [W([{ex: 'Присед в Смите', s: 3, r: 10, w: 40}])]});
  assert.match(creditRow(p, [x]).text, /условие тренера/);
});
test('AD6 правка через форму теряет поля строки (F4): адаптер не падает на неполной строке', () => {
  const [x] = recsOf({workouts: [W([{ex: 'Присед в Смите', s: 3, r: 10}])]}); assert.equal(x.sets.length, 3); assert.equal(x.note.wt, 'reading');
});

// ---------- S1–S3: инкрементальный пересчёт = полная перестройка (тест свойств)
const FIDS = [['squat', 'sm'], ['squat', 'bb'], ['press', 'db'], ['seated_row', 'stack'], ['pullup', 'gravitron']];
function genRec(R, wid, date, i) {
  const [fid, eq] = FIDS[R() * FIDS.length | 0], cond = R() < .3 ? {rom: 'deep'} : {};
  const wt = eq === 'gravitron' ? 'assist' : eq === 'stack' || eq === 'sm' ? 'reading' : eq === 'bb' ? 'bar' : R() < .5 ? 'arm' : 'total';
  return rec({wid, date, i, fid, eq, cond, wt, nd: wt === 'arm' ? (R() < .5 ? 2 : null) : null, machine: eq === 'stack' && R() < .5 ? 'M1' : null,
    gym: R() < .5 ? 'Зал А' : 'Зал Б', arch: R() < .1, excl: R() < .05, w: 5 + (R() * 20 | 0) * 2.5, r: 5 + (R() * 8 | 0), s: 1 + (R() * 4 | 0)});
}
function genWorkout(R, k) { const date = '2030-' + String(1 + (k % 12)).padStart(2, '0') + '-' + String(1 + (k * 7 % 28)).padStart(2, '0'), wid = 'w' + k; return Array.from({length: 1 + (R() * 4 | 0)}, (_, i) => genRec(R, wid, date, i)); }
for (const scope of ['current', 'all']) test(`PR1 [${scope}] 300 случайных операций: индекс совпадает с полной перестройкой после каждой`, () => {
  const R = rng(scope === 'all' ? 7 : 11), ctx = {scope}, ix = new Index(ctx);
  let state = new Map(), next = 0, fixes = [];
  for (let k = 0; k < 20; k++) state.set('w' + next, genWorkout(R, next++));
  ix.replaceAll([...state.values()].flat());
  const flat = () => applyFixes([...state.values()].flat(), fixes).recs;
  for (let step = 0; step < 300; step++) {
    const op = R(), wids = [...state.keys()];
    if (op < .25 || !wids.length) { const rs = genWorkout(R, next); state.set('w' + next, rs); ix.upsertWorkout('w' + next++, rs); }          // добавление / импорт / восстановление
    else if (op < .45) { const w = wids[R() * wids.length | 0], rs = state.get(w).map(r => ({...r, sets: r.sets.map(s => ({...s, w: (s.w || 0) + 2.5}))})); state.set(w, rs); ix.upsertWorkout(w, rs); } // правка
    else if (op < .6) { const w = wids[R() * wids.length | 0]; state.delete(w); ix.deleteWorkout(w); }                                       // удаление
    else if (op < .75) { const w = wids[R() * wids.length | 0], r = state.get(w)[0];                                                          // правка истории и её отмена
      if (R() < .6) fixes.push({id: 'f' + step, batch: 'b' + step, at: String(step), ref: r.ref, field: 'cond.rom', from: r.cond.rom ?? null, to: r.cond.rom ? null : 'deep'});
      else if (fixes.length) fixes.push(...undoBatch(fixes, fixes[R() * fixes.length | 0].batch, String(step)));
      ix.sync(flat()); }
    else if (op < .85) { for (const w of wids.slice(0, 3)) state.set(w, state.get(w).map(r => r.fid === 'press' ? {...r, eq: r.eq === 'db' ? 'bb' : 'db', note: {...r.note, wt: 'total'}} : r)); ix.sync(flat()); } // изменение каталога (пересчёт адаптера)
    else { const w = wids[R() * wids.length | 0]; state.set(w, [...state.get(w), genRec(R, w, state.get(w)[0].date, state.get(w).length)]); ix.sync(flat()); } // синхронизация с другим устройством
    if (op < .6) ix.sync(flat());
    assert.deepEqual(snapshot(ix.H), snapshot(buildHistories(flat(), ctx)), 'шаг ' + step);
  }
});
test('PR2 правка одной тренировки перестраивает только затронутые истории', () => {
  const R = rng(3), all = Array.from({length: 50}, (_, k) => genWorkout(R, k)).flat(), ix = new Index().replaceAll(all);
  const w = all[0].ref.wid, rs = all.filter(r => r.ref.wid === w);
  const K = ix.upsertWorkout(w, rs.map(r => ({...r, sets: r.sets.slice(0, 1)})));
  assert.ok(K.size <= rs.length); assert.ok(K.size < new Set(all.map(r => r.fid)).size);
});
test('PR3 удаление последней тренировки упражнения убирает его историю', () => {
  const a = [rec({wid: 'a', fid: 'squat', eq: 'sm'})], b = [rec({wid: 'b', fid: 'press'})], ix = new Index().replaceAll([...a, ...b]);
  ix.deleteWorkout('a'); assert.deepEqual(snapshot(ix.H), snapshot(buildHistories(b)));
  ix.sync([]); assert.equal(ix.H.size, 0);
});
test('AD7 строка «Присед в Смите глубокий» с разрешённым «Присед в Смите»: обычный присед — разрешённый вариант', () => {
  const p = planOf({src: 'Приседания с резинкой', ex: 'Присед в Смите глубокий', plan: [{s: 3, r: 8, raw: '3×8'}], alt: ['Присед в Смите']}, 1);
  assert.equal(p.req.rom, 'deep'); assert.equal(p.srcNote, null, 'тренер назвал тот же присед — пометки нет');
  const [plain] = recsOf({workouts: [W([{ex: 'Присед в Смите', s: 3, r: 8, w: 40}])]}), [deep] = recsOf({workouts: [W([{ex: 'Глубокий присед в Смите', s: 3, r: 8, w: 40}])]});
  const a = creditRow(p, [plain]), b = creditRow(p, [deep]);
  assert.deepEqual([a.status, a.exercise.kind], ['full', 'allowed']); assert.deepEqual([b.status, b.exercise.kind], ['full', 'planned']);
});
test('AD8 тренер назвал другое упражнение — видимая пометка, а не молчаливая подмена', () => {
  const p = planOf({src: 'Жим ногами', ex: 'Присед в Смите', plan: [{s: 3, r: 8, raw: '3×8'}]}, 1);
  assert.match(p.srcNote, /другое упражнение/);
  const [x] = recsOf({workouts: [W([{ex: 'Присед в Смите', s: 3, r: 8, w: 40}])]}); assert.equal(creditRow(p, [x]).notes.length, 1);
});
