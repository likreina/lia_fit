import {test,expect,withToken} from '../fixtures.js';

for(const [width,height] of [[390,844],[1280,800]]){
  test(`Archive 04 · empty Journal offers direct actions at ${width}px`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    repo.data.workouts=[];
    repo.data.profile={sports:[{id:'strength'},{id:'run'}]};
    await withToken(page);
    await page.addInitScript(()=>{
      localStorage.setItem('lia_lang','ru');
      localStorage.setItem('lia_disc','1');
      localStorage.setItem('t:lia_disc','1');
    });
    await page.goto('/app/#journal');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const card=page.locator('#wk .journal-empty'),start=card.getByRole('button',{name:'Начать тренировку',exact:true});
    await expect(card.getByRole('heading')).toHaveText('Тренировок пока нет');
    await expect(card.locator('.primary')).toHaveCount(1);
    await expect(start).toBeInViewport();
    await expect(page.locator('.journalToolbar #jsp')).toBeHidden();
    await expect(page.locator('.journalToolbar .jfilt')).toBeHidden();
    await expect(page.locator('#journalView [data-journal-view=calendar]')).toBeVisible();
    const buttons=await card.getByRole('button').all();
    for(const button of buttons){
      const dimensions=await button.boundingBox();
      expect(dimensions.height).toBeGreaterThanOrEqual(44);
      expect(dimensions.x).toBeGreaterThanOrEqual(0);
      expect(dimensions.x+dimensions.width).toBeLessThanOrEqual(width);
    }
    if(process.env.DOT_ARCHIVE_VISUAL_EVIDENCE) await page.screenshot({path:info.outputPath(`archive04-empty-${width}.png`),scale:'css'});
    await card.getByRole('button',{name:'Загрузить из файла или текста'}).click();
    await expect(page.locator('#djv')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#djv')).toBeHidden();
    await expect(card.getByRole('button',{name:'Загрузить из файла или текста'})).toBeFocused();
    await card.getByRole('button',{name:'Записать прошлую тренировку'}).click();
    await expect(page.locator('#spkv')).toBeVisible();
    await page.keyboard.press('Escape');
    await start.click();
    await expect(page.locator('#spkv')).toBeVisible();
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
