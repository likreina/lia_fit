import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RECIPES} from '../../assets/js/recipes-db.js';
import {FOODS} from '../../assets/js/nutrition.js';
import {allergensOf} from '../../assets/js/allergens.js';

const F = Object.fromEntries(FOODS.map(f => [f[0], f]));
const MEAT = /^(Куриная|Куриное)|индейк|говяд|свинин|фарш|лосос|треск|тунец|кревет|скумбри|минтай/i;

test('рецептов 100, по 25 на каждый приём пищи, id не повторяются', () => {
  assert.equal(RECIPES.length, 100);
  const c = {};
  for (const r of RECIPES) c[r.m[0]] = (c[r.m[0]] || 0) + 1;
  assert.deepEqual(c, {b: 25, l: 25, d: 25, s: 25});
  assert.equal(new Set(RECIPES.map(r => r.id)).size, 100);
});

test('каждый рецепт: продукты из справочника с аллергенами, шаги — полные фразы', () => {
  for (const r of RECIPES) {
    assert.ok(r.i.length && r.s.length, r.id);
    for (const [n, g] of r.i) { assert.ok(F[n], `${r.id}: нет в справочнике «${n}»`); assert.ok(g > 0); assert.notEqual(allergensOf(n), null, `${r.id}: нет аллергенов «${n}»`); }
    for (const s of r.s) assert.match(s, /^[А-ЯЁ].{4,}[.!]$/, `${r.id}: «${s}»`);
  }
});

test('отметки «много белка» и «без мяса и рыбы» совпадают с составом', () => {
  for (const r of RECIPES) {
    let k = 0, p = 0;
    for (const [n, g] of r.i) { k += F[n][1] * g / 100; p += F[n][2] * g / 100; }
    assert.equal(r.tags.includes('hp'), p >= 15 && p * 4 / k >= 0.26, `${r.id}: белок ${Math.round(p)} г из ${Math.round(k)} ккал`);
    assert.equal(r.tags.includes('veg'), !r.i.some(([n]) => MEAT.test(n)), r.id);
  }
});
