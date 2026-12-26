// Build the three localized share images from the static landing and its demo screenshots.
// Run after scripts/prerender.cjs; no production diary or third-party requests are needed.
const {chromium}=require('@playwright/test');
const {spawn}=require('node:child_process');
const port=Number(process.env.OG_PORT)||4207;
const origin=`http://localhost:${port}`;
const escape=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

(async()=>{
  const srv=spawn(process.execPath,['scripts/serve.js'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
  let browser;
  try {
    for (let i=0;i<20;i++) {
      try {if ((await fetch(origin)).ok) break;} catch { /* Wait for start. */ }
      if(i===19)throw new Error('Local asset server did not start');
      await new Promise(r=>setTimeout(r,100));
    }
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM_EXECUTABLE||undefined});
    const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1,colorScheme:'light'});
    for (const lang of ['ru','en','de']) {
      const sub=lang==='ru'?'':'.'+lang;
      await page.goto(origin+'/'+(lang==='ru'?'':lang+'/')+'?home');
      const heading=escape(await page.locator('h1').textContent()),lead=escape(await page.locator('.hero-copy .lead').textContent());
      await page.setContent(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
        <link rel="stylesheet" href="${origin}/assets/css/inter.css">
        <style>
        *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#f7f7f7;color:#161616;font-family:Inter,sans-serif}
        .text{position:absolute;inset:82px auto 56px 62px;width:590px}.brand{display:flex;gap:14px;align-items:center;font-size:24px;font-weight:700}
        h1{font-size:55px;letter-spacing:-.04em;line-height:1.05;margin:42px 0 22px}
        p{font-size:23px;color:#505050;line-height:1.35;margin:0;max-width:480px}
        .shot{position:absolute;left:675px;top:128px;width:645px;border:1px solid #cecece;border-radius:14px;box-shadow:0 12px 48px #0002}
        </style></head><body><div class="text"><div class="brand"><img width="48" height="48" alt="" src="${origin}/assets/icons/icon.svg">STREBIVO</div>
        <h1>${heading}</h1><p>${lead}</p></div><img class="shot" alt="" src="${origin}/assets/img/app-desktop-light${sub}.webp"></body></html>`);
      await page.evaluate(()=>document.fonts.ready);
      const usable=await page.locator('.shot').evaluate(img=>img.complete&&img.naturalWidth>0);
      if(!usable)throw new Error('Missing demo screenshot '+lang);
      await page.screenshot({path:`assets/img/og${sub}.jpg`,type:'jpeg',quality:84});
      // Карточка калькулятора: пример расчёта берём с самой страницы.
      await page.goto(origin+'/'+(lang==='ru'?'':lang+'/')+'1rm/');
      const title=escape(await page.locator('h1').textContent());
      const [w,r]=await Promise.all([page.locator('#w').inputValue(),page.locator('#r').inputValue()]);
      const max=escape(await page.locator('#orm').textContent());
      const [wl,rl]=(await page.locator('#calc label').allTextContents()).map(x=>escape(x.trim()));
      const out=escape(await page.locator('.calc-out p').first().textContent());
      await page.setContent(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
        <link rel="stylesheet" href="${origin}/assets/css/inter.css">
        <style>
        *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f7f7f7;color:#161616;font-family:Inter,sans-serif;padding:62px;display:flex;flex-direction:column;justify-content:center}
        .brand{display:flex;gap:14px;align-items:center;font-size:24px;font-weight:700}
        h1{font-size:50px;letter-spacing:-.03em;line-height:1.08;margin:36px 0 40px;max-width:1000px}
        .row{display:flex;gap:20px}.box{background:#fff;border-radius:16px;padding:24px 30px;min-width:220px}
        .box span{display:block;font-size:22px;color:#505050}.box b{display:block;font-size:76px;line-height:1.15}
        .res{background:#161616;color:#fff;min-width:420px}.res span{color:#cfcfcf}
        </style></head><body><div class="brand"><img width="48" height="48" alt="" src="${origin}/assets/icons/icon.svg">STREBIVO</div>
        <h1>${title}</h1><div class="row"><div class="box"><span>${wl}</span><b>${escape(w)}</b></div><div class="box"><span>${rl}</span><b>${escape(r)}</b></div>
        <div class="box res"><span>${out}</span><b>${max}</b></div></div></body></html>`);
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:`assets/img/og-1rm${sub}.jpg`,type:'jpeg',quality:84});
    }
  } finally {
    await browser?.close();
    srv.kill();
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
