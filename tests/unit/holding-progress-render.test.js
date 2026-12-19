import test from 'node:test';
import assert from 'node:assert/strict';
import {sportProgressHTML} from '../../assets/js/sport-ui.js';

for (const sport of ['yoga', 'pilates']) {
  test(`${sport} overview distinguishes the longest measured hold from the total`, () => {
    const holds = (...seconds) => [{kind:'holds', items:seconds.map(s => ({s}))}];
    const profile = {sports:[{id:sport}, {id:'run'}], acts:[
      {id:'earlier', date:'2026-12-03', sport, sec:900, blocks:holds(240)},
      {id:'latest', date:'2026-12-12', sport, sec:0, blocks:holds(120, 180)},
      {id:'unmeasured', date:'2026-12-13', sport, sec:600},
    ]};
    const render = (from, to, filter=sport) => sportProgressHTML([], profile, '2026-12-13', 60, filter, {from, to});
    const week = render('2026-12-07', '2026-12-13');
    assert.match(week, /В удержании<\/dt><dd><span class="ux-distance-value">5 мин/);
    assert.match(week, /class="trk sp-hold-record"><div><dt>Самое долгое удержание<\/dt><dd>3:00<\/dd>/);
    assert.doesNotMatch(render('2026-12-13', '2026-12-13'), /Самое долгое удержание/);
    const general = render('2026-12-07', '2026-12-13', 'all');
    assert.doesNotMatch(general, /sp-hold-record/);
    assert.equal((general.match(/Самое долгое удержание/g) || []).length, 1);
  });
}
