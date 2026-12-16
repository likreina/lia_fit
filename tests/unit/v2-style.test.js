import {test} from 'node:test';
import assert from 'node:assert/strict';
import stylelint from 'stylelint';

async function warnings(code, codeFilename = 'assets/css/v2/example.css') {
  const {results} = await stylelint.lint({code: '.example {' + code + '}', codeFilename});
  return results[0].warnings.map(item => item.rule);
}
test('TD-03 · токены обязательны только в новом слое', async () => {
  assert.deepEqual(await warnings('color:var(--ink);font-size:var(--body);border-radius:var(--r)'), []);
  assert.deepEqual(await warnings('color:#fff;font-size:12px;border-radius:2px', 'assets/css/main.css'), []);
  for (const [code, rule] of [
    ['color:#fff','color-no-hex'],
    ['color:red','color-named'],
    ['color:rgb(4 5 6)','function-disallowed-list'],
    ['background:linear-gradient(var(--ink),var(--card))','function-disallowed-list'],
    ['box-shadow:0 0 var(--s1) var(--ink)','property-disallowed-list'],
    ['text-shadow:0 0 var(--s1) var(--ink)','property-disallowed-list'],
    ['font-size:12px','declaration-property-value-allowed-list'],
    ['border-radius:9px','declaration-property-value-allowed-list'],
    ['border-top-left-radius:1rem','declaration-property-value-allowed-list']
  ]) assert.ok((await warnings(code)).includes(rule), code);
});
