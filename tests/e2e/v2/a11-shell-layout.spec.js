import {test,expect,withToken} from '../fixtures.js';

const visibleTargets=locator=>locator.evaluateAll(nodes=>{
  return nodes.map(node=>{
    const rect=node.getBoundingClientRect();
    return {
      label:node.textContent.trim(), width:rect.width, height:rect.height,
      inViewport:rect.left>=-1&&rect.right<=innerWidth+1&&rect.top>=0&&rect.bottom<=innerHeight,
      textFits:node.scrollWidth<=node.clientWidth+1,
    };
  });
});

for(const [width,lang,theme] of [[320,'de','light'],[393,'ru','dark'],[430,'en','light']]){
  test(`A1.1 Progress and Profile controls fit at ${width}px · ${lang} ${theme}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:760});
    await page.addInitScript(({lang,theme})=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
    },{lang,theme});
    repo.data.profile={sex:'f',h:172,onb:'2026-12-16',by:1990,goal:'gain',mode:'program',exp:'mid',wgoal:4};
    await withToken(page);
    await page.goto('/app/#sports');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const trigger=page.locator('#subToggle'), recovery=page.locator('#subw a[href="#recovery"]');
    await expect(trigger).toHaveAttribute('aria-expanded','false');
    await expect(recovery).toBeHidden();
    await trigger.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded','true');
    await expect(recovery).toBeInViewport();
    for(const item of await visibleTargets(page.locator('#subw a'))){
      expect(item,item.label).toMatchObject({inViewport:true,textFits:true});
      expect(Math.min(item.width,item.height),item.label).toBeGreaterThanOrEqual(44);
    }
    await recovery.focus();
    await recovery.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(recovery).toBeHidden();
    expect(await trigger.evaluate(el=>getComputedStyle(el).outlineStyle)).not.toBe('none');
    await trigger.click();
    await recovery.click();
    await expect(page).toHaveURL(/#recovery$/);
    await expect(trigger).toHaveAttribute('aria-expanded','false');
    await expect(trigger).toContainText({ru:'Восстановление',en:'Recovery',de:'Erholung'}[lang]);

    await page.goto('/app/#profile');
    await expect(page.locator('#profileTools #pfbtn i:visible')).toHaveCount(1);
    await expect(page.locator('#tab-profile .pfav')).toHaveCount(0);
    for(const item of await visibleTargets(page.locator('#subw a:visible,#profileTools > button:visible'))){
      expect(item,item.label).toMatchObject({inViewport:true,textFits:true});
      expect(Math.min(item.width,item.height),item.label).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator('#subw a[href="#cycle"]')).toBeInViewport();
    const wrap=page.locator('#tab-profile > .wrap');
    expect(await wrap.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    const weight=page.locator('.pfcard a[href="#body"]');
    await expect(weight).toHaveCSS('text-decoration-line','underline');
    await page.locator('#pf_edit').click();
    await expect(page.locator('#onbv')).toBeVisible();
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}

test('A1.1 mobile receipt has own space, not covering fields',async({page,repo,errors})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/app/?demo#steps');
  const field=page.locator('#s_n');
  await field.fill('2345');
  await page.locator('#sform2 button[type=submit]').click();
  const msg=page.locator('#msg .msg').last();
  await expect(msg).toBeVisible();
  const boxes=await page.evaluate(()=>{
    const scroll=document.querySelector('#appView').getBoundingClientRect();
    const toast=document.querySelector('#msg').getBoundingClientRect();
    const dock=document.querySelector('#dock').getBoundingClientRect();
    return {scrollEnd:scroll.bottom,toastStart:toast.top,toastEnd:toast.bottom,dockStart:dock.top};
  });
  expect(boxes.scrollEnd).toBeLessThanOrEqual(boxes.toastStart+1);
  expect(boxes.toastEnd).toBeLessThanOrEqual(boxes.dockStart+1);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('A1.1 desktop Progress overview uses the section title without duplicating subnav',async({page,repo,errors})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/app/?demo#sports',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#sectionTitle')).toHaveText('Прогресс');
  await expect(page.locator('#sectionGroup')).toBeHidden();
  await expect(page.locator('#subw a[href="#sports"]')).toHaveAttribute('aria-current','page');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
