import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Новый браузерный контекст, loopback-origin и только выдуманные данные.
// Внешнее назначение подменяется ответом Playwright без сетевого перехода.
test('TEST перенаправляет без доступа к общим хранилищам и даёт ссылку без JavaScript',async({browser})=>{
  const dir=await mkdtemp(join(tmpdir(),'strebivo-redirect-'));
  const base='https://127.0.0.1';
  const legacy={
    '/lia_fit/test/':'index.html',
    '/lia_fit/test/app/':'app/index.html',
  };
  const server=createServer(async(req,res)=>{
    const file=legacy[req.url];
    if(!file&&req.url!=='/fixture/'){res.writeHead(404);res.end();return;}
    const html=file?await readFile(join(dir,file)).catch(()=>null):'<!doctype html><title>QA fixture</title>';
    if(html==null){res.writeHead(500);res.end();return;}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(html);
  });
  const context=await browser.newContext({serviceWorkers:'block'});
  const noJsContext=await browser.newContext({serviceWorkers:'block',javaScriptEnabled:false});
  try {
    execFileSync(process.execPath,['scripts/test-redirect.mjs',dir,base]);
    await new Promise((resolve,reject)=>{
      server.once('error',reject);
      server.listen(0,'127.0.0.1',resolve);
    });
    const origin='http://127.0.0.1:'+server.address().port;
    const blocked=[];
    for(const ctx of [context,noJsContext])await ctx.route('**/*',route=>{
      const target=new URL(route.request().url());
      if(target.origin===origin)return route.continue();
      if(target.origin===base)return route.fulfill({contentType:'text/html',body:'<title>QA destination</title>'});
      blocked.push(target.href);
      return route.abort();
    });
    const page=await context.newPage(), fallback=await noJsContext.newPage();
    const fixture={
      't:qa-cache':'synthetic-cache',
      't:qa-pending':'synthetic-pending',
      't:qa-preferences':'synthetic-preferences',
      'qa-other-profile':'synthetic-other',
    };
    const storage=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
    await context.addInitScript(paths=>{
      if(!paths.includes(location.pathname))return;
      const trap=api=>()=>{console.warn('QA redirect accessed '+api);throw new Error('Synthetic API denied')};
      for(const api of ['caches','localStorage','indexedDB','sessionStorage'])Object.defineProperty(window,api,{get:trap(api)});
      Object.defineProperty(navigator,'serviceWorker',{get:trap('serviceWorker')});
    },Object.keys(legacy));
    const calls=[],errors=[];
    page.on('console',msg=>{if(msg.text().startsWith('QA redirect accessed '))calls.push(msg.text());});
    page.on('pageerror',error=>errors.push(error.message));

    await page.goto(origin+'/fixture/');
    await page.evaluate(entries=>{for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v);},fixture);
    for(const [path,to] of [['/lia_fit/test/','/'],['/lia_fit/test/app/','/app/']]){
      await page.goto(origin+path);
      await expect(page).toHaveURL(base+to);
      await expect(page).toHaveTitle('QA destination');
      await page.goto(origin+'/fixture/');
      expect(await storage()).toEqual(fixture);

      await fallback.goto(origin+path);
      await expect(fallback).toHaveURL(origin+path);
      await expect(fallback.locator('meta[name=robots]')).toHaveAttribute('content','noindex');
      const link=fallback.getByRole('link');
      await expect(link).toHaveAttribute('href',base+to);
      await link.click();
      await expect(fallback).toHaveURL(base+to);
      await expect(fallback).toHaveTitle('QA destination');
    }
    expect(calls).toEqual([]);
    // TD-09: страница перенаправления не обращается к дневнику в GitHub
    expect(blocked.filter(u=>/lia_fit-data|api\.github\.com/.test(u))).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await Promise.all([context.close(),noJsContext.close()]);
    if(server.listening) await new Promise(resolve=>server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
});
