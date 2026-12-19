import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

test('Переезд TEST не читает и не изменяет общие хранилища', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'strebivo-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const base = 'https://127.0.0.1';
  execFileSync(process.execPath, ['scripts/test-redirect.mjs', dir, base]);
  for(const [file,path] of [['index.html','/'],['app/index.html','/app/']]) {
    const to = base + path;
    const html = readFileSync(join(dir,file), 'utf8');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
    assert.equal(scripts.length,1);
    assert.ok(html.includes('<a href="'+to+'">'));
    assert.ok(html.includes('name="robots" content="noindex"'));

    for(const api of ['available','unavailable','denied','rejected','pending']) {
      await t.test(file+' / '+api, () => {
        const access=[], urls=[];
        const never=new Promise(()=>{});
        const operation=(name, result)=>()=>{
          access.push(name);
          if(api==='rejected') {
            const error=Promise.reject(new Error('QA operation rejected'));
            // Keep unexpected calls observable without causing an unhandled rejection.
            error.catch(()=>{});
            return error;
          }
          return api==='pending'?never:Promise.resolve(result);
        };
        const registration=path=>({scope:new URL(path,'http://127.0.0.1').href,
          unregister:operation('unregister '+path,true)});
        const environment={URL,location:{replace:url=>urls.push(url)}};
        const fixture={
          navigator:{serviceWorker:{getRegistrations:operation('getRegistrations',[
            registration('/lia_fit/test/'),registration('/unrelated/test/'),
          ])}},
          caches:{
            keys:operation('caches.keys',['liat-0123456789','liat-ffffffff00','lia-0123456789']),
            delete:operation('caches.delete',true),
          },
          localStorage:Object.freeze({'t:lia_pend':'stable-test-synthetic-queue','tb:lia_pend':'test-build-synthetic-queue',
            'lia_pend':'stable-synthetic-queue','p-sample:lia_pend':'custom-synthetic-queue'}),
          sessionStorage:{'qa-tab':'qa-tab'},
          indexedDB:{open:operation('indexedDB.open',undefined)},
        };
        for(const [property,value] of Object.entries(fixture))Object.defineProperty(environment,property,{
          get(){
            access.push(property);
            if(api==='denied')throw new Error('QA storage denied');
            return api==='unavailable'?undefined:value;
          },
        });
        runInNewContext(scripts[0][1],environment);
        assert.deepEqual(access,[]);
        assert.deepEqual(urls,[to]);
      });
    }
  }
});
