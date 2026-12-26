import {test} from 'node:test';
import assert from 'node:assert/strict';
import {check} from '../../scripts/i18n-check.mjs';
import {compile, lead} from '../../assets/js/i18n.js';

test('словари переводов совпадают с исходником строка в строку', () => {
  assert.deepEqual(check(), []);
});

test('шаблон, приклеенный к букве, не ловит обычные слова', () => {
  const [week] = compile({re: {'Н{0}': 'W{0}'}});
  assert.ok(week.re.test('Н12'));
  assert.ok(!week.re.test('Нет сети. Записи сохранятся на устройстве.'));
  const [hours] = compile({re: {'{0} ч{1}': '{0} h{1}'}});
  assert.ok(hours.re.test('2 ч 5 мин'));
  assert.ok(!hours.re.test('на отдельные точки влияет число повторов'));
});

test('пробел перед подстановкой, приклеенной к слову, не теряется', () => {
  const r = {key: 'Текущая программа{0}', v: 'Current program{0}'};
  assert.equal(lead(' · с 7 декабря', 0, r), ' ');
  assert.equal(lead('', 0, r), '');
  assert.equal(lead(' 5 мин', 1, {key: '{0} ч{1}', v: '{0} h {1}'}), '');
  assert.equal(lead('бег', 0, {key: 'на {0}', v: 'for {0}'}), '');
});
