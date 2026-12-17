export function assistance(w) {
  const date = '2026-12-08', ex = 'Подтягивания в гравитроне';
  const item = {id: 'a', ex, w: 30, plan: [{s: 2, r: 8, raw: '2×8'}]};
  const program = {id: 'qa', name: 'QA', start: date, status: 'active', weeks: 1,
    days: [{name: 'QA Day', items: [item]}], done: [{w: 1, d: 0, wid: 'w1', date}]};
  return {programs: [program], workouts: [{id: 'w1', date, gym: 'QA',
    items: [{ex, pi: 'a', s: 2, r: 8, w, mc: 'QA-GRAV'}]}]};
}
