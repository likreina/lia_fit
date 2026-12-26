import {tonOf} from '../../assets/js/core.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SPORTS, KIND_SPORT, fromWorkout, fromAct, sessionsOf, validate, totals, load, healthType, parseTime, mmss, pace, unitsFor, toKg, fromKg, fromM} from '../../assets/js/session.js';
import {ACTS} from '../../assets/js/sections/workout/activity-ui.js';
import {readFileSync} from 'node:fs';

test('справочник: постоянные id без повторов, у каждого типа «Других тренировок» есть вид спорта', () => {
  assert.equal(new Set(SPORTS.map(s => s.id)).size, SPORTS.length);
  for (const a of ACTS) assert.ok(SPORTS.some(s => s.id === KIND_SPORT[a.k]), a.k);
});

test('силовая: старая запись s×r×w становится сессией с подходами', () => {
  const s = fromWorkout({id: 'w1', date: '2026-12-01', gym: 'Зал 1', items: [{ex: 'Жим лёжа', s: 3, r: 8, w: 40}]});
  assert.deepEqual(validate(s), []);
  assert.equal(s.sport, 'strength');
  assert.equal(s.blocks[0].sets.length, 3);
  assert.equal(totals(s).ton, 960);
  assert.equal(healthType(s).ah, 'traditionalStrengthTraining');
});

test('бег: интервалы, темп и время из «25:30»', () => {
  const s = {id: 'r', date: '2026-12-02', sport: 'run', kind: 'run', rpe: 7,
    blocks: [{kind: 'intervals', items: [{m: 1000, s: parseTime('5:10')}, {m: 1000, s: parseTime('4:50')}, {m: 3000, s: parseTime('15:30')}]}]};
  assert.deepEqual(validate(s), []);
  const t = totals(s);
  assert.equal(t.m, 5000);
  assert.equal(t.dur, 1530);
  assert.equal(mmss(t.pace), '5:06');
  assert.equal(load(s), Math.round(1530 / 60 * 7));
  assert.equal(parseTime('1:02:10'), 3730);
  assert.equal(parseTime('25'), 1500);
});

test('бокс: раунды и отдых считаются во времени', () => {
  const s = {id: 'b', date: '2026-12-03', sport: 'combat', kind: 'box', blocks: [{kind: 'rounds', n: 6, work: 180, rest: 60}]};
  assert.deepEqual(validate(s), []);
  assert.equal(totals(s).dur, 6 * 180 + 5 * 60);
  assert.equal(totals(s).rounds, 6);
});

test('йога: удержания поз в секундах', () => {
  const s = {id: 'y', date: '2026-12-03', sport: 'mind', kind: 'yoga', blocks: [{kind: 'holds', items: [{name: 'Планка', s: 60}, {name: 'Собака мордой вниз', s: 45}]}]};
  assert.deepEqual(validate(s), []);
  assert.equal(totals(s).hold, 105);
  assert.equal(healthType(s).hc, 'EXERCISE_TYPE_YOGA');
});

test('смешанная тренировка: бег, подходы и раунды в одной сессии; ошибки находятся', () => {
  const s = {id: 'm', date: '2026-12-04', sport: 'multi', kind: 'other', dur: 3600, blocks: [
    {kind: 'intervals', items: [{m: 2000, s: 600}]}, {kind: 'sets', ex: 'Присед', sets: [{w: 50, r: 10}]}, {kind: 'rounds', n: 3, work: 60, rest: 30}]};
  assert.deepEqual(validate(s), []);
  assert.equal(totals(s).dur, 3600);
  assert.deepEqual(validate({...s, rpe: 11, blocks: [{kind: 'rounds', n: 0, work: 60}]}), ['rpe', 'blocks.0']);
  assert.deepEqual(validate({date: '1.12', sport: 'chess'}), ['date', 'sport']);
});

test('старая копия: силовые и «Другие тренировки» читаются как сессии без потерь', () => {
  const d = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));
  const acts = [{id: 'a1', date: '2026-11-20', type: 'run', min: 30, km: 5, lvl: 'mid', hr: 150, n: 'парк'}, {id: 'a2', date: '2026-11-21', type: 'yoga', min: 45}];
  const S = sessionsOf(d.workouts, acts);
  assert.equal(S.length, d.workouts.length + 2);
  for (const s of S) assert.deepEqual(validate(s), [], s.id);
  const run = S.find(s => s.id === 'a1');
  assert.equal(run.sport, 'run'); assert.equal(totals(run).m, 5000); assert.equal(run.dur, 1800); assert.equal(run.note, 'парк'); assert.equal(run.hr, 150);
  assert.equal(S.find(s => s.id === 'a2').sport, 'yoga');
  // тоннаж — единый: внешний вес × стороны (core.tonOf)
  const ton = d.workouts.reduce((a, w) => a + (w.items || []).reduce((b, i) => b + ((i.s || 0) && (i.r || 0) ? tonOf({...i, s: i.s}) : 0), 0), 0);
  assert.equal(S.filter(s => s.sport === 'strength').reduce((a, s) => a + totals(s).ton, 0), ton);
});

test('единицы: храним кг и метры, показываем по настройке и стране', () => {
  assert.equal(unitsFor(null, 'en-US'), 'imperial');
  assert.equal(unitsFor(null, 'ru-RU'), 'metric');
  assert.equal(unitsFor('metric', 'en-US'), 'metric');
  assert.equal(fromKg(100, 'imperial'), 220.5);
  assert.equal(toKg(220.5, 'imperial'), 100.02);
  assert.equal(fromM(5000), 5);
  assert.equal(fromM(1609.344, 'imperial'), 1);
  assert.equal(Math.round(pace(400, 480, 100)), 120);
});

import {overall, sportStats, sportRecords, parseGoal, goalProgress} from '../../assets/js/session.js';
const run = (id, date, items, extra = {}) => ({id, date, sport: 'run', kind: 'run', blocks: [{kind: 'intervals', items}], ...extra});
const SS = [
  run('r1', '2026-11-01', [{m: 5000, s: 1680}], {rpe: 6, hr: 150, kcal: 400}),
  run('r2', '2026-11-08', [{m: 1000, s: 290}, {m: 4000, s: 1240}], {rpe: 8, hr: 160}),
  {id: 's1', date: '2026-11-09', sport: 'swim', kind: 'swim', blocks: [{kind: 'intervals', items: [{m: 400, s: 480}, {m: 50, s: 50}]}]},
  {id: 'b1', date: '2026-11-10', sport: 'combat', kind: 'box', rpe: 7, blocks: [{kind: 'rounds', n: 6, work: 180, rest: 60}]},
];
test('прогресс: общие показатели и нагрузка session-RPE', () => {
  const o = overall(SS, '2026-11-01', '2026-11-30');
  assert.equal(o.n, 4); assert.equal(o.hr, 155); assert.equal(o.kcal, 400);
  assert.equal(o.load, 28 * 6 + Math.round(1530 / 60 * 8) + 23 * 7);
  assert.deepEqual(o.by, {run: 2, swim: 1, combat: 1});
});
test('прогресс: дистанция, лучший темп, рекорды; в плавании темп на 100 м от отрезков 100 м', () => {
  const r = sportStats(SS, 'run', '2026-11-01', '2026-11-30');
  assert.equal(r.m, 10000); assert.equal(r.bestPace, 290);
  assert.equal(sportStats(SS, 'swim', '2026-11-01', '2026-11-30').bestPace, 120);
  const rec = sportRecords(SS, 'run');
  assert.equal(rec.dist.m, 5000); assert.equal(rec.pace.v, 290); assert.equal(rec.pace.date, '2026-11-08');
  assert.equal(sportRecords(SS, 'combat').rounds.n, 6);
});
test('цели: «5 км за 25 минут», «проплыть 2 км без остановки», «10 км за 55:00»', () => {
  assert.deepEqual(parseGoal('5 км за 25 минут'), {m: 5000, s: 1500});
  assert.deepEqual(parseGoal('Проплыть 2 км без остановки'), {m: 2000, s: null});
  assert.deepEqual(parseGoal('10 km за 55:00'), {m: 10000, s: 3300});
  assert.deepEqual(parseGoal('1500 м за 30 мин'), {m: 1500, s: 1800});
  assert.equal(parseGoal('присед 60 кг на 5 раз'), null);
  const g = goalProgress(SS, 'run', parseGoal('5 км за 25 минут'));
  assert.equal(g.done, false); assert.equal(Math.round(g.best), 1530);
  assert.equal(goalProgress(SS, 'run', parseGoal('5 км за 26 минут')).done, true);
  assert.equal(goalProgress(SS, 'swim', parseGoal('проплыть 2 км')).done, false);
});
test('цели: 10 км за 50 минут — только оценка для «5 км за 25», факт не засчитан; «без остановки» — один отрезок', () => {
  const L = [run('x', '2026-11-20', [{m: 10000, s: 3000}])];
  const g = goalProgress(L, 'run', parseGoal('5 км за 25 минут'));
  assert.equal(g.done, false); assert.equal(g.fact, null); assert.equal(Math.round(g.est), 1500);
  const sw = [{id: 'w', date: '2026-11-21', sport: 'swim', kind: 'swim', dur: 3600, blocks: [{kind: 'intervals', items: [{m: 1000, s: 1200}, {m: 1000, s: 1200}]}]}];
  assert.equal(goalProgress(sw, 'swim', parseGoal('проплыть 2 км без остановки')).done, false);
  assert.equal(goalProgress([{...sw[0], blocks: [{kind: 'intervals', items: [{m: 2000, s: 2500}]}]}], 'swim', parseGoal('проплыть 2 км')).done, true);
});
test('время: 1:99, ноль, пусто и минуты > 59 в ч:мм:сс отклоняются; секунды сохраняются', async () => {
  const {fmtDur} = await import('../../assets/js/session.js');
  for (const bad of ['1:99', '0', '', '0:00', '-5', '1:60:00', '5:3.5', 'abc']) assert.equal(parseTime(bad), null, bad);
  assert.equal(parseTime('25:30'), 1530);
  assert.equal(fmtDur(1530, 'run'), '25:30'); assert.equal(fmtDur(5076, 'bike'), '1:24:36'); assert.equal(fmtDur(4500, 'strength'), '1 ч 15 мин');
  assert.equal(fromAct({id: 'a', date: '2026-11-01', type: 'run', min: 26, sec: 1530}).dur, 1530);
});

// #123: повреждённые записи «другой тренировки» не ломают загрузку и расчёты
test('cleanActs пропускает повреждённые блоки и не меняет исходные данные', async () => {
  const {cleanActs, totals, fromAct} = await import('../../assets/js/session.js');
  const raw = [
    {id: 'a', date: '2026-11-18', type: 'run', min: 30, blocks: [{kind: 'intervals'}]},
    {id: 'b', date: '2026-11-19', type: 'mixed', min: 40, blocks: [{kind: 'sets'}, null, {kind: 'nope'}, {kind: 'intervals', items: [{m: 1000, s: 300}]}]},
    {id: 'c', date: '2026-11-20', type: 'yoga', min: 25, blocks: 'не список'},
    {id: 'd', date: '2026-11-21', type: 'run', min: 20, km: 3},
    null,
  ];
  const before = JSON.stringify(raw);
  const {acts, bad} = cleanActs(raw);
  assert.equal(JSON.stringify(raw), before);
  assert.equal(bad, 1 + 3 + 1 + 1);
  assert.deepEqual(acts.map(a => a.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(acts[0].blocks, []);
  assert.equal(acts[1].blocks.length, 1);
  assert.equal(acts[3], raw[3]); // целая запись не копируется
  assert.equal(totals(fromAct(acts[1])).m, 1000);
  assert.deepEqual(cleanActs(undefined), {acts: [], bad: 0});
  // и без чистки расчёт не падает на блоке без списка
  assert.equal(totals({blocks: [{kind: 'intervals'}, {kind: 'holds'}, {kind: 'sets'}]}).m, 0);
});
