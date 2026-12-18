import {test,expect,withToken} from './fixtures.js';

const press=(w,r)=>({ex:'Жим ногами 45°',w,r,s:3,mc:'qa-leg-press'});
const assisted=(w,r)=>({ex:'Подтягивания в гравитроне',w,r,s:3,mc:'qa-gravitron'});
const cases=[
  {name:'all-eligible-10',start:[60,10],end:[66,10],count:2,expectedRoute:'qa-after'},
  {name:'mixed-10-11',start:[60,10],end:[80,11],count:1,expectedRoute:'qa-before'},
  {name:'all-11-plus',start:[70,12],end:[80,11],count:2,expectedRoute:'qa-after'},
  {name:'assistance',start:[30,8],end:[30,10],count:2,expectedRoute:'qa-after',assist:true},
];
const fixed=new Date('2026-12-14T12:00:00Z');
for(const {name,start,end,count,expectedRoute,assist} of cases){
  test(`UX12 independent tooltip rule · ${name}`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width:1280,height:800});
    await page.clock.setFixedTime(fixed);
    const make=assist?assisted:press;
    repo.data.workouts=[
      {id:'qa-before',date:'2026-12-09',gym:'Север',items:[make(...start)]},
      {id:'qa-after',date:'2026-12-13',gym:'Север',items:[make(...end)]},
    ];
    repo.data.profile.acts=[];
    await withToken(page);
    await page.addInitScript(()=>{localStorage.setItem('lia_disc','1');localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_theme','dark');});
    await page.goto('/app/#growth');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
    await page.locator(assist?'#list [data-k=pullup]':'#list [data-k=leg_press]').click();
    const growth=page.url();
    const chart=page.locator('#detail #ch'),points=chart.locator('g:not(.hov) circle');
    await expect(chart).toHaveAccessibleName(name==='all-11-plus'?'График рабочего веса, кг':'График прогресса');
    const legend=await page.locator('#detail .legend').innerText();
    await expect(points).toHaveCount(count);
    await chart.scrollIntoViewIfNeeded();
    const point=points.last(),r=await point.boundingBox(),cx=r.x+r.width/2,cy=r.y+r.height/2;
    const actual=await chart.evaluate((svg,{cx,cy})=>svg.contains(document.elementFromPoint(cx,cy)),{cx,cy});
    expect(actual).toBe(true);
    await page.mouse.move(cx,cy);
    const tooltip=page.locator('#detail .fig .tip.on');
    await expect(tooltip).toBeVisible();
    const text=await tooltip.innerText();
    console.log('UX12_TOOLTIP_OBSERVED',JSON.stringify({name,growth,points:count,text,legend}));
    await page.screenshot({path:info.outputPath(name+'-tooltip.png'),scale:'css'});
    await page.mouse.click(cx,cy);
    await expect.poll(()=>new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toBe(expectedRoute);
    await expect(page.locator('#sectionTitle')).toBeFocused();
    await expect(page.locator('#workoutCard article')).toHaveAttribute('data-id',expectedRoute);
    console.log('UX12_TOOLTIP_EVIDENCE',JSON.stringify({name,growth,journal:page.url(),points:count,text,legend}));
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
    if(name==='all-11-plus'){
      expect(legend).toContain('рабочий вес');
      expect(text).toContain('3×11');
      expect(text).toContain('Рабочий вес: 80 кг');
      expect(text).not.toMatch(/≈\s*1ПМ/i);
    }else if(assist){
      expect(text).toContain('3×10');
      expect(text).not.toMatch(/≈\s*1ПМ/i);
      expect(legend).not.toContain('≈1ПМ');
    }else{
      expect(legend).toContain('≈1ПМ');
      expect(text).toContain('3×10');
      expect(text).toContain(name==='mixed-10-11'?'≈1ПМ 80 кг':'≈1ПМ 88 кг');
      expect(text).not.toContain('3×11');
    }
  });
}
