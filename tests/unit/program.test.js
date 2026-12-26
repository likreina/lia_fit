import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseProgram, rowsFromText, decodeOcrCell, matchExercise, nextSlot, planWorkout, linkHistory, programResults, suggestStart, slots, termOf} from '../../assets/js/program.js';

const fx = f => readFileSync(new URL('../fixtures/' + f, import.meta.url), 'utf8');

test('ячейки с фото: звёздочка, прочитанная как 4, 1, % или апостроф', () => {
  assert.deepEqual(decodeOcrCell("3'8"), {s: 3, r: 8, raw: '3×8', u: false});
  assert.equal(decodeOcrCell('312').r, 12);
  assert.equal(decodeOcrCell('442').r, 12);
  assert.equal(decodeOcrCell('2112').r, 12);
  assert.equal(decodeOcrCell('4720').r, 20);
  assert.equal(decodeOcrCell('#15').s, 4);
  assert.equal(decodeOcrCell('3%').u, true);
  assert.equal(decodeOcrCell('Присед'), null);
});

test('таблица «недели по столбцам» из текста / PDF', () => {
  const rows = [['Тренировка в зале 1'], ['День', 'Упражнения', 'Недели'], ['1', '2', '3', '4'],
    ['Присед с резинкой', '3*6', '4*8', '2*8', '3*6'], ['1', 'Подтягивания', '3*15', '3*8', '2*6', '3*12'],
    ['Тренировка в зале 2'], ['1', '2', '3', '4'], ['Румынская тяга с гант', '3*6', '4*12', '2*12', '3*6']];
  const p = parseProgram(rows);
  assert.equal(p.days.length, 2);
  assert.equal(p.weeks, 4);
  assert.equal(p.days[0].name, 'Тренировка в зале 1');
  assert.equal(p.days[0].items[1].src, 'Подтягивания');
  assert.deepEqual(p.days[0].items[0].plan.map(x => x.raw), ['3×6', '4×8', '2×8', '3×6']);
  assert.equal(p.uncertain, 0);
});

test('сообщение от тренера текстом', () => {
  const p = parseProgram(rowsFromText('День 1\nПрисед 3х10 40 кг\nМост 4*12\n\nДень 2\nРумынская тяга 3 по 12'));
  assert.equal(p.days.length, 2);
  assert.equal(p.days[0].items[0].w, 40);
  assert.equal(p.days[1].items[0].plan[0].r, 12);
  assert.equal(p.weeks, 1);
});

test('таблица «подход = столбец» с весом и повторами (Excel тренера)', () => {
  const rows = [['', '№', 'Упражнение', 'Подход (сет)', 1, 2, 3, 4, 'Примечание'],
    ['SUPERSET', 1, 'Разгибания ног', 'Вес'], ['SUPERSET', 1, 'Разгибания ног', 'Количество повторов', 15, 15, 15],
    ['', 5, 'Гиперэкстензия ягодичная', 'Количество повторов', '15*4', '15*4', '15*4', '15*4', 'ОП 15 секунд'],
    [], ['', '№', 'Упражнение', 'Подход (сет)', 1, 2, 3, 4], ['', 1, 'Подтягивания в Гравитроне', 'Вес', 20], ['', 1, 'Подтягивания в Гравитроне', 'Количество повторов', 15, 12, 10, 8]];
  const p = parseProgram(rows.map(r => r.map(String)));
  assert.equal(p.days.length, 2);
  assert.equal(p.days[0].items[0].ss, true);
  assert.equal(p.days[0].items[0].plan[0].raw, '3×15');
  assert.equal(p.days[0].items[1].note, 'ОП 15 секунд');
  assert.equal(p.days[1].items[0].plan[0].raw, '15 / 12 / 10 / 8');
  assert.equal(p.days[1].items[0].w, 20);
});

test('фото программы (распознанный текст): дни, 8 недель, упражнения', () => {
  for (const f of ['ocr-plan-new.txt', 'ocr-plan-old.txt']) {
    const p = parseProgram(rowsFromText(fx(f), true), {ocr: true});
    assert.equal(p.weeks, 8, f);
    assert.ok(p.days.length >= 3, f + ': ' + p.days.length);
    const names = p.days.flatMap(d => d.items.map(i => i.src));
    assert.ok(names.includes('Боковые отведения'), f);
    assert.ok(names.length >= 18, f);
    assert.ok(p.days.every(d => d.items.every(i => i.plan.length >= 6)), f);
  }
});

test('названия из программы → упражнения дневника и справочника', () => {
  assert.equal(matchExercise('Болгарский', [])?.ex, 'Болгарские выпады');
  assert.equal(matchExercise('Верхний блок', ['Верхний блок, обратный хват'])?.ex, 'Верхний блок, обратный хват');
  assert.equal(matchExercise('Приседания с рез', []), null);
  assert.equal(matchExercise('Фрогги', [], {'фрогги': 'Разведения на ягодицы стоя'})?.ex, 'Разведения на ягодицы стоя');
});

const prog = {weeks: 2, start: '2026-11-27', days: [
  {name: 'День 1', items: [{src: 'Присед', ex: 'Присед в Смите', plan: [{s: 3, r: 8, raw: '3×8'}, {s: 4, r: 12, raw: '4×12'}]}]},
  {name: 'День 2', items: [{src: 'Румынская', ex: 'Румынская с гантелями', plan: [{s: 3, r: 12, raw: '3×12'}]}]}], done: []};
const W = [
  {id: 'a', date: '2026-11-20', items: [{ex: 'Присед в Смите', s: 3, r: 8, w: 20}]},
  {id: 'b', date: '2026-11-27', items: [{ex: 'Присед в Смите', s: 3, r: 8, w: 25}]},
  {id: 'c', date: '2026-11-29', items: [{ex: 'Румынская с гантелями', s: 3, r: 12, w: 20}]},
];

test('очередь: следующая тренировка и вес под новые повторы', () => {
  assert.deepEqual(nextSlot(prog), {w: 1, d: 0});
  assert.equal(slots(prog).length, 4);
  const it = planWorkout({...prog, done: [{w: 1, d: 0}, {w: 1, d: 1}]}, {w: 2, d: 0}, W)[0];
  assert.equal(it.s, 4); assert.equal(it.r, 12);
  assert.equal(it.prev.w, 25, 'история остаётся 25 кг на 8 повторений');
  assert.equal(it.w, null, '25 кг не подставляются к новому плану на 12 повторений');
});

test('П-7: вес тренера не заменяется прошлой тренировкой, расчёт — в заметке; повышение — по шагу снаряда', () => {
  const P = {weeks: 1, days: [{name: 'A', items: [{ex: 'Жим лёжа', w: 30, plan: [{s: 3, r: 8, raw: '3×8'}]}]}], done: []};
  const H = [{id: 'a', date: '2026-12-01', gym: 'G', items: [{ex: 'Жим лёжа', s: 3, r: 8, w: 40}]},
    {id: 'b', date: '2026-12-05', gym: 'G', items: [{ex: 'Жим лёжа', s: 3, r: 8, w: 40}]}];
  const c = planWorkout(P, {w: 1, d: 0}, H, 'G', {stepOf: () => 2.5, today: '2026-12-10'})[0];
  assert.equal(c.w, 30, 'вес тренера');
  assert.match(c.n, /расчёт предлагает 42,5, но вес тренера не заменяется/);
  const P2 = {weeks: 1, days: [{name: 'A', items: [{ex: 'Жим лёжа', plan: [{s: 3, r: 8, raw: '3×8'}]}]}], done: []};
  assert.equal(planWorkout(P2, {w: 1, d: 0}, H, 'G', {stepOf: () => 2.5, today: '2026-12-10'})[0].w, 42.5, 'план выполнен дважды — следующий вес');
  assert.equal(planWorkout(P2, {w: 1, d: 0}, H, 'G', {today: '2026-12-10'})[0].w, 40, 'шаг неизвестен — предыдущий вес, без угадывания');
  assert.equal(planWorkout(P2, {w: 1, d: 0}, H, 'G', {stepOf: () => 2.5, today: '2027-02-01'})[0].w, 40, 'перерыв — не повышается');
});

test('уже сделанные тренировки привязываются к дням, дата начала угадывается', () => {
  const links = linkHistory(prog, W);
  assert.deepEqual(links.map(x => [x.wid, x.w, x.d]), [['b', 1, 0], ['c', 1, 1]]);
  assert.equal(suggestStart(prog, W), '2026-11-27');
});

test('итоги программы: было → стало', () => {
  // в одной схеме повторов (6–8): 25×8 → 27,5×8; схема 9–12 с первой неделей не сравнивается
  const W2 = [...W, {id: 'd', date: '2026-12-04', items: [{ex: 'Присед в Смите', s: 4, r: 8, w: 27.5}]}];
  const r = programResults({...prog, done: [{w: 1, d: 0, wid: 'b'}, {w: 1, d: 1, wid: 'c'}, {w: 2, d: 0, wid: 'd'}]}, W2);
  assert.equal(r.sessions, 3); assert.equal(r.planned, 4);
  const sq = r.items.find(i => i.ex === 'Присед в Смите');
  assert.equal(sq.first.w, 25); assert.equal(sq.last.w, 27.5); assert.equal(sq.same, true);
  assert.ok(sq.pct > 0);
  assert.equal(r.top[0], 'Присед в Смите');
});

test('пирамида тренера: вес и повторы каждого подхода сохраняются (текст и таблица по столбцам)', async () => {
  const {pyramidOf} = await import('../../assets/js/program.js');
  assert.deepEqual(pyramidOf('40×12, 50×10, 60×8'), [{w: 40, r: 12}, {w: 50, r: 10}, {w: 60, r: 8}]);
  assert.deepEqual(pyramidOf('42,5кг×10 / 45 кг x 8'), [{w: 42.5, r: 10}, {w: 45, r: 8}]);
  assert.equal(pyramidOf('3×12'), null);
  const t = parseProgram([['Тренировка 1'], ['Присед', '40×12, 50×10, 60×8']]);
  const pl = t.days[0].items[0].plan[0];
  assert.equal(pl.s, 3);
  assert.deepEqual(pl.sets, [{w: 40, r: 12}, {w: 50, r: 10}, {w: 60, r: 8}]);
  const t2 = parseProgram([['№', 'Упражнение', 'Подход', '1', '2', '3'], ['1', 'Жим лёжа', 'Повторы', '12', '10', '8'], ['', '', 'Вес', '30', '35', '40']]);
  const p2 = t2.days[0].items[0].plan[0];
  assert.deepEqual(p2.sets, [{w: 30, r: 12}, {w: 35, r: 10}, {w: 40, r: 8}]);
  assert.equal(p2.rs, undefined);
});

test('B-02: после OCR вес не теряется и не становится ещё одной неделей', () => {
  for (const rows of [
    ['Упражнение Подходы Повторы Вес', 'Присед в Смите 3 10 20', 'Ягодичный мост 4 12 25'],
    ['Присед в Смите 3x10 20 кг', 'Ягодичный мост 4х12 25 кг'],
  ]) {
    const result = parseProgram(['День 1', ...rows], {ocr: true});
    assert.equal(result.weeks, 1);
    assert.equal(result.days.length, 1);
    assert.deepEqual(result.days[0].items.map(i => [i.src, i.plan[0].s, i.plan[0].r, i.w]),
      [['Присед в Смите', 3, 10, 20], ['Ягодичный мост', 4, 12, 25]]);
  }
});

test('назначение дня не заменяется последней вариацией по другому дню недели', () => {
  const p={weeks:3,days:[
    {items:[{ex:'Сгибания голени лежа',plan:[{s:3,r:10,raw:'3×10'}]}]},
    {items:[{ex:'Сгибания голени сидя',plan:[{s:3,r:15,raw:'3×15'}]}]},
    {items:[{ex:'Сгибания голени',plan:[{s:3,r:20,raw:'3×20'}]}]},
    {items:[{ex:'Жим лёжа'}]}
  ],done:[]};
  const W=[
    {id:'lying',date:'2026-12-15',gym:'A',items:[{ex:'Сгибания голени лежа',w:26,r:6,s:3}]},
    {id:'sitting',date:'2026-12-16',gym:'A',items:[{ex:'Сгибания голени сидя',w:35,r:10,s:3}]},
  ];
  const [generic]=planWorkout(p,{w:3,d:2},W,'A');
  assert.equal(generic.ex,'Сгибания голени');
  assert.equal(generic.r,20);
  assert.equal(generic.w,null);
  assert.equal(generic.prev,null);
  const [lying]=planWorkout(p,{w:3,d:0},W,'A');
  assert.equal(lying.ex,'Сгибания голени лежа');
  assert.equal(lying.prev.wid,'lying');
  assert.equal(lying.w,null);
});

test('нумерация упражнений 1, 2, 3 — не номера дней', () => {
  const p = parseProgram([['День 1'], ['1', 'Присед', '4×8'], ['2', 'Жим ногами', '3×12'], ['3', 'Румынская тяга', '3×10']]);
  assert.deepEqual(p.days.map(d => d.items.length), [3]);
});

test('таблица с колонками «Подходы», «Повторы», «Вес»', () => {
  const p = parseProgram([['Упражнение', 'Подходы', 'Повторы', 'Вес, кг', 'Отдых'], ['День 1'],
    ['Присед со штангой', '4', '8', '60', '90 сек'], ['Планка', '3', '40 сек', '', '90 сек'],
    ['День 2'], ['Жим лёжа', '3', '10-12', '35 кг', '']]);
  assert.deepEqual(p.days.map(d => d.name), ['День 1', 'День 2']);
  assert.deepEqual(p.days[0].items.map(i => [i.src, i.plan[0].raw, i.w]), [['Присед со штангой', '4×8', 60], ['Планка', '3×40', undefined]]);
  assert.deepEqual([p.days[1].items[0].plan[0].raw, p.days[1].items[0].w], ['3×10-12', 35]);
});

test('сообщение тренера: «подхода по», запятая после повторов, тире перед подходами', () => {
  const p = parseProgram(rowsFromText('3. Румынская тяга 3 подхода по 10, 50 кг\n1) Жим лёжа — 4 х 8 — 35 кг'));
  assert.deepEqual(p.days[0].items.map(i => [i.src, i.plan[0].raw, i.w]), [['Румынская тяга', '3×10', 50], ['Жим лёжа', '4×8', 35]]);
});

test('скриншот переписки: строки «3 по 12» не отбрасываются как шум распознавания', () => {
  const p = parseProgram(rowsFromText('2. Жим ногами 3 по 12\n1) Жим лёжа — 4 х 8 — 35 кг\nОтдых 90 секунд 18:42', true), {ocr: true});
  assert.deepEqual(p.days[0].items.map(i => [i.src, i.plan[0].raw]), [['Жим ногами', '3×12'], ['Жим лёжа', '4×8']]);
});

test('таблица «подход = столбец» с объединённой ячейкой названия и «повторы × подходы»', () => {
  const p = parseProgram([['', '№', 'Упражнение', 'Подход (сет)', '1', '2', '3', '4', 'Примечание'],
    ['', '1', 'Присед', 'Вес'], ['', '', '', 'Количество повторов', '15', '12', '10'],
    ['', '2', 'Мост', 'Вес'], ['', '', '', 'Количество повторов', '15*4', '', '', '', 'пауза 2 секунды'],
    ['', '3', 'Отведения', 'Вес'], ['', '', '', 'Количество повторов', '(10+10)*3'],
    ['', '4', 'Отжимания', 'Вес'], ['', '', '', 'Количество повторов', '(10-12)*3']]);
  assert.deepEqual(p.days[0].items.map(i => [i.src, i.plan[0].s, i.plan[0].r, i.plan[0].raw]),
    [['Присед', 3, 15, '15 / 12 / 10'], ['Мост', 4, 15, '4×15'], ['Отведения', 3, 10, '3×(10+10)'], ['Отжимания', 3, 10, '3×10-12']]);
  assert.equal(p.days[0].items[1].note, 'пауза 2 секунды');
});

test('срок программы, названный словами, читается; заголовки недель и частота — нет', () => {
  for (const [text, n] of [['Программа на 8 недель', 8], ['8-недельная программа', 8], ['Plan_6_weeks', 6], ['Срок: 12 нед.', 12]]) assert.equal(termOf(text), n, text);
  for (const text of ['Неделя 2', '1–4 неделя', '2 раза в неделю', 'через 2 недели повторить', 'на 2-3 недели', '3 weeks 2']) assert.equal(termOf(text), 0, text);
  assert.equal(parseProgram([['Программа на 8 недель'], ['День 1'], ['Присед 3×10']]).term, 8);
});

test('название из каталога без подходов не теряется — о нём спросят', () => {
  const items = parseProgram([['День 1'], ['Присед 3×10'], ['Ягодичный мост']]).days[0].items;
  assert.deepEqual(items.map(i => i.plan.length), [1, 0]);
});

test('«12/10/8/8 по 14 кг» — четыре подхода, вес 14, хвост не остаётся в названии', () => {
  const [a, b] = parseProgram([['День 1'], ['Жим гантелей 12/10/8/8 по 14 кг'], ['Присед 12/10/8/ по 40 кг']]).days[0].items;
  assert.deepEqual([a.src, a.plan[0].s, a.plan[0].raw, a.w], ['Жим гантелей', 4, '12/10/8/8', 14]);
  assert.deepEqual([b.src, b.plan[0].s, b.plan[0].raw, b.w], ['Присед', 3, '12/10/8', 40]);
});
