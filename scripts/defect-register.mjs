// Read a curated local JSON file. Never writes back or uses any connector.
import {readFile} from 'node:fs/promises';
import {defectRegister} from './project-policy.mjs';

const [path,...extra]=process.argv.slice(2);
if (!path || extra.length) {
  console.error('Usage: node scripts/defect-register.mjs <local-observations.json>');
  process.exitCode=2;
} else {
  try {
    const result=defectRegister(JSON.parse(await readFile(path,'utf8')));
    console.log(JSON.stringify(result,null,2));
  } catch (e) {
    console.error(e.message);
    process.exitCode=2;
  }
}
