// Проверка формата дневника на тестовом файле tests/fixtures/diary.json (выдуманные замеры)
// и стартовых данных seed.js: ловит повреждённую структуру до того, как она сломает дневник.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SEED, BSEED} from '../../assets/js/seed.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isNum = v => v === null || (typeof v === 'number' && Number.isFinite(v));
const data = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));

function checkWorkouts(list, where) {
  assert.ok(Array.isArray(list), `${where}: workouts — массив`);
  const ids = new Set();
  for (const w of list) {
    assert.match(w.date, ISO, `${where}: дата ${w.date}`);
    assert.equal(typeof w.gym, 'string', `${where}: зал у ${w.date}`);
    assert.ok(Array.isArray(w.items), `${where}: items у ${w.date}`);
    if (w.id !== undefined) {
      assert.ok(!ids.has(w.id), `${where}: повтор id ${w.id}`);
      ids.add(w.id);
    }
    for (const it of w.items) {
      assert.ok(typeof it.ex === 'string' && it.ex.trim(), `${where}: название упражнения ${w.date}`);
      assert.ok(isNum(it.w), `${where}: вес «${it.ex}» ${w.date}`);
      assert.ok(isNum(it.s ?? null) && isNum(it.r ?? null), `${where}: подходы/повторы «${it.ex}» ${w.date}`);
      if (it.wt !== undefined) assert.ok(['total', 'leg', 'arm'].includes(it.wt), `${where}: wt «${it.ex}»`);
    }
  }
}

function checkBody(list, where) {
  assert.ok(Array.isArray(list), `${where}: body — массив`);
  const ids = new Set();
  for (const m of list) {
    assert.match(m.date, ISO, `${where}: дата замера ${m.date}`);
    assert.ok(m.id && !ids.has(m.id), `${where}: id замера ${m.id}`);
    ids.add(m.id);
    for (const k of ['w', 'waist', 'hips', 'thigh']) assert.ok(isNum(m[k] ?? null), `${where}: ${k} у ${m.date}`);
  }
}

test('тестовый дневник имеет формат v2 и корректные записи', () => {
  assert.equal(data.v, 2);
  checkWorkouts(data.workouts, 'diary.json');
  checkBody(data.body, 'diary.json');
});

test('стартовые данные (seed.js) корректны', () => {
  checkWorkouts(SEED, 'SEED');
  checkBody(BSEED, 'BSEED');
});
