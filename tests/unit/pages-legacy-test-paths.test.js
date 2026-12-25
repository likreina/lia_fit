import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('GitHub Pages ships only STABLE; standalone TEST still uses its own workflow', t => {
  const root=mkdtempSync(join(tmpdir(),'strebivo-pages-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const out=join(root,'dist');
  execFileSync(process.execPath,['scripts/build.js'],{
    env:{...process.env,CHANNEL:'',SHARED_TEST_ORIGIN:'',UX_PREVIEW:'',OUT:out},
  });
  assert.ok(existsSync(join(out,'app','index.html')));
  assert.ok(existsSync(join(out,'version.json')));
  assert.ok(!existsSync(join(out,'test')));
  const missing=readFileSync(join(out,'404.html'),'utf8');
  assert.doesNotMatch(missing,/localStorage|indexedDB|caches\.|serviceWorker|location\.replace/);

  const deploy=readFileSync('.github/workflows/deploy.yml','utf8');
  assert.doesNotMatch(deploy,/test-redirect\.mjs|CHANNEL=test|vars\.TEST_URL/);
  const check=deploy.indexOf('[ -e dist/test ]');
  const artifact=deploy.indexOf('actions/upload-pages-artifact@');
  assert.ok(check>=0&&artifact>check,'reject the old directory before uploading Pages');
  const standalone=readFileSync('.github/workflows/deploy-test.yml','utf8');
  assert.match(standalone,/CHANNEL=test OUT=dist-test node scripts\/build\.js/);
  assert.match(standalone,/test\.strebivo\.com/);
  // develop проверяет Deploy TEST: стабильный выпуск и откат от него не зависят
  assert.doesNotMatch(deploy,/lane: develop|test_ref/);
  // без полной проверки публикуется только превью PR без метки test
  assert.match(standalone,/needs\.check\.result == 'skipped' && github\.event_name == 'pull_request' &&\s+!contains/);
});
