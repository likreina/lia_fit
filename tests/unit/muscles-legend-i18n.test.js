import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// UX-14: подпись под схемой «Мышц» переводится целиком. Строка в коде, которой нет в ru.txt,
// уходит в EN/DE наполовину русской: i18n-check сверяет только сами словари.
const lines = f => readFileSync(new URL(`../../assets/i18n/${f}.txt`, import.meta.url), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#'));
const ru = lines('ru'), en = lines('en'), de = lines('de');
const src = readFileSync(new URL('../../assets/js/muscles-ui.js', import.meta.url), 'utf8');
const legends = [...src.matchAll(/\$\('#mbleg'\)\.textContent\s*=\s*(['`])((?:(?!\1).)*)\1/g)]
  .map(m => m[2].replace(/\$\{[^}]+\}/g, '{0}'));

test('у обоих режимов схемы «Мышц» есть подпись', () => {
  assert.equal(legends.length, 2, legends.join('\n'));
});

for (const s of legends) {
  test(`подпись «${s}» есть в словарях и переведена без кириллицы`, () => {
    const i = ru.indexOf(s);
    assert.ok(i >= 0, `нет в ru.txt: ${s}`);
    for (const [name, d] of [['en', en], ['de', de]]) {
      assert.ok(d[i], `${name}: пустой перевод`);
      assert.doesNotMatch(d[i], /[А-Яа-яЁё]/, `${name}: ${d[i]}`);
      assert.equal((d[i].match(/\{\d\}/g) || []).length, (s.match(/\{\d\}/g) || []).length, `${name}: подстановки`);
    }
  });
}
