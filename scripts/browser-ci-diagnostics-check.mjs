// Test the exact inline workflow reporter against real Playwright JSON without a browser.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {load} from 'js-yaml';

const workflow = load(readFileSync(new URL('../.github/workflows/browsers.yml',import.meta.url),'utf8'));
const getStep = (job,id) => job.steps.find(step => step.id === id);
const getSummary = job => job.steps.find(step => step.name === 'Сводка результатов и файлов');
const e2e = workflow.jobs.e2e, visual = workflow.jobs.visual;
assert.equal(getSummary(e2e).run,getSummary(visual).run);
assert.equal(getSummary(visual).if,'always()');
assert.equal(workflow.permissions.contents,'read');
assert.equal(e2e.strategy.matrix.include.length,8);
// все профили перечислены и в основной матрице, части идут подряд от 1 и совпадают с --shard
assert.deepEqual(e2e.strategy.matrix.project,e2e.strategy.matrix.include.map(x=>x.project));
assert.deepEqual(e2e.strategy.matrix.shard,[1,2,3]);
assert.equal(getStep(e2e,'suite').env.PW_SHARD,'${{ matrix.shard }}/3');
assert.match(getStep(e2e,'suite').run,/playwright test --project="\$PW_PROJECT" --shard="\$PW_SHARD" --reporter=list,html,json/);
assert.match(getStep(visual,'suite').run,/--project=desktop --project=mobile --update-snapshots=none --reporter=list,html,json/);
assert.ok(getStep(visual,'baselines'));
assert.deepEqual(workflow.jobs['release-evidence'].needs,['prepare','e2e','visual']);
// Lock the lazy event selection and test the exact-case shell guards below.
const checkout = "${{ (github.event_name == 'pull_request' || (github.event_name == 'workflow_dispatch' && inputs.ref != '' && github.ref == 'refs/heads/dot/browser-ci-infrastructure' && github.event.repository.default_branch != 'dot/browser-ci-infrastructure')) && needs.prepare.outputs.sha || github.sha }}";
assert.equal(getStep(e2e,'checkout').with.ref, checkout);
assert.equal(getStep(visual,'checkout').with.ref, checkout);
for(const job of [e2e,visual]) {
  assert.equal(getStep(job,'checkout').with['persist-credentials'],false);
  assert.equal(job.env.EXPECTED_SHA,'${{ needs.prepare.outputs.sha }}');
}
const prepare=workflow.jobs.prepare;
const manual=prepare.steps.find(step=>step.name==='Изолировать ручной запуск чужой ревизии');
assert.equal(manual.if,"github.event_name == 'workflow_dispatch' && inputs.ref != ''");
const pr=prepare.steps.find(step=>step.name==='Проверить точное имя рабочей ветки');
assert.equal(pr.if,"github.event_name == 'pull_request'");
const guard=(step,env)=>spawnSync('bash',['-eu','-c',step.run],{env:{...process.env,...env}}).status;
const workflowBranch='refs/heads/dot/browser-ci-infrastructure';
assert.equal(guard(manual,{WORKFLOW_REF:workflowBranch,DEFAULT_BRANCH:'main'}),0);
for(const [WORKFLOW_REF,DEFAULT_BRANCH] of [['refs/heads/main','main'],
  [workflowBranch,'dot/browser-ci-infrastructure'],[workflowBranch,''],
  ['refs/heads/DOT/browser-ci-infrastructure','main']]) {
  assert.equal(guard(manual,{WORKFLOW_REF,DEFAULT_BRANCH}),1);
}
for(const [BASE_REF,HEAD_REF,APPROVED_HEADS,status] of [
  ['main','develop','',0],['main','Develop','',1],['main','qa/allowed','qa/allowed',1],
  ['develop','qa/allowed','qa/other,qa/allowed',0],['develop','QA/allowed','qa/allowed',1]]) {
  assert.equal(guard(pr,{BASE_REF,HEAD_REF,APPROVED_HEADS}),status);
}


const dir = mkdtempSync(join(tmpdir(),'strebivo-browser-diag-'));
try {
  symlinkSync(fileURLToPath(new URL('../node_modules',import.meta.url)),join(dir,'node_modules'),'dir');
  writeFileSync(join(dir,'package.json'),'{"type":"module"}');
  writeFileSync(join(dir,'playwright.config.js'),
    'export default {testDir:".", testMatch:"qa.spec.js",retries:1,workers:1};');
  writeFileSync(join(dir,'qa.spec.js'), `
    import {expect,test} from '@playwright/test';
    test('expected outcome', () => expect(1).toBe(1));
    test('unexpected outcome', () => expect(1).toBe(2));
    test('success on retry', ({}, info) => expect(info.retry).toBe(1));
    test.skip('intentionally skipped', () => {});
  `);
  const report = join(dir,'strebivo-browser-result.json');
  const completed = spawnSync(process.execPath,
    [join(dir,'node_modules/@playwright/test/cli.js'),'test','--reporter=list,html,json'],{
      cwd:dir,encoding:'utf8',env:{...process.env,PLAYWRIGHT_JSON_OUTPUT_FILE:report,PLAYWRIGHT_HTML_OPEN:'never'},
    });
  assert.equal(completed.status,1,completed.stderr);
  const summary = join(dir,'summary.md');
  const env = {...process.env,RUNNER_TEMP:dir,GITHUB_STEP_SUMMARY:summary,BROWSER_REPORT_PROFILE:'desktop',
    EXPECTED_SHA:'1'.repeat(40),CHECKOUT_PHASE:'success',WORKSPACE_PHASE:'success',NODE_PHASE:'success',
    RUNTIME_PHASE:'success',NPM_PHASE:'success',TEST_PHASE:'failure'};
  const publish = (job, overrides={}) => {
    writeFileSync(summary,'');
    const result = spawnSync('bash',['-eu','-c',getSummary(job).run],{cwd:dir,encoding:'utf8',env:{...env,...overrides}});
    assert.equal(result.status,0,result.stderr);
    return readFileSync(summary,'utf8');
  };
  const message = publish(e2e);
  assert.match(message,/desktop/);
  assert.ok(message.includes(env.EXPECTED_SHA));
  assert.match(message,/Итого: 4; ожидаемо: 1; сбой: 1; flaky: 1; пропущено: 1; повторов \(тестов\): 2/);
  assert.match(message,/\| `qa.spec.js` \| 1 \| 1 \|/);
  assert.match(message,/\| Playwright \| failure \|/);
  const visualMessage = publish(visual,{BROWSER_REPORT_PROFILE:'visual',EXTRA_PHASE:'success',
    BROWSER_EXTRA_STEP_NAME:'read-only snapshots'});
  assert.match(visualMessage,/\| read-only snapshots \| success \|/);
  writeFileSync(report,'not JSON');
  assert.match(publish(e2e),/отчёт неполный или недоступен/);
  rmSync(report);
  const noTests = publish(e2e,{NPM_PHASE:'failure',RUNTIME_PHASE:'skipped',TEST_PHASE:'skipped'});
  assert.match(noTests,/\| npm ci \| failure \|/);
  assert.match(noTests,/запуск тестов не подтверждён/);
  assert.doesNotMatch(noTests,/Итого: 0/);
  console.log('PASS: real Playwright report, hard/flaky/skipped counts with retries, both summary paths, missing/corrupt report, no checkout/baseline changes.');
} finally {
  rmSync(dir,{recursive:true,force:true});
}
