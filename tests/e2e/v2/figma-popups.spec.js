import {test,expect} from '../fixtures.js';

// Окна по макетам Figma: затемнение позади, окно целиком на экране, крестик и Escape закрывают, фокус возвращается.
const open=async(page,tab)=>{
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/?demo#'+tab);
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
};
const inside=async(page,box)=>{
  const b=await box.boundingBox(), v=page.viewportSize();
  expect(b.x).toBeGreaterThanOrEqual(0);expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.x+b.width).toBeLessThanOrEqual(v.width+1);expect(b.y+b.height).toBeLessThanOrEqual(v.height+1);
  return {b,v};
};

test('«План и факт» программы по умолчанию свёрнут и помнит, что его открыли',async({page})=>{
  await page.addInitScript(()=>{if(!sessionStorage.getItem('once')){sessionStorage.setItem('once','1');localStorage.removeItem('lia_pgmore');}});
  await open(page,'program');
  const more=page.locator('#pgmore');
  await expect(more).toBeVisible();
  expect(await more.evaluate(e=>e.open)).toBe(false);
  await more.locator('summary').first().click();
  expect(await more.evaluate(e=>e.open)).toBe(true);
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('lia_pgmore'))).toBe('1');
});

test('Тренировка: «Добавить упражнение» открывается окном и добавляет упражнение',async({page})=>{
  const wide=page.viewportSize().width>=600;
  await open(page,'progress');
  await page.locator('#ovtoday .ovpgo').click();
  const reveal=async()=>{
    // На узком экране и планшете кнопка лежит в списке упражнений, который открывает «Упражнение 1 из 4».
    const search=page.locator('#lv [data-live-search]:visible'), list=page.locator('#lv_list .lvx:not([hidden]) [data-live-list]:visible');
    await expect(search.or(list).first()).toBeVisible();
    if(!await search.count())await list.click();
    await search.click();
  };
  await reveal();
  const entry=page.locator('#lv_entry'), card=entry.locator('.lv-entry-card');
  await expect(card).toBeVisible();
  await expect(card.locator('h2')).toHaveText('Добавить упражнение');
  const {b,v}=await inside(page,card);
  if(wide)expect(Math.abs(b.x+b.width/2-v.width/2)).toBeLessThan(12);
  else expect(Math.abs(b.y+b.height-v.height)).toBeLessThan(2);
  await card.locator('[data-entry-close]').click();
  await expect(entry).toBeHidden();
  await expect(page.locator('#lv')).toBeVisible();
  const count=await page.locator('#lv_list .lvx').count();
  await reveal();
  await card.locator('[data-pick]').first().click();
  await expect(page.locator('#lv_list .lvx')).toHaveCount(count+1);
  await expect(entry).toBeHidden();
});

test('Тренировка: «Настройки тренировки» — окно целиком на экране',async({page})=>{
  await open(page,'progress');
  await page.locator('#ovtoday .ovpgo').click();
  await page.locator('#lv_title').click();
  await inside(page,page.locator('#lv_details .lvset'));
  await page.keyboard.press('Escape');
  await expect(page.locator('#lv_details')).toBeHidden();
  await expect(page.locator('#lv_title')).toBeFocused();
});

test('Замер: окно поверх затемнённой страницы',async({page})=>{
  await open(page,'body');
  await page.locator('button:has-text("Записать замер"):visible').first().click();
  const form=page.locator('#bform');
  await expect(form).toBeVisible();
  await inside(page,form);
  expect(await page.evaluate(()=>getComputedStyle(document.querySelector('#bv')).backgroundColor)).toMatch(/rgba|\/ 0?\.\d/);
  const save=await form.locator('[type=submit]').boundingBox(), box=await form.boundingBox();
  if(page.viewportSize().width>=600)expect(box.x+box.width-save.x-save.width).toBeLessThan(40);
});

test('Шаги: кнопки цели дня читаются целиком на узких телефонах',async({page})=>{
  for(const width of [320,393,428]){
    await page.setViewportSize({width,height:844});
    await page.goto('/app/?demo#steps');
    const goals=page.locator('#s_goal button');
    await expect(goals).toHaveCount(5);
    for(const box of await goals.evaluateAll(list=>list.map(b=>({w:b.offsetWidth,h:b.offsetHeight,over:b.scrollWidth-b.clientWidth,right:b.getBoundingClientRect().right})))){
      expect(box.w).toBeGreaterThanOrEqual(44);
      expect(box.h).toBeGreaterThanOrEqual(44);
      expect(box.over).toBeLessThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
    }
  }
});
