import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exerciseAssignment, exerciseConditionLabels} from '../../assets/js/exercise-annotations.js';
import {renderJournalStrengthDetail} from '../../assets/js/v2/journal-workout-detail.js';

const aliasCases = [
  {src:'Верхний блок',ex:'Верхний блок, обратный хват',v:'верхний блок, обратный хват'},
  {src:'Сгибание голени',ex:'Сгибания голени лежа',v:'лёжа'},
  {src:'Румынская тяга',ex:'Румынская с гантелями',v:'с гантелями'},
  {src:'Присед',ex:'Присед в Смите глубокий',v:'в смите, полная амплитуда'},
  {src:'Жим гантелей',ex:'Жим гантелей 45°',v:'с гантелями'}
];

test('preserve diary records while suppressing false variants and repeated conditions', () => {
  for (const raw of aliasCases) {
    const row=Object.freeze({...raw,w:20,s:3,r:8});
    assert.equal(exerciseAssignment(row),null,raw.ex);
    assert.deepEqual(exerciseConditionLabels(row),[],raw.ex);
    const html=renderJournalStrengthDetail({id:'qa',date:'2026-12-08',items:[row]}, {}, false, true);
    assert.doesNotMatch(html,/Другой вариант|journal-training-annotation/,raw.ex);
  }
});

test('show explicit assignment differences and actual exercise replacements', () => {
  const row = {src:'Верхний блок, обратный хват',ex:'Верхний блок, параллельный хват'};
  assert.deepEqual(exerciseAssignment(row),{kind:'variant',source:row.src});
  const real = {src:'Выпады одной ногой',ex:'Жим одной ногой, тренажёр 45° с блинами'};
  assert.deepEqual(exerciseAssignment(real),{kind:'replacement',source:real.src});
  const same={src:'Верхний блок, обратный хват',ex:'Верхний блок, обратный хват',grip:'wide'};
  assert.deepEqual(exerciseAssignment(same),{kind:'variant',source:same.src});
});

test('a recorded explicit condition change in a program row stays visible', () => {
  const ex='Присед в Смите', row={ex,pi:'a',rom:'partial',w:45,s:1,r:8,src:ex};
  const previous={...row,rom:'deep',src:undefined,w:37};
  assert.deepEqual(exerciseAssignment(row,previous),{kind:'variant',source:ex});
  const html=renderJournalStrengthDetail({id:'qa',date:'2026-12-08',items:[previous,row]}, {}, false, true);
  assert.match(html,/неполная амплитуда/);
  assert.doesNotMatch(html,/Другой вариант/);
});

test('Отведения вбок в наклоне — то же упражнение, но Боковые отведения — другое', () => {
  const bent={ex:'Отведения вбок',was:'Отведения вбок в наклоне',v:'с гантелями в наклоне'};
  assert.equal(exerciseAssignment(bent),null);
  assert.equal(exerciseAssignment({...bent,ex:'Боковые отведения'}).kind,'replacement');
});
