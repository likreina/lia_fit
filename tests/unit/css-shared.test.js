// Общий файл стилей main.css только уменьшается (docs/architecture/ARCHITECTURE.md, «Границы разделов»).
// Новые стили кладутся в файл своего раздела в assets/css/v2/. В main.css можно менять значения
// и удалять правила, но нельзя добавлять правила и свойства. Что было до проверки, записано в
// css-shared-baseline.json. После переноса правил в файлы разделов обнови список командой
//   UPDATE_CSS_BASELINE=1 node --test tests/unit/css-shared.test.js
// Обновление только убирает из списка то, чего в main.css больше нет; новое оно не добавит.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import postcss from 'postcss';

const CSS=new URL('../../assets/css/main.css',import.meta.url);
const BASE=new URL('./css-shared-baseline.json',import.meta.url);
const norm=s=>s.replace(/\s+/g,' ').replace(/\s*([,>+~(){}:])\s*/g,'$1').trim();

// Ключ правила: цепочка at-правил над ним и селектор. Для каждого ключа: сколько правил и сколько свойств.
export function inventory(source){
  const found={};
  const add=(key,decls)=>{const e=found[key]||(found[key]={rules:0,decls:0});e.rules++;e.decls+=decls};
  const context=node=>{
    const parts=[];
    for(let p=node.parent;p&&p.type!=='root';p=p.parent)if(p.type==='atrule')parts.unshift(norm(`@${p.name} ${p.params}`));
    return parts;
  };
  const count=node=>(node.nodes||[]).filter(n=>n.type==='decl').length;
  postcss.parse(source).walk(node=>{
    if(node.type==='atrule'){
      if(/keyframes$/i.test(node.name)){let n=0;node.walkDecls(()=>{n++});add([...context(node),norm(`@${node.name} ${node.params}`)].join(' | '),n);return}
      if(!node.nodes||count(node))add([...context(node),norm(`@${node.name} ${node.params}`)].join(' | '),count(node));
    }else if(node.type==='rule'){
      if(node.parent.type==='atrule'&&/keyframes$/i.test(node.parent.name))return;
      add([...context(node),norm(node.selector)].join(' | '),count(node));
    }
  });
  return found;
}

const current=inventory(readFileSync(CSS,'utf8'));
const raw=JSON.parse(readFileSync(BASE,'utf8'));
let baseline={rules:Object.fromEntries(Object.entries(raw.rules).map(([k,[rules,decls]])=>[k,{rules,decls}]))};
// Одна строка на правило: «ключ»: [правил, свойств].
export const write=(file,rules)=>writeFileSync(file,'{"rules":{\n'+Object.entries(rules)
  .sort(([a],[b])=>a<b?-1:a>b?1:0)
  .map(([k,e])=>` ${JSON.stringify(k)}:[${e.rules},${e.decls}]`).join(',\n')+'\n}}\n');

if(process.env.UPDATE_CSS_BASELINE){
  const next={};
  for(const [key,old] of Object.entries(baseline.rules)){
    const now=current[key];
    if(now)next[key]={rules:Math.min(old.rules,now.rules),decls:Math.min(old.decls,now.decls)};
  }
  baseline={rules:next};
  write(BASE,next);
}

test('в main.css не появилось новых правил',()=>{
  const added=Object.entries(current)
    .filter(([key,now])=>now.rules>(baseline.rules[key]?.rules||0))
    .map(([key])=>key);
  assert.deepEqual(added,[],'Новое правило в assets/css/main.css. Положи его в файл своего раздела в assets/css/v2/.');
});

test('в правила main.css не добавлено новых свойств',()=>{
  const grown=Object.entries(current)
    .filter(([key,now])=>baseline.rules[key]&&now.decls>baseline.rules[key].decls)
    .map(([key,now])=>`${key}: было ${baseline.rules[key].decls}, стало ${now.decls}`);
  assert.deepEqual(grown,[],'В правило assets/css/main.css добавлено свойство. Новые стили — в файл раздела в assets/css/v2/.');
});

test('перенесённые правила убраны из списка старых',()=>{
  const gone=Object.entries(baseline.rules)
    .filter(([key,old])=>!current[key]||current[key].rules<old.rules||current[key].decls<old.decls)
    .map(([key])=>key);
  assert.deepEqual(gone,[],'Правил в main.css стало меньше: обнови список командой UPDATE_CSS_BASELINE=1 node --test tests/unit/css-shared.test.js');
});
