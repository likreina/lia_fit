// A1 · P-3: core.groups строит строки истории один раз на объект тренировки. Результат обязан совпадать
// с прежним groups (дословная копия без кэша — tests/fixtures/a1/groups-reference.js) до и после любых
// изменений дневника: архив, удаление, правка, смена условий, синхронизация, фильтр по залу и периоду.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WORKOUTS} from '../fixtures/a1/reference-diary.js';
import {syntheticDiary} from '../fixtures/a1/synthetic.js';
import {groupsReference} from '../fixtures/a1/groups-reference.js';
import {groups, migrate, applyOps, applyRemoteOps} from '../../assets/js/core.js';

const SYN = migrate(syntheticDiary(250, 31))[0];
const same = (W, label) => assert.deepEqual(groups(W), groupsReference(W), label);
const state = W => ({workouts: W, body: []});

test('A1-P3 · эталонный и искусственный дневники, повторный вызов, фильтры зала и периода', () => {
  same(WORKOUTS, 'эталон'); same(WORKOUTS, 'эталон, из кэша');
  same(SYN, 'искусственный'); same(SYN, 'искусственный, из кэша');
  same(SYN.filter(w => w.gym === 'Зал B'), 'зал B');
  same(SYN.filter(w => w.date >= '2015-06-01' && w.date <= '2015-12-31').map(w => (w.arch ? {...w, arch: false} : w)), 'период с архивом');
});

test('A1-P3 · правки дневника: кэш по объекту тренировки не устаревает', () => {
  let S = state(SYN.slice(0, 150));
  groups(S.workouts);
  const a = S.workouts[40];
  S = applyOps(S, [{t: 'up', w: {...a, arch: true}}]); same(S.workouts, 'архив');
  S = applyOps(S, [{t: 'del', id: S.workouts[10].id}]); same(S.workouts, 'удаление');
  const e = S.workouts[60];
  S = applyOps(S, [{t: 'up', w: {...e, items: e.items.map(i => (i.w > 0 ? {...i, w: i.w * 2} : i))}}]); same(S.workouts, 'правка веса');
  const d = S.workouts.find(x => x.items.some(i => i.wt === 'arm' && i.nd === 2));
  S = applyOps(S, [{t: 'up', w: {...d, items: d.items.map(i => (i.wt === 'arm' ? {...i, nd: undefined} : i))}}]); same(S.workouts, 'гантели стали неуточнёнными');
  const g = S.workouts[30];
  S = applyOps(S, [{t: 'up', w: {...g, gym: 'Зал B', date: '2014-12-31'}}]); same(S.workouts, 'зал и дата');
  const r = S.workouts[70];
  S = applyRemoteOps(S, [{t: 'up', w: {...r, items: r.items.slice(1)}}]); same(S.workouts, 'синхронизация');
});

test('A1-P3 · строки истории заморожены: случайная правка строки вызывающим кодом не портит кэш', () => {
  const g = groups(SYN)[0];
  assert.ok(Object.isFrozen(g.rows[0]));
  assert.throws(() => { 'use strict'; g.rows[0].w = 999; });
  g.rows.sort(() => 0);   // массив строк группы — свой у каждого вызова
  same(SYN, 'после попытки правки');
});
