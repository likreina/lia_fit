// Границы разделов приложения (docs/architecture/ARCHITECTURE.md, «Границы разделов»).
// Раздел берёт только своё, общие модули и расчёты. Связи, которые уже были, перечислены в
// architecture-baseline.json; этот список только уменьшается.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parse} from 'acorn';

const ROOT=fileURLToPath(new URL('../../assets/js/',import.meta.url));
const baseline=JSON.parse(readFileSync(new URL('./architecture-baseline.json',import.meta.url),'utf8'));

// Сборщики: запускают разделы и могут импортировать всё. Их самих разделы и общие модули не импортируют.
const APP=/^(app|v2\/shell|v2\/diary-render)\.js$/;
// Имя без папки v2/. Что не подошло ни под один раздел — общий модуль или расчёт.
const SECTIONS={
  workout:/^(activity-ui|live-ui|sport-round-run-ui|live-workout|interval-timer|manual-workout-.*|workout-(editor|gym-picker|machine-form|sport-picker))\.js$/,
  program:/^(program-ui|program-overview|program-review-source|program-variant-disclosure|sport-plan-ui|sport-plan-compare-ui)\.js$/,
  progress:/^(body-ui|muscles-ui|photos-ui|sport-ui|strength-.*|progress-.*|recovery-.*|sport-.*-summary|history-review-ui)\.js$/,
  journal:/^journal-.*\.js$/,
  today:/^(overview-ui|today-(plan-sheet|states))\.js$/,
  food:/^(food-.*|recipes-ui|nutrition-context)\.js$/,
  wellness:/^(wellness-ui|wellness-copy|supplement-entry)\.js$/,
  library:/^(library-.*|technique-ui|item-edit-ui|exercise-detail)\.js$/,
  profile:/^(profile-ui|profile-header|onboard|diary-ui|diary-(file-actions|shell-controls|sync-ui)|device-erase-(dialog|screen)|smith-merge-ui)\.js$/,
  guide:/^guide-ui\.js$/,
  share:/^share-(data|render|sheet)\.js$/,
};
const sectionOf=file=>{
  if(APP.test(file))return 'app';
  const name=file.replace(/^v2\//,'');
  return Object.keys(SECTIONS).find(id=>SECTIONS[id].test(name))||'shared';
};

const files=readdirSync(ROOT,{recursive:true}).map(f=>f.split(path.sep).join('/')).filter(f=>f.endsWith('.js')).sort();

function importsOf(file){
  const found=new Set();
  const visit=node=>{
    if(Array.isArray(node)){node.forEach(visit);return}
    if(!node||typeof node.type!=='string')return;
    const source=/^(ImportDeclaration|ImportExpression|ExportNamedDeclaration|ExportAllDeclaration)$/.test(node.type)&&node.source;
    if(source&&typeof source.value==='string'&&source.value.startsWith('.')){
      const target=path.posix.join(path.posix.dirname(file),source.value.split('?')[0]);
      if(files.includes(target))found.add(target);
    }
    Object.values(node).forEach(visit);
  };
  visit(parse(readFileSync(path.join(ROOT,file),'utf8'),{ecmaVersion:'latest',sourceType:'module'}));
  return [...found].sort();
}
const graph=new Map(files.map(f=>[f,importsOf(f)]));

function cycles(){
  let n=0;const index=new Map(),low=new Map(),stack=[],open=new Set(),result=[];
  const walk=v=>{
    index.set(v,n);low.set(v,n++);stack.push(v);open.add(v);
    for(const w of graph.get(v)){
      if(!index.has(w)){walk(w);low.set(v,Math.min(low.get(v),low.get(w)))}
      else if(open.has(w))low.set(v,Math.min(low.get(v),index.get(w)));
    }
    if(low.get(v)!==index.get(v))return;
    const group=[];let w;
    do{w=stack.pop();open.delete(w);group.push(w)}while(w!==v);
    if(group.length>1)result.push(group.sort());
  };
  files.forEach(f=>{if(!index.has(f))walk(f)});
  return result;
}

const crossLinks=files.flatMap(from=>{
  const a=sectionOf(from);
  if(a==='app')return [];
  return graph.get(from).filter(to=>{const b=sectionOf(to);return b!=='shared'&&b!==a}).map(to=>`${from} -> ${to}`);
});

test('разделы не получают новых связей друг с другом',()=>{
  const added=crossLinks.filter(link=>!baseline.links.includes(link));
  assert.deepEqual(added,[],'Новая связь между разделами. Вынеси общее в общий модуль или передай функцию из app.js.');
});

test('разорванные связи убраны из списка старых',()=>{
  const gone=baseline.links.filter(link=>!crossLinks.includes(link));
  assert.deepEqual(gone,[],'Этой связи больше нет: удали строку из tests/unit/architecture-baseline.json.');
});

test('нет новых кругов в зависимостях',()=>{
  const known=baseline.cycles.map(group=>new Set(group));
  const added=cycles().filter(group=>!known.some(old=>group.every(f=>old.has(f))));
  assert.deepEqual(added,[],'Модули зависят друг от друга по кругу.');
});
