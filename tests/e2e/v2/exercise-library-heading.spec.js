import {test,expect,withToken} from '../fixtures.js';

for(const [width,height,lang,head,subsection] of [
  [320,568,'ru','Тренировки','Упражнения'], // по макетам на телефоне и планшете заголовок — раздел, подраздел выбран в переключателе
  [768,1024,'de','Trainings','Übungen'],
  [1280,800,'en','Exercises','Exercises'],
]){
  test(`UX19 one archive heading with named current subsection · ${width}`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await withToken(page);
    await page.addInitScript(l=>{
      localStorage.setItem('lia_lang',l);
      localStorage.setItem('t:lia_tok','qa-ux19-heading');
      localStorage.setItem('t:lia_onb','later');
    },lang);
    await page.goto('/app/#library');
    await expect(page.locator('#splash')).toBeHidden();
    await expect(page.locator('#onbv')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const h=page.locator('#sectionHead').getByRole('heading',{level:1,name:head,exact:true});
    const submenu=page.locator('#subw').getByRole('link',{name:subsection,exact:true});
    const notice=page.locator('#discb');
    await expect(h).toBeVisible();
    await expect(submenu).toHaveAttribute('aria-current','page');
    await expect(page.locator('#libraryMaster').getByRole('heading',{level:2})).toHaveCount(0);
    await expect(notice).toBeVisible();
    if(process.env.DOT_UX19_EVIDENCE)await page.screenshot({path:info.outputPath(`header-${width}-${lang}.png`)});
    const q=page.locator('#lq');
    await q.fill('мост');await q.press('ArrowDown');
    const opener=page.locator('#llist [data-library-open="Ягодичный мост"]');
    await expect(opener).toBeFocused();await opener.press('Enter');
    const card=page.locator('#tqv');
    await expect(card.locator('#tqvt')).toBeFocused();
    const inert=await notice.evaluate(el=>!!el.closest('[inert]'));
    expect(inert).toBe(width<1024);
    await page.keyboard.press('Escape');await expect(card).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(q).toHaveValue('мост');await expect(h).toBeVisible();
    await expect(notice).toBeVisible();expect(await notice.evaluate(el=>!!el.closest('[inert]'))).toBe(false);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}
