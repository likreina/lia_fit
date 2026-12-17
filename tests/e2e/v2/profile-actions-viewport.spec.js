import {test,expect} from '../fixtures.js';

for(const [width,height,lang,theme] of [[320,568,'ru','light'],[568,320,'de','dark'],[844,390,'en','light'],[1280,800,'de','dark']]){
  test(`Profile utility actions stay reachable · ${width}×${height} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.addInitScript(([lang,theme])=>{
      localStorage.setItem('lia_disc','1');localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);
    },[lang,theme]);
    await page.goto('/app/?demo#profile');
    const menu=page.locator('#profileTools #mnp'), trigger=page.locator('#profileTools #mnb');
    await trigger.click();
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded','true');
    const menuBox=await menu.boundingBox(), buttonBox=await trigger.boundingBox();
    expect(menuBox.x).toBeGreaterThanOrEqual(0);
    expect(menuBox.x+menuBox.width).toBeLessThanOrEqual(width);
    expect(menuBox.y+menuBox.height).toBeLessThanOrEqual(height-7);
    if(height>=568)expect(Math.abs(menuBox.y-(buttonBox.y+buttonBox.height+8))).toBeLessThanOrEqual(1);
    if(height<=390)expect(await menu.evaluate(e=>e.scrollHeight-e.clientHeight)).toBeGreaterThan(0);
    const last=menu.locator('a.mi').last();
    await menu.locator('#bk').focus();
    for(let i=0;i<8;i++){
      if(await last.evaluate(e=>document.activeElement===e))break;
      await page.keyboard.press('Tab');
    }
    await expect(last).toBeFocused();
    await expect.poll(()=>last.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded','false');
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.mouse.click(6,6);
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded','false');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
