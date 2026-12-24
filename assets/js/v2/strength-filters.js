/** Keep the strength panel controls and period preference in one place. */
export function createStrengthFilters({query:$,today,addDays,render,onGym}){
  const saved=(key,fallback)=>{try{return localStorage.getItem(key)||fallback}catch(e){return fallback}};
  let gPer=saved('lia_gper','365'),gpF=saved('lia_gpf',''),gpT=saved('lia_gpt','');

  function bindSearch(){
    $('#q').addEventListener('input',render);
    $('#gonly').addEventListener('change',render);
    $('#gyms').addEventListener('change',e=>{onGym(e.target.value);render()});
  }

  function bindPeriod(){
    $('#gper').addEventListener('click',e=>{
      const b=e.target.closest('[data-gp]');
      if(!b)return;
      if(b.dataset.gp==='prog'){$('#gonly').checked=true;render();return}
      $('#gonly').checked=false;
      gPer=b.dataset.gp;
      try{localStorage.setItem('lia_gper',gPer)}catch(e){}
      if(gPer==='custom'&&!gpF){gpF=addDays(today(),-182);gpT=today()}
      render();
    });
    // на телефоне вместо чипов — список с теми же значениями
    $('#gpsel').addEventListener('change',e=>$(`#gper [data-gp="${e.target.value}"]`).click());
    for(const id of ['gp_f','gp_t'])$('#'+id).addEventListener('change',()=>{
      gpF=$('#gp_f').value;gpT=$('#gp_t').value;
      try{localStorage.setItem('lia_gpf',gpF);localStorage.setItem('lia_gpt',gpT)}catch(e){}
      render();
    });
  }

  function routePeriod(){
    return {period:gPer,only:$('#gonly').checked?'1':'',start:gPer==='custom'?gpF:'',end:gPer==='custom'?gpT:''};
  }

  function applyRoutePeriod(params){
    const period=params.get('period');
    if(['91','365','all','custom'].includes(period))gPer=period;
    if(period==='custom'){
      const date=key=>/^\d{4}-\d{2}-\d{2}$/.test(params.get(key))?params.get(key):'';
      gpF=date('start');gpT=date('end');
    }
    if(params.has('period'))$('#gonly').checked=params.has('only');
  }

  const values=()=>({gPer,gpF,gpT});
  const range=program=>program?[program,'9999']:gPer==='custom'?[gpF||'',gpT||'9999']:gPer==='all'?['','9999']:[addDays(today(),-+gPer),'9999'];
  const key=()=>gPer==='custom'?`c${gpF}-${gpT}`:gPer;
  return {bindSearch,bindPeriod,routePeriod,applyRoutePeriod,values,range,key};
}
