import {test,expect,withToken} from '../fixtures.js';

for(const [width,lang] of [[320,'ru'],[390,'de']]){
  test(`Archive 04: period controls and generated report have distinct accessible names at ${width}px`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:700});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
    await withToken(page);
    await page.addInitScript(lang=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_disc','1');
      localStorage.setItem('t:lia_tok','test-token');
      localStorage.setItem('t:lia_onb','later');
      localStorage.setItem('t:lia_disc','1');
    },lang);
    repo.data.workouts=[
      {id:'qa-period-name',date:'2026-12-12',title:'QA Workout',gym:'A',items:[{ex:'Присед',w:42,s:1,r:8}]},
    ];
    await page.goto('/app/#journal?startDate=2026-12-01&endDate=2026-12-12');
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const originalHash=await page.evaluate(()=>location.hash);
    const sheet=page.locator('#journalPeriodSheet'), opener=page.locator('.jfilt > summary');
    const panel=page.locator('.jsumbox'), panelHeading=panel.locator('h3');
    const result=page.locator('#jsumout .jres'), resultHeading=result.locator('h3');
    await expect(sheet).toBeHidden(); // Direct date range is not an explicit sheet open.
    await opener.press('Enter');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('#journalPeriodTitle')).toBeFocused();
    await sheet.locator('#jsum').press('Enter');
    await expect(sheet).toBeHidden();
    await expect(resultHeading).toBeFocused();
    const expectedResult=(await resultHeading.textContent()).trim();
    await expect(result).toHaveAccessibleName(expectedResult,{timeout:1500});

    await opener.press('Enter');
    await expect(sheet).toBeVisible();
    await expect(panel).toHaveAccessibleName((await panelHeading.textContent()).trim());
    await expect(result).toHaveAccessibleName(expectedResult);
    const panelTarget=await panel.getAttribute('aria-labelledby'), resultTarget=await result.getAttribute('aria-labelledby');
    expect(panelTarget).not.toBe(resultTarget);
    await expect(page.locator(`[id="${panelTarget}"]`)).toHaveCount(1);
    await expect(page.locator(`[id="${resultTarget}"]`)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    expect(await page.evaluate(()=>location.hash)).toBe(originalHash);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
