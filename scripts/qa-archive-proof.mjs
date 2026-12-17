/**
 * Run from the project root:
 * node scripts/qa-archive-proof.mjs /absolute/STREBIVO-UX-UI-2.0.zip /absolute/new-evidence-directory [/path/to/chromium]
 * Outputs diagnostics, not approved CI baselines. Uses local builds and synthetic data only.
 */
import {spawn, execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const [archiveArg, outArg, executablePath] = process.argv.slice(2);
if (!archiveArg || !outArg) throw new Error('Usage: node scripts/qa-archive-proof.mjs <owner ZIP> <new evidence dir> [chromium path]');
const archive = resolve(archiveArg), out = resolve(outArg);
const port = Number(process.env.QA_ARCHIVE_PORT || 4272);
assert(Number.isInteger(port) && port > 1024 && port < 65536, 'Use a non-privileged QA_ARCHIVE_PORT');
const base = `http://127.0.0.1:${port}`;
const scratch = await mkdtemp(join(tmpdir(), 'strebivo-archive-proof-'));
const root = join(scratch, 'STREBIVO-UX-UI-2.0');
const dist = join(scratch, 'site');
const scriptEnv = {...process.env, CHANNEL:'test', UX_PREVIEW:'1', OUT:dist, PORT:String(port)};
const rows = [], failures = [];
const unbadgedProbe = process.env.QA_ARCHIVE_UNBADGED === '1';
let server, browser;

const sha256 = data => createHash('sha256').update(data).digest('hex');
const textSafe = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const box = {today:{
  reference:{frame:'#frame', header:'.th', content:'.tg', first:'.steps', subordinate:'.well', quick:'.qa',
    nav:'.bnav,.side', primary:'.tg .btn.p', target:'.bnav a,.side a,.qa button,.well .moods button,.steps ~ div > button,.th button', last:'.qa button:last-child'},
  app:{frame:'body', header:'#sectionHead', content:'#bento', first:'#ovtoday', subordinate:'.wmood', quick:'.today-quick',
    nav:'nav.tabs', primary:'#ovtoday .primary', target:'nav.tabs a,.today-quick a,.today-quick button,.wmood [data-wmood],#ovtoday .primary,#sectionHead button,#profileShortcut a', last:'.today-quick :is(a,button):last-child'},
}, journal:{
  reference:{frame:'#dev', header:'.sh', content:'.split,.scr', list:'.scr.mainlist,.scr', first:'[data-a=wk]', subordinate:'.cnt-n',
    nav:'.bnav,.snv,.rail', primary:'.sh [data-a=form]', target:'nav button,.sh button,[data-a=wk],.chips button', last:'[data-a=wk]'},
  app:{frame:'body', header:'#sectionHead', content:'#journalSplit', list:'#journalSplit .wkscroll', first:'#wk article', subordinate:'#journalSplit .wkscroll',
    nav:'nav.tabs', primary:'#add', target:'nav.tabs a,#sectionHead button,#subnav a,#wk .journal-row,#wk article [data-ed],#wk article [data-cp]', last:'#wk .journal-row,#wk article [data-ed]'},
}};
const dataFor = section => ({v:2, workouts:section==='today' ? [] : Array.from({length:12}, (_,i) => ({
  id:`qa-archive-${i}`, date:`2026-12-${String(15-i).padStart(2,'0')}`, gym:'QA', title:`QA · Тренировка ${i+1}`,
  items:[{ex:'Присед',w:i+15,r:8,s:2,wt:'total'}],
})), body:[], muscles:{}, machines:{}, profile:{}, food:[], water:{}});

const auditGeometry = async (page, cfg, label, movement) => page.evaluate(({cfg,label,movement}) => {
  const frame=document.querySelector(cfg.frame);
  const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect();return !!(r.width&&r.height)&&getComputedStyle(e).visibility==='visible'};
  const query=s=>s?[...frame.querySelectorAll(s)].filter(vis):[];
  const last=query(cfg.last).at(-1);
  const frameRect=frame.getBoundingClientRect();
  const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return [r.x-frameRect.x,r.y-frameRect.y,r.width,r.height].map(v=>Math.round(v*10)/10)};
  const canScroll=e=>/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1;
  let scroll=last?.parentElement;
  for(;scroll&&scroll!==frame&&scroll!==document.body&&!canScroll(scroll);scroll=scroll.parentElement){/* seek nearest overflowing ancestor */}
  const doc=document.scrollingElement;
  if(!scroll||scroll===frame||scroll===document.body)scroll=frame===document.body&&doc.scrollHeight>doc.clientHeight+1?doc:null;
  if(movement==='bottom'&&scroll)scroll.scrollTo({top:scroll.scrollHeight,behavior:'instant'});
  if(movement==='reveal'&&scroll&&last){
    const sr=scroll===doc?{top:0,height:innerHeight}:scroll.getBoundingClientRect(), lr=last.getBoundingClientRect();
    scroll.scrollBy({top:lr.top+lr.height/2-sr.top-sr.height/2,behavior:'instant'});
  }
  const near=(el,other)=>other&&(el===other||el.contains(other));
  const bounds=last?.getBoundingClientRect();
  const n=query(cfg.nav)[0];
  const h=query(cfg.header)[0];
  const shell=frame===document.body?{top:0,left:0,bottom:innerHeight,right:innerWidth}:frameRect;
  const action=query(cfg.primary)[0];
  const actionRect=action?.getBoundingClientRect();
  // A pane only clips its own descendants, not the separate section toolbar.
  const scrollRect=scroll&&scroll!==doc&&action&&scroll.contains(action)?scroll.getBoundingClientRect():shell;
  const clipping={top:Math.max(shell.top,scrollRect.top),bottom:Math.min(shell.bottom,scrollRect.bottom),
    left:Math.max(shell.left,scrollRect.left),right:Math.min(shell.right,scrollRect.right)};
  const actionFull=actionRect&&actionRect.top>=clipping.top-1&&actionRect.bottom<=clipping.bottom+1&&
    actionRect.left>=clipping.left-1&&actionRect.right<=clipping.right+1;
  const actionHit=actionRect?document.elementFromPoint(actionRect.x+actionRect.width/2,actionRect.y+actionRect.height/2):null;
  const px=bounds?bounds.left+bounds.width/2:0,py=bounds?bounds.top+bounds.height/2:0;
  const inViewport=!!bounds&&px>=shell.left&&px<=shell.right&&py>=shell.top&&py<=shell.bottom;
  const hit=inViewport?document.elementFromPoint(px,py):null;
  const targetNodes=query(cfg.target);
  const targets=targetNodes.map(e=>({name:(e.getAttribute('aria-label')||e.textContent).replace(/\s+/g,' ').trim().slice(0,55),rect:rect(e)}));
  const compact=targets.filter(t=>t.rect[2]<44||t.rect[3]<44);
  const quick=query(cfg.quick)[0], mood=query(cfg.subordinate)[0];
  return {
    label, frameWidth:Math.round(frameRect.width), headline:h?.querySelector('h1,h2,[data-ttl]')?.textContent?.trim(),
    layout:Object.fromEntries(['header','content','list','first','subordinate','quick','nav'].map(key=>[key,rect(query(cfg[key])[0])])),
    targetCount:targets.length, below44:compact, targetSamples:targets.slice(0,12),
    quickAfterMood:quick&&mood?quick.getBoundingClientRect().top>=mood.getBoundingClientRect().bottom:null,
    scroll:scroll?{element:scroll.id?'#'+scroll.id:scroll.classList.length?'.'+[...scroll.classList].join('.'):scroll.tagName.toLowerCase(),
      top:Math.round(scroll.scrollTop),max:scroll.scrollHeight-scroll.clientHeight,client:scroll.clientHeight}:null,
    sourceWidth:document.documentElement.scrollWidth,
    primary:action?{rect:rect(action), fullyInViewport:!!actionFull, centerReachable:!!near(action,actionHit)}:null,
    last:last?{label:(last.getAttribute('aria-label')||last.textContent).replace(/\s+/g,' ').trim().slice(0,65),
      rect:rect(last), centerReachable:!!near(last,hit), blockedByDock:!!n&&!!hit&&near(n,hit),
      hit:hit?hit.tagName.toLowerCase()+(hit.id?'#'+hit.id:'')+(hit.classList.length?'.'+[...hit.classList].slice(0,3).join('.'):''):null}:null,
  };
}, {cfg,label,movement});

const safeContext = async opts => {
  const ctx = await browser.newContext({deviceScaleFactor:1,locale:'ru-RU',timezoneId:'Europe/Moscow',serviceWorkers:'block',reducedMotion:'reduce',...opts});
  return ctx;
};

async function referencePage(section,width,theme){
  const ctx=await safeContext({viewport:{width:3400,height:1600}});
  await ctx.route('http{,s}://**/*',r=>r.abort());
  const page=await ctx.newPage();
  page.setDefaultTimeout(8500);
  const prototype=section==='today'?'03-today-workout-recovery.html':'02-navigation.html';
  if(section==='today')await page.addInitScript(({width,theme})=>{
    localStorage.setItem('stv-proto3',JSON.stringify({screen:'today',ts:'new',w:width===320?'c':width,theme}));
  },{width,theme});
  await page.goto(pathToFileURL(join(root,'prototypes',prototype)).href);
  if(width===1280){
    // Remove only the outer comparison page's stage width limit, not the prototype frame's layout.
    await page.addStyleTag({content:section==='today'
      ? 'main.stage{max-width:none;grid-template-columns:minmax(0,1fr) 1280px}'
      : 'body > .wrap{max-width:none}'});
    await page.setViewportSize({width:3401,height:1600});
  }
  if(section==='journal'){
    const layout=width===320?'p320':width===390?'p390':'desk';
    await page.locator(`[data-c=dev] button[data-v=${layout}]`).click();
    await page.locator(`[data-c=theme] button[data-v=${theme==='dark'?'d':'l'}]`).click();
    await page.locator('[data-c=safe] button[data-v="0"]').click();
    await page.locator('#dev [data-a=tab][data-v=train]:visible').click();
    await page.locator('#dev [data-a=wk]').first().waitFor();
  }else{
    await page.locator('#frame .steps').waitFor();
  }
  return {ctx,page};
}

async function appPage(section,width,height,theme,unbadged=false){
  const ctx=await safeContext({viewport:{width,height},colorScheme:theme,isMobile:width<600,hasTouch:width<600});
  const body=dataFor(section), puts=[];
  const repository=unbadged?'lia_fit-data':'lia_fit-qa-data';
  await ctx.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin===base)return r.continue();
    if(url.origin==='https://api.github.com'&&url.pathname===`/repos/likreina/${repository}/contents/data.json`&&r.request().method()==='GET')return r.fulfill({json:{sha:'QA',content:Buffer.from(JSON.stringify(body)).toString('base64')}});
    if(url.hostname==='api.github.com'&&r.request().method()==='PUT')puts.push(url.pathname);
    return r.abort();
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(8500);
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  await page.addInitScript(({theme,unbadged})=>{
    const prefix=unbadged?'':'t:';
    localStorage.setItem(prefix+'lia_tok','test-token');
    localStorage.setItem(prefix+'lia_onb','later');
    localStorage.setItem(prefix+'lia_disc','1');
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_theme',theme);
  },{theme,unbadged});
  await page.goto(base+(unbadged?'/unbadged/app/':'/app/'));
  if(section==='journal'){
    await page.locator('nav.tabs a[data-grp=train]:visible').click();
    await page.waitForURL(/#journal(?:\?|$)/);
    await page.waitForFunction(()=>document.querySelectorAll('#wk article').length===9,null,{timeout:8500});
  }else{
    await page.waitForFunction(()=>document.querySelector('#ovtoday')?.dataset.todayState==='new');
    await page.locator('#ovtoday .today-first-steps').waitFor();
  }
  await page.locator('#splash').waitFor({state:'detached'});
  return {ctx,page,puts};
}

const capture=async (p,cfg,path,reference,width,height)=>{
  if(reference){
    const b=await p.locator(cfg.frame).boundingBox();
    assert(b&&Math.round(b.width)===width&&Math.round(b.height)===height,`Invalid archive frame: ${JSON.stringify(b)} != ${width}×${height}`);
    await p.screenshot({path,clip:{x:Math.round(b.x),y:Math.round(b.y),width,height},scale:'css'});
  }else await p.screenshot({path,scale:'css'});
};

try{
  await mkdir(out);
  execFileSync('unzip',['-q',archive,'-d',scratch]);
  assert((await readFile(join(root,'prototypes','03-today-workout-recovery.html'))).length>0);
  execFileSync(process.execPath,['scripts/build.js'],{env:scriptEnv,stdio:'inherit'});
  if(unbadgedProbe)execFileSync(process.execPath,['scripts/build.js'],{env:{...scriptEnv,CHANNEL:'stable',UX_PREVIEW:'0',OUT:join(dist,'unbadged')},stdio:'inherit'});
  server=spawn(process.execPath,['scripts/serve.js',dist],{env:scriptEnv,stdio:['ignore','inherit','inherit']});
  for(let n=0;n<40;n++){
    try{if((await fetch(base+'/version.json')).ok)break;}catch{/* wait for local start */}
    if(n===39)throw new Error('QA server did not start');
    await new Promise(resolve=>setTimeout(resolve,125));
  }
  browser=await chromium.launch(executablePath?{executablePath}:{});
  const version=await (await fetch(base+'/version.json')).json();
  assert.equal(version.channel,'test');
  const inputSha=execFileSync('git',['rev-parse','HEAD']).toString().trim();
  assert.equal(version.commit,inputSha.slice(0,7),'build SHA is not the worktree HEAD');
  const localUnbadgedVersion=unbadgedProbe?await (await fetch(base+'/unbadged/version.json')).json():null;
  if(localUnbadgedVersion){assert.equal(localUnbadgedVersion.channel,'stable');assert.equal(localUnbadgedVersion.commit,version.commit);}
  for(const [width,height] of [[320,568],[390,844],[1280,800]]) for(const theme of ['light','dark']) for(const section of ['today','journal']){
    const tag=`${section}-${width}-${theme}`, cfg=box[section];
    let ref, app, unbadged;
    process.stdout.write(`Render ${tag}… `);
    try{
      ref=await referencePage(section,width,theme);
      app=await appPage(section,width,height,theme);
      const pair={tag,section,width,height,theme};
      for(const [side,item] of Object.entries({reference:ref,app})){
        await item.page.evaluate(()=>document.fonts.ready);
        await item.page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        pair[side]={top:await auditGeometry(item.page,cfg[side],tag,false)};
        await capture(item.page,cfg[side],join(out,`${tag}-${side}-top.png`),side==='reference',width,height);
        await auditGeometry(item.page,cfg[side],tag,'bottom');
        await item.page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        pair[side].bottom=await auditGeometry(item.page,cfg[side],tag,false);
        assert(pair[side].top.headline&&pair[side].top.last,`Missing target content: ${tag} ${side}`);
        await capture(item.page,cfg[side],join(out,`${tag}-${side}-bottom.png`),side==='reference',width,height);
        if(!pair[side].bottom.last.centerReachable){
          await auditGeometry(item.page,cfg[side],tag,'reveal');
          await item.page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          pair[side].revealed=await auditGeometry(item.page,cfg[side],tag,false);
          await capture(item.page,cfg[side],join(out,`${tag}-${side}-reveal.png`),side==='reference',width,height);
        }
      }
      assert.deepEqual(app.puts,[],'Read-only harness detected an outgoing data write');
      pair.geometryDelta={};
      for(const key of ['header','content','list','first','subordinate','quick','nav']){
        const want=pair.reference.top.layout[key], got=pair.app.top.layout[key];
        if(want&&got)pair.geometryDelta[key]=got.map((v,i)=>Math.round((v-want[i])*10)/10);
      }
      if(unbadgedProbe&&section==='today'&&width<600){
        unbadged=await appPage(section,width,height,theme,true);
        await unbadged.page.evaluate(()=>document.fonts.ready);
        pair.localUnbadged={top:await auditGeometry(unbadged.page,cfg.app,tag,false)};
        await capture(unbadged.page,cfg.app,join(out,`${tag}-app-local-unbadged-top.png`),false,width,height);
        assert.deepEqual(unbadged.puts,[],'Read-only diagnostic detected an attempted data write');
      }
      rows.push(pair);
      console.log('captured');
    }catch(error){failures.push({tag,error:error.message});console.log(error.message);}
    finally{await ref?.ctx.close();await app?.ctx.close();await unbadged?.ctx.close();}
  }
  const meta={inputSha,version,localUnbadgedVersion:localUnbadgedVersion?{...localUnbadgedVersion,label:'Только loopback, тот же исходник без тестовой плашки; GitHub API подменён'}:null,archiveSHA256:sha256(await readFile(archive)),chromium:browser.version(),
    cases:rows.length,method:'Viewport capture before and after genuine scroll; owner 02 safe-area display disabled to match zero-inset Chromium emulation; archive outer comparison stage widened at 1280 px so frame displays at 1:1. No product styles changed. Journal uses synthetic rows, not archive fixtures. Geometry uses CSS pixels and last-action center hit test.',
    failures};
  await writeFile(join(out,'metrics.json'),JSON.stringify({meta,rows},null,2)+'\n');
  const report=[
    '# Архив владельца и TEST: геометрия',
    '',`Коммит: \`${inputSha}\`. Сборка: \`${version.build}\`. Chromium: ${meta.chromium}.`,
    '',
    'В строке размеры указаны «прототип → приложение». B — координатный hit-test центра последнего действия после прокрутки реального контейнера до упора. Для устройств это браузерная проверка, не физические телефоны.',
    '',
    '| Экран · ширина · тема | Высота шапки, px | Ширина внешнего блока, px | Ширина списка журнала, px | Быстрые действия высота, px | Цели <44 px | Первичное действие целиком | Прокрутка и B |',
    '|---|---:|---:|---:|---:|---:|---|---|',
    ...rows.map(({tag,reference:r,app:a})=>{
      const s=x=>x.bottom.scroll?x.bottom.scroll.element+' '+x.bottom.scroll.top+'/'+x.bottom.scroll.max:'нет прокрутки';
      const v=(el,dim)=>[r,a].map(x=>x.top.layout[el]?.[dim]??'—').join(' → ');
      return `| ${tag} | ${v('header',3)} | ${v('content',2)} | ${v('list',2)} | ${v('quick',3)} | ${r.top.below44.length} → ${a.top.below44.length} | ${r.top.primary?.fullyInViewport?'OK':'NO'} → ${a.top.primary?.fullyInViewport?'OK':'NO'} | ${s(r)} → ${s(a)}; ${r.bottom.last.centerReachable?'OK':'NO'} → ${a.bottom.last.centerReachable?'OK':'NO'} |`;
    }),
    ...rows.filter(x=>x.localUnbadged).map(x=>`- ${x.tag}: локальная сборка того же кода без плашки (не сайт STABLE). Верх шапки TEST → локально: ${x.app.top.layout.header[1]} → ${x.localUnbadged.top.layout.header[1]} px. Первичное действие целиком TEST → локально: ${x.app.top.primary?.fullyInViewport?'OK':'NO'} → ${x.localUnbadged.top.primary?.fullyInViewport?'OK':'NO'}.`),
    '', 'Координаты и причины отличий: `metrics.json` и `compare.html`.',
    '- Архив 03 имитирует экран «Сегодня»; архив 02 — каркас и упрощённый список Журнала. Данные и состав карточек Журнала намеренно не совпадают, поэтому высота списка и пиксели без учёта содержания не являются дефектом сами по себе.',
    '- Снимок нижней части не распрямляет CSS и не скрывает плавающую навигацию. Если B=NO, причину нужно проверить на снимке нижней части; `last.blockedByDock` отделяет перекрытие доком от любых других причин.',
    '- Это доказательства для ручной сверки, не обязательный CI-эталон и не автоматический PASS. Разный состав элементов по обе стороны не позволяет трактовать счётчик маленьких целей как прямое количественное сравнение доступности.',
  ].join('\n')+'\n';
  await writeFile(join(out,'geometry.md'),report);
  const sectionHtml=rows.map(({tag,width,height,localUnbadged})=>`<section><h2>${tag}</h2><div class="pairs">${['top','bottom'].flatMap(pos=>['reference','app'].map(side=>`<figure><figcaption>${side} · ${pos} · ${width}×${height}</figcaption><img width="${width}" height="${height}" src="${tag}-${side}-${pos}.png"></figure>`)).join('')}</div>${localUnbadged?`<figure><figcaption>Локально без TEST-плашки · верх · тот же исходник (не сайт STABLE)</figcaption><img width="${width}" height="${height}" src="${tag}-app-local-unbadged-top.png"></figure>`:''}</section>`).join('');
  await writeFile(join(out,'compare.html'),`<!doctype html><html lang="ru"><meta charset=utf-8><title>STREBIVO · архив / сборка</title><style>body{font:16px system-ui;background:#1b1b1b;color:#fff}section{width:max-content}figure{margin:0}figcaption{padding:8px}.pairs{display:grid;grid-template-columns:repeat(2,max-content);gap:8px}img{display:block}</style><h1>Архив владельца / тестовая сборка</h1><p>${textSafe(inputSha)} · Chromium ${textSafe(meta.chromium)} · диагностические снимки, не эталоны</p>${sectionHtml}</html>`);
  console.log(JSON.stringify(meta,null,2));
  if(failures.length)process.exitCode=1;
} finally {
  await browser?.close();
  server?.kill();
  await rm(scratch,{recursive:true,force:true});
}
