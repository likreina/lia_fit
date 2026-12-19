import {test,expect} from '../fixtures.js';

for(const [lang,width,height] of [['ru',320,568],['de',390,844]]){
  test(`Progress exercise goal actions are distinct touch targets at ${width}px · ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height});
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/?demo#sports');
    await expect(page.locator('#splash')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const goals=page.locator('#overview-analytics .ovgoals .gll > li');
    await expect(goals.first()).toBeVisible();
    const targets=await goals.evaluateAll(rows=>rows.map(row=>{
      const outer=row.getBoundingClientRect();
      const buttons=[...row.querySelectorAll('.ga button')].map(b=>b.getBoundingClientRect());
      return buttons.length===2&&buttons.every(b=>b.width>=44&&b.height>=44&&b.left>=outer.left&&b.right<=outer.right)
        &&buttons[1].left-buttons[0].right>=8
        &&row.querySelector('.gt').scrollWidth<=row.querySelector('.gt').clientWidth+1;
    }));
    expect(targets.every(Boolean)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const edit=goals.first().locator('[data-ged]'),remove=goals.first().locator('[data-gdel]');
    await edit.focus();
    await page.keyboard.press('Tab');await expect(remove).toBeFocused();
    await page.keyboard.press('Shift+Tab');await expect(edit).toBeFocused();
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
