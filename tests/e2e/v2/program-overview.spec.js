import {test,expect,withToken} from '../fixtures.js';

const coach='QA Trainer';
const days=[
  {name:'QA Day A',items:[
    {ex:'QA step-up with a long alternative exercise name for mobile',w:12.5,plan:[{s:3,r:10,raw:'3×10'},{s:4,r:11,raw:'4×11'}]},
    {ex:'QA Pyramid',plan:[{s:2,r:8,raw:'2×8'},{s:2,r:8,raw:'2×8',sets:[{w:18,r:8},{w:20,r:7}]}]},
  ]},
  {name:'QA Day B',items:[{ex:'QA B',plan:[{s:4,r:10,raw:'4×10'}]}]},
];
const p0={id:'qa-ux08',name:'QA Programme 08',coach,src:'manual',start:'2026-12-10',weeks:2,status:'active',days,
  done:[{w:1,d:0,wid:'qa-completed',date:'2026-12-10'},{w:1,d:1,wid:'',skip:true,date:'2026-12-11'}]};
const recent={id:'qa-recent',date:'2026-12-14',gym:'A',items:[{ex:'QA Recent workout',s:1,r:8,w:10}]};
const completed={id:'qa-completed',date:'2026-12-10',gym:'A',items:[{ex:'QA Completed',s:1,r:8,w:10}]};
const ui=page=>page.locator('#pg_body');
const queue=page=>ui(page).locator('.pgnext');

async function boot(page,repo,{width,height,lang,theme,programs=[p0]}){
  await page.setViewportSize({width,height});
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  repo.data.workouts=[completed,recent];
  repo.data.profile=programs.length?{mode:'program',programs:structuredClone(programs)}:{mode:'self'};
  await withToken(page);
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);localStorage.setItem('lia_disc','1');
    localStorage.setItem('t:lia_tok','qa-ux08');localStorage.setItem('t:lia_onb','later');localStorage.setItem('t:lia_disc','1');
  },{lang,theme});
  await page.goto('/app/#program');
  await expect(page.locator('#splash')).toBeHidden();
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
}

for(const [width,height,lang,theme,week,assignment,weight,skip] of [
  [320,568,'ru','light','Неделя 2','По плану','12,5 кг','Пропущено: 1'],
  [390,844,'de','dark','Woche 2','Vorgegeben','12,5 kg','Übersprungen: 1'],
  [768,1024,'en','light','Week 2','Prescribed','12.5 kg','Skipped: 1'],
  [1024,768,'de','light','Woche 2','Vorgegeben','12,5 kg','Übersprungen: 1'],
  [1280,800,'ru','dark','Неделя 2','По плану','12,5 кг','Пропущено: 1'],
  [1920,1080,'de','dark','Woche 2','Vorgegeben','12,5 kg','Übersprungen: 1'],
]){
  test(`UX08 keeps real slot and archive layout · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await boot(page,repo,{width,height,lang,theme});
    const head=ui(page).locator('.pghead'), next=queue(page);
    const actions=next.locator('.ux08-actions'), start=actions.locator('[data-pgo]');
    const snapshot=JSON.stringify(repo.data);
    await expect(head.locator('h3')).toHaveText(p0.name);
    await expect(head.locator('.pgcoach')).toContainText(coach);
    await expect(head.locator('.pgprog b')).toHaveText({ru:'1 из 4 тренировок',en:'1 of 4 workouts',de:'1 von 4 Trainings'}[lang]);
    if(lang!=='ru') await expect(ui(page).locator('.pgkpi')).not.toContainText(/программы|по плану/);
    await expect(next.locator('.ovpk')).toContainText(week);
    await expect(next.getByRole('heading',{name:days[0].name,exact:true})).toBeVisible();
    await expect(next.locator('.ux08-skip-note')).toContainText(skip);
    await expect(next.locator('.ux08-assigned').first()).toContainText(assignment);
    await expect(next.locator('.ux08-assigned').first()).toContainText('4×11');
    await expect(next.locator('.ux08-assigned').first()).toContainText(weight);
    await expect(next.locator('.ux08-assigned').nth(1)).toContainText('× 8');
    await expect(next.locator('.ux08-assigned').nth(1)).toContainText('× 7');
    await expect(start).toHaveCount(1);await expect(start).toHaveAttribute('data-pgo','2:0');
    // Four KPIs are an even pair of rows in the narrow program summary,
    // including the desktop sidebar. No legacy last-card span or lone tile.
    const tiles=await ui(page).locator('.pgkpi > div').evaluateAll(els=>els.map(el=>{
      const {x,y,width}=el.getBoundingClientRect();
      return {x:Math.round(x),y:Math.round(y),width:Math.round(width)};
    }));
    expect(tiles).toHaveLength(4);
    if(width>=1024){
      // На компьютере показатели стоят одной строкой над следующей тренировкой, без пустой колонки сбоку.
      expect(new Set(tiles.map(t=>t.y)).size).toBe(1);
      for(let i=1;i<4;i++) expect(tiles[i].x).toBeGreaterThan(tiles[i-1].x);
    }else{
      expect(tiles[0].y).toBe(tiles[1].y);expect(tiles[2].y).toBe(tiles[3].y);
      expect(tiles[2].y).toBeGreaterThan(tiles[0].y);
      expect(tiles[0].x).toBe(tiles[2].x);expect(tiles[1].x).toBe(tiles[3].x);
    }
    expect(Math.max(...tiles.map(t=>t.width))-Math.min(...tiles.map(t=>t.width))).toBeLessThanOrEqual(1);
    // карточка программы — сверху на всю ширину; на широком экране показатели строкой над следующей тренировкой
    const top=await head.boundingBox(),a=await ui(page).locator('.pgkpibox').boundingBox(),b=await next.boundingBox();
    expect(top.y+top.height).toBeLessThan(b.y);
    if(width>=1024){
      expect(a.y+a.height).toBeLessThanOrEqual(b.y);expect(Math.abs(a.x-b.x)).toBeLessThan(1);expect(Math.abs(a.width-b.width)).toBeLessThan(1);
      const tooWide=await ui(page).locator('.pgkpi dt,.pgkpi small').evaluateAll(els=>{
        const canvas=document.createElement('canvas').getContext('2d');
        return els.flatMap(el=>{
          const style=getComputedStyle(el);
          canvas.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const room=el.closest('div').getBoundingClientRect().width-2*parseFloat(getComputedStyle(el.closest('div')).paddingLeft)-2;
          return el.textContent.split(/\s+/u).filter(word=>canvas.measureText(word).width>room+1);
        });
      });
      expect(tooWide).toEqual([]);
    }else{expect(b.y+b.height).toBeLessThan(a.y);expect(a.x).toBe(b.x)}

    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const layout=await next.evaluate(el=>({scroll:el.scrollWidth,visible:el.clientWidth}));
    expect(layout.scroll).toBeLessThanOrEqual(layout.visible);
    expect((await start.boundingBox()).height).toBeGreaterThanOrEqual(52);
    expect((await actions.locator('[data-pskip]').boundingBox()).height).toBeGreaterThanOrEqual(44);
    if(process.env.DOT_UX08_EVIDENCE){
      await page.screenshot({path:info.outputPath(`ux08-${width}-${lang}-${theme}.png`)});
      if(width<1024){
        await next.locator('h3').scrollIntoViewIfNeeded();
        await page.screenshot({path:info.outputPath(`ux08-queue-${width}-${lang}-${theme}.png`)});
      }
    }
    const tab=ui(page).locator('[data-pgtab=cal]');
    await tab.press('Enter');await expect(tab).toBeFocused();await expect(tab).toHaveAttribute('aria-selected','true');
    await expect(ui(page).locator('.pgplanw')).toBeVisible();
    const prev=ui(page).locator('[data-pgtab=next]');
    await prev.press('Enter');await expect(prev).toBeFocused();await expect(start).toHaveAttribute('data-pgo','2:0');
    await next.locator('.pglinkd summary').press('Enter');
    await expect(next.locator('#pg_linksel')).toContainText('QA Recent workout');
    await expect(next.locator('[data-plink]')).toBeVisible();
    const menu=ui(page).locator('.pgmenu summary');
    await menu.press('Enter');await expect(ui(page).locator('[data-pedit]')).toBeVisible();
    expect(repo.puts).toHaveLength(0);expect(JSON.stringify(repo.data)).toBe(snapshot);
    expect(errors).toHaveLength(0);
  });
}

test('UX08 actual next action starts slot 2A without rewriting history',async({page,repo,errors})=>{
  await boot(page,repo,{width:390,height:844,lang:'ru',theme:'light'});
  await queue(page).locator('[data-pgo="2:0"]').click();
  await expect(page.locator('#lv')).toBeVisible();
  await expect(page.locator('#lv_exercises')).toContainText('QA Pyramid');
  const live=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_live')));
  expect(live.cur.prog).toEqual({id:p0.id,w:2,d:0});
  expect(live.drafts).toHaveLength(0);
  expect(repo.data.profile.programs[0].done).toEqual(p0.done);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});

test('UX08 empty program opens the real importer without automatic file selection or writes',async({page,repo,errors},info)=>{
  await boot(page,repo,{width:320,height:568,lang:'en',theme:'dark',programs:[]});
  const empty=ui(page).locator('[data-queue-state=empty]');
  await expect(empty.getByRole('heading',{name:'No program yet'})).toBeVisible();
  await expect(ui(page).locator('[data-pgo]')).toHaveCount(0);
  const disclosure=page.locator('#pg_import > summary');
  await disclosure.press('Enter');
  await expect(page.locator('#pg_import')).not.toHaveAttribute('open','');
  let choosers=0;page.on('filechooser',()=>choosers++);
  const attach=empty.locator('[data-ux08-import]');
  await attach.press('Enter');
  await expect(page.locator('#pg_import')).toHaveAttribute('open','');
  await expect(page.locator('#pg_lbl')).toBeFocused();
  await expect(page.locator('#pg_text')).toBeVisible();
  expect(choosers).toBe(0);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  if(process.env.DOT_UX08_EVIDENCE) await page.screenshot({path:info.outputPath('ux08-empty-320-en-dark.png')});
});

test('UX08 completed or paused is not an actionable next slot',async({page,repo,errors})=>{
  const pr=structuredClone(p0);
  pr.done.push({w:2,d:0,wid:'',skip:true,date:'2026-12-12'},{w:2,d:1,wid:'',skip:true,date:'2026-12-13'});
  await boot(page,repo,{width:1280,height:800,lang:'ru',theme:'light',programs:[pr]});
  await expect(queue(page)).toHaveAttribute('data-queue-state','complete');
  await expect(queue(page).getByRole('heading',{name:'Программа пройдена',exact:true})).toBeVisible();
  await expect(queue(page)).toContainText('Пропущено: 3');
  await expect(ui(page).locator('[data-pgo],[data-pskip]')).toHaveCount(0);
  await ui(page).locator('.pgmenu summary').press('Enter');
  await expect(ui(page).locator('[data-pfin]')).toBeVisible();
  repo.data.profile.programs[0].status='paused';
  repo.sha='qa-paused';
  await page.reload();
  await expect(page.locator('#splash')).toBeHidden();
  await expect(ui(page).getByRole('heading',{name:'Нет активной программы',exact:true})).toBeVisible();
  await expect(ui(page).getByRole('heading',{name:'Приостановленные программы',exact:true})).toBeVisible();
  await expect(ui(page).locator('[data-pres]')).toBeVisible();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
