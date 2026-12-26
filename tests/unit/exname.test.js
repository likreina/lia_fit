import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exName, variantName} from '../../assets/js/exname.js';
import {CATALOG} from '../../assets/js/catalog.js';
import {variantsOf, FAMILIES} from '../../assets/js/exercises.js';

test('названия каталога и синонимы переводятся на en и de', () => {
  const names = [...new Set(CATALOG.flatMap(e => [e.n, ...(e.a || [])]))].filter(n => /[а-я]/i.test(n));
  for (const lang of ['en', 'de']) assert.deepEqual(names.filter(n => !exName(n, lang)), []);
});

test('названия семейств и подписи вариантов переводятся', () => {
  for (const lang of ['en', 'de']) {
    assert.deepEqual(Object.values(FAMILIES).map(f => f.n).filter(n => !exName(n, lang)), []);
    const labels = Object.keys(FAMILIES).flatMap(f => variantsOf(f).map(v => v.vn));
    assert.deepEqual(labels.filter(n => n && !variantName(n, lang) && !exName(n, lang)), []);
  }
});

test('своё название собирается из словаря', () => {
  assert.equal(exName('Жим гантелей сидя узким хватом', 'en'), 'Seated close-grip dumbbell press');
  assert.equal(exName('Приседания со штангой', 'de'), 'Kniebeuge mit Langhantel');
  assert.equal(exName('Жим гантелей лёжа', 'en'), 'Dumbbell bench press');
});

test('незнакомое слово, не упражнение и русский язык — без перевода', () => {
  assert.equal(exName('Присед по методу тренера Марины', 'en'), null);
  assert.equal(exName('Со штангой', 'en'), null);
  assert.equal(exName('Бицепс', 'en'), null);
  assert.equal(exName('Присед', 'ru'), null);
});

test('«Ягодичный мост» называется так же, как в приложении; мост на полу — Glute Bridge', () => {
  assert.equal(exName('Ягодичный мост', 'de'), 'Hip Thrust');
  assert.equal(exName('Ягодичный мост', 'en'), 'Hip thrust');
  assert.equal(exName('Ягодичный мостик лёжа на полу', 'de'), 'Glute Bridge am Boden');
});
