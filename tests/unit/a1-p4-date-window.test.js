// A1 · P-4: окно периода двоичным поиском обязано возвращать ровно те же тренировки и в том же порядке,
// что W.filter по дате — тогда сводка, мышцы и недели не меняются ни в одном знаке.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {syntheticDiary, rng} from '../fixtures/a1/synthetic.js';
import {WORKOUTS} from '../fixtures/a1/reference-diary.js';
import {inDates} from '../../assets/js/date-window.js';
import {migrate, applyOps, applyRemoteOps} from '../../assets/js/core.js';
import {periodStats} from '../../assets/js/summary.js';
import {muscleTonnage, weeklyMuscle} from '../../assets/js/muscles.js';

// как прежние условия вызывающего кода: тренировка без даты не отсекается границами окна
const filt = (W, a, b) => W.filter(w => typeof w?.date !== 'string' || ((!a || w.date >= a) && (!b || w.date <= b)));
const iso = t => new Date(t).toISOString().slice(0, 10);
function check(W, label, R = rng(5), n = 60) {
  const ds = W.map(w => w.date).filter(Boolean).sort(), lo = Date.parse(ds[0]) - 30 * 864e5, hi = Date.parse(ds.at(-1)) + 30 * 864e5;
  const cases = [['', ''], [ds[0], ''], ['', ds.at(-1)], [ds[3], ds[3]], ['2099-01-01', '2099-12-31'], [ds.at(-1), ds[0]]];
  for (let i = 0; i < n; i++) { const a = iso(lo + R() * (hi - lo)), b = iso(Date.parse(a) + R() * 400 * 864e5); cases.push([a, b], [a, ''], ['', b]); }
  for (const [a, b] of cases) {
    const got = inDates(W, a, b), exp = filt(W, a, b);
    assert.equal(got.length, exp.length, `${label} ${a}…${b}`);
    assert.ok(got.every((w, i) => w === exp[i]), `${label} ${a}…${b}: тот же порядок и те же объекты`);
  }
}

test('A1-P4 · окно = фильтр по дате: эталон, искусственный дневник, одинаковые даты, перемешанный порядок', () => {
  check(WORKOUTS, 'эталон');
  const SYN = migrate(syntheticDiary(400, 9))[0];
  check(SYN, 'искусственный');
  const R = rng(3), shuffled = [...SYN].sort(() => R() - 0.5), twins = [...SYN.slice(0, 50), ...SYN.slice(10, 30).map(w => ({...w, id: w.id + '-twin'}))];
  check(shuffled, 'перемешанный'); check(twins, 'одинаковые даты');
  check([...SYN.slice(0, 20), {id: 'no-date', items: []}, ...SYN.slice(20, 40)], 'тренировка без даты');
});

test('A1-P4 · правки и синхронизация: индекс окна пересобирается', async () => {
  let S = {workouts: migrate(syntheticDiary(200, 4))[0], body: []};
  check(S.workouts, 'до правок');
  S = applyOps(S, [{t: 'up', w: {...S.workouts[10], date: '2030-05-05'}}]); check(S.workouts, 'перенос даты');
  S = applyOps(S, [{t: 'del', id: S.workouts[50].id}]); check(S.workouts, 'удаление');
  S = applyOps(S, [{t: 'up', w: {...S.workouts[60], arch: true}}]); check(S.workouts, 'архив');
  S = applyRemoteOps(S, [{t: 'up', w: {...S.workouts[70], date: '2010-01-01'}}]); check(S.workouts, 'синхронизация');
  const W = S.workouts.slice(); check(W, 'копия');
  await null;   // замена на месте видна со следующего синхронного прохода
  W[5] = {...W[5], date: '2031-01-01'}; check(W, 'замена на месте');
});

test('A1-P4 · сводка, мышцы и недели не изменились', () => {
  const W = migrate(syntheticDiary(300, 12))[0], today = W.at(-1).date;
  const all = muscleTonnage(W, [], {}, '', '', {}), win = muscleTonnage(W, [], {}, W[100].date, W[200].date, {});
  const ref = muscleTonnage(filt(W, W[100].date, W[200].date), [], {}, '', '', {});
  assert.deepEqual(win, ref, 'мышцы за период = мышцы по отфильтрованному дневнику');
  assert.ok(all.total > win.total);
  const p = periodStats(W, [], {}, {}, today, 30), pr = periodStats(filt(W, '', today), [], {}, {}, today, 30);
  assert.equal(p.workouts, pr.workouts); assert.equal(p.tonnage, pr.tonnage);
  const wk = weeklyMuscle(W, [], {}, 'quads', today, 12), wr = weeklyMuscle(filt(W, '2000-01-01', today), [], {}, 'quads', today, 12);
  assert.deepEqual(wk, wr);
});
