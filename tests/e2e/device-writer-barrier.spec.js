import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
import {swSource} from '../../scripts/sw.mjs';

const build='0123456789';
const profile='p-fixture';
const operation='00000000-0000-0000-0000-000000000001';
const js=new Set(['device-writer-barrier.js','device-census.js','device-erase-pause.js']);
const root=new URL('../../assets/js/',import.meta.url);
let server,origin;
test.beforeAll(async()=>{
  server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://fixture').pathname;
    const file=path.split('/').at(-1);
    res.setHeader('Cache-Control','no-store');
    if(path==='/shell/sw.js'){
      res.setHeader('Content-Type','application/javascript');
      res.end(swSource(build,[]));return;
    }
    if(path.startsWith('/shell/assets/')&&js.has(file)){
      res.setHeader('Content-Type','application/javascript');
      res.end(await readFile(new URL(file,root)));return;
    }
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><meta charset="utf-8"><title>Writer-fence fixture</title>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  origin='http://127.0.0.1:'+server.address().port;
});
test.afterAll(async()=>{if(server)await new Promise(resolve=>server.close(resolve));});

test('live worker rejects uncontrolled legacy windows, then fences cooperative startup across a durable pause',async({browser})=>{
  const ctx=await browser.newContext({serviceWorkers:'allow'});
  try{
    const page=await ctx.newPage(),legacy=await ctx.newPage();
    await legacy.goto(origin+'/outside/');
    await page.goto(origin+'/shell/app/');
    const supported=await page.evaluate(()=>!!navigator.locks&&!!navigator.serviceWorker);
    test.skip(!supported,'Browser has no writer lock or service worker; erase is unavailable');
    await page.evaluate(async()=>{
      await navigator.serviceWorker.register('../sw.js',{scope:'../'});
      await navigator.serviceWorker.ready;
    });
    await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
    expect(await legacy.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(false);
    const make=async(p,buildId=build,compatible=true,idle=true)=>p.evaluate(async({buildId,compatible,idle})=>{
      const {createDeviceWriterBarrier}=await import('../assets/device-writer-barrier.js');
      window.fixtureBarrier=createDeviceWriterBarrier({scope:new URL('../',location.href).href,
        build:buildId,compatibleOrigin:()=>compatible,runtimeIdle:()=>idle});
    },{buildId,compatible,idle});
    await make(page);
    const probe=()=>page.evaluate(()=>window.fixtureBarrier.withExclusive(async()=>true));
    expect(await probe()).toEqual({state:'blocked'});
    await legacy.close();
    await expect.poll(probe).toEqual({state:'returned',value:true});
    await make(page,'1111111111');
    expect(await probe()).toEqual({state:'blocked'});
    await make(page,build,false);
    expect(await probe()).toEqual({state:'blocked'});
    await make(page,build,true,false);
    expect(await probe()).toEqual({state:'blocked'});
    await make(page);
    await page.evaluate(async()=>{
      const started=new Promise(resolve=>{
        window.fixtureWriter=window.fixtureBarrier.startup('main',()=>new Promise(release=>{
          window.fixtureReleaseWriter=release;
          resolve();
        }));
      });
      await started;
    });
    expect(await probe()).toEqual({state:'blocked'});
    expect(await page.evaluate(()=>{
      window.fixtureReleaseWriter();
      return window.fixtureWriter;
    })).toEqual({state:'returned'});
    const result=await page.evaluate(async({profile,operation})=>{
      const {writeDevicePause}=await import('../assets/device-erase-pause.js');
      let started=false,pending;
      const leaseResult=await window.fixtureBarrier.withExclusive(async lease=>{
        pending=window.fixtureBarrier.startup(profile,()=>{started=true;});
        if(started||!await lease.verify())return false;
        return writeDevicePause(localStorage,profile,operation);
      });
      return [leaseResult,await pending,started];
    },{profile,operation});
    expect(result).toEqual([{state:'returned',value:true},{state:'paused'},false]);
    await page.reload();
    await make(page);
    expect(await page.evaluate(async profile=>{
      let started=false,other=false;
      const pause=await window.fixtureBarrier.startup(profile,()=>{started=true;});
      const open=await window.fixtureBarrier.startup('p-other',()=>{other=true;});
      return [pause,started,open,other];
    },profile)).toEqual([{state:'paused'},false,{state:'returned'},true]);
  }finally{await ctx.close();}
});
