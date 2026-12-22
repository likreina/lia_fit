import {test,expect} from '../fixtures.js';

const selected=['quads','hams','adductors','glutes','gmed','lats','midback','erectors'];
for(const [lang,theme,width] of [['ru','dark',320],['de','light',390]]){
  test(`UX19 many muscle filters leave the catalogue visible · ${width} ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:740});
    await page.addInitScript(([l,t])=>{
      localStorage.setItem('lia_lang',l);
      localStorage.setItem('lia_theme',t);
      localStorage.setItem('lia_disc','1');
    },[lang,theme]);
    await page.goto('/app/#library');
    await expect(page.locator('#splash')).toHaveCount(0);
    if(await page.locator('#libraryFilterToggle').isVisible())await page.locator('#libraryFilterToggle').click(); // на телефоне мышцы — внутри «Фильтры»
    const picker=page.locator('#lpick'), summary=picker.locator('summary');
    const start=await summary.boundingBox();
    if(!await picker.evaluate(n=>n.open)) await summary.press('Enter');
    for(const key of selected) await picker.locator(`button[data-lm="${key}"]`).press('Enter');
    await expect(picker.locator('[data-lm][aria-pressed=true]')).toHaveCount(selected.length);
    await summary.press('Enter');
    await expect(picker).not.toHaveAttribute('open','');
    const end=await summary.boundingBox();
    expect(start).not.toBeNull();expect(end).not.toBeNull();
    expect(end.height).toBeLessThanOrEqual(start.height+1);
    expect(await summary.evaluate(n=>n.scrollWidth-n.clientWidth)).toBe(0);
    await expect(picker.locator('#lpsum')).toContainText(String(selected.length));
    await expect(page.locator('#lcount')).not.toContainText(/Квадрицепс|Quadrizeps/i);
    await expect(page.locator('#llist [data-library-open]').first()).toBeVisible();
    await summary.press('Enter');
    await expect(picker.locator('[data-lm][aria-pressed=true]')).toHaveCount(selected.length);
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
