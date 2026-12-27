import {existsSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {bundle} from '../../native-ios/build-core.mjs';
import {prepare} from '../../native-ios/crosscode.mjs';
import {groups, tonOf} from '../../assets/js/core.js';

// Голый контекст без DOM, crypto и structuredClone — как JavaScriptCore на iPhone
async function core() {
  const dir = await mkdtemp(join(tmpdir(), 'ios-core-'));
  try {
    await bundle(join(dir, 'core.js'));
    const context = vm.createContext({});
    vm.runInContext(await readFile(join(dir, 'core.js'), 'utf8'), context);
    return (method, data, args) => JSON.parse(context.StrebivoCore.call(method, data ? JSON.stringify(data) : '', args ? JSON.stringify(args) : ''));
  } finally { await rm(dir, {recursive: true, force: true}); }
}

test('iPhone: тренировка по программе записывается в дневник и отмечает день программы', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const view = call('today', data, {today: '2026-12-25'});
  assert.deepEqual([typeof view.program.progress.done, typeof view.program.progress.all], ['number', 'number']); // поля из Models.swift
  const {w, d} = view.program.next;
  const session = call('start', data, {w, d, today: '2026-12-25', now: 1800000000000});
  assert.equal(session.exercises.length, view.program.next.exercises.length);
  const e = session.exercises[0];
  assert.ok(e.previous, 'прошлый результат виден');
  assert.ok(session.exercises.some(x => x.record), 'рекорд ≈1ПМ приходит в тренировку');
  assert.ok(e.sets[0].hintW, 'совет по весу есть');
  e.sets[0] = {...e.sets[0], w: '42,5', r: '8', done: true};
  e.sets[1] = {...e.sets[1], w: '', r: '', done: true}; // подсказка принята отметкой
  const out = call('finish', data, {session, minutes: 40});
  const saved = out.data.workouts.find(x => x.id === session.id);
  assert.equal(saved.items[0].w, 42.5);
  assert.equal(saved.items[0].pi, JSON.parse(e.fields).pi);
  assert.match(saved.items[0].iid, /^[0-9a-f-]{36}$/);
  assert.equal(out.workout.tonnage, Math.round(saved.items.reduce((n, i) => n + tonOf(i), 0)));
  assert.ok(out.data.profile.programs[0].done.some(x => x.wid === session.id && x.w === w && x.d === d));
  assert.throws(() => call('finish', out.data, {session, minutes: 40}), /duplicate/);
});

test('iPhone: пустая тренировка не сохраняется, прогресс и копия совпадают с сайтом', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const free = call('start', data, {today: '2026-12-25', now: 1800000000000});
  free.exercises.push(call('addExercise', data, {name: 'Присед со штангой'}));
  assert.throws(() => call('finish', data, {session: free, minutes: 1}), /empty/);
  const list = call('progress', data);
  assert.equal(list.length, groups(data.workouts).length);
  assert.ok(list.every(x => x.name && (x.points.length || x.note)));
  assert.ok(list.some(x => x.points.length > 1));
  const {text} = call('exportBackup', data);
  const back = call('importBackup', null, {text});
  assert.equal(back.workouts, data.workouts.length);
  assert.equal(back.programs, 1);
  assert.equal(call('journal', back.data).length, data.workouts.length);
});

test('iPhone: питание — день, норма, добавление и удаление записи, вода', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const day = call('food', data, {date: '2026-12-25'});
  assert.equal(day.meals.length, 4);
  assert.equal(day.totals.count, day.meals.reduce((n, m) => n + m.items.length, 0));
  const hits = call('foodSearch', data, {q: 'гречка'});
  assert.ok(hits.length >= 1 && hits.every(h => h.name.toLowerCase().includes('гречка')));
  const pick = hits[0];
  const added = call('addFood', data, {date: '2026-12-25', meal: 'lunch', name: pick.name, g: 200, k100: pick.k100, p100: pick.p100, f100: pick.f100, c100: pick.c100, now: 1800000000000});
  const after = call('food', added.data, {date: '2026-12-25'});
  assert.equal(after.totals.count, day.totals.count + 1);
  assert.ok(Math.abs(after.totals.kcal - (day.totals.kcal + pick.k100 * 2)) <= 1);
  assert.ok(after.meals.find(m => m.key === 'lunch').items.some(i => i.id === added.id && i.kcal === Math.round(pick.k100 * 2)));
  const removed = call('removeFood', added.data, {id: added.id});
  assert.equal(call('food', removed.data, {date: '2026-12-25'}).totals.count, day.totals.count);
  assert.throws(() => call('addFood', data, {date: '2026-12-25', meal: 'lunch', name: 'x', g: 0, k100: 100}), /граммах/);
  const watered = call('setWater', data, {date: '2026-12-25', ml: 1500});
  assert.equal(call('food', watered.data, {date: '2026-12-25'}).water, 1500);
});

test('iPhone: замеры — запись, список и удаление', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const before = call('body', data, {today: '2026-12-25'});
  const added = call('addBody', data, {date: '2026-12-25', w: '61,4', waist: '70', now: 1800000000000});
  const m = added.data.body.find(x => x.id === added.id);
  assert.equal(m.w, 61.4);
  assert.equal(m.waist, 70);
  assert.equal(m.hips, null);
  const after = call('body', added.data, {today: '2026-12-25'});
  assert.equal(after.rows.length, before.rows.length + 1);
  assert.equal(after.rows[0].id, added.id);
  assert.match(after.rows[0].text, /Вес 61,4 кг · Талия 70 см/);
  assert.throws(() => call('addBody', data, {date: '2026-12-25', now: 1}), /хотя бы один/);
  assert.equal(call('body', call('removeBody', added.data, {id: added.id}).data, {today: '2026-12-25'}).rows.length, before.rows.length);
});

test('iPhone: настройки входа берутся из файла сайта, числа в «Питании» пишутся по-русски', async () => {
  const call = await core();
  const config = call('config');
  assert.match(config.url, /^https:\/\/.+\.supabase\.co$/);
  assert.match(config.key, /^sb_publishable_/);
  assert.ok(config.sitekey);
  const {data} = call('demo', null, {today: '2026-12-25'});
  const texts = call('food', data, {date: '2026-12-25'}).meals.flatMap(m => m.items.map(i => i.text));
  assert.ok(texts.some(t => /Б \d+,\d/.test(t)));
  assert.ok(texts.every(t => !/\d\.\d/.test(t)));
});

test('iPhone: «Сегодня» и журнал — неделя, совет по весу, вода и приёмы пищи из расчётов сайта', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const view = call('today', data, {today: '2026-12-25'});
  assert.equal(view.dayTitle, 'Пятница, 25 декабря');
  assert.equal(view.week.range, '21–27 декабря');
  assert.ok(view.week.n >= 1);
  assert.ok(view.program.next.exercises.some(e => /кг/.test(e.advice)));
  assert.ok(view.program.weeks >= view.program.week);
  assert.equal(view.doneToday.length, call('journal', data).filter(r => r.date === '2026-12-25').length);
  assert.equal(view.meals.meals.length, 4);
  assert.ok(view.water.norm > 0);
  const [first] = call('journal', data);
  assert.equal(first.weekTitle, '21–27 декабря');
  assert.match(first.note, /упражнени/);
  assert.match(first.weekNote, /трениров/);
});

test('iPhone: дневник из аккаунта скачивается, записанное в приложении повторяется поверх', async () => {
  const call = await core();
  const {data: cloud} = call('demo', null, {today: '2026-12-25'});
  const mine = call('addBody', null, {date: '2026-12-25', w: '61,4', now: 1800000000000});
  const out = call('pull', mine.data, {row: {data: cloud, ver: 3}, ops: mine.ops});
  assert.equal(out.workouts, cloud.workouts.length);
  assert.equal(out.data.body.length, cloud.body.length + 1);
  const again = call('pull', out.data, {row: {data: cloud, ver: 3}, ops: mine.ops});
  assert.deepEqual(again.data.body.length, out.data.body.length);
  assert.throws(() => call('pull', null, {row: {data: {}}}), /bad_data/);
});

test('iPhone: «Общий» прогресс и «Профиль» считаются из того же дневника', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const week = call('summary', data, {today: '2026-12-25', period: 7});
  assert.equal(week.bars.length, 7);
  // тоннаж недели не пропадает: он есть и в «Прогрессе», и на «Сегодня», и в столбиках
  assert.match(week.volume, /\d/);
  assert.equal(week.volume, call('today', data, {today: '2026-12-25'}).week.volume);
  assert.ok(week.bars.some(b => b.value > 0));
  assert.equal(week.workouts, call('today', data, {today: '2026-12-25'}).week.n);
  const quarter = call('summary', data, {today: '2026-12-25', period: 91});
  assert.ok(quarter.workouts > week.workouts && quarter.records >= quarter.list.length);
  assert.ok(quarter.year.count > 0 && quarter.year.cells.some(c => c.on));
  const profile = call('profile', data, {today: '2026-12-25'});
  assert.equal(profile.stats[0].value, String(data.workouts.length));
  assert.equal(profile.programs.length, 1);
  const set = call('setWeekGoal', data, {n: 5});
  assert.equal(call('profile', set.data, {today: '2026-12-25'}).weekGoal, 5);
  const day = call('food', data, {date: '2026-12-25'});
  assert.equal(day.week.length, 7);
  assert.equal(day.week[0].wd, 'пн');
});

test('iPhone: в аккаунт уходят только записи приложения, копия и личное не уходят', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const row = {data: {...data, profile: {...data.profile}}, ver: 3};
  delete row.data.profile.vault;
  const added = call('addBody', data, {date: '2026-12-25', w: '61,4', now: 1800000000000});
  const out = call('push', added.data, {row, ops: added.ops});
  assert.equal(out.blocked, false);
  assert.equal(out.send.body.length, data.body.length + 1);
  assert.equal(out.send.workouts.length, data.workouts.length);
  assert.ok(!('vault' in out.send.profile) && !('local' in out.send));
  assert.equal(call('push', data, {row, ops: []}).send, null);
  const copy = call('importBackup', null, {text: call('exportBackup', data).text});
  assert.deepEqual(call('push', copy.data, {row, ops: [...copy.ops, ...added.ops]}), {send: null, blocked: true});
});

test('iPhone: замена упражнения и вариант на ходу не трогают сделанные подходы', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const {w, d} = call('today', data, {today: '2026-12-25'}).program.next;
  const session = call('start', data, {w, d, today: '2026-12-25', now: 1800000000000});
  const e = session.exercises[0];
  e.sets[0] = {...e.sets[0], w: '40', r: '8', done: true};

  const swapped = call('replace', data, {exercise: e, name: 'Жим гантелей сидя', gym: session.gym});
  assert.equal(swapped.exercises.length, 2);
  assert.equal(swapped.index, 1);
  assert.equal(swapped.exercises[0].ex, e.ex);
  assert.deepEqual(swapped.exercises[0].sets.map(s => s.done), [true]);
  assert.equal(swapped.exercises[1].sets.length, e.sets.length - 1);
  assert.equal(swapped.exercises[1].was, e.ex, 'в плане было прежнее упражнение');
  assert.equal(swapped.exercises[1].plan, e.plan);

  // в журнал уходят обе записи, замена помнит исходное назначение
  const next = swapped.exercises[1];
  next.sets[0] = {...next.sets[0], w: '12', r: '10', done: true};
  session.exercises.splice(0, 1, ...swapped.exercises);
  const saved = call('finish', data, {session, minutes: 30}).data.workouts.find(x => x.id === session.id);
  assert.deepEqual(saved.items.map(i => i.ex), [e.ex, 'Жим гантелей сидя']);
  assert.equal(saved.items[1].was, e.ex);
});

test('iPhone: условия варианта и разминка записываются так же, как на сайте', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const session = call('start', data, {today: '2026-12-25', now: 1800000000000});
  const e = call('addExercise', data, {name: 'Присед со штангой', gym: session.gym});
  const view = call('variants', data, {exercise: e});
  assert.ok(view.names.includes('Гоблет-присед'));
  assert.deepEqual(view.rows.map(r => r.key), ['rom']);
  const deep = call('condition', data, {exercise: e, key: 'rom', value: 'deep', gym: session.gym}).exercises[0];
  assert.equal(JSON.parse(deep.fields).rom, 'deep');
  deep.sets[0] = {...deep.sets[0], w: '20', r: '10', k: 'w', done: true};
  deep.sets[1] = {...deep.sets[1], w: '40', r: '8', done: true};
  session.exercises.push(deep);
  const saved = call('finish', data, {session, minutes: 20}).data.workouts.find(x => x.id === session.id);
  assert.deepEqual(saved.items.map(i => [i.w, i.wu === true, i.rom]), [[20, true, 'deep'], [40, false, 'deep']]);
  assert.equal(call('start', data, {today: '2026-12-25', now: 1, gym: 'Новый зал'}).gym, 'Новый зал');
});

test('iPhone: правка прошлой тренировки меняет только изменённое и не теряет поля записи', async () => {
  const call = await core();
  const {data} = call('demo', null, {today: '2026-12-25'});
  const old = [...data.workouts].sort((a, b) => b.date.localeCompare(a.date))[0];
  old.items[0] = {...old.items[0], pi: 'pi-test', was: 'Было по плану', iid: 'iid-test'};
  const view = call('editor', data, {id: old.id});
  assert.equal(view.items.length, old.items.length);

  const untouched = call('saveWorkout', data, view).data.workouts.find(w => w.id === old.id);
  assert.deepEqual(untouched, old, 'без изменений запись остаётся той же');

  view.items[0].sets[0] = {...view.items[0].sets[0], w: '47,5'};
  view.gym = 'Другой зал';
  view.items.push({index: null, ex: 'Присед со штангой', sets: [{w: '40', r: '8'}, {w: '40', r: '8'}]});
  const saved = call('saveWorkout', data, view).data.workouts.find(w => w.id === old.id);
  assert.equal(saved.gym, 'Другой зал');
  assert.equal(saved.items[0].pi, 'pi-test');
  assert.equal(saved.items[0].iid, 'iid-test');
  assert.equal(saved.items[0].was, 'Было по плану');
  assert.equal(saved.items[0].sets?.[0].w ?? saved.items[0].w, 47.5);
  assert.deepEqual([saved.items.at(-1).ex, saved.items.at(-1).s, saved.items.at(-1).w], ['Присед со штангой', 2, 40]);
  assert.match(saved.items.at(-1).iid, /^[0-9a-f-]{36}$/);
  assert.throws(() => call('saveWorkout', data, {...view, items: [{index: null, ex: 'Присед со штангой', sets: [{w: '', r: ''}]}]}), /повторы/);

  const past = call('editor', data, {date: '2026-12-01'});
  past.items.push({index: null, ex: 'Присед со штангой', sets: [{w: '30', r: '10'}]});
  assert.equal(call('saveWorkout', data, {...past, id: '', now: 5}).data.workouts.length, data.workouts.length + 1);
  assert.equal(call('saveWorkout', data, {...view, items: []}).data.workouts.some(w => w.id === old.id && !w.arch), false);
});

test('iPhone: план тренера текстом становится активной программой, правка сохраняет отмеченные дни', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const draft = call('programDraft', data, {text: 'День 1\nПрисед со штангой 4×8 60 кг\nЖим гантелей сидя 3×12\n\nДень 2\nТяга верхнего блока 3×10', today});
  assert.equal(draft.days.length, 2);
  assert.equal(draft.days[0].items[0].weight, '60');
  draft.name = 'Зимняя';
  const made = call('saveProgram', data, {draft, today}).data;
  const list = call('programs', made);
  assert.equal(list[0].name, 'Зимняя');
  assert.equal(list[0].status, 'active');
  assert.equal(made.profile.programs.filter(p => p.status === 'active').length, 1);
  assert.equal(call('today', made, {today}).program.name, 'Зимняя');

  const id = list[0].id;
  const skipped = call('programAction', made, {id, action: 'skip', today}).data;
  const edit = call('programDraft', skipped, {id, today});
  edit.days[0].items[0].plan = '5×5';
  const saved = call('saveProgram', skipped, {draft: edit, today}).data.profile.programs.find(p => p.id === id);
  const before = skipped.profile.programs.find(p => p.id === id);
  assert.equal(saved.days[0].items[0].plan[0].raw, '5×5');
  assert.equal(saved.days[0].items[0].id, before.days[0].items[0].id);
  assert.deepEqual(saved.done, before.done);
  assert.deepEqual(saved.days[0].items[1], before.days[0].items[1]);

  const old = made.profile.programs.find(p => p.status === 'paused');
  const back = call('programAction', made, {id: old.id, action: 'activate', today}).data.profile.programs;
  assert.equal(back.find(p => p.status === 'active').id, old.id);
  assert.equal(call('programAction', made, {id, action: 'delete', today}).data.profile.programs.length, made.profile.programs.length - 1);
  assert.throws(() => call('programDraft', data, {text: 'привет', today}), /не нашлось/);
});

test('iPhone: срок берётся из плана или спрашивается, непонятное подтверждает человек', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const short = call('programDraft', data, {text: 'День 1\nПрисед со штангой 4×8', today});
  assert.deepEqual([short.askWeeks, short.weeks, short.days[0].items[0].unsure, short.unread], [true, 4, false, []]);
  for (const [text, weeks] of [['Программа на 8 недель\nПрисед со штангой 4×8', 8], ['План на 2 месяца\nПрисед со штангой 4×8', 8]]) {
    const long = call('programDraft', data, {text, today});
    assert.deepEqual([long.askWeeks, long.weeks, long.unread], [false, weeks, []], text);
  }
  const vague = call('programDraft', data, {text: 'Неделя 1\nДень 1\nХитрая штука 3×10\nпланка сколько сможешь', today});
  assert.equal(vague.askWeeks, true);
  assert.equal(vague.days[0].items[0].unsure, true);
  assert.deepEqual(vague.unread, ['планка сколько сможешь']);
  assert.throws(() => call('saveProgram', data, {draft: vague, today}), /Проверь/);
});

test('iPhone: свой отдых и тренажёр зала сохраняются так же, как на сайте, и уходят в аккаунт', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const e = call('addExercise', data, {name: 'Жим ногами', gym: 'Дом'});
  assert.equal(call('setup', data, {exercise: e, gym: 'Дом'}).rest, null);
  const rested = call('setRest', data, {exercise: e, gym: 'Дом', seconds: 150});
  assert.equal(call('setup', rested.data, {exercise: e, gym: 'Дом'}).rest, 150);
  assert.equal(call('setup', rested.data, {exercise: e, gym: 'Другой'}).rest, null);
  const reset = call('setRest', rested.data, {exercise: e, gym: 'Дом', seconds: null});
  assert.equal(call('setup', reset.data, {exercise: e, gym: 'Дом'}).rest, null);

  const added = call('saveMachine', data, {gym: 'Дом', mt: 'legpress', brand: 'Hammer Strength', model: '', k: 1, base: '53', now: 7});
  const view = call('setup', added.data, {exercise: e, gym: 'Дом'});
  assert.ok(view.machines.some(m => m.id === added.id));
  const chosen = call('condition', added.data, {exercise: e, key: 'mc', value: added.id, gym: 'Дом'}).exercises[0];
  assert.equal(JSON.parse(chosen.fields).mc, added.id);
  const row = {data: {v: 2, workouts: data.workouts, profile: data.profile}};
  const sent = call('push', added.data, {row, ops: [...added.ops, ...rested.ops]});
  assert.equal(sent.blocked, false);
  assert.ok(sent.send.machines.some(m => m.id === added.id));
  assert.ok(Object.values(sent.send.profile.trainingPreferences.restByVariant).includes(150));
});

test('iPhone: нагрузка на мышцы, справочник и схема тела берутся из расчётов сайта', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const shapes = call('shapes', null, {});
  assert.ok([...shapes.body, ...shapes.front.flatMap(m => m.paths), ...shapes.back.flatMap(m => m.paths)].every(p => (p.length - 2) % 6 === 0));
  const sum = call('muscles', data, {days: 91, today});
  assert.equal(sum.rows.length, 17);
  assert.ok(sum.rows[0].sets > 0 && sum.rows[0].share === 1);
  const one = call('muscle', data, {key: sum.rows[0].key, days: 91, today});
  assert.equal(one.weeks.length, 12);
  assert.ok(one.exercises.length);
  const found = call('library', data, {query: 'присед'});
  const card = call('exerciseCard', data, {name: found.groups[0].items[0].name});
  assert.ok(card.roles.length && card.youtube.startsWith('https://www.youtube.com/'));
  assert.ok(call('exerciseCard', data, {name: 'Жим ногами'}).cues.length);
});

test('iPhone: кардио и шаги записываются так же, как на сайте, и уходят в аккаунт', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const added = call('saveAct', data, {type: 'run', date: today, minutes: '25:30', km: '4,2', lvl: 'high', rpe: 7, now: 11});
  const view = call('activity', added.data, {today});
  const run = view.week.find(a => a.id === added.id);
  assert.equal(run.minutes, '25:30');
  assert.equal(run.km, '4,2');
  assert.ok(view.count >= 1 && view.minutes >= 26);
  assert.throws(() => call('saveAct', data, {type: 'run', date: today, minutes: '', now: 1}), /длительность/);
  const gone = call('deleteAct', added.data, {id: added.id});
  assert.ok(!call('activity', gone.data, {today}).week.some(a => a.id === added.id));
  const stepped = call('saveSteps', data, {date: today, n: '9100'});
  assert.equal(call('activity', stepped.data, {today}).steps.today, 9100);
  assert.throws(() => call('saveSteps', data, {date: today, n: 'много'}), /шагов/);
  const goal = call('setStepGoal', stepped.data, {n: 10000});
  assert.equal(call('activity', goal.data, {today}).steps.goal, 10000);
  const sent = call('push', goal.data, {row: {data: {v: 2, workouts: data.workouts, profile: data.profile}}, ops: [...added.ops, ...stepped.ops]});
  assert.equal(sent.blocked, false);
  assert.ok(sent.send.profile.acts.some(a => a.id === added.id));
  assert.equal(sent.send.profile.steps[today], 9100);
});

test('iPhone: рецепты — подборка, свой рецепт и порция в дневнике питания', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const view = call('recipes', data, {meal: 'breakfast', fit: false, today});
  assert.ok(view.list.length && view.own.length);
  const card = call('recipe', data, {id: view.list[0].id, scale: 0.5, today});
  assert.ok(card.steps.length && card.ingredients.length);
  const eaten = call('eatRecipe', data, {id: card.id, scale: 0.5, meal: 'breakfast', date: today, now: 3});
  assert.ok(call('food', eaten.data, {date: today}).meals[0].items.some(i => i.name === card.name));
  const kept = call('keepRecipe', data, {id: card.id, now: 4});
  assert.throws(() => call('keepRecipe', kept.data, {id: card.id, now: 5}), /уже есть/);
  assert.throws(() => call('saveRecipe', data, {name: 'Каша', rows: [{name: 'Овсянка', g: '', k100: '350'}], now: 6}), /граммы/);
  const saved = call('saveRecipe', data, {name: 'Каша', serv: '2', rows: [{name: 'Овсянка', g: '100', k100: '350', p100: '', f100: '', c100: ''}], now: 6});
  const own = call('recipes', saved.data, {today}).own.find(r => r.name === 'Каша');
  assert.equal(own.portion, 50);
  assert.ok(call('foodSearch', saved.data, {q: 'каша'}).some(f => f.name === 'Каша'));
  assert.ok(!call('recipes', call('removeRecipe', saved.data, {id: own.id}).data, {today}).own.some(r => r.id === own.id));
});

test('iPhone: анкета сохраняется теми же записями, что на сайте', async () => {
  const call = await core();
  const today = '2026-12-25';
  const {data} = call('demo', null, {today});
  const form = call('profileForm', data, {});
  assert.ok(form.sports.length && form.kinds.length > 5);
  assert.throws(() => call('saveProfile', data, {...form, by: '1800', today}), /год/);
  assert.throws(() => call('saveProfile', data, {...form, sports: [], today}), /хотя бы один/);
  const out = call('saveProfile', data, {...form, h: '171,5', goal: 'gain', sports: [...form.sports, 'run'], today});
  const after = call('profileForm', out.data, {});
  assert.equal(after.h, '171,5');
  assert.equal(after.goal, 'gain');
  assert.ok(after.sports.includes('run'));
  const sent = call('push', out.data, {row: {data: {v: 2, workouts: data.workouts, profile: data.profile}}, ops: out.ops});
  assert.equal(sent.blocked, false);
  assert.equal(sent.send.profile.goal, 'gain');
});

test('iPhone: «Гид» — те же тексты и поиск, что на сайте', async () => {
  const call = await core();
  const home = call('guide', null, {});
  assert.equal(home.sections.length, 4);
  assert.ok(call('guide', null, {q: 'отдых'}).results.length);
  for (const item of home.sections.flatMap(s => s.items)) {
    const article = call('guideArticle', null, {n: item.n});
    assert.ok(article.blocks.length);
    // у каждой названной схемы есть обе картинки (у «Частых вопросов» схемы нет, как на сайте)
    for (const theme of ['light', 'dark']) if (article.figure) assert.ok(existsSync(`assets/img/guide/ru/${article.figure}-m-${theme}.svg`), `нет схемы ${item.n}`);
  }
});

test('CrossCode: в Resources лежит всё, что приложение берёт из себя', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ios-res-'));
  try {
    await prepare(join(dir, 'Resources'));
    const plist = await readFile(new URL('../../native-ios/Info.plist', import.meta.url), 'utf8');
    const project = await readFile(new URL('../../native-ios/project.yml', import.meta.url), 'utf8');
    const fonts = project.match(/UIAppFonts: \[(.+)\]/)[1].split(', ');
    for (const file of ['core.js', 'ex', 'ru', 'AppIcon60x60@3x.png', ...fonts]) assert.ok(existsSync(join(dir, 'Resources', file)), file);
    for (const font of fonts) assert.ok(plist.includes(`<string>${font}</string>`), font);
  } finally { await rm(dir, {recursive: true, force: true}); }
});
