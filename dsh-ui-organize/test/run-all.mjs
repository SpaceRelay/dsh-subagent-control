/* Runs every offline test file in its own process; exits non-zero if any group fails. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const here=path.dirname(fileURLToPath(import.meta.url));
const skip=new Set(['harness.mjs','helpers.mjs','run-all.mjs']);
const files=fs.readdirSync(here).filter(f=>f.endsWith('.mjs')&&!skip.has(f)).sort();
const failed=[];
for(const f of files){
  process.stdout.write('\n--- '+f+' ---\n');
  const result=spawnSync(process.execPath,[path.join(here,f)],{cwd:path.resolve(here,'..'),stdio:'inherit',env:process.env});
  if(result.error){console.error(result.error);failed.push(f);}
  else if(result.status!==0 || result.signal){console.error('FAILED: '+f+' (status '+result.status+(result.signal?', signal '+result.signal:'')+')');failed.push(f);}
}
if(failed.length){console.error('\n'+failed.length+' of '+files.length+' test groups failed: '+failed.join(', '));process.exitCode=1;}
else console.log('\nAll '+files.length+' offline test groups passed.');
