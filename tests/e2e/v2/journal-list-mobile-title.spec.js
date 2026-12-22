import {test,expect} from '../fixtures.js';

const title='Тренировка ног и ягодиц — программа на силу и контроль техники';

for(const width of [320,768]){
  test(`Archive 04 Journal list keeps the workout title readable at ${width}px`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    await page.addInitScript(()=>{
      localStorage.setItem('lia_lang','ru');
      localStorage.setItem('t:lia_tok','test-token');
      localStorage.setItem('t:lia_onb','later');
      localStorage.setItem('t:lia_disc','1');
    });
    repo.data.workouts=[
      {id:'qa-journal-title',date:'2026-12-02',title,gym:'A',items:[{ex:'Присед',w:42,s:1,r:8}]},
    ];
    repo.data.profile={sports:[{id:'strength'}]};
    await page.goto('/app/#journal');
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const row=page.locator('#wk button[data-card="qa-journal-title"]');
    const heading=row.locator('b');
    await expect(heading).toHaveText(title);
    await expect(row).toContainText('1 упражнение');
    const box=await heading.evaluate(node=>{
      const range=document.createRange();
      range.selectNodeContents(node);
      const bounds=node.getBoundingClientRect();
      const lines=[...range.getClientRects()];
      return {lines:lines.length,allVisible:lines.every(rect=>rect.left>=bounds.left-1&&rect.right<=bounds.right+1),
        rowHeight:node.closest('button').getBoundingClientRect().height,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    expect(box.allVisible).toBe(true);
    if(width===320)expect(box.lines).toBeGreaterThan(1);
    expect(box.overflow).toBe(false);
    expect(box.rowHeight).toBeGreaterThanOrEqual(64);
    await row.press('Enter');
    await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout','qa-journal-title');
    await page.goBack();
    await expect(row).toBeFocused();
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
