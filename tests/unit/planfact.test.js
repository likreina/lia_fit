import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planFact} from '../../assets/js/program.js';

const P = {weeks: 2, days: [{name: 'A', items: [
  {ex: 'Присед', plan: [{s: 3, r: 10, raw: '3×10'}, {s: 4, r: 8, raw: '4×8'}]},
  {ex: 'Ягодичный мост', plan: [{s: 3, r: 12, raw: '3×12'}]},
  {ex: 'Планка', plan: [{s: 3, r: 1, raw: '3×1'}]}]}],
  done: [{w: 1, d: 0, wid: 'a', date: '2026-01-01'}, {w: 2, d: 0, wid: '', skip: true, date: '2026-01-05'}]};
const W = [{id: 'a', date: '2026-01-01', items: [
  {ex: 'Присед', s: 3, r: 10, w: 40}, {ex: 'Ягодичный мост', s: 2, r: 12, w: 60}, {ex: 'Выпады', s: 3, r: 10, w: 10}]}];

test('planFact: выполнено, меньше плана, пропущено, лишнее', () => {
  const r = planFact(P, W);
  assert.equal(r.sessions.length, 1);
  const s = r.sessions[0];
  assert.deepEqual(s.rows.map(x => x.st), ['ok', 'under', 'miss']);
  assert.deepEqual(s.extra, ['Выпады']);
  assert.equal(r.ok, 1);
  assert.equal(r.n, 3);
  assert.equal(s.rows[0].fact.w, 40);
});

test('planFact: пустая программа', () => {
  assert.deepEqual(planFact({weeks: 1, days: [], done: []}, []), {sessions: [], volume: 0, volumePct: null, n: 0, ok: 0, pct: null, setsDone: 0, setsPlan: 0, setsPct: null});
});
