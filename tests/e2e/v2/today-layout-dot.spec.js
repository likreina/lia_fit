import {test,expect,withToken} from '../fixtures.js';

test('UX-03: пустой профиль — главный блок и компактный ряд быстрых действий',async({page,repo},info)=>{
  test.skip(info.project.name!=='desktop','Размеры меняются внутри одной сессии Chromium');
  repo.data={v:2,workouts:[],body:[],muscles:{},machines:{},profile:{},food:[],water:{}};
  await withToken(page);
  await page.addInitScript(()=>localStorage.setItem('lia_lang','ru'));
  await page.goto('/app/#progress');
  const hero=page.locator('#ovtoday'), quick=page.locator('.today-quick');
  // На первом запуске справа показывать нечего. По макету «Первый запуск» выбор идёт на всю ширину, а карточки под ним стоят парой.
  const mood=page.locator('#bento .wmood');
  await expect(hero).toHaveAttribute('data-today-state','new');
  await expect(quick.locator('a')).toHaveCount(4);
  await expect(hero.locator('.today-first-intro')).toContainText('Выбери, с чего начать');
  await expect(hero.locator('[data-qa=w]')).toHaveCount(1);
  const geometry=async(width)=>{
    await page.setViewportSize({width,height:width>=1280?1092:844});
    const m=await mood.boundingBox(), q=await page.locator('.today-quickbox').boundingBox(), h=await hero.boundingBox();
    const cta=await hero.locator('.primary').boundingBox();
    const bento=await page.locator('#bento').boundingBox();
    expect(cta.height).toBeGreaterThanOrEqual(52);
    expect(Math.abs(q.x-h.x)).toBeLessThan(1);
    if(width>=1024) {
      expect(Math.abs(h.width-bento.width)).toBeLessThan(1);
      expect(Math.abs(m.y-q.y)).toBeLessThan(1);
      expect(Math.abs(m.height-q.height)).toBeLessThan(1);
      expect(m.x-q.x-q.width).toBeGreaterThanOrEqual(8);
      expect(Math.abs(m.x+m.width-h.x-h.width)).toBeLessThan(1);
    } else {
      expect(m.y-q.y-q.height).toBeGreaterThanOrEqual(8);
      expect(Math.abs(m.x-h.x)).toBeLessThan(1);
      expect(Math.abs(q.width-h.width)).toBeLessThan(1);
    }
    for(const item of await quick.locator('a').all()){
      const action=await item.boundingBox();
      expect(action.height).toBeGreaterThanOrEqual(44);
      expect(action.height).toBeLessThanOrEqual(100);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  };
  for(const theme of ['light','dark']){
    await page.evaluate(t=>localStorage.setItem('lia_theme',t),theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    for(const width of [320,390,768,1280,1585,1920])await geometry(width);
  }
  await geometry(1585);
  if(process.env.DOT_UX03_EVIDENCE) await page.screenshot({path:info.outputPath('today-empty-after.png'),fullPage:true});
  expect(repo.puts).toHaveLength(0);
});

test('UX-03: карточки сводки сохраняют две колонки на компьютере',async({page},info)=>{
  test.skip(info.project.name!=='desktop','Десктопная композиция 8/4');
  await page.setViewportSize({width:1280,height:800});
  await page.goto('/app/?demo#progress');
  const a=page.locator('.today-main'), b=page.locator('.today-aside');
  await expect(b.locator('section').first()).toBeVisible();
  const main=await a.boundingBox(), aside=await b.boundingBox();
  expect(aside.x).toBeGreaterThanOrEqual(main.x+main.width+8);
  expect(main.width/aside.width).toBeCloseTo(2,1);
});
