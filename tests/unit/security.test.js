// Регрессия безопасности (CodeQL js/xss-through-dom): строки, которые попадают в разметку, экранируются.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {esc} from '../../assets/js/core.js';
import {bodyMap} from '../../assets/js/bodymap.js';

const XSS = '"><img src=x onerror="alert(1)">';

test('esc экранирует все символы разметки', () => {
  assert.equal(esc(XSS), '&quot;&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(esc("<a href='x'>&</a>"), '&lt;a href=&#39;x&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(esc(null), '');
});

test('схема мышц: подпись (период из полей дат) экранируется', () => {
  const svg = bodyMap({}, new Set(), 'Тепловая карта нагрузки за ' + XSS);
  assert.ok(!svg.includes('<img'), 'тег из подписи не попал в разметку');
  assert.ok(svg.includes('aria-label="Тепловая карта нагрузки за &quot;&gt;&lt;img'));
});

test('короткая дата безопасна для разметки и не меняет настоящие даты', async () => {
  const {dShort} = await import('../../assets/js/core.js');
  assert.ok(!dShort('2026-<img src=x>-01').includes('<'));
  assert.match(dShort('2026-03-05'), /^05\.03(\.26)?$/);
});
