import {test,expect,withToken} from '../fixtures.js';
for(const width of [390,1680]){
  test(`Profile follows the mock columns with spaced tools and no build information at ${width}px`,async({page})=>{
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
      const bottom=Math.max(...[...el.querySelectorAll('.profile-layout .panel')].map(p=>p.getBoundingClientRect().bottom));
      return {toolGap:card.top-tools.bottom,x:settings.x-card.x,right:settings.left-card.right,width:Math.abs(card.width-stats.width),
        footerGap:footer.top-bottom,viewport:document.documentElement.scrollWidth};
    });
    expect(mx.toolGap).toBeGreaterThanOrEqual(12);
    // По макету на компьютере две колонки: анкета слева, настройки и «В дневнике» справа.
    if(width>=1024)expect(mx.right).toBeGreaterThanOrEqual(12);
    else{expect(Math.abs(mx.x)).toBeLessThanOrEqual(1);expect(mx.width).toBeLessThanOrEqual(1);}
    expect(mx.footerGap).toBeLessThanOrEqual(48); // нижнее поле страницы одинаково на всех вкладках
    expect(mx.viewport).toBeLessThanOrEqual(width);
  });
}

test('profile describes archived measurements and remembers the target mode on this device',async({page,repo})=>{
  await withToken(page);
  await page.addInitScript(()=>{
    localStorage.setItem('lia_lang','ru');
    localStorage.setItem('lia_onb','later');
    localStorage.setItem('lia_disc','1');
  });
  await page.goto('/app/#profile');
  const profile=page.locator('#tab-profile');
  await expect(profile.getByText('Первый замер в дневнике',{exact:true})).toBeVisible();
  await expect(profile.getByText('Последний замер веса',{exact:true})).toBeVisible();
  await expect(profile.getByText('Вес на старте',{exact:true})).toHaveCount(0);
  const mode=profile.getByRole('radiogroup',{name:'Совет по весу'});
  await expect(mode.locator('[value=realistic]')).toBeChecked();
  await mode.locator('[value=progress]').check();
  await page.reload();
  await expect(mode.locator('[value=progress]')).toBeChecked();
});
