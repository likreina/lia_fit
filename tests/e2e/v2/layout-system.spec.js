import {test,expect,withToken} from '../fixtures.js';

// Единая система экранов: одна высота заголовка, одни поля и промежутки, уровни шрифта и цвета, понятные кнопки.
// Каждая страница проверяется на полном (демо) и почти пустом дневнике: на пустом ошибки сетки видны раньше.
const PAGES=['progress','journal','program','library','sports','growth','muscles','recovery','body','steps','food','recipes','profile','health','supps','cycle','guide'];
// размер/начертание из type.css; 11 и 10 — подписи нижнего меню вкладок
const SIZES=new Set([12,13,14,15,16,17,20,32,34]);
const WEIGHTS=new Set(['400','500','600','700']);
const item=(ex,w)=>({ex,m:false,s:4,r:10,w,v:'',l:'',n:'',wt:'total'});
function sparse(repo) {
  const day={name:'День 1',items:['Ягодичный мост','Планка'].map(ex=>({src:ex,ex,plan:[1,2,3,4].map(()=>({s:4,r:10,raw:'4×10'}))}))};
  const program=(id,name,status)=>({id,name,src:'text',start:'2026-12-20',created:'2026-12-20',weeks:4,status,days:[day],done:[{w:1,d:0,wid:'w1',date:'2026-12-22'}]});
  repo.data={v:2,workouts:[{id:'w1',date:'2026-12-22',gym:'Зал 1',items:[item('Ягодичный мост',60)]},
    {id:'w2',date:'2026-12-24',gym:'Зал 1',items:[item('Жим ногами',90),item('Планка',0),item('Выпады с гантелями',12)]}],
  body:[{id:'m1',date:'2026-12-03',w:75,waist:80,hips:null,thigh:null,n:''}],food:[],water:{},
  profile:{wgoal:3,sex:'f',by:1990,h:170,w:75,act:1.375,goal:'keep',exp:'y1',mode:'program',onb:'2026-12-01',
    sports:[{id:'strength',exp:'y1',freq:3},{id:'run',exp:'new',freq:1}],
    programs:[program('p1','Первая программа','active'),program('p2','Вторая программа','paused')],
    acts:[{id:'a1',date:'2026-12-12',type:'run',sport:'run',min:6,sec:360,km:1,lvl:'mid'}]}};
}

for(const diary of ['полный','почти пустой']) for(const route of PAGES) test(`Сетка и уровни: ${route}, ${diary} дневник`,async({page,repo},info)=>{
  const wide=info.project.name==='desktop';
  if(diary==='почти пустой')sparse(repo);
  await page.setViewportSize(wide?{width:1440,height:900}:{width:393,height:852});
  await page.clock.setFixedTime(new Date('2026-12-25T11:00:00+03:00'));
  if(diary==='почти пустой')await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_theme','light');localStorage.setItem('lia_disc','1');localStorage.setItem('lia_jtools','0');});
  await page.goto('/app/'+(diary==='полный'?'?demo':'')+'#'+route);
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  // У «Гида» свой заголовок внутри страницы, остальные правила те же.
  const guide=route==='guide', heading=guide?page.locator('#tab-guide :is(h1,h2,[aria-level="1"])').first():page.locator('#sectionTitle');
  await expect(heading).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const got=await page.evaluate(({sizes,weights,wide,guide})=>{
    const shown=e=>{const q=e.getBoundingClientRect();return q.width>1&&q.height>1&&e.checkVisibility({visibilityProperty:true})&&!e.closest('.sr,.skip');};
    const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'');
    const text=e=>(e.innerText||'').trim().replace(/\s+/g,' ').slice(0,30), fails=[];
    const colorOf=token=>{const i=document.createElement('i');i.style.color=`var(${token})`;document.querySelector('#appView').append(i);const c=getComputedStyle(i).color;i.remove();return c;};
    const accents=[colorOf('--acc'),colorOf('--acc-ink')], card=colorOf('--card');
    const main=document.querySelector('#main'), head=document.querySelector('#sectionHead'), title=document.querySelector(guide?'#tab-guide :is(h1,h2,[aria-level="1"])':'#sectionTitle');
    // 1. Заголовок: одинаковое расстояние от верха шапки на всех вкладках.
    const titleTop=Math.round(title.getBoundingClientRect().top-head.getBoundingClientRect().top);
    // 2. Уровни шрифта и цвета.
    const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const e=walker.currentNode.parentElement;
      if(!walker.currentNode.data.trim()||e.closest('svg')||!shown(e))continue;
      const s=getComputedStyle(e), size=parseFloat(s.fontSize);
      if(/^[+×✕›‹☆★✎✓−·—?]+$/.test(walker.currentNode.data.trim()))continue;
      if(!sizes.includes(size)||!weights.includes(s.fontWeight))fails.push(`шрифт ${size}/${s.fontWeight}: ${name(e)} «${walker.currentNode.data.trim().slice(0,24)}»`);
      // По макетам красные только ссылки-действия, активная вкладка и текущая неделя программы, обычный текст и числа красными не бывают.
      if(accents.includes(s.color)&&!e.closest('a,button,summary,.pgweeks li.cur'))fails.push(`красный текст: ${name(e)} «${walker.currentNode.data.trim().slice(0,24)}»`);
    }
    // 3. Кнопка без слов допустима только у привычных знаков, и у неё есть подпись для скринридера.
    for(const e of main.querySelectorAll('a,button,summary'))if(shown(e)&&!/[\p{L}\p{N}]/u.test(e.innerText||'')&&(!e.getAttribute('aria-label')||/^[›→]$/.test(text(e))&&!/период|месяц|неделя/i.test(e.getAttribute('aria-label')||'')))
      fails.push(`кнопка без слов: ${name(e)} «${text(e)}»`);
    // 4. Карточки: поля, промежутки и общие края.
    const cards=[...main.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e),q=e.getBoundingClientRect();
      return shown(e)&&s.backgroundColor===card&&q.width>200&&q.height>48&&!e.matches('a,button,input,select,textarea,label,li,tr,td,th,table,summary');});
    const top=cards.filter(e=>!cards.some(z=>z!==e&&z.contains(e))).map(e=>({e,q:e.getBoundingClientRect(),s:getComputedStyle(e)}));
    const gap=wide?24:16, pad=wide?20:16;
    if(top.length){
      const left=Math.min(...top.map(x=>x.q.left)), right=Math.max(...top.map(x=>x.q.right)), at=title.getBoundingClientRect().left;
      if(Math.abs(left-at)>1.5)fails.push(`карточки не по линии заголовка: ${Math.round(left)} и ${Math.round(at)}`);
      for(const a of top){
        // лента журнала и план тренировки держат поля на строках, а не на карточке
        if(!a.e.matches('.warnbox,.journal-item,.ux08-next,#list')&&Math.abs(parseFloat(a.s.paddingLeft)-pad)>.6)fails.push(`поле карточки ${a.s.paddingLeft}: ${name(a.e)}`);
        let below=1e9,next,side=1e9,by;
        for(const b of top)if(b!==a){
          const ox=Math.min(a.q.right,b.q.right)-Math.max(a.q.left,b.q.left), oy=Math.min(a.q.bottom,b.q.bottom)-Math.max(a.q.top,b.q.top);
          if(ox>20&&b.q.top>=a.q.bottom-2&&b.q.top-a.q.bottom<below){below=b.q.top-a.q.bottom;next=b.e;}
          if(oy>20&&b.q.left>=a.q.right-2&&b.q.left-a.q.right<side){side=b.q.left-a.q.right;by=b.e;}
        }
        if(below<(a.e.matches('.journal-item')?12:gap)-1)fails.push(`слиплись (${Math.round(below)}px): ${name(a.e)} и ${name(next)}`);
        if(side<gap-1)fails.push(`слиплись сбоку (${Math.round(side)}px): ${name(a.e)} и ${name(by)}`);
      }
      // 5. Пустота: одна колонка не может обрываться намного раньше другой. Лента журнала длиннее сводки по смыслу.
      if(wide&&!top.some(x=>x.e.matches('.journal-item'))){
        const bottom=side=>Math.max(...top.filter(x=>side==='right'?x.q.right>right-4:x.q.left<left+4).map(x=>x.q.bottom));
        const hole=Math.abs(bottom('right')-bottom('left'));
        // прилипающая карточка едет вместе с прокруткой и пустоты не оставляет
        if(hole>300&&!top.some(x=>x.s.position==='sticky'))fails.push(`пустая половина: ${Math.round(hole)}px`);
      }
    }
    // 6. Содержимое не слипается: соседние строки и кнопки внутри карточки не ближе 4px.
    for(const {e} of top)for(const h of e.querySelectorAll('h2,h3,h4')){
      if(!shown(h)||h.closest('summary,li'))continue;
      const n=h.nextElementSibling;if(!n||!shown(n)||!n.matches('button,a.btn,input,select,form,.seg,.chips'))continue;
      const d=n.getBoundingClientRect().top-h.getBoundingClientRect().bottom, sideBySide=n.getBoundingClientRect().left>=h.getBoundingClientRect().right-1;
      if(!sideBySide&&d<8)fails.push(`заголовок слипся (${Math.round(d)}px): «${text(h)}» и ${name(n)}`);
    }
    // 7. Ничего не вылезает за экран.
    if(document.documentElement.scrollWidth>innerWidth)fails.push(`прокрутка вбок: ${document.documentElement.scrollWidth-document.documentElement.clientWidth}px`);
    return {titleTop,fails:[...new Set(fails)]};
  },{sizes:[...SIZES],weights:[...WEIGHTS],wide,guide});
  if(!guide)expect.soft(got.titleTop,'высота заголовка раздела').toBe(wide?52:32);
  expect(got.fails).toEqual([]);
});
