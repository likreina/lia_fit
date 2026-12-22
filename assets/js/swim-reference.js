// Pilot technique library. Sources are primary Swim England pages.
// Shared body-position cue is reused across strokes.
import {esc} from './core.js';
import {tr} from './i18n.js';

const ALIGNMENT='Держи тело вытянутым и близко к горизонтали.';
const techniques=[
  {id:'crawl',title:'Кроль на груди',keys:['кроль','вольный','front crawl','freestyle','kraul','freistil'],
    tips:[ALIGNMENT,'Для вдоха поворачивай голову вместе с корпусом, не поднимая её вперёд. Выдыхай в воду.'],
    url:'https://www.swimming.org/justswim/improving-your-breathing-in-front-crawl/'},
  {id:'back',title:'Кроль на спине',keys:['спина','на спине','backstroke','rückenkraul','rücken'],
    tips:[ALIGNMENT,'Направь взгляд вверх, не прижимай подбородок к груди и не запрокидывай голову.'],
    url:'https://www.swimming.org/justswim/getting-backstroke-right/'},
  {id:'breast',title:'Брасс',keys:['брасс','breaststroke','brustschwimmen','brust'],
    tips:['Смотри вперёд и держи голову на одной линии с корпусом.','Разделяй гребок руками, толчок ногами и короткое скольжение.'],
    url:'https://www.swimming.org/masters/improving-your-breaststroke-technique/'},
];
const normalized=s=>String(s).normalize('NFKC').toLowerCase().replace(/ё/gu,'е').replace(/\s+/gu,' ').trim();

export function searchSwimTechniques(query='') {
  const tokens=normalized(query).split(' ').filter(Boolean);
  return techniques.filter(x=>{
    const text=normalized([x.title,tr(x.title),...x.keys].join(' '));
    return tokens.every(token=>text.includes(token));
  });
}
export function initSwimReference(root,setHTML) {
  const input=root.querySelector('input'), results=root.querySelector('[data-swim-list]');
  function render() {
    const list=searchSwimTechniques(input.value);
    setHTML(results,list.length?list.map(x=>`<article class="aref" data-swim-technique="${x.id}">
      <h4>${esc(tr(x.title))}</h4><ul>${x.tips.map(y=>`<li>${esc(tr(y))}</li>`).join('')}</ul>
      <a href="${x.url}" target="_blank" rel="noopener noreferrer">${esc(tr('Источник: Swim England'))}</a>
    </article>`).join(''):`<p class="note" role="status">${esc(tr('Техника по этому запросу не найдена.'))}</p>`);
  }
  input.addEventListener('input',render);
  render();
}
