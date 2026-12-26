import {test,expect} from './fixtures.js';

const pages=[
  ['ru','/','Дневник тренировок, питания и прогресса — STREBIVO','Веди дневник тренировок, отслеживай рабочие веса, рекорды и нагрузку на мышцы. Записывай питание и замеры тела. На телефоне и компьютере.','Дневник тренировок и питания с планом и прогрессом','og.jpg'],
  ['en','/en/','Workout Log, Nutrition & Progress Tracker — STREBIVO','Log your workouts, track weights, personal records and muscle load. Monitor nutrition and body measurements in your browser, on any device.','Workout and nutrition log with your plan and progress','og.en.jpg'],
  ['de','/de/','Trainingstagebuch für Training und Ernährung – STREBIVO','Dokumentiere dein Training, Gewichte und Bestleistungen. Behalte Muskelbelastung, Ernährung und Körpermaße im Blick – direkt im Browser.','Trainings- und Ernährungstagebuch mit Plan und Fortschritt','og.de.jpg'],
];
test('SEO-05: approved metadata and locale-specific previews are served without JavaScript',async ({browser,baseURL})=>{
  const ctx=await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const p=await ctx.newPage();
    for (const [lang,path,title,desc,h1,image] of pages) {
      await p.goto(path);
      await expect(p).toHaveTitle(title);
      await expect(p.locator('html')).toHaveAttribute('lang',lang);
      await expect(p.locator('h1')).toHaveText(h1);
      await expect(p.locator('meta[name=description]')).toHaveAttribute('content',desc);
      await expect(p.locator('meta[property="og:title"]')).toHaveAttribute('content',title);
      await expect(p.locator('meta[property="og:description"]')).toHaveAttribute('content',desc);
      await expect(p.locator('meta[property="og:image"]')).toHaveAttribute('content',new RegExp('/assets/img/'+image.replaceAll('.','\\.')+'$'));
      await expect(p.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content',h1);
      expect((await p.request.get('/assets/img/'+image)).headers()['content-type']).toMatch(/image\/jpeg|application\/octet-stream/);
      await p.goto('/assets/img/'+image);
      await expect(p.locator('img')).toHaveCount(1);
      expect(await p.locator('img').evaluate(el=>[el.naturalWidth,el.naturalHeight])).toEqual([1200,630]);
    }
  } finally {await ctx.close();}
});
