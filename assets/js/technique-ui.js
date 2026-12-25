// Техника упражнения: памятка (грузится при первом открытии), YouTube, своё видео на устройстве.
import {esc,dLong} from './core.js';
import {tr} from './i18n.js';
import {EQ} from './catalog.js';
import {placeLibraryDetail} from './v2/exercise-detail.js';
import {renderLibraryDrilldown} from './library-ui.js';
import {initLibraryDetailTabs} from './v2/library-detail-tabs.js';
import {bodyMap} from './bodymap.js';
import {riskNote} from './health.js';
import {catalogOf,MNAME,profileOf} from './muscles.js';
import {saveVideo,getVideo,deleteVideo} from './photos.js';

const $=s=>document.querySelector(s);
let C=null, detailTabs=null;
let tqEx=null,tqURL=null,tqVideoRequest=0;
async function renderTQVideo(){const box=$('#tqvideo'), ex=tqEx, request=++tqVideoRequest;box.replaceChildren();
  if(tqURL){URL.revokeObjectURL(tqURL);tqURL=null}
  let v=null;try{v=await getVideo(ex)}catch(e){}
  if(ex!==tqEx||request!==tqVideoRequest)return;
  if(v){tqURL=URL.createObjectURL(v.blob);box.innerHTML=`<video src="${tqURL}" controls playsinline preload="metadata" aria-label="Моё видео техники: ${esc(ex)}"></video><div class="tqva"><span class="note">Добавлено ${esc(dLong(v.date.slice(0,10)))} · ${Math.round(v.size/1048576)} МБ</span><button type="button" class="ghost sm" id="tq_del">Удалить видео</button></div>`;$('#tq_lbl').firstChild.textContent='Заменить видео'}
  else{box.innerHTML='';$('#tq_lbl').firstChild.textContent='Добавить видео'}}
// памятки техники (~65 КБ) грузятся при первом открытии
export async function openTQ(ex){tqEx=ex;const {techniqueOf,youtubeUrl,illOf}=await import('./technique.js');if(tqEx!==ex)return;const t=techniqueOf(ex),p=profileOf(ex,C.M()),c=catalogOf(ex),ill=illOf(ex,c?.n);
  const library=document.documentElement.dataset.tab==='library';
  $('#tqvt').textContent=ex;
  $('#tqvt').dataset.kicker=tr('Техника');
  {const f=$('#tqill');f.hidden=!ill;if(ill){f.querySelector('a').href=ill;const im=f.querySelector('img');im.src=ill;im.alt=`${ex}: исходное и конечное положение, работающие мышцы и ключевые подсказки`}}
  $('#tqbody').innerHTML=p?bodyMap(Object.fromEntries(Object.entries(p.m).map(([k,v])=>[k,v/100])),new Set(),`Работающие мышцы: ${Object.entries(p.m).map(([k,v])=>`${MNAME[k]} ${v}%`).join(', ')}`):'';
  $('#tqinfo').innerHTML=`${c?`<p class="note">${esc(EQ[c.eq])}${c.uni?' · на одну сторону':''}${c.wt==='arm'?' · вес на руку':c.wt==='leg'?' · вес на ногу':''}</p>`:''}
    ${p&&!library?`<dl class="lroles">${C.musRoles(p.m).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>esc(MNAME[k]||k)).join(', ')}</dd></div>`).join('')}</dl>`:''}
    ${t?`<h3>Как делать</h3><ol class="tqc">${t.cues.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><h3>Частые ошибки</h3><ul class="tqm">${t.mistakes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="note">Для этого упражнения памятки пока нет — посмотри технику на YouTube.</p>'}`;
  $('#tqinfo').insertAdjacentHTML('beforeend',riskNote(ex));
  $('#tqyt').href=youtubeUrl(ex);$('#tq_err').textContent='';renderTQVideo();renderLibraryDrilldown(ex);
  detailTabs({inside:library,ex,profile:p,musRoles:C.musRoles,workouts:C.W()});
  placeLibraryDetail();C.openOv($('#tqv'));$('#tqvt').focus({preventScroll:true})}
export function initTechnique(ctx){C=ctx;detailTabs=initLibraryDetailTabs();
$('#tq_lbl').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#tq_f').click()}});
$('#tq_f').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!/^video\//.test(f.type)){$('#tq_err').textContent='Это не видео';return}
  if(f.size>300*1048576){$('#tq_err').textContent='Видео больше 300 МБ — обрежь его или сними короче';return}
  try{await saveVideo(tqEx,f);C.flash('Видео сохранено на этом устройстве');renderTQVideo()}catch(err){$('#tq_err').textContent='Не получилось сохранить — возможно, в браузере закончилось место.'}});
$('#tqvideo').addEventListener('click',async e=>{if(e.target.id==='tq_del'){await deleteVideo(tqEx);C.flash('Видео удалено');renderTQVideo()}});
}
