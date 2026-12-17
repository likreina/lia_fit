// Интеграция ядра в «План и факт» (П-3): оси зачёта ядра в planFact приложения. Синтетические данные.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planFact, planWorkout} from '../../assets/js/program.js';

const prog = (row, s, r) => ({weeks: 1, days: [{name: 'Д1', items: [{id: 'a', plan: [{s, r, raw: `${s}×${r}`}], ...row}]}], done: [{w: 1, d: 0, wid: 'w1', date: '2026-12-15'}]});
const day = items => [{id: 'w1', date: '2026-12-15', gym: 'G1', items}];
const one = (P, W) => planFact(P, W).sessions[0];

test('П-3 · 3×5 при плане 3×6: подходы сделаны, но «меньше плана» с причиной про повторения', () => {
  const s = one(prog({ex: 'Жим гантелей лёжа'}, 3, 6), day([{ex: 'Жим гантелей лёжа', pi: 'a', s: 3, r: 5, w: 14, wt: 'arm', nd: 2}]));
  const r = s.rows[0];
  assert.equal(r.sets.total, 3);
  assert.equal(r.sets.done,3);
  assert.equal(r.sets.met,0);
  assert.equal(s.setsDone,0);
  assert.equal(r.st, 'under');
  assert.match(r.why.join(' '), /повторения ниже плана в 3 из 3/);
  assert.equal(s.status, 'part');
  assert.match(s.reasons[0].why.join(' '), /повторения/);
});

test('П-3 · замена другим семейством видна и не равна «по плану»', () => {
  const r = one(prog({ex: 'Фрогги (лягушачий мост)'}, 3, 20), day([{ex: 'Разведения на ягодицы, тренажёр', was: 'Фрогги (лягушачий мост)', s: 3, r: 20, w: 40}])).rows[0];
  assert.ok(r.fact.sub);
  assert.notEqual(r.st, 'ok');
});

test('П-3 · эквивалентный тренажёр не даёт ложного «другого оборудования»', () => {
  const r = one(prog({ex: 'Нижний блок'}, 3, 12), day([{ex: 'Рычажная горизонтальная тяга', pi: 'a', s: 3, r: 12, w: 40}])).rows[0];
  assert.ok(!r.offVar);
  assert.equal(r.st, 'ok');
  assert.equal(r.sets.done, 3);
});

test('Граничный случай 1 · тренер: 20 кг всего, запись 10 кг на гантель × 2 — вес по плану', () => {
  const r = one(prog({ex: 'Болгарские выпады', w: 20, wt: 'total'}, 3, 10), day([{ex: 'Болгарские выпады', pi: 'a', s: 3, r: 10, w: 10, wt: 'arm', nd: 2}])).rows[0];
  assert.equal(r.st, 'ok', JSON.stringify(r.why));
  // 8 кг на гантель — меньше назначенных 20 кг всего
  const low = one(prog({ex: 'Болгарские выпады', w: 20, wt: 'total'}, 3, 10), day([{ex: 'Болгарские выпады', pi: 'a', s: 3, r: 10, w: 8, wt: 'arm', nd: 2}])).rows[0];
  assert.equal(low.st, 'under');
  assert.match(low.why.join(' '), /вес по плану в 0 из 3/);
});

test('Граничный случай 2 · гравитрон без записанной помощи не подтверждает назначенную помощь', () => {
  const r = one(prog({ex: 'Подтягивания в гравитроне', w: 30}, 3, 8), day([{ex: 'Подтягивания в гравитроне', pi: 'a', s: 3, r: 8}])).rows[0];
  assert.notEqual(r.st, 'ok');
  const ok = one(prog({ex: 'Подтягивания в гравитроне', w: 30}, 3, 8), day([{ex: 'Подтягивания в гравитроне', pi: 'a', s: 3, r: 8, w: 25}])).rows[0];
  assert.equal(ok.st, 'ok', 'меньшая помощь, чем в плане, — выполнено');
});

test('Граничный случай 1 · в поле тренировки — 10 кг на гантель, без числа гантелей — уточнение', async () => {
  const {coachWeight} = await import('../../assets/js/program.js');
  const P = {weeks: 1, days: [{name: 'Д1', items: [{id: 'a', ex: 'Болгарские выпады', w: 20, wt: 'total', plan: [{s: 3, r: 10, raw: '3×10'}]}]}], done: []};
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Болгарские выпады', w: 20, nd: 2}).w, 10);
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Болгарские выпады', w: 20, nd: 1}).w, 20);
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Болгарские выпады', w: 20}).w, null);
  assert.equal(coachWeight({w: 20}, {ex: 'Болгарские выпады', w: 20, nd: 2}).w, 20, 'способ тренера не указан — как раньше');
  assert.equal(coachWeight({w: 20, wt: 'total'}, {ex: 'Жим лёжа', w: 20}).w, 20, 'поле в способе «всего» — без перевода');
  const unk = planWorkout(P, {w: 1, d: 0}, [], 'G1')[0];
  assert.equal(unk.w, null);
  assert.match(unk.n, /укажи число гантелей/);
});

test('R9: своё упражнение со снарядом в названии вместо текста тренера — вариант из текста тренера не подставляется', () => {
  const P = {weeks: 1, days: [{name: 'Д1', items: [{id: 'a', src: 'Приседания с резинкой', ex: 'Присед в Смите глубокий', plan: [{s: 3, r: 8, raw: '3×8'}]}]}], done: []};
  const H = [{id: 'w0', date: '2026-12-01', gym: 'G1', items: [{ex: 'Присед в Смите глубокий', s: 3, r: 8, w: 20, wt: 'total', m: true}]}];
  const e = planWorkout(P, {w: 1, d: 0}, H, 'G1')[0];
  assert.notEqual(e.vid, 'band');
  assert.equal(e.w, 20);
});

test('R12: упражнение тренера связано со своим другим упражнением — в отчёте видно, что было у тренера', () => {
  const P = {weeks: 1, days: [{name: 'Д1', items: [{id: 'a', src: 'Фрогги', ex: 'Разведения на ягодицы, тренажёр', plan: [{s: 3, r: 15, raw: '3×15'}]}]}], done: [{w: 1, d: 0, wid: 'w1', date: '2026-12-15'}]};
  const W = [{id: 'w1', date: '2026-12-15', gym: 'G1', items: [{ex: 'Разведения на ягодицы, тренажёр', pi: 'a', s: 3, r: 15, w: 30, m: true}]}];
  const r = planFact(P, W).sessions[0].rows[0];
  assert.deepEqual(r.sub, {from: 'Фрогги', to: 'Разведения на ягодицы, тренажёр'});
  assert.equal(r.st, 'ok', 'выбор владелицы при составлении программы — не отклонение');
});

test('пирамида тренера: вес каждого подхода засчитывается отдельно, причина называет подходы', () => {
  const P = {weeks: 1, days: [{name: 'Д1', items: [{id: 'a', ex: 'Присед в Смите', plan: [{s: 3, r: 8, raw: '40×10 · 50×8 · 60×6', sets: [{w: 40, r: 10}, {w: 50, r: 8}, {w: 60, r: 6}]}]}]}], done: [{w: 1, d: 0, wid: 'w1', date: '2026-12-15'}]};
  const day = sets => [{id: 'w1', date: '2026-12-15', gym: 'G1', items: [{ex: 'Присед в Смите', pi: 'a', s: sets.length, r: sets[0].r, w: sets[0].w, sets}]}];
  const ok = planFact(P, day([{w: 40, r: 10}, {w: 50, r: 8}, {w: 60, r: 6}])).sessions[0].rows[0];
  assert.equal(ok.st, 'ok');
  const low = planFact(P, day([{w: 40, r: 10}, {w: 50, r: 8}, {w: 55, r: 6}])).sessions[0].rows[0];
  assert.notEqual(low.st, 'ok', 'третий подход легче плана');
  assert.ok((low.why || []).some(x => /вес по плану в 2 из 3/.test(x)), String(low.why));
});

test('B01 · pyramid pairs are unique and unordered',()=>{
  const ex='Присед в Смите', p=[{w:40,r:10},{w:50,r:8},{w:60,r:6}];
  const result=sets=>one(prog({ex,plan:[{s:3,r:8,sets:p}]}),day([{ex,pi:'a',s:3,r:8,w:50,sets}]));
  for(const a of p)for(const b of p)if(a!==b){
    const r=result([a,b,p.find(x=>x!==a&&x!==b)]);
    assert.equal(r.status,'done');
    assert.equal(r.setsDone,3);
  }
  for(const last of [{w:55,r:6},{w:60,r:5},p[1]]){
    const r=result([last,p[1],p[0]]);
    assert.equal(r.status,'part');
    assert.equal(r.setsDone,2);
  }
});

test('B02 · assistance is a ceiling, missing assistance is unknown',()=>{
  const ex='Подтягивания в гравитроне';
  for(const w of [25,30,35,undefined]){
    const r=one(prog({ex,w:30},2,8),day([{ex,w,s:2,r:8,pi:'a',mc:'QA'}]));
    assert.equal(r.setsDone,w<=30?2:0);
    assert.equal(r.status==='done',w<=30);
  }
});
