import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadsOf, assess, riskyList, safeReplacements, programRisks, CONDITIONS, SURGERIES} from '../../assets/js/health.js';
import {CATALOG} from '../../assets/js/catalog.js';

test('виды нагрузки у упражнений', () => {
  assert.ok(loadsOf('Присед со штангой').has('axial'));
  assert.ok(loadsOf('Скручивания').has('flex'));
  assert.ok(loadsOf('Разгибания на квадрицепс').has('kneeShear'));
  assert.ok(loadsOf('Жим штанги лёжа').has('chest'));
  assert.ok(!loadsOf('Сгибания голени лежа').has('supine'));
  assert.equal(loadsOf('Разведения на ягодицы, тренажёр').size, 0);
});

test('грыжа поясничного отдела: становая — опасно, присед в Смите — опасно, разведения — можно', () => {
  assert.equal(assess('Становая тяга', ['hernia_lumbar']).level, 'avoid');
  assert.equal(assess('Присед в Смите', ['hernia_lumbar']).level, 'avoid');
  assert.equal(assess('Разведения на ягодицы, тренажёр', ['hernia_lumbar']).level, null);
});

test('диастаз, маммопластика, эндопротез ТБС', () => {
  assert.equal(assess('Обратные скручивания на прямой скамье', ['diastasis']).level, 'avoid');
  assert.equal(assess('Жим гантелей 45°', ['breast']).level, 'avoid');
  assert.equal(assess('Жим ногами 45°', ['hip_replace']).level, 'avoid');
});

test('у каждого состояния есть хотя бы одно отмеченное упражнение', () => {
  for (const c of [...CONDITIONS, ...SURGERIES]) assert.ok(riskyList([c.id]).length > 0, c.n);
  assert.ok(new Set([...CONDITIONS, ...SURGERIES].map(c => c.id)).size === CONDITIONS.length + SURGERIES.length);
  assert.ok(CATALOG.length > 100);
});

test('пробелы справочника закрыты: родственные варианты несут ту же нагрузку', () => {
  assert.ok(loadsOf('Болгарские в Смите').has('kneeDeep'));
  assert.ok(loadsOf('Выпады со штангой').has('axial'));
  assert.ok(loadsOf('Бабочка').has('chest'));
  assert.ok(!loadsOf('Обратная бабочка').has('chest'));
  assert.ok(loadsOf('Жим Т-грифа').has('chest'));
});

test('замены программы: только упражнения справочника без ограничений, не само упражнение', () => {
  for (const c of [...CONDITIONS, ...SURGERIES]) for (const {n} of CATALOG) {
    const swaps = safeReplacements(n, [c.id]);
    assert.ok(swaps.length <= 3 && new Set(swaps).size === swaps.length && !swaps.includes(n), n);
    for (const x of swaps) assert.equal(assess(x, [c.id]).level, null, `${c.n}: ${n} → ${x}`);
  }
});

test('риски программы: повторы один раз, причина и пустой список замен, когда безопасных нет', () => {
  const program = {days: [{items: [{ex: 'Присед со штангой'}, {ex: 'Румынская тяга'}]}, {items: [{ex: 'Румынская тяга'}, {src: 'Нижний блок'}]}]};
  const risks = programRisks(program, ['hernia_lumbar']);
  assert.deepEqual(risks.map(r => r.ex), ['Присед со штангой', 'Румынская тяга']);
  assert.deepEqual(risks[0].swaps, []);
  assert.ok(risks[1].swaps.includes('Ягодичный мост'));
  assert.deepEqual(programRisks(null, ['hernia_lumbar']), []);
});
