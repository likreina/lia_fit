import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG} from '../../assets/js/catalog.js';
import {techniqueOf, techniqueKey, youtubeUrl} from '../../assets/js/technique.js';

test('у каждого упражнения справочника есть техника: 3–4 подсказки и ошибки', () => {
  for (const e of CATALOG) {
    const t = techniqueOf(e.n);
    assert.ok(t, `нет техники: ${e.n}`);
    assert.ok(t.cues.length >= 3 && t.cues.length <= 4, e.n);
    assert.ok(t.mistakes.length >= 1, e.n);
  }
});

test('тип движения подбирается правильно', () => {
  assert.equal(techniqueKey('Фронтальный присед'), 'front');
  assert.equal(techniqueKey('Подъёмы гантелей перед собой'), 'front_raise');
  assert.equal(techniqueKey('Присед в Смите глубокий'), 'smith');
  assert.equal(techniqueKey('Болгарские выпады'), 'bulgarian');
  assert.equal(techniqueKey('Румынская на 1 ноге'), 'rdl1');
  assert.equal(techniqueKey('Ягодичный мост'), 'thrust');
  assert.equal(techniqueKey('Жим гантелей 45°'), 'incline');
  assert.equal(techniqueKey('Подтягивания в гравитроне'), 'assisted');
  assert.equal(techniqueKey('Отведения вбок'), 'rear');
  assert.equal(techniqueKey('Боковые отведения'), 'lateral');
  assert.equal(techniqueKey('Разведения в наклоне'), 'rear');
  assert.equal(techniqueKey('Махи вбок на ягодицы'), 'abd1');
  assert.equal(techniqueKey('Скручивания на наклонной скамье'), 'crunch');
  assert.equal(techniqueKey('Разгибания в наклоне'), 'kickbackT');
  assert.equal(techniqueKey('Тяга гантели в наклоне'), 'row');
});

test('ссылка на YouTube — поиск по названию', () => {
  assert.equal(youtubeUrl('Ягодичный мост'), 'https://www.youtube.com/results?search_query=' + encodeURIComponent('Ягодичный мост техника выполнения'));
});
