import {test, expect} from '../fixtures.js';

for(const [lang, label, search] of [['ru','Фильтры','Найти упражнение'],['en','Filters','Find an exercise'],['de','Filter','Übung suchen']]){
  test(`UX19 · доступные компактные фильтры (${lang})`, async ({page})=>{
    await page.addInitScript(language=>{
      localStorage.setItem('lia_lang',language);
      localStorage.setItem('lia_disc','1');
      localStorage.setItem('lia_onb','later');
    },lang);
    await page.setViewportSize({width:320,height:700});
    await page.goto('/app/#library');
    const toggle=page.locator('#libraryFilterToggle'), panel=page.locator('#libraryRefinements');
    const eq=page.locator('#leq'), list=page.locator('#llist');
    await expect(toggle).toHaveText(label);
    const searchbox=page.locator('#lq');
    await expect(searchbox).toHaveAttribute('placeholder',search);
    await expect(searchbox).toHaveAccessibleName(/\S+/);
    expect(await searchbox.evaluate(el=>{
      const s=getComputedStyle(el), cx=document.createElement('canvas').getContext('2d');
      cx.font=s.font;
      return cx.measureText(el.placeholder).width+parseFloat(s.paddingLeft)+parseFloat(s.paddingRight)<=el.clientWidth;
    })).toBe(true);
    await expect(toggle).toHaveAttribute('aria-expanded','false');
    await expect(panel).toBeHidden();
    await expect(list.locator('[data-library-open]').first()).toBeVisible();
    expect(await toggle.evaluate(b=>b.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    // оборудование стоит рядом с «Фильтры», в самих фильтрах — сложность, выбор списка и сброс
    await eq.selectOption('db');
    await toggle.click();
    await expect(panel).toBeVisible();
    const level=page.locator('#llv');
    await level.selectOption('beg');
    await level.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveText(`${label} · 1`);
    await page.setViewportSize({width:390,height:844});
    await expect(panel).toBeHidden();
    await toggle.click();
    await expect(eq).toHaveValue('db');
    await expect(level).toHaveValue('beg');
    await expect(panel.locator('select:visible,button')).toHaveCount(2);
    await expect(page.locator('#ldchips button')).toHaveCount(5);
    expect(await panel.evaluate(p=>[...p.children].filter(x=>x.getClientRects().length).every(x=>x.getBoundingClientRect().right<=innerWidth&&x.getBoundingClientRect().left>=0))).toBe(true);
    await page.setViewportSize({width:1280,height:800});
    await expect(toggle).toBeHidden();
    await expect(page.locator('#leqchips [data-v=db]')).toHaveAttribute('aria-pressed','true');
    await expect(level).toBeVisible();
    await expect(page.locator('#lq')).toBeFocused();
  });
}
