// Read local evidence only. This does not create a tag, release, label or status.
import {readFile} from 'node:fs/promises';
import {releaseList} from './project-policy.mjs';

const [tag,path,extra]=process.argv.slice(2);
if (!tag || !path || extra) {
  console.error('Usage: node scripts/release-list.mjs <tag> <local-evidence.json>');
  process.exitCode=2;
} else {
  try {
    const manifest=JSON.parse(await readFile(path,'utf8'));
    const result=releaseList({tag,entries:manifest.entries});
    console.log(JSON.stringify(result,null,2));
    if (result.conflicts.length) process.exitCode=1;
  } catch (e) {
    console.error(e.message);
    process.exitCode=2;
  }
}
