import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normWell, migrateWell, moodCount} from '../../assets/js/wellness.js';

test('самочувствие отдельно от цикла: перенос отметок из lia_cycle без потерь', () => {
  const cycle = {on: true, days: {'2026-12-01': {mood: '3', sym: ['head']}, '2026-12-02': {flow: 2}, '2026-12-03': {mood: '1'}}};
  const w = migrateWell(cycle, null);
  assert.deepEqual(w.days, {'2026-12-01': {mood: '3'}, '2026-12-03': {mood: '1'}});
  // новое важнее старого
  const w2 = migrateWell(cycle, {days: {'2026-12-01': {mood: '2', sleep: '3'}}});
  assert.equal(w2.days['2026-12-01'].mood, '2'); assert.equal(w2.days['2026-12-01'].sleep, '3');
  assert.deepEqual(moodCount(w, '2026-12-01', '2026-12-31'), {3: 1, 1: 1});
  assert.deepEqual(normWell({days: {'x': {mood: '3'}, '2026-12-05': {mood: '9', sore: '2'}}}).days, {'2026-12-05': {sore: '2'}});
});
test('B-03: четвёртая оценка «отлично» доступна только настроению', () => {
  const days = {'2026-12-07': {mood: '4', sleep: '4'}};
  assert.deepEqual(normWell({days}).days, {'2026-12-07': {mood: '4'}});
  assert.deepEqual(migrateWell({days}, null).days, {'2026-12-07': {mood: '4'}});
});
test('Оценки настроения 1–4 сохраняются, пятый уровень не поддерживается', () => {
  const date = '2026-12-10';
  for (const mood of [1, 2, 3, 4, '4']) {
    const well = normWell({days: {[date]: {mood, energy: '3'}}});
    assert.deepEqual(well.days[date], {mood: String(mood), energy: '3'});
    assert.deepEqual(normWell(JSON.parse(JSON.stringify(well))), well);
  }
  assert.deepEqual(normWell({days: {[date]: {mood: '5'}}}).days, {});
  assert.equal(migrateWell({days: {[date]: {mood: '4'}}}, {days: {[date]: {mood: '2'}}}).days[date].mood, '2');
});

test('Сон, энергия, болезненность и стресс имеют независимые шкалы 1–3', () => {
  const date = '2026-12-10';
  for (const key of ['sleep', 'energy', 'sore', 'stress']) {
    for (const value of [0, 1, 2, 3, 4, 5]) {
      const entry = {mood: '4', sleep: '1', energy: '2', sore: '3', stress: '1', note: 'Тест'};
      const result = normWell({days: {[date]: {...entry, [key]: value}}});
      if (value >= 1 && value <= 3) entry[key] = String(value);
      else delete entry[key];
      assert.deepEqual(result.days[date], entry);
    }
  }
});

test('Миграция дополняет ранее записанные показатели, сохраняя заметки и новые оценки', () => {
  const days = {'2026-12-10': {sleep: '2', energy: '1', sore: '3', stress: '2', note: 'Тест'}};
  const cycle = {days: {'2026-12-10': {mood: '4'}}};
  const once = migrateWell(cycle, {days});
  assert.deepEqual(once.days['2026-12-10'], {...days['2026-12-10'], mood: '4'});
  assert.deepEqual(migrateWell(cycle, once), once);
  assert.equal(days['2026-12-10'].mood, undefined);
});
