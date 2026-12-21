import test from 'node:test';
import assert from 'node:assert/strict';
import {ndAmb, tonOf} from '../../assets/js/core.js';
import {programResults, reportModel} from '../../assets/js/program.js';

function fixture(ex, rows) {
  const W = rows.map((r, i) => ({id: String(i), date: `2026-09-${String(i + 1).padStart(2, '0')}`, gym: 'fixture', items: [{s: 3, pi: 'qa', ex, ...r}]}));
  const P = {name: 'Fixture', weeks: W.length, days: [{items: [{id: 'qa', ex, plan: [{s: 3, r: 12}]}]}],
    done: W.map((w, i) => ({w: i + 1, d: 0, wid: w.id, date: w.date}))};
  const before = JSON.stringify(W);
  const result = programResults(P, W), view = reportModel(result);
  assert.equal(JSON.stringify(W), before, 'source records remain byte-for-byte unchanged');
  return {result, row: view.items[0], W, P};
}

test('Post208 #7: an equivalent old and new Smith entry is one history, not easier conditions', () => {
  const {row, result} = fixture('Присед в Смите глубокий', [
    {w: 15, r: 8, rom: 'deep'}, {w: 17.5, r: 8, sd: 1, wt: 'total', v: 'в смите, полная амплитуда'},
  ]);
  assert.equal(result.items[0].vars.length, 1);
  assert.deepEqual(result.items[0].steps, []);
  assert.equal(row.verdict, '+17 % по ≈1ПМ');
});

test('Post208 #7: absent old Smith range is not evidence of easier conditions; an explicit change is', () => {
  const seq = [{w: 15, r: 8, rom: 'deep'}, {w: 17.5, r: 8}];
  const unknown = fixture('Присед в Смите', seq);
  assert.doesNotMatch(unknown.row.verdict, /Условия облегчены/);
  assert.equal(unknown.row.vars.length, 1);
  const known = fixture('Присед в Смите', [seq[0], {...seq[1], rom: 'partial'}]);
  assert.match(known.row.verdict, /Условия облегчены/);
});

test('Post208 #8: two × 5 → one × 15 gives 10 → 15 per working leg, factual progress only', () => {
  const {row, result} = fixture('Болгарские выпады', [
    {w: 5, r: 12, nd: 2}, {w: 15, r: 12, wt: 'arm', nd: 1, sp: 1, st: 1},
  ]);
  assert.equal(row.first, '10 кг на ногу × 12');
  assert.equal(row.last, '15 кг на ногу × 12');
  assert.match(row.verdict, /Вес вырос при тех же повторах/);
  assert.match(row.verdict, /Для сравнения нужны одинаковые условия/);
  assert.equal(result.items[0].pct, null);
  assert.equal(result.avgPct, null);
});

test('Post208 #8: missing dumbbell count in a legacy entry is unknown, not a presumed pair or single', () => {
  const old = {ex: 'Болгарские выпады', w: 5, r: 12};
  assert.equal(ndAmb(old), true);
  assert.equal(tonOf(old), null);
  const {row, result} = fixture(old.ex, [old, {w: 15, r: 12, wt: 'arm', nd: 1, sp: 1, st: 1}]);
  assert.match(row.first, /5 кг за гантель.*число гантелей не указано/);
  assert.doesNotMatch(row.verdict, /Вес вырос/);
  assert.equal(result.avgPct, null);
});

test('Post208 #9: heavier and more reps at the same leg-press station is progress, without high-rep 1RM', () => {
  const {row, result} = fixture('Жим одной ногой, тренажёр 45° с блинами', [
    {wt: 'leg', w: 7.5, r: 12}, {wt: 'leg', w: 12.5, r: 15},
  ]);
  assert.equal(row.verdict, 'Вес в подходе: +67 % · 12 → 15 повт.');
  assert.equal(row.vars[0].change, row.verdict);
  assert.equal(result.items[0].pct, null);
  assert.equal(result.items[0].e1a, null);
  assert.equal(result.items[0].e1z, null);
  assert.equal(result.avgPct, null);
});

test('Post208 #9: trading reps for weight above the 1RM limit is not an unambiguous gain', () => {
  const {row} = fixture('Жим одной ногой, тренажёр 45° с блинами', [{w: 7.5, r: 15}, {w: 12.5, r: 12}]);
  assert.match(row.verdict, /Вес в подходе: \+67 % · 15 → 12 повт./);
});

test('Lower row reports changes in weight and reps even without estimated 1RM', () => {
  const {row, result} = fixture('Нижний блок (тренажёр)', [{w:20,r:6},{w:15,r:20}]);
  assert.equal(row.verdict, 'Вес в подходе: −25 % · 6 → 20 повт.');
  assert.equal(row.vars[0].change, row.verdict);
  assert.equal(row.tonPct, '+150 %');
  assert.equal(result.items[0].pct, null);
});

test('Identical Smith labels explain their different equipment groups and dates', () => {
  const {row} = fixture('Присед в Смите глубокий', [
    {w:15,r:8,mc:'smith-first'},{w:15,r:10,mc:'smith-first'},{w:17.5,r:8,mc:'smith-second'},
  ]);
  assert.equal(row.vars[0].name, row.vars[1].name);
  assert.ok(row.separate);
  assert.deepEqual(row.vars[0].group, {labels:['Тренажёр указан'],from:'2026-09-01',to:'2026-09-02'});
  assert.deepEqual(row.vars[1].group.labels,['Тренажёр указан']);
  assert.doesNotMatch(row.verdict,/Условия облегчены/);
});

test('Smith: blank gym with one known location does not create a new variant', () => {
  const {W,P}=fixture('Присед в Смите глубокий', [
    {w:15,r:8},{w:15,r:10},{w:17.5,r:8,nd:0,sd:2,rom:'deep'},
  ]);
  W[2].gym='';
  const before=JSON.stringify(W), result=programResults(P,W), row=reportModel(result).items[0];
  assert.equal(JSON.stringify(W),before);
  assert.equal(row.vars.length,1);
  assert.equal(row.vars[0].n,3);
  assert.equal(row.verdict,'+17 % по ≈1ПМ');
  assert.equal(row.separate,false);
  assert.deepEqual(result.items[0].steps,[]);
  W[1].gym='другой зал';
  assert.equal(programResults(P,W).items[0].vars.length,3,'не угадываем зал из двух возможностей');
});

test('same-rep facts take priority over estimates when both sessions contain them', () => {
  const {row}=fixture('Нижний блок (тренажёр)', [
    {sets:[{w:20,r:6},{w:10,r:20}]},{sets:[{w:15,r:20}]},
  ]);
  assert.match(row.first,/10 кг × 20/);
  assert.match(row.last,/15 кг × 20/);
  assert.match(row.verdict,/\+50 % рабочего веса/);
  assert.doesNotMatch(row.verdict,/оценка|1ПМ/);
});

test('Legacy and current lateral raise records do not split on a technical nd default', () => {
  const {row,result} = fixture('Боковые отведения', [
    {w:8,r:8,wt:'arm'},{w:7,r:15,wt:'arm',nd:0},
  ]);
  assert.equal(row.vars.length,1);
  assert.equal(row.vars[0].n,2);
  assert.equal(result.items[0].vchg,null);
  assert.doesNotMatch(row.verdict,/Измен|условия/);
});

test('Report shows every actual dated session, including an intermediate weight', () => {
 const {row} = fixture('Сгибания голени лежа', [
   {w:26,r:6},{w:20,r:12},{w:26,r:6}
 ]);
 assert.equal(row.vars[0].sessions.length,3);
 assert.deepEqual(row.vars[0].sessions.map(x=>x.lines.join('')),['3×6 · 26 кг','3×12 · 20 кг','3×6 · 26 кг']);
});

test('Smith with the gym populated in every workout: machine field does not create a second version', () => {
  const {row, W}=fixture('Присед в Смите глубокий', [
    {w:15,r:8,mc:'smith-bf',v:'в смите, полная амплитуда'},
    {w:15,r:10,mc:'smith-bf',rom:'deep'},
    {w:17.5,r:8,sd:1,nd:1,wt:'total'},
  ]);
  assert.ok(W.every(x=>x.gym==='fixture'));
  assert.equal(row.vars.length,1);
  assert.equal(row.separate,false);
  assert.deepEqual(row.metrics.map(x=>[x.id,x.value]),[['max','+16,7%'],['weight','+16,7%'],['ton','+16,7%']]);
});
test('Lower block has explicit percentages by metric, not a false 1RM percentage', () => {
  const {row}=fixture('Нижний блок (тренажёр)', [{w:20,r:6},{w:15,r:20}]);
  assert.deepEqual(row.metrics.map(x=>[x.id,x.value]),[['max','—'],['weight','−25%'],['reps','+233,3%'],['ton','+150%']]);
});

test('A completed Smith squat is not grouped as the band squat from the original plan', () => {
  const ex='Присед в Смите глубокий',source='Приседания с резинкой';
  const inherited={w:17.5,r:8,rom:'deep',wt:'total',src:source,vid:'band'};
  const {row}=fixture(ex,[{w:15,r:8},inherited]);
  assert.equal(row.vars.length,1);
  assert.deepEqual(row.metrics.map(x=>[x.id,x.value]),[['max','+16,7%'],['weight','+16,7%'],['ton','+16,7%']]);
  assert.equal(fixture(ex,[{w:15,r:8},{...inherited,band:'red'}]).row.vars.length,2);
  assert.equal(fixture(ex,[{w:15,r:8},{...inherited,src:undefined}]).row.vars.length,2);
});

test('Full lower-row history shows comparable 6- and 15-rep results even when the latest set has 20 reps', () => {
  const {row,result}=fixture('Нижний блок (тренажёр)', [
    {w:20,r:6,s:3,wt:'arm'},{w:15,r:15,s:3,wt:'arm'},
    {w:17.5,r:12,s:4,wt:'arm'},{w:17.5,r:15,s:4,wt:'arm'},
    {wt:'arm',sets:[{w:35,r:6,wu:true},{w:25,r:6}]},{w:15,r:20,s:3,wt:'arm'},
  ]);
  assert.deepEqual(row.progress.series.map(x=>[x.reps,x.first,x.last,x.value,x.unit]),[[6,20,25,'+25%','arm'],[15,15,17.5,'+16,7%','arm']]);
  assert.equal(row.progress.maximum.value,'+25%');
  assert.equal(row.progress.ton,'+150%');
  assert.equal(result.avgPct,0.25);
  assert.equal(row.vars[0].sessions.length,6);
});
