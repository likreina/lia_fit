import {test,expect} from '../fixtures.js';
for(const width of [390,1680]){
  test(`Profile uses one column with spaced tools and no build information at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/app/?demo#profile');
    const root=page.locator('#tab-profile');
    await expect(root.locator('#pf_h')).toBeVisible();
    await expect(root.locator('#pf_sh')).toBeVisible();
    await expect(root.locator('#pf_th')).toBeVisible();
    await expect(root).not.toContainText(/Версия .*сборка/);
    const title=page.locator('#sectionTitle');
    await title.focus();
    await expect(title).toHaveCSS('outline-style','none');
    await page.keyboard.press('Tab');
    expect(await page.locator(':focus-visible').evaluate(el=>getComputedStyle(el).outlineStyle)).not.toBe('none');
    const mx=await root.evaluate(el=>{
      const box=s=>el.querySelector(s).getBoundingClientRect();
      const tools=box('#profileTools'),card=box('#pf_body .pfcard'),settings=box('.pfset'),stats=box('.pfstat');
      const footer=document.querySelector('.appfoot').getBoundingClientRect();
      return {toolGap:card.top-tools.bottom,x:Math.abs(card.x-settings.x),width:Math.abs(card.width-stats.width),
        statsGap:stats.top-settings.bottom,footerGap:footer.top-stats.bottom,viewport:document.documentElement.scrollWidth};
    });
    expect(mx.toolGap).toBeGreaterThanOrEqual(12);
    expect(mx.x).toBeLessThanOrEqual(1);
    expect(mx.width).toBeLessThanOrEqual(1);
    expect(mx.statsGap).toBeGreaterThanOrEqual(12);
    expect(mx.footerGap).toBeLessThanOrEqual(40);
    expect(mx.viewport).toBeLessThanOrEqual(width);
  });
}
