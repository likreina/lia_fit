import {fmt,num,wtOf} from '../../core.js';
import {catalogOf} from '../../muscles.js';

// Bind only the manual form pane and keep the delegated listener order.
// The app owns draft and save policies and supplies a callback for each.
export function bindManualWorkoutPane({query:$,rows,fillMc,initRows,RM,getSnapshot,getWorkouts,saveDraft,renderGymPick,programPrefill}){
  const {workoutRow,renum,refreshDumbbells,setWt}=rows;
  $('#addrow').onclick=()=>{$('#rows').append(workoutRow());renum();fillMc($('#rows').lastElementChild);const r=$('#rows').lastElementChild;r.classList.add('rin');r.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'});r.querySelector('select').focus({preventScroll:true})};
  $('#rows').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.classList.contains('rm')){const row=b.closest('.row');if(RM()){row.remove();renum()}else{row.classList.add('rout');setTimeout(()=>{row.remove();renum()},200)}}
    else if(b.dataset.st){const inp=b.parentElement.querySelector('input'),d=+b.dataset.st;const v=Math.max(0,Math.round(((num(inp.value)||0)+d)*100)/100);inp.value=fmt(v);if(inp.classList.contains('fw'))refreshDumbbells(b.closest('.row'));
      inp.classList.remove('bump');void inp.offsetWidth;inp.classList.add('bump')}
    else if(b.dataset.wt){for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);refreshDumbbells(b.closest('.row'));saveDraft()}
    else if(b.dataset.fnd){const r=b.closest('.row');r.dataset.nd=b.dataset.fnd;r.dataset.ndTouched='1';refreshDumbbells(r);saveDraft()}
    else if(b.dataset.mv){const row=b.closest('.row'),to=b.dataset.mv==='-1'?row.previousElementSibling:row.nextElementSibling;if(!to)return;b.dataset.mv==='-1'?to.before(row):to.after(row);renum();b.focus();saveDraft()}});
  $('#rows').addEventListener('input',e=>{const p=e.target.closest('[aria-invalid]');if(p)p.removeAttribute('aria-invalid');if(e.target.matches('.fw,.exn,.fn')){const row=e.target.closest('.row');if(e.target.matches('.exn')){delete row.dataset.nd;delete row.dataset.ndTouched}refreshDumbbells(row)}});
  $('#rows').addEventListener('change',e=>{
    if(!e.target.classList.contains('exs'))return;
    const row=e.target.closest('.row'),v=e.target.value;
    const old=getSnapshot()?.byRow.get(row);delete row.dataset.nd;delete row.dataset.ndTouched;if(old?.item.ex===v&&(old.item.nd===1||old.item.nd===2))row.dataset.nd=String(old.item.nd);
    if(old?.sets)old.sets.box.hidden=v!==old.item.ex;
    row.classList.toggle('new',v==='__new');
    if(v==='__new'){row.querySelector('.hint').textContent='';refreshDumbbells(row);row.querySelector('.exn').focus();return}
    const defaultWt=catalogOf(v)?.wt||'total';
    setWt(row,old?.item.ex===v?wtOf(old.item):defaultWt,v);
    refreshDumbbells(row);
  });
  $('#fgp').addEventListener('click',e=>{const b=e.target.closest('[data-pg]');if(!b)return;
    if(b.dataset.pg){$('#fg').value=b.dataset.pg;renderGymPick(false)}
    else{$('#fg').value='';renderGymPick(true);$('#fg').focus()}
    $('#fg').dispatchEvent(new Event('change',{bubbles:true}))});
  // Включили — строки дня программы, выключили — возвращаем то, что было в форме.
  let before=[];
  $('#fpg').onchange=e=>{
    const plan=e.target.checked?programPrefill?.():null;
    if(e.target.checked&&!plan){e.target.checked=false;return}
    if(plan){before=[...$('#rows').children];$('#fc').value='';$('#rows').replaceChildren(...plan.items.map(it=>workoutRow({...it,wt:wtOf(it)})));renum();initRows()}
    else{$('#rows').replaceChildren(...before);renum()}
    saveDraft();
  };
  $('#fc').onchange=e=>{const w=getWorkouts().find(x=>x.id===e.target.value);if(w){$('#fpg').checked=false;$('#rows').replaceChildren(...(w.items||[]).map(it=>workoutRow({...it,wt:wtOf(it)})));renum();initRows();if(!$('#fg').value){$('#fg').value=w.gym;renderGymPick()}}};
}
