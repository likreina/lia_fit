import {esc,fmt,gymName,num} from '../../core.js';
import {TYPES,RATIOS,BRANDS,presetFor,realLoad,ratioTxt,machineName,lastMachine} from '../../machines.js';
import {catalogOf} from '../../muscles.js';

export function createWorkoutMachineForm({query:$,getMachines,getWorkouts,getKnown,refreshDumbbells,openOv,closeOv,dismiss,change,receipt}){
  const mcMap=()=>Object.fromEntries(getMachines().map(m=>[m.id,m]));
  const mcOf=r=>{const v=r.querySelector('.mcs')?.value;return v&&v!=='__add'?v:''};
  const exMt=ex=>catalogOf(ex)?.mt||(getKnown().get(ex)?'stack':'');
  function fillMc(r,pick){
    const sel=r.querySelector('.exs').value,ex=sel==='__new'?r.querySelector('.exn').value.trim():sel,box=r.querySelector('.mcf');
    const mt=exMt(ex),gym=$('#fg').value.trim(),cur=pick!==undefined?pick:(box.dataset.mc||mcOf(r));
    const list=getMachines().filter(m=>m.gym===gym&&(!mt||m.mt===mt||m.id===cur));
    box.hidden=!ex||(!mt&&!cur);
    r.querySelector('.mcs').innerHTML='<option value="">— не указан (вес как на табло) —</option>'+list.map(m=>`<option value="${esc(m.id)}" ${m.id===cur?'selected':''}>${esc(machineName(m))} · ${esc(ratioTxt(m.k))}${m.base?` · старт ${esc(fmt(m.base))} кг`:''}</option>`).join('')+'<option value="__add">+ Добавить тренажёр…</option>';
    box.dataset.mc=mcOf(r);mcReal(r)}
  function mcReal(r){const id=mcOf(r),m=getMachines().find(x=>x.id===id),w=num(r.querySelector('.fw').value);
    r.querySelector('.mce').hidden=!m;
    r.querySelector('.mcr').textContent=m?`Реальная нагрузка: ${w!=null||m.base?fmt(realLoad(w||0,m))+' кг':'—'} (старт ${fmt(m.base||0)} кг + ${ratioTxt(m.k)} от табло)`:''}
  function initRows(){for(const r of $('#rows').children){fillMc(r);refreshDumbbells(r)}}
  /* окно тренажёра */
  let mcRow=null,mcEdit=null;
  function mcPreset(){const p=presetFor($('#mcb').value,$('#mct').value),t=TYPES[$('#mct').value];
    $('#mcbase').value=fmt(p.base);$('#mck').value=String(RATIOS.find(([v])=>Math.abs(v-p.k)<1e-6)?.[0]??1);
    $('#mcsrc').textContent=`${t.hint} Подставлено: ${p.src}. Проверь табличку на тренажёре — значения можно поправить.`}
  function openMC(m,row){mcRow=row;mcEdit=m||null;const ex=row?.querySelector('.exs').value;
    $('#mcvt').textContent=m?'Настройка тренажёра':'Новый тренажёр';
    $('#mcgym').textContent=`Зал: ${$('#fg').value.trim()||'—'}. Передаточное число и начальный вес нужны, чтобы считать реальную нагрузку.`;
    $('#mcb').value=m?.brand||'Другая';$('#mct').value=m?.mt||exMt(ex)||'stack';$('#mcm').value=m?.model||'';
    if(m){$('#mcbase').value=fmt(m.base||0);$('#mck').value=String(RATIOS.find(([v])=>Math.abs(v-m.k)<1e-6)?.[0]??1);$('#mcsrc').textContent=TYPES[m.mt]?.hint||''}else mcPreset();
    $('#mcerr').textContent='';openOv($('#mcv'));$('#mcb').focus({preventScroll:true})}
  function bind(){
    $('#rows').addEventListener('change',e=>{const r=e.target.closest('.row');if(!r)return;
      if(e.target.classList.contains('exs')||e.target.classList.contains('exn')){const sel=r.querySelector('.exs').value;fillMc(r,lastMachine(getWorkouts(),sel,$('#fg').value.trim())||'')}
      else if(e.target.classList.contains('mcs')){if(e.target.value==='__add'){fillMc(r,'');openMC(null,r)}else{r.querySelector('.mcf').dataset.mc=e.target.value;mcReal(r)}}});
    $('#rows').addEventListener('input',e=>{if(e.target.classList.contains('fw')){const r=e.target.closest('.row');mcReal(r)}});
    $('#rows').addEventListener('click',e=>{if(e.target.closest('[data-st]'))mcReal(e.target.closest('.row'));
      const b=e.target.closest('.mce');if(b){const r=b.closest('.row');openMC(getMachines().find(m=>m.id===mcOf(r)),r)}});
    $('#fg').addEventListener('change',()=>{for(const r of $('#rows').children){const ex=r.querySelector('.exs').value;fillMc(r,lastMachine(getWorkouts(),ex,$('#fg').value.trim())||'')}});
    $('#mcb').innerHTML=BRANDS.map(b=>`<option>${esc(b)}</option>`).join('');
    $('#mct').innerHTML=Object.entries(TYPES).map(([k,t])=>`<option value="${k}">${esc(t.n)}</option>`).join('');
    $('#mck').innerHTML=RATIOS.map(([v,t])=>`<option value="${v}">${esc(t)}</option>`).join('');
    $('#mcb').addEventListener('change',mcPreset);$('#mct').addEventListener('change',mcPreset);
    $('#mccancel').onclick=()=>dismiss($('#mcv'));
    $('#mcform').addEventListener('submit',e=>{e.preventDefault();const gym=$('#fg').value.trim(),base=num($('#mcbase').value);
      if(!gym){$('#mcerr').textContent='Сначала выбери зал в тренировке';return}
      if(base==null||base<0||base>300){$('#mcerr').textContent='Начальный вес — от 0 до 300 кг';$('#mcbase').focus();return}
      const m={id:mcEdit?.id||('mc-'+Date.now().toString(36)),gym,mt:$('#mct').value,brand:$('#mcb').value,model:$('#mcm').value.trim(),k:+$('#mck').value,base};
      if(!change({t:'mc',m}))return;closeOv($('#mcv'));
      if(mcRow&&mcRow.isConnected)fillMc(mcRow,m.id);
      receipt(mcEdit?'Тренажёр обновлён':`Тренажёр сохранён для зала ${gymName(gym)}`)});

  }
  return {mcMap,mcOf,fillMc,mcReal,initRows,bind};
}
