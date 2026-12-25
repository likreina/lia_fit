import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clean, group, saved, itemNames, mergeExercises, mergeRecipes, mergeFoods} from '../../assets/js/content-items.js';
import {hit} from '../../assets/js/hit.js';
import {byDay} from '../../assets/js/admin/stats-ui.js';

const ex = {kind: 'exercise', id: 'Присед сумо', data: {eq: 'db', m: {quads: 60, glutes: 40}, en: 'Sumo squat'}};

test('из базы берутся только проверенные записи', () => {
  assert.equal(group([ex, {kind: 'exercise', id: '<b>', data: ex.data}, {kind: 'exercise', id: 'X', data: {eq: 'zz', m: {quads: 1}}},
    {kind: 'food', id: 'Y', data: {k: -1, p: 0, f: 0, c: 0}}, {kind: 'other', id: 'Z'}]).length, 1);
  assert.equal(clean({kind: 'recipe', id: 'r', data: {n: 'Каша', m: 'b', i: [['Овсянка', 50], ['', 1]], s: ['Свари', '<i>']}}).data.i.length, 1);
});

test('упражнение: новое добавляется, встроенное правится без смены названия, скрытие', () => {
  const catalog = [{n: 'Жим', eq: 'bb', m: {chest: 100}, mt: 'smith'}];
  mergeExercises(catalog, [clean(ex), clean({kind: 'exercise', id: 'Жим', hidden: true, data: {eq: 'db', m: {triceps: 100}}})]);
  assert.deepEqual([catalog[0].n, catalog[0].eq, catalog[0].mt, catalog[0].hidden], ['Жим', 'db', 'smith', true]);
  assert.equal(catalog[1].n, 'Присед сумо');
  assert.equal(catalog[1].en, undefined);
});

test('рецепты и продукты', () => {
  const recipes = [{id: 'a', n: 'A'}, {id: 'b', n: 'B'}];
  const data = {n: 'Новое', m: 'l', i: [['Рис', 100]], s: []};
  mergeRecipes(recipes, [clean({kind: 'recipe', id: 'a', hidden: true, data}), clean({kind: 'recipe', id: 'c', data})]);
  assert.deepEqual(recipes.map(r => r.id), ['b', 'c']);
  const foods = [['Рис', 1, 1, 1, 1]];
  mergeFoods(foods, [clean({kind: 'food', id: 'Рис', data: {k: 2, p: 0, f: 0, c: 0}}), clean({kind: 'food', id: 'Киноа', data: {k: 3, p: 1, f: 1, c: 1}})]);
  assert.deepEqual(foods, [['Рис', 2, 0, 0, 0], ['Киноа', 3, 1, 1, 1]]);
});

test('сохранённая копия и переводы названий; без хранилища — пусто', () => {
  const storage = {getItem: () => JSON.stringify([ex])};
  assert.equal(saved('exercise', storage).length, 1);
  assert.deepEqual(itemNames('en', storage), {'Присед сумо': 'Sumo squat'});
  assert.deepEqual(saved('exercise', undefined), []);
});

test('фото рецепта — только имя файла из своего хранилища', () => {
  const r = img => clean({kind: 'recipe', id: 'r', data: {n: 'Каша', m: 'b', i: [['Рис', 1]], img}}).data.img;
  assert.equal(r('r-abc.webp'), 'r-abc.webp');
  assert.equal(r('https://example.com/x.webp'), undefined);
});

test('посещения: без личных данных, устройство считается раз в день, просьба не считать соблюдается', async () => {
  const sent = [], m = new Map(), storage = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)};
  const fetch = async (url, o) => { sent.push(JSON.parse(o.body)); return {ok: true}; };
  const env = {fetch, storage, loc: {pathname: '/app/'}, nav: {}, now: new Date('2026-12-25T10:00:00Z')};
  await hit({url: 'u', key: 'k'}, env);
  await hit({url: 'u', key: 'k'}, env);
  await hit({url: 'u', key: 'k'}, {...env, nav: {globalPrivacyControl: true}});
  assert.deepEqual(sent, [{site: 'main', page: 'app', first: true}, {site: 'main', page: 'app', first: false}]);
  assert.deepEqual(byDay([{day: '2026-12-25', site: 'main', page: 'app', views: 2, visitors: 1}], 'main'), [{day: '2026-12-25', landing: [0, 0], app: [2, 1]}]);
});
