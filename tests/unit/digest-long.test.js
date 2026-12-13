import {test} from 'node:test';
import assert from 'node:assert/strict';
import {digest} from '../../assets/js/summary.js';

test('F-03: рост рабочего веса на 15 повторах не входит в среднюю силу по ≈1ПМ', () => {
  const W = [20, 25].map((w, k) => ({id: String(k), date: '2026-11-0' + (k + 1),
    items: [{ex: 'Жим ногами', w, r: 15, s: 1}]}));
  const result = () => digest(W, [], {}, [], '2026-11-01', '2026-11-07');
  const d = result();
  assert.equal(d.all[0].pct, 0.25);
  assert.equal(d.avgPct, null);
  assert.equal(d.avgN, 0);
  W.forEach((day, k) => day.items.push({ex: 'Присед', w: 50 + k * 5, r: 8, s: 1}));
  assert.ok(Math.abs(result().avgPct - 0.1) < 1e-9);
  assert.equal(result().avgN, 1);
});
