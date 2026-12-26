// CSS в каскадных слоях (#120): `@layer base, ovr;` — ovr сильнее base. Для !important порядок обратный:
// важное правило base перебивает важное правило ovr. Поэтому одно свойство не делаем !important в обоих слоях.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import postcss from 'postcss';

// main.css и вынесенные из него файлы разделов делят одни и те же слои.
const css = name => readFileSync(new URL('../../assets/css/' + name, import.meta.url), 'utf8');
const sections = readdirSync(new URL('../../assets/css/sections/', import.meta.url)).map(f => 'sections/' + f);
const root = postcss.parse(['main.css', ...sections].map(css).join('\n'));
const layerOf = n => { for (let p = n.parent; p; p = p.parent) if (p.type === 'atrule' && p.name === 'layer') return p.params; return ''; };

test('слои объявлены, старого приёма body:not(#_) больше нет', () => {
  assert.ok(root.nodes.some(n => n.type === 'atrule' && n.name === 'layer' && /^base,\s*ovr$/.test(n.params)));
  const old = [];
  root.walkRules(r => { if (r.selector.includes('body:not(#_)')) old.push(r.selector); });
  assert.deepEqual(old, []);
});

test('ни одно правило вне слоёв', () => {
  const loose = root.nodes.filter(n => n.type === 'rule' || (n.type === 'atrule' && !['layer', 'import', 'charset'].includes(n.name)));
  assert.deepEqual(loose.map(n => n.selector || '@' + n.name), []);
});

test('одно и то же свойство с !important у одних селекторов не встречается в обоих слоях', () => {
  const imp = {base: [], ovr: []};
  root.walkDecls(d => { if (d.important) imp[layerOf(d)]?.push(d); });
  const clash = [];
  for (const o of imp.ovr) for (const b of imp.base)
    if (o.prop === b.prop && o.parent.selector.split(/\s*,\s*/).some(s => b.parent.selector.split(/\s*,\s*/).includes(s)))
      clash.push(`${o.parent.selector} { ${o.prop} }`);
  assert.deepEqual(clash, []);
});
