// П-7, П-8: рекомендация рабочего веса на тренировке, в подсказке формы, в «Тренировке дня» и на обзоре —
// одно расчётное ядро (engine/recommend через engine-view.recView). Синтетические данные, без дневника владелицы.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recView, recForExercise, planRange, autofillView, programLoadView} from '../../assets/js/engine-view.js';

const T = '2026-12-16';
const wk = (id, date, items, gym = 'Север') => ({id, date, gym, items});
const sets = (n, r, w, x = {}) => Array.from({length: n}, () => ({w, r, ...x}));
const rowsOf = (W, ex) => W.flatMap(w => (w.items || []).map((it, ii) => ({it, ii, w})).filter(x => x.it.ex === ex).map(x => ({wid: x.w.id, ii: x.ii})));
const rec = (W, ex, o = {}) => recView(W, rowsOf(W, ex), {today: T, step: 2.5, gym: 'Север', ...o});
const BENCH = 'Жим лёжа';

test('план выполнен две тренировки подряд — следующий доступный вес по шагу снаряда', () => {
  const W = [wk('a', '2026-12-05', [{ex: BENCH, sets: sets(3, 10, 45)}]), wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 45)}])];
  const r = rec(W, BENCH, {plan: {s: 3, r: 10}});
  assert.equal(r.rule, 'up');
  assert.equal(r.w, 47.5, 'шаг штанги 2,5, а не «+5 от 40 кг»');
  assert.equal(r.r, 10);
  assert.match(r.why, /^10\.12: все 3 подхода на 45 — 10\+ повт\. → следующий доступный вес$/);
});

test('план выполнен один раз — остаться (без порога «12 повторов»)', () => {
  const W = [wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 45)}])];
  const r = rec(W, BENCH, {plan: {s: 3, r: 10}});
  assert.equal(r.rule, 'stay');
  assert.equal(r.w, 45);
});

test('запас ≥2 повторов — повышение уже после одной тренировки', () => {
  const W = [wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 45, {rir: 3})}])];
  assert.equal(rec(W, BENCH, {plan: {s: 3, r: 10}}).w, 47.5);
});

test('перерыв, неполные подходы и отказ — вес не повышается', () => {
  const two = (x, date2 = '2026-12-10', n = 3) => [wk('a', date2 < '2026-12-05' ? '2026-10-20' : '2026-12-05', [{ex: BENCH, sets: sets(3, 10, 45, x)}]), wk('b', date2, [{ex: BENCH, sets: sets(n, 10, 45, x)}])];
  const brk = rec(two({}, '2026-11-01'), BENCH, {plan: {s: 3, r: 10}});
  assert.equal(brk.rule, 'stay'); assert.equal(brk.w, 45); assert.match(brk.why, /перерыв \d+ дн\. — вес не повышается/);
  const part = rec(two({}, '2026-12-10', 2), BENCH, {plan: {s: 3, r: 10}});
  assert.equal(part.w, 45); assert.match(part.why, /выполнено 2 из 3 рабочих подходов/);
  const fail = rec(two({rir: 0}), BENCH, {plan: {s: 3, r: 10}});
  assert.equal(fail.w, 45); assert.match(fail.why, /до отказа/);
});

test('диапазон тренера 8–12: повышение только когда все подходы дошли до верхней границы', () => {
  const mid = [wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 45)}])];
  const r1 = rec(mid, BENCH, {plan: {s: 3, r: 8, raw: '3×8-12'}});
  assert.equal(r1.rule, 'stay'); assert.equal(r1.r, 12); assert.match(r1.why, /в диапазоне 8–12 — добирать повторения/);
  const top = [wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 12, 45)}])];
  const r2 = rec(top, BENCH, {plan: {s: 3, r: 8, raw: '3×8-12'}});
  assert.equal(r2.rule, 'up'); assert.equal(r2.w, 47.5); assert.equal(r2.r, 8);
  assert.deepEqual(planRange({s: 3, r: 8, raw: '3×8–12'}), {rLo: 8, rHi: 12, sets: 3});
});

test('записанный вес вне шага не округляется вверх: «остаться» — тот вес, что был поднят', () => {
  const W = [wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 46)}])];
  assert.equal(rec(W, BENCH, {plan: {s: 3, r: 10}}).w, 46);
});

test('гантели: шаг 1 кг, способ записи «на гантель»', () => {
  const ex = 'Жим гантелей лёжа', it = {ex, wt: 'arm', nd: 2, sets: sets(3, 10, 12)};
  const W = [wk('a', '2026-12-05', [it]), wk('b', '2026-12-10', [it])];
  const r = rec(W, ex, {plan: {s: 3, r: 10}, step: 1, entry: {ex, wt: 'arm', nd: 2}});
  assert.equal(r.w, 13);
});

test('гантели «на руку» без числа гантелей (A1-D03): рекомендации нет, пока запись не уточнена', () => {
  const ex = 'Жим гантелей лёжа', it = {ex, wt: 'arm', sets: sets(3, 10, 12)};
  const W = [wk('a', '2026-12-05', [it]), wk('b', '2026-12-10', [it])];
  assert.equal(rec(W, ex, {plan: {s: 3, r: 10}, step: 1, entry: {ex, wt: 'arm'}}), null);
});

test('гравитрон: меньше помощи, помощь округляется в сторону большей помощи', () => {
  const ex = 'Подтягивания в гравитроне', it = {ex, mc: 'qa-grav', sets: sets(3, 8, 30)};
  const W = [wk('a', '2026-12-05', [it]), wk('b', '2026-12-10', [it])];
  const r = rec(W, ex, {plan: {s: 3, r: 8}, step: 5, entry: {ex, mc: 'qa-grav'}});
  assert.equal(r.rule, 'up'); assert.equal(r.w, 25); assert.match(r.why, /меньше помощи/);
});

test('тренажёр без номера — повышение только предварительное, в поле предыдущий вес', () => {
  const ex = 'Разгибание ног в тренажёре', it = {ex, sets: sets(3, 12, 30)};
  const W = [wk('a', '2026-12-05', [it]), wk('b', '2026-12-10', [it])];
  const r = rec(W, ex, {plan: {s: 3, r: 12}, step: 5});
  assert.equal(r.prelim, true); assert.equal(r.w, 30);
  assert.match(r.why, /Тренажёр не подтверждён — повышение только предварительное$/);
});

test('пирамида: вес всей пирамиды по одному подходу не повышается', () => {
  const it = {ex: BENCH, sets: [{w: 40, r: 10}, {w: 45, r: 8}, {w: 50, r: 6}]};
  const r = rec([wk('b', '2026-12-10', [it])], BENCH, {plan: {s: 3, r: 6}});
  assert.equal(r.rule, 'pyramid'); assert.equal(r.w, 50);
});

test('без плана: цель — повторы последней тренировки; длинная серия не превращается в 1ПМ', () => {
  const W = [wk('a', '2026-12-05', [{ex: BENCH, sets: sets(3, 15, 30)}]), wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 15, 30)}])];
  const r = rec(W, BENCH);
  assert.equal(r.rule, 'up'); assert.equal(r.w, 32.5); assert.equal(r.r, 15);
});

test('recForExercise: зал и условия последней тренировки, шаг из stepOf', () => {
  const W = [wk('a', '2026-12-05', [{ex: BENCH, sets: sets(3, 10, 45)}]), wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 45)}]),
    wk('c', '2026-12-12', [{ex: BENCH, sets: sets(3, 10, 80)}], 'Юг')];
  const seen = [];
  const r = recForExercise(W, BENCH, {gym: 'Север', today: T, stepOf: e => { seen.push(e.ex); return 1.25; }});
  assert.equal(r.w, 46.25, 'другой зал не влияет, шаг 1,25 из настроек');
  assert.deepEqual(seen, [BENCH]);
  assert.equal(recForExercise(W, 'Нет такого', {today: T}), null);
});

test('интерфейс подключён к ядру: тренировка, подсказка формы, «Тренировка дня», обзор', () => {
  const src = f => readFileSync(new URL('../../assets/js/' + f, import.meta.url), 'utf8');
  const live = src('sections/workout/live-ui.js'), app = src('app.js'), ov = src('overview-ui.js'), manual = src('sections/workout/manual-workout-history.js'), editor = src('sections/workout/workout-editor.js');
  assert.match(live, /import \{recView\} from '\.\.\/\.\.\/engine-view\.js'/);
  assert.match(live, /function recFor\(e\) \{[\s\S]{0,400}recView\(/);
  assert.doesNotMatch(live, /Math\.ceil\(e\.rec\.w/, 'подсказка не округляется вверх');
  for (const s of [live, app, ov, manual, editor]) assert.doesNotMatch(s, /\bprogression\(|\bloadFor\(/);
  assert.match(app, /createWorkoutEditor\(\{/);
  assert.match(app, /workoutEditor\.bindMachineAndHistory\(\)/);
  assert.match(editor, /bindManualWorkoutHistory\(\{/);
  assert.match(manual, /import \{recView\} from '\.\.\/\.\.\/engine-view\.js'/);
  assert.match(manual, /recView\(workouts,h\.adviceRows,/);
  assert.match(app, /const \{openEd,openFreshWorkout,startToday,/);
  assert.match(app, /initOverview\(\{[^\n]+,startToday,today,/);
  assert.match(editor, /recForExercise\(live\(getWorkouts\(\)\),it\.ex,/);
  assert.match(ov, /recForExercise\(pastWorkouts,it\.ex,/);
});

test('основания рекомендации переводятся: для каждой формулировки ядра есть шаблон в EN и DE', () => {
  const dict = f => readFileSync(new URL(`../../assets/i18n/${f}.txt`, import.meta.url), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#'));
  const ru = dict('ru'), en = dict('en'), de = dict('de');
  const tpl = ru.map((k, i) => ({k, en: en[i], de: de[i], re: new RegExp('^' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\d\\\}/g, '(.+?)') + '$', 's')})).filter(x => /\{\d\}/.test(x.k));
  const W1 = (sets1, sets2 = sets1, d1 = '2026-12-05') => [wk('a', d1, [{ex: BENCH, sets: sets1}]), wk('b', '2026-12-10', [{ex: BENCH, sets: sets2}])];
  const whys = [
    rec(W1(sets(3, 10, 45)), BENCH, {plan: {s: 3, r: 10}}).why,
    rec([wk('b', '2026-12-10', [{ex: BENCH, sets: sets(1, 10, 45, {rir: 2})}])], BENCH, {plan: {s: 1, r: 10}}).why,
    rec([wk('b', '2026-12-10', [{ex: BENCH, sets: sets(3, 10, 45)}])], BENCH, {plan: {s: 3, r: 10}}).why,
    rec(W1(sets(3, 10, 45), sets(3, 10, 45), '2026-09-01').slice(0, 1), BENCH, {plan: {s: 3, r: 10}}).why,
    rec(W1(sets(3, 10, 45), sets(2, 10, 45)), BENCH, {plan: {s: 3, r: 10}}).why,
    rec(W1(sets(3, 10, 45, {rir: 0})), BENCH, {plan: {s: 3, r: 10}}).why,
    (() => { const W = W1(sets(3, 7, 45)); return autofillView(W, rowsOf(W, BENCH), {plan: {s: 3, r: 8, raw: '3×8-12'}, gym: 'Север'}).why; })(),
    rec(W1(sets(3, 10, 45)), BENCH, {plan: {s: 3, r: 8, raw: '3×8-12'}}).why,
    rec([wk('b', '2026-12-10', [{ex: BENCH, sets: [{w: 40, r: 10}, {w: 45, r: 8}, {w: 50, r: 6}]}])], BENCH, {plan: {s: 3, r: 6}}).why,
  ];
  const ex = 'Подтягивания в гравитроне', g = {ex, mc: 'qa-grav', sets: sets(3, 8, 30)};
  whys.push(recView([wk('a', '2026-12-05', [g]), wk('b', '2026-12-10', [g])], [{wid: 'a', ii: 0}, {wid: 'b', ii: 0}], {plan: {s: 3, r: 8}, step: 5, today: T, entry: {ex, mc: 'qa-grav'}}).why);
  const m = {ex: 'Разгибание ног в тренажёре', sets: sets(3, 12, 30)};
  whys.push(recView([wk('a', '2026-12-05', [m]), wk('b', '2026-12-10', [m])], [{wid: 'a', ii: 0}, {wid: 'b', ii: 0}], {plan: {s: 3, r: 12}, step: 5, today: T}).why);
  assert.equal(new Set(whys).size, whys.length, 'каждый случай даёт своё основание');
  for (const w of whys) {
    const hit = tpl.find(x => x.re.test(w));
    assert.ok(hit, 'нет шаблона: ' + w);
    assert.ok(hit.en && !/[А-Яа-яЁё]/.test(hit.en.replace(/\{\d\}/g, '')), 'EN: ' + hit.k);
    assert.ok(hit.de && !/[А-Яа-яЁё]/.test(hit.de.replace(/\{\d\}/g, '')), 'DE: ' + hit.k);
  }
});

test('47 кг × 5 не становятся советом или автоподстановкой на 20 повторений', () => {
  const ex = 'Верхний блок, обратный хват';
  const W = [wk('b', '2026-12-10', [{ex, mc: 'qa-stack', sets: sets(3, 5, 47)}])];
  const o = {plan: {s: 3, r: 20}, gym: 'Север', entry: {ex, mc: 'qa-stack'}, today: T};
  assert.equal(rec(W, ex, o), null);
  const f = autofillView(W, rowsOf(W, ex), o);
  assert.equal(f.v, null);
  assert.match(f.why, /меньше плана/);
  assert.equal(autofillView(W, rowsOf(W, ex), {...o, plan: {...o.plan, w: 30, fixedW: true}}).v, 30);
});
test('12,5 × 15 подтверждает запас на 12: следующий известный шаг того же тренажёра', () => {
  const ex = 'Жим одной ногой, тренажёр 45° с блинами';
  const W = [wk('b', '2026-12-10', [{ex, mc: 'qa-leg', wt: 'leg', sets: sets(3, 15, 12.5)}])];
  const r = rec(W, ex, {plan: {s: 3, r: 12}, entry: {ex, mc: 'qa-leg', wt: 'leg'}});
  assert.equal(r.rule, 'up');
  assert.equal(r.w, 15);
  assert.equal(r.r, 12);
});

test('план получает расчёт из истории на 20 повт. без подстановки 47 кг × 5', () => {
  const ex = 'Верхний блок, обратный хват', entry = {ex,mc:'qa-stack'};
  const W = [wk('b', '2026-12-10', [{...entry,sets:sets(3,5,47)}])];
  const o = {plan:{s:3,r:20}, step:2.5, gym:'Север', entry, today:T};
  const x = programLoadView(W,rowsOf(W,ex),o);
  assert.equal(x.guide.kind,'estimate');
  assert.equal(x.guide.w,22.5);
  assert.equal(x.autofill.v,null);
  assert.equal(programLoadView(W,rowsOf(W,ex),{...o,plan:{s:3,r:12}}).guide.w,35);
});

test('многоповторная история и гантели: расчёт остаётся в единицах поля', () => {
  const ex='Болгарские выпады', entry={ex,wt:'arm',nd:2};
  const W = [wk('b','2026-12-10',[{...entry,sets:sets(3,12,5)}])];
  const o = {plan:{s:3,r:20},step:1,entry,today:T,gym:'Север'};
  assert.equal(programLoadView(W,rowsOf(W,ex),o).guide.w,3);
  const bad=[wk('b','2026-12-10',[{ex,wt:'arm',sets:sets(3,12,5)}])];
  assert.equal(programLoadView(bad,rowsOf(bad,ex),o).guide.w,undefined);
});


test('план 20 повторов: 35 × 15 ближе к цели, чем последняя серия 47 × 5', () => {
  const ex='Верхний блок, обратный хват', entry={ex,mc:'qa-stack'};
  const W=[wk('a','2026-12-08',[{...entry,sets:sets(4,15,35)}]),wk('b','2026-12-15',[{...entry,sets:sets(3,5,47)}])];
  const o={plan:{s:3,r:20},step:2.5,gym:'Север',entry,today:T};
  const x=programLoadView(W,rowsOf(W,ex),o);
  assert.equal(x.guide.date,'2026-12-08');
  assert.equal(x.guide.w,27.5);
  assert.equal(x.autofill.v,null);
  // При наличии подтверждённого запаса из актуальных подходов работает прежнее правило прогрессии.
  const G=[...W,wk('c','2026-12-16',[{...entry,sets:sets(3,22,25)}])];
  const g=programLoadView(G,rowsOf(G,ex),o);
  assert.equal(g.guide.kind,'suggested');
  assert.equal(g.guide.w,27.5);
});
