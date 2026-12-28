/* Offline check: the host renders a settings.section component only for the active section and passes {close}, not {id}. The page must mount from those props alone. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {clean} from './helpers.mjs';
const app=await makeApp({settingsOpen:false});
let root=null;
try{
  const slot=app.slots.find(x=>x.def.name==='settings.section');
  assert.ok(slot,'settings.section registered');
  assert.equal(slot.def.id,'ui-organize');
  const host=app.doc.createElement('div'); app.doc.body.appendChild(host);
  const mount=async()=>{ root=app.ReactDOM.createRoot(host); root.render(app.w.require('react').createElement(slot.component,{close:function(){}})); await app.tick(); await app.tick(); await app.flush(); };
  await mount();
  assert.ok(host.querySelector('[data-dx-config]'),'page renders when the host passes only {close}, without an id prop');
  assert.equal(app.ctrl.configHost,host.querySelector('.dx-config-mount'),'live controller drives the mounted page');
  assert.ok(app.$$('[role=switch]',host).length>=4,'gate switches are rendered');
  assert.ok(app.$$('button',host).length>=1,'page controls are rendered');
  root.unmount(); root=null; await app.flush();
  assert.equal(app.ctrl.configHost,null,'unmount releases the host');
  await mount();
  assert.ok(host.querySelector('[data-dx-config]'),'remount after switching sections away and back renders again');
  assert.equal(app.ctrl.configHost,host.querySelector('.dx-config-mount'));
  root.unmount(); root=null; await app.flush();
  assert.deepEqual(app.errors,[]);
} finally { if(root){try{root.unmount();}catch(_){}} await app.dispose(); }
clean(app);
console.log('PASS section mount: renders with {close} only, controls wired, unmount and remount clean');
