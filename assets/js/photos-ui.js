// Фото прогресса и камера с подсказкой позы. Фото и видео хранятся только на устройстве (IndexedDB).
import {esc,fmt,dLong,plural} from './core.js';
import {POSES,addPhoto,listPhotos,deletePhoto,supported as photosOK} from './photos.js';

const $=s=>document.querySelector(s);
let C=null,phPose='front',phSel=[],phURLs=[];
const near=(date,k)=>{const L=C.B().filter(m=>m[k]!=null).sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(date))-Math.abs(Date.parse(b.date)-Date.parse(date)));return L[0]&&Math.abs(Date.parse(L[0].date)-Date.parse(date))<=10*864e5?L[0]:null};
export async function renderPhotos(){
  if(!C)return;
  if(!photosOK()){$('#ph_list').innerHTML='<p class="empty">Этот браузер не умеет хранить фото.</p>';return}
  for(const b of $('#ph_filter').children)b.setAttribute('aria-pressed',b.dataset.phf===phPose);
  const all=await listPhotos(),L=all.filter(p=>p.pose===phPose);$('#ph_filter').hidden=!all.length;
  phURLs.forEach(u=>URL.revokeObjectURL(u));phURLs=[];
  phSel=phSel.filter(id=>L.some(p=>p.id===id));
  $('#ph_hint').textContent=L.length>1?'Выбери два фото, чтобы сравнить.':L.length?'Добавь ещё одно фото в этом ракурсе, чтобы сравнивать.':'';
  $('#ph_list').innerHTML=L.length?L.map(p=>{const u=URL.createObjectURL(p.blob);phURLs.push(u);const on=phSel.includes(p.id);
    return `<figure class="phc${on?' on':''}"><button type="button" class="phpick" data-phs="${p.id}" aria-pressed="${on}" aria-label="Выбрать фото от ${esc(dLong(p.date))} для сравнения"><img src="${u}" alt="Фото от ${esc(dLong(p.date))}" loading="lazy" width="${p.w}" height="${p.h}"></button><figcaption>${esc(dLong(p.date))}<button type="button" class="ghost sm" data-phdel="${p.id}" aria-label="Удалить фото от ${esc(dLong(p.date))}">✕</button></figcaption></figure>`}).join(''):'<p class="empty">Фото пока нет</p>';
  const cmp=$('#ph_cmp');
  if(phSel.length===2){const [a,b]=phSel.map(id=>L.find(p=>p.id===id)).sort((x,y)=>x.date<y.date?-1:1),ua=URL.createObjectURL(a.blob),ub=URL.createObjectURL(b.blob);phURLs.push(ua,ub);
    const diff=k=>{const x=near(a.date,k),y=near(b.date,k);return x&&y&&x.date!==y.date?y[k]-x[k]:null},dw=diff('w'),dwa=diff('waist'),dh=diff('hips');
    const ch=[[dw,'вес','кг'],[dwa,'талия','см'],[dh,'бёдра','см']].filter(x=>x[0]!=null).map(([v,n,u])=>`<div><dt>${n}</dt><dd>${v>0?'+':v<0?'−':''}${fmt(Math.abs(Math.round(v*10)/10))} ${u}</dd></div>`);
    const pick=(side,label,id)=>`<label class="f">${label}<select data-phpick="${side}">${L.map(p=>`<option value="${p.id}"${p.id===id?' selected':''}>${esc(dLong(p.date))}</option>`).join('')}</select></label>`;
    cmp.hidden=false;cmp.innerHTML=`<h4>${esc(dLong(a.date))} → ${esc(dLong(b.date))} · ${daysBetweenUI(a.date,b.date)} ${plural(daysBetweenUI(a.date,b.date),'день','дня','дней')}</h4>
      <div class="phslide" style="--x:50%;aspect-ratio:${b.w}/${b.h}"><img src="${ua}" alt="До: ${esc(dLong(a.date))}"><img class="phtop" src="${ub}" alt="После: ${esc(dLong(b.date))}"><span class="phline" aria-hidden="true"></span></div>
      <label class="phrange"><span class="sr">Граница между фото</span><input type="range" min="0" max="100" value="50" id="ph_rng"></label>
      ${ch.length?`<dl class="phtiles">${ch.join('')}</dl>`:'<p class="note">Рядом с выбранными датами нет замеров. Добавь замер или выбери другие даты.</p>'}
      <div class="phpicks">${pick(0,'Было',a.id)}${pick(1,'Стало',b.id)}</div>
      <p class="note">Передвинь ползунок для сравнения. Фото остаются на этом устройстве.</p>`}
  else{cmp.hidden=true;cmp.innerHTML=''}
}
const daysBetweenUI=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
export function initPhotos(ctx){C=ctx;
const {today,flash,openOv,closeOv}=ctx;
$('#ph_pose').innerHTML=POSES.map(([k,n])=>`<button type="button" data-php="${k}" aria-pressed="${k==='front'}">${n}</button>`).join('');
$('#ph_filter').innerHTML=POSES.map(([k,n])=>`<button type="button" class="chip" data-phf="${k}" aria-pressed="${k==='front'}">${n}</button>`).join('');
$('#ph_d').value=today();
$('#ph_pose').addEventListener('click',e=>{const b=e.target.closest('[data-php]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);phPose=b.dataset.php;phSel=[];renderPhotos()});
// По макету одна кнопка «Добавить фото»: без выбранного файла открывает выбор и после выбора сохраняет.
let pick=false;
$('#phform button[type=submit]').addEventListener('click',e=>{if($('#ph_f').files.length)return;e.preventDefault();pick=true;$('#ph_f').click()});
$('#ph_f').addEventListener('change',()=>{if(pick&&$('#ph_f').files.length)$('#phform').requestSubmit();pick=false});
$('#ph_filter').addEventListener('click',e=>{const b=e.target.closest('[data-phf]');if(!b)return;phPose=b.dataset.phf;phSel=[];renderPhotos()});
$('#ph_list').addEventListener('click',async e=>{const s=e.target.closest('[data-phs]'),d=e.target.closest('[data-phdel]');
  if(s){const id=s.dataset.phs;phSel=phSel.includes(id)?phSel.filter(x=>x!==id):[...phSel,id].slice(-2);renderPhotos()}
  else if(d){await deletePhoto(d.dataset.phdel);flash('Фото удалено');renderPhotos()}});
$('#ph_cmp').addEventListener('change',e=>{const side=e.target.dataset.phpick;if(side==null)return;
  const other=$(`#ph_cmp [data-phpick="${1-side}"]`).value;
  if(e.target.value!==other){phSel=Number(side)?[other,e.target.value]:[e.target.value,other];renderPhotos().then(()=>$(`#ph_cmp [data-phpick="${side}"]`)?.focus())}
  else renderPhotos()});
$('#ph_cmp').addEventListener('input',e=>{if(e.target.id==='ph_rng')e.target.closest('.phcmp').querySelector('.phslide').style.setProperty('--x',e.target.value+'%')});
$('#phform').addEventListener('submit',async e=>{e.preventDefault();const f=$('#ph_f').files[0],date=$('#ph_d').value,pose=document.querySelector('[data-php][aria-pressed=true]').dataset.php;
  $('#ph_err').textContent='';if(!f){$('#ph_err').textContent='Выбери фото';return}if(!date){$('#ph_err').textContent='Укажи дату';return}
  try{await addPhoto(f,date,pose);$('#ph_f').value='';phPose=pose;flash('Фото сохранено на этом устройстве');renderPhotos()}
  catch(err){$('#ph_err').textContent='Не получилось сохранить фото — возможно, в браузере закончилось место.'}});

/* камера с подсказкой позы: прошлое фото того же ракурса полупрозрачно поверх видео, таймер, вибрация */
{let stream=null,facing='user',gURL='',cdT=0;
 const stopCam=()=>{clearInterval(cdT);$('#cam_cd').textContent='';stream&&stream.getTracks().forEach(t=>t.stop());stream=null;if(gURL){URL.revokeObjectURL(gURL);gURL=''}};
 const startCam=async()=>{stopCam();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1440},height:{ideal:1920}},audio:false});$('#cam_v').srcObject=stream;await $('#cam_v').play()}catch(e){closeOv($('#camv'));$('#ph_err').textContent='Нет доступа к камере — разреши её в настройках браузера или выбери файл.'}};
 const pose=()=>document.querySelector('[data-php][aria-pressed=true]').dataset.php;
 const snap=async()=>{const v=$('#cam_v');if(!v.videoWidth)return;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');if(facing==='user'){x.translate(c.width,0);x.scale(-1,1)}x.drawImage(v,0,0);
   const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));try{navigator.vibrate&&navigator.vibrate(80)}catch(e){}
   const date=$('#ph_d').value||today(),p=pose();closeOv($('#camv'));
   try{await addPhoto(blob,date,p);phPose=p;flash('Фото сохранено на этом устройстве');renderPhotos()}catch(err){$('#ph_err').textContent='Не получилось сохранить фото — возможно, в браузере закончилось место.'}};
 if(navigator.mediaDevices?.getUserMedia&&photosOK()){$('#ph_cam').hidden=false;
  $('#ph_cam').onclick=async()=>{$('#ph_err').textContent='';const L=(await listPhotos()).filter(x=>x.pose===pose()),last=L[L.length-1];
    const g=$('#cam_g');if(last){gURL=URL.createObjectURL(last.blob);g.src=gURL;g.hidden=false;$('#cam_n').textContent=`Подсказка — фото от ${dLong(last.date)}. Совмести силуэт: тот же свет, то же расстояние.`}else{g.hidden=true;$('#cam_n').textContent='Это первое фото в этом ракурсе: встань ровно, руки вдоль тела. Сетка поможет держать камеру прямо.'}
    g.style.opacity=$('#cam_op').value/100;$('#camv').classList.toggle('mirror',facing==='user');openOv($('#camv'));startCam()};
  $('#cam_op').addEventListener('input',e=>{$('#cam_g').style.opacity=e.target.value/100});
  $('#cam_flip').onclick=()=>{facing=facing==='user'?'environment':'user';$('#camv').classList.toggle('mirror',facing==='user');startCam()};
  $('#cam_now').onclick=snap;
  $('#cam_go').onclick=()=>{clearInterval(cdT);let n=5;$('#cam_cd').textContent=n;cdT=setInterval(()=>{n--;if(n>0){$('#cam_cd').textContent=n;try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}}else{clearInterval(cdT);$('#cam_cd').textContent='';snap()}},1000)};
  new MutationObserver(()=>{if(!$('#camv').classList.contains('on'))stopCam()}).observe($('#camv'),{attributes:true,attributeFilter:['class']})}}
}
