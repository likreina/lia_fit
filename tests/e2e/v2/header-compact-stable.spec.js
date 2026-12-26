import {test,expect} from '../fixtures.js';

// Шапка сжимается при прокрутке. Содержимое под ней должно сдвигаться ровно на прокрученное расстояние.
for(const route of ['progress','journal','food','muscles','body'])test(`Шапка сжимается без прыжка страницы: ${route}`,async({page,errors})=>{
  await page.addInitScript(()=>{localStorage.setItem('lia_disc','1');localStorage.setItem('lia_lang','ru');});
  await page.goto('/app/?demo#'+route);
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  const head=page.locator('#sectionHead');
  await expect(head).toBeVisible();
  const at=()=>page.evaluate(()=>{
    const view=document.querySelector('#appView'), inner=getComputedStyle(view).overflowY==='auto'&&view.scrollHeight>view.clientHeight+1;
    const scroller=inner?view:document.scrollingElement, band=[...document.querySelectorAll('#main > .band')].find(e=>e.checkVisibility()&&e.offsetHeight);
    return {y:scroller.scrollTop,top:band.getBoundingClientRect().top+scroller.scrollTop,height:scroller.scrollHeight};
  });
  const go=y=>page.evaluate(top=>{for(const e of [document.scrollingElement,document.querySelector('#appView')])e.scrollTo({top,behavior:'instant'});},y);
  await page.evaluate(()=>document.fonts.ready);
  // Страница дорисована и её есть куда прокручивать.
  await expect.poll(()=>page.evaluate(()=>[document.scrollingElement,document.querySelector('#appView')].some(e=>e.scrollHeight-e.clientHeight>300))).toBe(true);
  // На телефоне прокручивается только сама страница: под ней не должно быть второй, пустой прокрутки.
  if(page.viewportSize().width<600)expect(await page.evaluate(()=>document.scrollingElement.scrollHeight-innerHeight)).toBeLessThanOrEqual(1);
  const before=await at();
  await go(200);
  await expect(head).toHaveClass(/\bcompact\b/);
  const compact=await at();
  expect(compact.y).toBe(200);
  expect(Math.abs(compact.top-before.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(compact.height-before.height)).toBeLessThanOrEqual(1);
  await go(0);
  await expect(head).not.toHaveClass(/\bcompact\b/);
  expect(Math.abs((await at()).top-before.top)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('Заголовок «Гида» на компьютере на той же высоте, что и у остальных разделов',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{localStorage.setItem('lia_disc','1');localStorage.setItem('lia_lang','ru');});
  await page.goto('/app/?demo#journal');
  await expect(page.locator('#sectionTitle')).toBeVisible();
  const title=(await page.locator('#sectionTitle').boundingBox()).y;
  await page.goto('/app/?demo#guide');
  const guide=page.locator('#tab-guide :is(h1,[aria-level="1"])').first();
  await expect(guide).toBeVisible();
  expect(Math.abs((await guide.boundingBox()).y-title)).toBeLessThanOrEqual(2);
});
