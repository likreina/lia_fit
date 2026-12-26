import {esc,dLong} from '../../core.js';
import {t} from '../../i18n.js';
import {mySports,onlyGym,sessionsOf,sportOf,SPORTS_PICK} from '../../session.js';

// Own the picker state and modal presentation; the app supplies the route actions.
export function bindWorkoutSportPicker({query:$,getProfile,setHTML,openOv,closeOv,getWorkouts,liveActive,openLive,openStrengthForm,startLive,newAct}){
  let selected='strength';
  const list=$('#spk_list'), dialog=$('#spkv');
  // Под выбранным видом — по макету «Новая тренировка»: что это и когда был прошлый раз.
  const updateSelection=()=>{
    const last=sessionsOf(getWorkouts(),getProfile().acts||[]).find(s=>s.sport===selected);
    const lines=[selected==='hiit'?'Раунды, интервалы и удержания.':''];
    if(last){
      const when=dLong(last.date)+(last.dur>0?`, ${Math.round(last.dur/60)} мин`:'');
      lines.push(selected==='hiit'?t('Прошлая HIIT — {0}.',when):t('Прошлая тренировка — {0}.',when));
    }
    setHTML($('#spk_sel'),`<b>${esc('Выбран вид: '+sportOf(selected).n)}</b><small>${lines.filter(Boolean).map(esc).join(' ')}</small>`);
  };

  function pickSport(mode,other=false){
    if(liveActive())return openLive();
    const profile=getProfile();
    if(!other&&onlyGym(profile))return mode==='past'?openStrengthForm():startLive();
    const mine=mySports(profile).map(s=>s.id),rest=SPORTS_PICK.map(s=>s.id).filter(id=>!mine.includes(id));
    selected=(other?[...mine,...rest].find(id=>id!=='strength'):mine[0])||'strength';
    const button=id=>`<button type="button" class="spk" data-spk="${esc(id)}" aria-pressed="${id===selected}">${esc(sportOf(id).n)}</button>`;
    setHTML(list,`<p class="spkcap">Мои виды</p><div class="spkg">${mine.map(button).join('')}</div><details class="spkmore"${other?' open':''}><summary>Другие виды</summary><div class="spkg">${rest.map(button).join('')}</div></details>`);
    updateSelection();
    openOv(dialog);
    list.querySelector('[aria-pressed=true]')?.focus();
  }

  list.addEventListener('click',e=>{
    const button=e.target.closest('[data-spk]');
    if(!button)return;
    selected=button.dataset.spk;
    for(const option of list.querySelectorAll('[data-spk]'))option.setAttribute('aria-pressed',String(option===button));
    updateSelection();
  });

  function go(mode){
    const id=selected;
    closeOv(dialog,false,id!=='strength');
    if(id==='strength')return mode==='start'?startLive():openStrengthForm();
    newAct(id,mode==='start');
  }
  $('#spk_start').onclick=()=>go('start');
  $('#spk_past').onclick=()=>go('past');
  return pickSport;
}
