import {test,expect} from '../fixtures.js';

async function bounds(el) {
  return el.evaluate(e=>{
    const r=e.getBoundingClientRect();
    const s=getComputedStyle(e);
    return {w:r.width,h:r.height,right:r.right,weight:s.fontWeight,background:s.backgroundColor,
      color:s.color, hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
  });
}

for(const [width,height,lang,theme] of [[640,900,'de','dark'],[768,1024,'ru','light'],[768,1024,'en','dark']]){
  test(`UX-02 tablet rail · archive 02 and real search focus · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.addInitScript(([l,t])=>{
      localStorage.setItem('lia_lang',l);
      localStorage.setItem('lia_theme',t);
      localStorage.setItem('lia_onb','later');
    },[lang,theme]);
    await page.goto('/app/?demo#library');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('#sectionHead #subw')).toBeVisible();
    const rail=page.locator('#dock nav.tabs'), a=rail.locator('.rail > a[data-grp=train]'), icon=a.locator('.ti'), profile=rail.locator('a[data-grp=profile]');
    const field=page.locator('#lq');
    await expect(rail.locator('.rail > a[data-grp]:visible')).toHaveCount(5);
    await expect(a).toHaveAttribute('aria-current','page');
    await field.click();
    await expect(field).toBeFocused();
    await expect(rail).toBeVisible();
    await expect(profile).toBeVisible();
    await field.fill('QA');
    expect(await bounds(rail)).toMatchObject({w:104,right:104});
    expect(await bounds(a)).toMatchObject({w:96,h:56,weight:'600',background:'rgba(0, 0, 0, 0)',hit:true});
    const r=await bounds(icon);
    expect([r.w,r.h]).toEqual([56,32]);
    expect(r.background).not.toBe('rgba(0, 0, 0, 0)');
    expect(r.color).not.toBe((await bounds(a)).color);
    expect((await bounds(profile)).hit).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
    await profile.click();
    await expect(page.locator('#tab-profile')).toBeVisible();
    await page.goBack();
    await expect(field).toHaveValue('QA');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}

test('UX-02 the phone dock still hides on search focus',async({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/app/?demo#library');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  const rail=page.locator('#dock nav.tabs');
  await expect(rail.locator('.rail > a[data-grp]:visible')).toHaveCount(4);
  await page.locator('#lq').click();
  await expect(page.locator('#lq')).toBeFocused();
  await expect(rail).toBeHidden();
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});
