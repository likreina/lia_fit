import {test,expect} from './fixtures.js';

test('SEO-08: public language pages and the app load the bundled Latin and Cyrillic Inter',async({page,repo,errors})=>{
  repo.data.profile.onb='2026-12-10';
  const google=[],bundled=[];
  page.on('request',req=>{
    const u=new URL(req.url());
    if (['fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)) google.push(u.href);
    if (/\/assets\/fonts\/inter-.+\.woff2$/.test(u.pathname)) bundled.push(u);
  });
  for (const path of ['/','/en/','/de/','/app/','/test/app/']) {
    await page.goto(path);
    const count=await page.evaluate(async()=>{
      const latin=await document.fonts.load('400 18px Inter','Sport für alle');
      const cyr=await document.fonts.load('700 18px Inter','Прогресс');
      return [latin.filter(f=>f.status==='loaded').length,cyr.filter(f=>f.status==='loaded').length];
    });
    expect(count[0]).toBeGreaterThan(0);
    expect(count[1]).toBeGreaterThan(0);
  }
  expect(google).toEqual([]);
  expect(bundled.some(u=>u.pathname.includes('inter-cyrillic'))).toBe(true);
  expect(bundled.some(u=>u.pathname.includes('inter-latin'))).toBe(true);
  expect(bundled.every(u=>u.searchParams.has('v'))).toBe(true);
});

test.describe('versioned font offline',()=>{
  test.use({serviceWorkers:'allow'});
  // This fresh, unsigned context needs no diary API mock. Its network routing
  // interferes with offline service-worker navigation in Playwright Firefox.
  test('SEO-08: a fresh offline view still loads Inter from the service-worker cache',async({page,context,errors})=>{
    await page.goto('/app/#progress');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
    await context.setOffline(true);
    try {
      await page.reload();
      expect(await page.evaluate(()=>navigator.onLine)).toBe(false);
      const faces=await page.evaluate(async()=>{
        const local=await document.fonts.load('700 18px Inter','Тренировки');
        return local.filter(f=>f.status==='loaded').length;
      });
      expect(faces).toBeGreaterThan(0);
      expect(await page.evaluate(async()=> (await caches.keys()).some(k=>k.startsWith('lia-')))).toBe(true);
    } finally {await context.setOffline(false);}
  });
});
