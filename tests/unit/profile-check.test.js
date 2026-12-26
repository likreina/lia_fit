// Числа профиля проверяются одинаково в анкете и в форме цели «Питания» (раньше форма цели
// проверяла только год рождения и сохраняла рост 5 см, вес 1000 кг или 150 % жира).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {profileIssue} from '../../assets/js/profile-check.js';

const Y = 2026;
const dict = l => new Set(readFileSync(`assets/i18n/${l}.txt`, 'utf8').split('\n'));

test('верные и пустые значения проходят', () => {
  assert.equal(profileIssue({}, Y), null);
  assert.equal(profileIssue({by: 1990, h: 168, w: 60, bf: 22}, Y), null);
  assert.equal(profileIssue({by: null, h: null, w: null, bf: null}, Y), null);
  assert.equal(profileIssue({by: 1920, h: 100, w: 25, bf: 0.5}, Y), null);
  assert.equal(profileIssue({by: Y - 10, h: 230, w: 300, bf: 99.5}, Y), null);
});

test('неверное значение — первое по порядку поле и текст ошибки', () => {
  assert.deepEqual(profileIssue({by: 1919}, Y), {field: 'by', message: 'Проверь год рождения.'});
  assert.equal(profileIssue({by: Y - 9}, Y).field, 'by');
  assert.equal(profileIssue({h: 5}, Y).field, 'h');
  assert.equal(profileIssue({h: 231}, Y).field, 'h');
  assert.equal(profileIssue({w: 24}, Y).field, 'w');
  assert.equal(profileIssue({w: 1000}, Y).field, 'w');
  assert.equal(profileIssue({bf: 0}, Y).field, 'bf');
  assert.equal(profileIssue({bf: 150}, Y).field, 'bf');
  assert.equal(profileIssue({h: 5, w: 1000}, Y).field, 'h');
});

test('тексты ошибок есть в словаре и переведены на en и de', () => {
  const ru = readFileSync('assets/i18n/ru.txt', 'utf8').split('\n').filter(l => l && !l.startsWith('#'));
  for (const v of [{by: 1}, {h: 1}, {w: 1}, {bf: 100}]) {
    const {message} = profileIssue(v, Y);
    const i = ru.indexOf(message);
    assert.ok(i >= 0, message);
    for (const l of ['en', 'de']) {
      const t = readFileSync(`assets/i18n/${l}.txt`, 'utf8').split('\n').filter(x => x && !x.startsWith('#'))[i];
      assert.ok(t && t !== message && dict(l).has(t), `${l}: ${message}`);
    }
  }
});
