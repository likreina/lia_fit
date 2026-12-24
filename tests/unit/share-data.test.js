import test from 'node:test';
import assert from 'node:assert/strict';
import {growthCard, mondayOf, recordCards, weekCard, workoutCard, workoutText, yearCard, beforeAfterCard} from '../../assets/js/v2/share-data.js';

const item = (w, r = 12, ex = 'Ягодичный мост') => ({ex, s: 3, r, w});
const diary = [
  {id: 'a', date: '2026-12-07', gym: 'BF', items: [item(40)], note: 'секретная заметка'},
  {id: 'b', date: '2026-12-21', gym: 'BF', dur: 68, items: [item(45)], note: 'секретная заметка'},
];
const all = {weight: true, gym: true};

test('record compares with the previous best at the same reps', () => {
  const [card] = recordCards(diary, diary[1], all);
  assert.equal(card.was, 'было 40 кг × 12 · 07.12');
  assert.equal(card.delta, '+12,5%');
});

test('hidden weight and gym leave no trace in cards and text', () => {
  const off = {weight: false, gym: false};
  const card = workoutCard(diary, diary[1], off);
  assert.equal(card.ton, '');
  assert.equal(card.gym, '');
  const text = workoutText(diary, diary[1], off);
  assert.doesNotMatch(text, /кг|Тоннаж|зал|секретная/);
});

test('tiles without data are not created', () => {
  const card = workoutCard(diary, diary[0], all);
  assert.deepEqual(card.tiles.map(x => x.label), ['подхода']);
});

test('week percent appears only for a finished week', () => {
  const next = [...diary, {id: 'c', date: '2026-12-14', gym: 'BF', items: [item(40)]}];
  assert.equal(mondayOf('2026-12-23'), '2026-12-21');
  assert.equal(weekCard(next, '2026-12-21', '2026-12-23', all).delta, '');
  assert.equal(weekCard(next, '2026-12-21', '2026-12-28', all).delta, '+12,5%');
  assert.equal(weekCard(next, '2026-11-02', '2026-12-28', all), null);
});

test('growth keeps one rep count and needs weight', () => {
  const rows = [...diary, {id: 'c', date: '2026-12-14', gym: 'BF', items: [item(60, 6)]}];
  const card = growthCard(rows, 'Ягодичный мост', {}, all);
  assert.equal(card.first, '40');
  assert.equal(card.last, '45 кг');
  assert.equal(card.points.length, 2);
  assert.equal(growthCard(rows, 'Ягодичный мост', {}, {weight: false}), null);
});

test('year and before-after use only what the diary holds', () => {
  assert.equal(yearCard(diary, '2026-12-23').count, 2);
  assert.equal(yearCard([], '2026-12-23'), null);
  const measures = [{date: '2026-07-28', w: 60, waist: 70}, {date: '2026-12-12', w: 58, waist: 64}];
  const card = beforeAfterCard({measures, from: '2026-07-01', to: '2026-12-31', strength: null, workouts: 0}, {weight: false});
  assert.deepEqual(card.tiles.map(x => x.label), ['талия']);
});
