import {test,expect} from '../fixtures.js';

for(const lang of ['ru','en','de']){
  test(`Training subtabs fully fit and remain keyboard reachable at 320px · ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width:320,height:740});
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/?demo#library');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('#splash')).toBeHidden();
    const tabs=page.locator('#subnav[data-group=train] #subw');
    const journal=tabs.locator('[href="#journal"]'),program=tabs.locator('[href="#program"]'),library=tabs.locator('[href="#library"]');
    await expect(library).toHaveAttribute('aria-current','page');
    const geometry=async()=>{
      const actual=await tabs.evaluate(rail=>{
        const outer=rail.getBoundingClientRect();
        return [...rail.querySelectorAll('a')].map(a=>{
          const r=a.getBoundingClientRect();
          const chars=document.createRange();chars.selectNodeContents(a);
          const label=chars.getBoundingClientRect();
          return r.left>=outer.left-1&&r.right<=outer.right+1&&r.top>=outer.top-1&&r.bottom<=outer.bottom+1
            &&r.width>=44&&r.height>=44&&label.left>=r.left-1&&label.right<=r.right+1;
        });
      });
      expect(actual).toEqual([true,true,true]);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    };
    await geometry();
    await journal.focus();
    await page.keyboard.press('Tab');await expect(program).toBeFocused();
    await page.keyboard.press('Tab');await expect(library).toBeFocused();
    await page.keyboard.press('Shift+Tab');await expect(program).toBeFocused();
    await page.keyboard.press('Enter');await expect(page).toHaveURL(/#program$/);
    await expect(program).toHaveAttribute('aria-current','page');
    await geometry();
    await page.goBack();await expect(library).toHaveAttribute('aria-current','page');
    await geometry();
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
