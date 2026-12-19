// Presentation/search only. Never use these section keys for history or comparing results.
import {esc,raz} from '../core.js';
import {CATALOG,EQ} from '../catalog.js';
import {famName,resolve} from '../exercises.js';
import {getLang,tr} from '../i18n.js';

const bridgeFamilies=new Set(['hip_thrust','glute_bridge','single_leg_bridge']);
const bridge='library-glute-bridge';
const bridgeName='Ягодичный мост';
const catalog=new Map(CATALOG.map(c=>[c.n,c]));
const labels={
  ru:{variants:n=>n%10===1&&n%100!==11?'вариант':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'варианта':'вариантов',
    families:n=>n%10===1&&n%100!==11?'семейство':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'семейства':'семейств',
    logged:'в дневнике',muscles:'на',muscleSelection:n=>`Выбрано: ${n}`,picker:'Варианты выполнения',choose:'Выбери упражнение, чтобы посмотреть технику.',none:'Ничего не нашлось',noQueryMatch:'Попробуй другое название или часть слова.',noFilterMatch:'Поиск с этими фильтрами ничего не нашёл. Сбрось фильтры, чтобы увидеть упражнения.',resetFilters:'Сбросить фильтры',editSearch:'Изменить запрос',
    family:'Семейство',variant:'Вариант',conditions:'Условия',atEntry:'Выбираются при записи подхода',
    used:(n,date)=>`В дневнике ${n} ${raz(n)}, последний ${date}`,addFavorite:'В избранное',removeFavorite:'Убрать из избранного'},
  en:{variants:n=>n===1?'variant':'variants',families:n=>n===1?'family':'families',logged:'in the diary',muscles:'muscles',muscleSelection:n=>`Selected: ${n}`,
    picker:'Exercise variants',choose:'Choose an exercise to see its technique.',none:'No results',noQueryMatch:'Try a different name or part of a word.',noFilterMatch:'No exercises match these filters. Reset them to see available exercises.',resetFilters:'Reset filters',editSearch:'Edit search',
    family:'Family',variant:'Variant',conditions:'Conditions',atEntry:'Chosen when logging a set',
    used:(n,date)=>`In the diary: ${n} ${n===1?'session':'sessions'}, last ${date}`,addFavorite:'Add to favourites',removeFavorite:'Remove from favourites'},
  de:{variants:n=>n===1?'Variante':'Varianten',families:n=>n===1?'Familie':'Familien',logged:'im Tagebuch',muscles:'Muskeln',muscleSelection:n=>`Ausgewählt: ${n}`,
    picker:'Übungsvarianten',choose:'Wähle eine Übung, um ihre Technik zu sehen.',none:'Keine Ergebnisse',noQueryMatch:'Versuche es mit einem anderen Namen oder einem Teil des Wortes.',noFilterMatch:'Keine Übungen passen zu diesen Filtern. Setze die Filter zurück, um verfügbare Übungen zu sehen.',resetFilters:'Filter zurücksetzen',editSearch:'Suche bearbeiten',
    family:'Familie',variant:'Variante',conditions:'Bedingungen',atEntry:'Werden beim Eintragen des Satzes gewählt',
    used:(n,date)=>`Im Tagebuch: ${n} ${n===1?'Training':'Trainings'}, zuletzt ${date}`,addFavorite:'Zu Favoriten hinzufügen',removeFavorite:'Aus Favoriten entfernen'},
};
export const libraryLabels=()=>labels[getLang()]||labels.en;
// Local catalogue labels for the five existing bridge variants. Do not use for persistence, comparisons or aliases.
const bridgeCopy={
  'Ягодичный мост':{en:['Hip thrust','With a barbell'],de:['Hip Thrust','Mit der Langhantel']},
  'Ягодичный мост (тренажёр)':{en:['Hip thrust machine','On the machine'],de:['Hip Thrust am Gerät','Am Hebelgerät']},
  'Ягодичный мост в Смите':{en:['Smith machine hip thrust','On the Smith machine'],de:['Hip Thrust an der Smith-Maschine','An der Smith-Maschine']},
  'Ягодичный мост на одной ноге':{en:['Single-leg glute bridge','Single-leg'],de:['Einbeinige Glute Bridge','Einbeinig']},
  'Ягодичный мостик лёжа на полу':{en:['Floor glute bridge','On the floor'],de:['Glute Bridge am Boden','Am Boden']},
};
const bridgeLabel=n=>Object.hasOwn(bridgeCopy,n)?bridgeCopy[n][getLang()]:null;
export const libraryDisplayName=n=>bridgeLabel(n)?.[0]||tr(n);

const normalize=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/ß/g,'ss')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export function libraryIdentity(x) {
  const r=resolve({ex:x.n});
  const k=bridgeFamilies.has(r.fid)?bridge:r.fid;
  return {key:k,name:k===bridge?bridgeName:famName(r.fid)||x.n,variant:r.vn};
}

let indexedLang='',index=new Map();
function librarySearchText(x) {
  const lang=getLang();
  if(lang!==indexedLang){indexedLang=lang;index=new Map()}
  const c=catalog.get(x.n), known=!x.own&&!!c;
  if(known&&index.has(x.n))return index.get(x.n);
  const {name,variant}=libraryIdentity(x);
  const names=[x.n,name,variant,EQ[x.eq],...(c?.a||[])].filter(Boolean);
  // Custom diary names stay literal; known aliases, equipment and variant labels use the existing dictionary.
  const search=normalize([...names,...(known?[...names.map(tr),...(bridgeLabel(x.n)||[])]:[])].join(' '));
  if(known)index.set(x.n,search);
  return search;
}

export function libraryGroups(items,query,inventory=items) {
  const q=normalize(query), tokens=q?q.split(' '):[];
  const searchHits=new Set(tokens.length?inventory.filter(item=>tokens.every(t=>librarySearchText(item).includes(t))).map(item=>libraryIdentity(item).key):[]);
  const map=new Map();
  for(const item of items){
    const id=libraryIdentity(item);
    if(!map.has(id.key))map.set(id.key,{f:id.key,n:id.name,xs:[]});
    map.get(id.key).xs.push(item);
  }
  const groups=[...map.values()].map(g=>{
    function score(item) {
      if(!tokens.length)return 0;
      const corpus=librarySearchText(item);
      if(!tokens.every(t=>corpus.includes(t)))return -1;
      const c=catalog.get(item.n);
      const canonical=[item.n,...(!item.own?[tr(item.n),libraryDisplayName(item.n)]:[]),...(c?.a||[])];
      return canonical.some(s=>normalize(s)===q)?2:1;
    }
    const ranked=g.xs.map(x=>({x,score:score(x)}));
    const matches=!tokens.length||searchHits.has(g.f);
    if(q)ranked.sort((a,b)=>b.score-a.score);
    const xs=ranked.map(r=>r.x);
    return {...g,xs,x:xs[0],matches,equipment:[...new Set(xs.map(x=>x.eq).filter(Boolean))]};
  }).filter(g=>g.matches);
  // The approved unqualified search «мост» opens the bridge family, not distinct frog pumps.
  // Specific names/aliases still find those families even though they also contain «мост».
  if(q==='мост')return groups.filter(g=>g.f===bridge);
  return groups;
}

export function libraryPathHTML(ex) {
  const c=catalog.get(ex), group=libraryIdentity({n:ex});
  const l=libraryLabels();
  const family=c?libraryDisplayName(group.name):group.name, variant=c?(bridgeLabel(ex)?.[1]||tr(group.variant||ex)):ex;
  return `<dl class="ux19-path" data-ux19-path><div><dt>${esc(l.family)}</dt><dd translate="no">${esc(family)}</dd></div>
    <div><dt>${esc(l.variant)}</dt><dd translate="no">${esc(variant)}</dd></div>
    <div><dt>${esc(l.conditions)}</dt><dd>${esc(l.atEntry)}</dd></div></dl>`;
}
