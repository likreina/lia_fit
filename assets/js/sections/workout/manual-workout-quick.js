import {fmt} from '../../core.js';
import {exerciseName} from '../../i18n.js';
import {parseQuick} from '../../quick.js';

// Bind the text and dictation inputs; saving the draft remains the caller's responsibility.
export function bindManualWorkoutQuick({query:$,browser,names,workoutRow,renum,fillMc,setWt,mcReal,refreshDumbbells,saveDraft}){
  function quickAdd(){const txt=$('#qin').value.trim();if(!txt)return;
    const ok=[],bad=[];
    for(const x of parseQuick(txt,names(),exerciseName)){if(!x.ok){bad.push(x.seg);continue}
      let r=[...$('#rows').children].find(r=>!r.querySelector('.exs').value);
      if(!r){$('#rows').append(workoutRow());renum();r=$('#rows').lastElementChild;fillMc(r)}
      const sel=r.querySelector('.exs'),name=x.ex||x.name.replace(/^./,c=>c.toUpperCase());
      if(x.ex&&[...sel.options].some(o=>o.value===x.ex))sel.value=x.ex;else{sel.value='__new';r.classList.add('new');r.querySelector('.exn').value=name}
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      r.querySelector('.fs').value=x.s;r.querySelector('.fr').value=x.r;if(x.w!=null)r.querySelector('.fw').value=fmt(x.w);
      if(x.wt!=='total')setWt(r,x.wt);
      mcReal(r);refreshDumbbells(r);ok.push(`${name} ${x.s}×${x.r}${x.w!=null?' · '+fmt(x.w)+' кг':''}`)}
    $('#qmsg').textContent=(ok.length?`Добавлено: ${ok.join('; ')}. Проверь и нажми «Сохранить».`:'')+(bad.length?` Не удалось разобрать: «${bad.join('», «')}» — попробуй так: «присед 3х10 40».`:'');
    $('#qin').value=bad.join('; ');saveDraft()}
  $('#qadd').onclick=quickAdd;
  $('#qin').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();quickAdd()}});
  {const SR=browser.SpeechRecognition||browser.webkitSpeechRecognition;let rec=null;
   if(SR){$('#qmic').hidden=false;
    $('#qmic').onclick=()=>{if(rec){rec.stop();return}
      rec=new SR();rec.lang='ru-RU';rec.interimResults=true;const base=$('#qin').value?$('#qin').value+'; ':'';
      rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;$('#qin').value=base+t};
      rec.onerror=e=>{$('#qmsg').textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?'Нет доступа к микрофону — разреши его в настройках браузера.':'Не получилось распознать — попробуй ещё раз или напиши текстом.'};
      rec.onend=()=>{rec=null;$('#qmic').setAttribute('aria-pressed','false');$('#qmic').classList.remove('rec');quickAdd()};
      try{rec.start();$('#qmic').setAttribute('aria-pressed','true');$('#qmic').classList.add('rec');$('#qmsg').textContent='Слушаю… например: «присед три по десять сорок килограмм».'}catch(e){rec=null}}}}
}
