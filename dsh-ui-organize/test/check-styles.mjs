/* Offline static check: colour variables and the promise that no host box is restyled. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const css=['03-styles.js','03b-extra-styles.js','03c-guide-styles.js','03d-card-styles.js','03e-func-styles.js'].map(x=>fs.readFileSync(path.join(root,'src',x),'utf8')).join('\n');
// Every custom property used must carry a fallback, otherwise the rule silently drops out in the real window.
const bare=[]; let at=-1;
while((at=css.indexOf('var(--dx-',at+1))!==-1){ const end=css.indexOf(')',at); if(end<0||css.slice(at,end).indexOf(',')<0) bare.push(css.slice(at,end<0?at+40:end)); }
console.log('custom properties without fallback',bare.length);
assert.deepEqual(bare,[],'every var(--dx-*) needs a fallback: '+bare.join(' | '));
assert.equal(css.includes('display:contents'),false,'no host box is flattened');
assert.equal(css.includes('data-dx-custom'),false,'no host box is restyled when arranged');
assert.equal(css.includes('.wtg9ga_scrollArea{display:flex!important'),false,'the host scrolling middle is left alone');
assert.equal(css.includes('.dx-drawer-row{'),true,'drawer rows keep their own style');
assert.equal(css.includes('data-dx-flat'),false,'the old flattening rules are gone');
assert.equal(css.includes('.dx-switch[aria-checked='),true,'switch on-state rule present');
console.log('PASS check-styles: fallbacks, host frame untouched');