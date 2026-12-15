import {esc,fmt} from '../core.js';
import {locale} from '../i18n.js';

const dict={
  ru:{recent:'Недавние',own:'Мои',recipes:'Рецепты',sources:'Источники продуктов',none:'В этом списке пока ничего нет',offline:'Нет сети. Доступны локальная база, свои продукты и рецепты. Поиск производителей вернётся после подключения.',failure:'База производителей недоступна. Можно ввести калории вручную.',manual:'Записать калории вручную',products:'Товары производителей',noMatch:'Ничего не найдено. Попробуй другое название или введи калории вручную.',energy:'ккал',grams:'г',base:'на 100 г',find:'Найти продукт'},
  en:{recent:'Recent',own:'Mine',recipes:'Recipes',sources:'Food sources',none:'Nothing in this list yet',offline:'Offline. The local catalogue, your foods and recipes are available. Manufacturer search resumes when you reconnect.',failure:'The manufacturer catalogue is unavailable. You can still enter calories manually.',manual:'Enter calories manually',products:'Manufacturer products',noMatch:'No results. Try another name or enter calories manually.',energy:'kcal',grams:'g',base:'per 100 g',find:'Search food'},
  de:{recent:'Zuletzt',own:'Meine',recipes:'Rezepte',sources:'Lebensmittelquellen',none:'Diese Liste ist noch leer',offline:'Offline. Lokaler Katalog, eigene Lebensmittel und Rezepte sind verfügbar. Die Herstellersuche funktioniert wieder, sobald du verbunden bist.',failure:'Der Herstellerkatalog ist nicht erreichbar. Du kannst Kalorien manuell eingeben.',manual:'Kalorien manuell eingeben',products:'Herstellerprodukte',noMatch:'Keine Treffer. Suche anders oder gib die Kalorien manuell ein.',energy:'kcal',grams:'g',base:'pro 100 g',find:'Lebensmittel suchen'},
};
export const chooserCopy=()=>dict[locale().slice(0,2)]||dict.ru;
const normalized=s=>s.toLowerCase().replace(/ё/g,'е');
const fromFood=([name,k,p,f,c],source)=>({name,src:source,k,p,f,c});
function recentFoods(entries){
  const sorted=[...entries].reverse().sort((a,b)=>a.date>b.date?-1:a.date<b.date?1:0);
  return sorted.filter(e=>e.name&&((e.k100!=null&&e.g>0)||e.kcal>0)).map(e=>e.k100!=null
    ?{...fromFood([e.name,e.k100,e.p100,e.f100,e.c100],'recent'),g:e.g}
    :{name:e.name,src:'recent',only:e.kcal});
}
function unique(rows){
  const seen=new Set();
  return rows.filter(row=>{const key=normalized(row.name);if(seen.has(key))return false;seen.add(key);return true;});
}
export function chooserRows({entries,own,recipes,catalogue,source,query,isBarcode=false}){
  const groups={recent:()=>recentFoods(entries),own:()=>own.map(row=>fromFood(row,'own')),recipes:()=>recipes.map(row=>fromFood(row,'recipes'))};
  if(!query)return unique(groups[source]()).slice(0,8);
  if(isBarcode)return [];
  const needle=normalized(query);
  const local=[...groups.own(),...groups.recipes(),...catalogue.map(row=>fromFood(row,'catalogue'))];
  return unique(local.filter(row=>normalized(row.name).includes(needle))).slice(0,8);
}
export const fromManufacturer=row=>fromFood(row,'manufacturer');
export function chooserRowHTML(row){
  const t=chooserCopy(),data=esc(JSON.stringify(row));
  const unit=row.only!=null?`${fmt(row.only)} ${t.energy}`:`${fmt(row.k)} ${t.energy} · ${t.base}`;
  return `<button type="button" class="fdo" data-fo="${data}"><span translate="no">${esc(row.name)}</span><small>${row.g!=null?`${esc(fmt(row.g))} ${t.grams} · `:''}${esc(unit)}${t[row.src]?` · ${t[row.src]}`:''}</small></button>`;
}
