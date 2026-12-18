// A1 · предложение P-1 (индекс рекордов) обязано давать ровно те же рекорды, что core.prsOf.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WORKOUTS} from '../fixtures/a1/reference-diary.js';
import {syntheticDiary} from '../fixtures/a1/synthetic.js';
import {prsOf, migrate} from '../../assets/js/core.js';
import {prsOfIndexed} from '../../scripts/perf/prs-index-proposal.mjs';

for (const [name, W] of [['эталонный дневник', WORKOUTS], ['искусственный дневник 400', migrate(syntheticDiary(400, 11))[0]]])
  test(`A1-P1 · индекс рекордов совпадает с prsOf: ${name}`, () => {
    let n = 0;
    for (const w of W) { const a = prsOf(W, w); assert.deepEqual(prsOfIndexed(W, w), a, w.id); n += a.length; }
    assert.ok(n > 0);
  });

test('A1 · генератор детерминирован и не содержит личных полей', () => {
  const a = syntheticDiary(50, 5), b = syntheticDiary(50, 5);
  assert.deepEqual(a, b);
  assert.ok(a.every(w => /^syn-/.test(w.id) && ['Зал A', 'Зал B'].includes(w.gym)));
});
