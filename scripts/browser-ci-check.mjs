// Offline regression for historical checkout compatibility. No Actions or browsers.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {load} from 'js-yaml'; // Already pinned transitively in package-lock.json.

const [target = 'HEAD^', repo = '.'] = process.argv.slice(2);
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], {encoding:'utf8'}).trim();
const sha = git(repo, 'rev-parse', '--verify', target + '^{commit}');
assert.equal(git(repo, 'ls-tree', sha, '--', 'scripts/browser-ci.mjs'), '',
  'Choose a historical test target that lacks the verifier script');
const lock = git(repo, 'show', sha + ':package-lock.json');
const workflow = load(readFileSync(new URL('../.github/workflows/browsers.yml', import.meta.url), 'utf8'));
const findStep = (job, name) => job.steps.find(step => step.name === name);
const findVerifier = job => findStep(job, 'Явный checkout и версии браузера');
const run = findVerifier(workflow.jobs.e2e).run;
assert.equal(run, findVerifier(workflow.jobs.visual).run, 'functional and visual jobs must share the verifier');
assert.match(run, /^node --input-type=module <<'VERIFY_BROWSER'\n/);
const trustStep = 'Доверять только рабочей папке контейнера';
const trust = findStep(workflow.jobs.e2e, trustStep).run;
assert.equal(trust, findStep(workflow.jobs.visual, trustStep).run);
const guard = findStep(workflow.jobs.visual, 'Проверить, что эталоны не изменились').run;
const firefoxHomeName = 'Подготовить закрытую домашнюю папку Firefox';
const firefoxHomeStep = findStep(workflow.jobs.e2e, firefoxHomeName);
assert.equal(firefoxHomeStep.if, "matrix.browser == 'firefox'");
assert.equal(findStep(workflow.jobs.visual, firefoxHomeName), undefined);
const namesByOrder = workflow.jobs.e2e.steps.map(step => step.name ?? step.run ?? '');
assert.ok(namesByOrder.indexOf('npm ci') < namesByOrder.indexOf(firefoxHomeName));
assert.ok(namesByOrder.indexOf(firefoxHomeName) < namesByOrder.indexOf(findVerifier(workflow.jobs.e2e).name));

const prepare = workflow.jobs.prepare;
assert.match(prepare.if, /github\.head_ref == 'dot\/browser-ci-infrastructure'/);
assert.match(prepare.if, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
const checkHead = prepare.steps.find(step => step.name === 'Проверить точное имя рабочей ветки').run;
assert.deepEqual(workflow.on.pull_request.branches, ['develop', 'main']);
for (const [base, head, approved, status] of [
  ['develop', 'dot/browser-ci-infrastructure', '', 0], ['develop', 'dot/ux-v2-integration', '', 0],
  ['develop', 'dot/Browser-ci-infrastructure', '', 1], ['develop', 'dot/other', '', 1],
  ['develop', 'dot/other', 'dot/other', 0], ['develop', 'dot/other-more', 'dot/other', 1],
  ['main', 'develop', '', 0], ['main', 'Develop', '', 1],
  ['main', 'dot/ux-v2-integration', 'dot/ux-v2-integration', 1], ['Main', 'develop', '', 1],
  ['other', 'develop', 'develop', 1],
]) {
  assert.equal(spawnSync('bash', ['-eu', '-c', checkHead], {
    env:{...process.env, BASE_REF:base, HEAD_REF:head, APPROVED_HEADS:approved},
  }).status, status, base + '←' + head);
}

const cwd = mkdtempSync(join(tmpdir(), 'strebivo-browser-ci-regression-'));
try {
  // Real git HEAD, actual historical lockfile; fake browser only to run fully offline.
  git(cwd, 'init', '--quiet');
  writeFileSync(join(cwd, 'package-lock.json'), lock);
  git(cwd, 'add', 'package-lock.json');
  git(cwd, '-c', 'user.email=qa@example.invalid', '-c', 'user.name=QA',
    '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'Synthetic historical target');
  const actual = git(cwd, 'rev-parse', 'HEAD');
  // Force Git's real dubious-ownership check to simulate the host-owned container mount.
  const containerEnv = {...process.env, GIT_TEST_ASSUME_DIFFERENT_OWNER:'1',
    GIT_CONFIG_GLOBAL:'/dev/null', GIT_CONFIG_SYSTEM:'/dev/null', GIT_CONFIG_COUNT:'0',
    GITHUB_WORKSPACE:cwd, GITHUB_ENV:join(cwd, 'runner-job.env')};
  const runShell = (command, env, dir = cwd) =>
    spawnSync('bash', ['-eu', '-c', command], {cwd:dir, encoding:'utf8', env});
  const refused = runShell('git rev-parse HEAD', containerEnv);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /dubious ownership/);
  assert.notEqual(runShell(trust, {...containerEnv, GITHUB_WORKSPACE:tmpdir()}).status, 0);
  const trustResult = runShell(trust, containerEnv);
  assert.equal(trustResult.status, 0, trustResult.stderr);
  const gitConfig = Object.fromEntries(readFileSync(containerEnv.GITHUB_ENV, 'utf8')
    .trim().split('\n').map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  assert.deepEqual(gitConfig, {
    GIT_CONFIG_COUNT:'1', GIT_CONFIG_KEY_0:'safe.directory', GIT_CONFIG_VALUE_0:cwd,
  });
  const trustedEnv = {...containerEnv, ...gitConfig};
  assert.equal(runShell('git rev-parse HEAD', trustedEnv).stdout.trim(), actual);
  const runnerTemp = join(cwd, 'runner temp with spaces');
  mkdirSync(runnerTemp);
  const homeEnv = {...trustedEnv, RUNNER_TEMP:runnerTemp, GITHUB_ENV:join(cwd, 'firefox.env')};
  const missingTemp = runShell(firefoxHomeStep.run, {...homeEnv, RUNNER_TEMP:''});
  assert.notEqual(missingTemp.status, 0);
  const homeStep = runShell(firefoxHomeStep.run, homeEnv);
  assert.equal(homeStep.status, 0, homeStep.stderr);
  const homeAssignment = readFileSync(homeEnv.GITHUB_ENV, 'utf8');
  assert.match(homeAssignment, /^HOME=.+\n$/);
  const firefoxHome = homeAssignment.trimEnd().slice(5);
  assert.ok(firefoxHome.startsWith(runnerTemp + '/strebivo-firefox-home.'));
  const privateHome = statSync(firefoxHome);
  assert.equal(privateHome.mode & 0o777, 0o700);
  assert.equal(privateHome.uid, process.getuid());
  assert.equal(runShell('test -O "$HOME" && test -w "$HOME" && : > "$HOME/firefox-can-write"',
    {...trustedEnv, HOME:firefoxHome}).status, 0);
  const version = workflow.env.PLAYWRIGHT_VERSION;
  const names = ['chromium', 'firefox', 'webkit'];
  for (const pkg of ['playwright', 'playwright-core']) mkdirSync(join(cwd, 'node_modules', pkg), {recursive:true});
  const put = (name, value) => writeFileSync(join(cwd, 'node_modules', name), value);
  put('playwright/package.json', JSON.stringify({type:'module',exports:'./index.js'}));
  put('playwright/index.js', names.map(name =>
    `export const ${name} = {launch:async () => ({version: () => '99.1',close: async () => {}})};`).join('\n'));
  put('playwright-core/package.json', JSON.stringify({version}));
  put('playwright-core/browsers.json',
    JSON.stringify({browsers:names.map(name => ({name,browserVersion:'99.1',revision:'1'}))}));
  const verify = (browser, expected) => runShell(run, {
    ...trustedEnv, ...(browser === 'firefox' ? {HOME:firefoxHome} : {}),
    EXPECTED_SHA:expected, PW_BROWSER:browser,
      NODE_VERSION:process.versions.node, PLAYWRIGHT_VERSION:version, PLAYWRIGHT_BROWSERS_PATH:'/ms-playwright',
      GITHUB_STEP_SUMMARY:join(cwd, 'summary.md'),
  });
  for (const browser of names) {
    const result = verify(browser, actual);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(actual + '.*' + browser));
  }
  const wrong = verify('chromium', '0'.repeat(40));
  assert.notEqual(wrong.status, 0);
  assert.match(wrong.stderr, /checked out a different SHA/);
  const snapshots = 'tests/e2e/visual.spec.js-snapshots';
  mkdirSync(join(cwd, snapshots), {recursive:true});
  const tracked = join(snapshots, 'tracked.png');
  const untracked = join(snapshots, 'new.png');
  writeFileSync(join(cwd, tracked), 'synthetic existing snapshot');
  assert.equal(runShell(`git add "${tracked}" && git -c user.email=qa@example.invalid -c user.name=QA -c commit.gpgsign=false commit --quiet -m snapshots`, trustedEnv).status, 0);
  assert.equal(runShell(guard, trustedEnv).status, 0);
  for (const snapshot of [tracked, untracked]) {
    writeFileSync(join(cwd, snapshot), 'synthetic changed snapshot');
    const rejected = runShell(guard, trustedEnv);
    assert.equal(rejected.status, 1, rejected.stderr);
    assert.ok(rejected.stdout.includes(snapshot), rejected.stdout);
    assert.equal(runShell(snapshot === tracked ? `git restore -- "${tracked}"` : `rm -- "${untracked}"`, trustedEnv).status, 0);
  }
  assert.equal(runShell(guard, trustedEnv).status, 0);
  console.log(`PASS: ${sha} has no target helper; exact container trust and Firefox home, 3 offline runtime contracts, wrong SHA, exact head allowlist and snapshot guard verified.`);
} finally {
  rmSync(cwd, {recursive:true,force:true});
}
