import {test,expect,withToken} from '../fixtures.js';

const lift=(id,title,arch)=>({id,title,date:'2026-12-12',gym:'A',arch,
  items:[{ex:'Присед',w:42,s:1,r:8}]});
const run={id:'qa-row-run',type:'run',sport:'run',date:'2026-12-12',sec:1200};
const yoga={id:'qa-row-yoga',name:'QA Yoga',type:'yoga',sport:'yoga',date:'2026-12-12',sec:900};

for(const [width,lang,theme] of [[320,'ru','light'],[768,'de','dark']]){
  test(`Archive 04 Journal rows identify recorded sport and keep archive status at ${width}px`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    await withToken(page);
    await page.addInitScript(({lang,theme})=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
      localStorage.setItem('t:lia_tok','test-token');
      localStorage.setItem('t:lia_onb','later');
      localStorage.setItem('t:lia_disc','1');
    },{lang,theme});
    repo.data.workouts=[
      lift('qa-row-archive','Силовая тренировка для ног и ягодиц с контролем техники',true),
      lift('qa-row-lift','QA Strength',false),
    ];
    repo.data.profile={sports:[{id:'strength'},{id:'run'},{id:'yoga'}],acts:[run,yoga]};
    await page.goto('/app/#journal?startDate=2026-12-01&endDate=2026-12-31');
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const row=key=>page.locator(`#wk button[data-card="${key}"]`);
    const label=async sport=>(await page.locator(`#jsp [data-jsp="${sport}"]`).innerText()).trim();
    const archived=row('qa-row-archive'), active=row('qa-row-lift'), runner=row('activity:qa-row-run'), wellness=row('activity:qa-row-yoga');

    for(const [entry,icon,identity,pathStart] of [
      [archived,'strength','strength','M6.5 6.5v11'],
      [active,'strength','strength','M6.5 6.5v11'],
      [runner,'run','run','M6 20l4-5'],
      [wellness,'other','yoga','M12 20s-7'],
    ]){
      const mark=entry.locator(`.journal-row-sport[data-journal-sport-mark="${icon}"]`);
      await expect(mark).toHaveAttribute('aria-hidden','true',{timeout:1500});
      await expect(mark.locator('svg path')).toHaveAttribute('d',new RegExp('^'+pathStart.replace('.','\\.')));
      const title=await entry.locator('b').innerText(), meta=await entry.locator('.journal-meta').innerText();
      const sport=await label(identity);
      await expect(entry).toHaveAccessibleName(title===sport?`${title} ${meta}`:`${title} ${meta} ${sport}`);
      const layout=await mark.evaluate(el=>{
        const b=el.getBoundingClientRect(), button=el.closest('button').getBoundingClientRect();
        const text=el.closest('button').querySelector('.journal-row-text').getBoundingClientRect();
        return {w:b.width,h:b.height,within:b.left>=button.left&&b.right<=text.left,
          overflow:document.documentElement.scrollWidth>innerWidth};
      });
      expect(layout).toEqual({w:40,h:40,within:true,overflow:false});
    }
    expect((await archived.locator('.journal-meta').innerText()).match(/архив|archiv/gi)).toHaveLength(1);
    await expect(active.locator('.journal-meta')).not.toContainText(/архив|archiv/i);
    const oldTitle=await archived.locator('b').innerText();
    await archived.press('Enter');
    await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout','qa-row-archive');
    await page.goBack();
    await expect(archived).toBeFocused();
    await expect(archived.locator('b')).toHaveText(oldTitle);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
