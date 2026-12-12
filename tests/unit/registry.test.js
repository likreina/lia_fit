// Контракт реестра видов спорта (#125): у вида есть id, название, блоки, поля записи, показатели прогресса,
// единицы и соответствия Apple Health / Health Connect / FIT. Новый вид — одна запись в SPORTS: экраны берут всё из реестра.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SPORTS, BLOCKS, FIELDS, METRICS, sportOf, pacePer, fmtDist, hasField} from '../../assets/js/session.js';
import {sportProgressHTML} from '../../assets/js/sport-ui.js';

test('у каждого вида спорта заполнен контракт', () => {
  for (const s of SPORTS) {
    const at = `вид «${s.id}»`;
    assert.match(s.id, /^[a-z]+$/, at);
    assert.ok(s.n, at);
    for (const k of ['blocks', 'fields', 'metrics']) assert.ok(Array.isArray(s[k]), `${at}: ${k}`);
    for (const b of s.blocks) assert.ok(BLOCKS[b], `${at}: блок ${b}`);
    for (const f of s.fields) assert.ok(FIELDS[f], `${at}: поле ${f}`);
    for (const m of s.metrics) assert.ok(METRICS[m], `${at}: показатель ${m}`);
    assert.ok(s.metrics.includes('n') && s.fields.includes('dur'), `${at}: число тренировок и длительность есть у всех`);
    for (const k of ['ah', 'hc', 'fit']) assert.ok(s[k], `${at}: ${k}`);
    // показатель без данных под него бессмыслен
    if (s.metrics.includes('dist') || s.metrics.includes('pace')) assert.ok(s.blocks.includes('intervals') && s.fields.includes('dist') && s.du, `${at}: дистанция`);
    if (s.metrics.includes('rounds')) assert.ok(s.blocks.includes('rounds'), `${at}: раунды`);
    if (s.metrics.includes('hold')) assert.ok(s.blocks.includes('holds'), `${at}: удержания`);
    if (s.fields.includes('pool')) assert.equal(s.du, 'm', `${at}: бассейн — в метрах`);
    assert.ok(['dist', 'text'].includes(s.goal), `${at}: вид цели`);
    if (s.goal === 'dist') assert.ok(s.du && s.metrics.includes('dist'), `${at}: цель по дистанции`);
    assert.ok(s.plan === null || BLOCKS[s.plan], `${at}: тип программы`);
    if (s.fields.includes('segments')) assert.ok(s.fields.includes('dist'), `${at}: отрезки`);
  }
});

test('единицы дистанции и темпа берутся из реестра', () => {
  assert.equal(pacePer('swim'), 100);
  assert.equal(pacePer('run'), 1000);
  assert.equal(fmtDist(1500, 'swim'), '1500 м');
  assert.equal(fmtDist(5230, 'run'), '5,23 км');
  assert.ok(hasField('swim', 'pool') && !hasField('run', 'pool'));
});

test('новый вид спорта — одна запись в реестре, карточка прогресса строится без правок экранов', () => {
  const sup = {id: 'sup', n: 'Сапборд', blocks: ['intervals'], dist: true, du: 'km', fields: ['dur', 'dist', 'rpe'], metrics: ['n', 'time', 'dist', 'pace'], goal: 'dist', plan: null, ah: 'paddleSports', hc: 'EXERCISE_TYPE_PADDLING', fit: 'stand_up_paddleboarding'};
  SPORTS.push(sup);
  try {
    assert.equal(sportOf('sup').n, 'Сапборд');
    const P = {sports: [{id: 'sup'}], acts: [{id: 'a1', date: '2026-12-01', type: 'other', sport: 'sup', sec: 3600, blocks: [{kind: 'intervals', items: [{m: 6000, s: 3600}]}]}]};
    const html = sportProgressHTML([], P, '2026-12-05', 60, 'sup');
    assert.match(html, /Сапборд/);
    assert.match(html, /Дистанция<\/dt><dd>6 км/);
    assert.match(html, /Лучший темп<\/dt><dd>10:00 мин\/км/);
    assert.doesNotMatch(html, /Раундов/);
  } finally { SPORTS.pop(); }
});
