import {test,expect} from '../fixtures.js';
const shapes=[
  [320,568,'ru','light',true],
  [640,900,'de','dark',false],
  [768,1024,'en','light',false],
  [1280,800,'ru','dark',false],
];
for(const [width,height,lang,theme,phone] of shapes){
  test(`UX02 navigation during real inline field focus · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.addInitScript(([lang,theme])=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
    },[lang,theme]);
    await page.goto('/app/?demo#library');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const rail=page.locator('#dock nav.tabs'), profile=rail.locator('a[data-grp=profile]');
    const search=page.locator('#lq');
    await expect(rail).toBeVisible();
    await search.click();
    await expect(search).toBeFocused();
    expect(await search.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})).toBe(true);
    await search.fill('QA');
    await expect(search).toHaveValue('QA');
    if(phone){
      await expect(rail).toBeHidden();
      await page.locator('#sectionTitle').click();
      await expect(rail).toBeVisible();
    }else{
      await expect(rail).toBeVisible();
      await expect(profile).toBeVisible();
      await profile.click();
      await expect(page.locator('html')).toHaveAttribute('data-tab','profile');
      await page.goBack();
      await expect(page.locator('html')).toHaveAttribute('data-tab','library');
      await expect(search).toHaveValue('QA');
    }
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
