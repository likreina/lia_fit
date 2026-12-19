import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {defectRegister} from '../../scripts/project-policy.mjs';

const a={key:'report.squat.unmerged',build:'fixture-1',repro:'Open comparisons',expected:'one group',
  actual:'duplicate groups',regression:'report-synthetic-a',rechecked:'fail'};
const b={...a,build:'fixture-2',actual:'one group',rechecked:'pass'};

test('PM-05 register normalizes a stable key but preserves cross-build observations',()=>{
  const input={entries:[a,...[{...a,key:' Report.Squat.Unmerged '},{...a,key:'calendar.sort'},b]]};
  const before=structuredClone(input);
  const output=defectRegister(input);
  assert.deepEqual(input,before);
  assert.deepEqual(output.defects.map(x=>[x.key,x.observations.length]),[['calendar.sort',1],['report.squat.unmerged',2]]);
  assert.equal(output.defects[1].observations[1].rechecked,'pass');
});
test('PM-05 CLI outputs the register without writing back; malformed rows fail explicitly',t=>{
  const dir=mkdtempSync(join(tmpdir(),'defect-register-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const input=join(dir,'synthetic-observations.json');
  const cli=fileURLToPath(new URL('../../scripts/defect-register.mjs',import.meta.url));
  const content=JSON.stringify({entries:[a,b]});
  writeFileSync(input,content);
  const ok=spawnSync(process.execPath,[cli,input],{encoding:'utf8'});
  assert.equal(ok.status,0,ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout),defectRegister({entries:[a,b]}));
  assert.equal(readFileSync(input,'utf8'),content);
  writeFileSync(input,JSON.stringify({entries:[a,{...a,repro:''}]}));
  const bad=spawnSync(process.execPath,[cli,input],{encoding:'utf8'});
  assert.equal(bad.status,2);
  assert.equal(bad.stdout,'');
  assert.match(bad.stderr,/Observation 2: Incomplete defect evidence/);
});
