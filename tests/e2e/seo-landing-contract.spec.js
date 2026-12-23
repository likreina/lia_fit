import {test, expect} from './fixtures.js';
import {SEO} from '../../scripts/seo.mjs';

const pages=[
  {lang:'ru', path:'', h1:'Дневник тренировок и питания',title:'Дневник тренировок, питания и прогресса — STREBIVO',desc:'Веди дневник тренировок, отслеживай рабочие веса, рекорды и нагрузку на мышцы. Записывай питание и замеры тела. На телефоне и компьютере.',caption:'На снимках — примеры записей.',image:'og.jpg'},
  {lang:'en', path:'en/', h1:'Workouts, nutrition and recovery — in one log',title:'Workout Log, Nutrition & Progress Tracker — STREBIVO',desc:'Log your workouts, track weights, personal records and muscle load. Monitor nutrition and body measurements in your browser, on any device.',caption:'The screenshots show fictional data.',image:'og.en.jpg'},
  {lang:'de', path:'de/', h1:'Training, Ernährung und Regeneration – in einem Tagebuch',title:'Trainingstagebuch für Training und Ernährung – STREBIVO',desc:'Dokumentiere dein Training, Gewichte und Bestleistungen. Behalte Muskelbelastung, Ernährung und Körpermaße im Blick – direkt im Browser.',caption:'Die Screenshots zeigen fiktive Daten.',image:'og.de.jpg'}
];

test.use({javaScriptEnabled:false});
for(const copy of pages) test(`SEO-05 · статический лендинг ${copy.lang}`,async({page,request})=>{
  await page.goto('/'+copy.path);
  const canonical=new URL(copy.path,SEO.site).href;
  await expect(page.locator('html')).toHaveAttribute('lang',copy.lang);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText(copy.h1);
  await expect(page).toHaveTitle(copy.title);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',canonical);
  await expect(page.locator('link[rel=alternate][hreflang]')).toHaveCount(4);
  for(const [lang,path] of [...pages.map(item=>[item.lang,item.path]),['x-default','']]){
    await expect(page.locator(`link[rel=alternate][hreflang="${lang}"]`)).toHaveAttribute('href',new URL(path,SEO.site).href);
  }
  for(const key of ['name=description','property="og:description"','name="twitter:description"']){
    await expect(page.locator(`meta[${key}]`)).toHaveAttribute('content',copy.desc);
  }
  for(const key of ['property="og:title"','name="twitter:title"']){
    await expect(page.locator(`meta[${key}]`)).toHaveAttribute('content',copy.title);
  }
  const asset='assets/img/'+copy.image;
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content',new URL(asset,SEO.site).href);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content',new URL(asset,SEO.site).href);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content',copy.h1);
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content','1200');
  await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content','630');
  expect((await request.get('/'+asset)).headers()['content-type']).toContain('image/jpeg');
  const preview=page.locator('.hero-preview');
  await expect(preview.locator('img')).toHaveCount(1); // по макету на первом экране только телефон
  const caption=preview.locator('figcaption');
  await expect(caption).toBeVisible();
  await expect(caption).toHaveText(copy.caption);
  const bounds=await caption.evaluate(el=>{
    const view=el.getBoundingClientRect();
    return {captionTop:view.top,maxImageBottom:Math.max(...[...el.parentElement.querySelectorAll('img')].map(img=>img.getBoundingClientRect().bottom))};
  });
  expect(bounds.captionTop).toBeGreaterThanOrEqual(bounds.maxImageBottom);
});
