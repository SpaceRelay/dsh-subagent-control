/* Offline behavioral checks: unsaved-draft guard and settings-close interception. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,openEdit,drawerRow} from './helpers.mjs';
const K='视觉创作', ID='panel:'+K;
const entry=app=>app.ctrl.state.layouts[0].sidebar.entries[ID];
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};

await withApp({},async app=>{ const {ctrl,fns}=app; await openEdit(app); await fns.setEntryHidden(ctrl,'sidebar',ID,true);
  let p=fns.guardLeave(ctrl,'sidebar'); await app.flush(); assert.ok(app.$('.dx-mask')); assert.equal(app.$('.dx-dialog-title').textContent,'还没保存'); assert.ok(app.dlgButton('不保存')); assert.ok(app.dlgButton('继续整理')); assert.ok(app.dlgButton('保存'));
  await app.click(app.dlgButton('继续整理')); assert.equal(await p,false); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,true); assert.equal(app.visible(app.sidebarEntry(K)),false,'draft still visible');
  p=fns.guardLeave(ctrl,'sidebar'); await app.flush(); const cb=app.$('.dx-check-line input'); assert.ok(cb); assert.equal(cb.checked,false); cb.checked=true; await app.click(app.dlgButton('不保存')); assert.equal(await p,true); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(ctrl.state.askOnDiscard,false); assert.equal(stored(app).askOnDiscard,false); assert.equal(entry(app).hidden,false); assert.equal(app.visible(app.sidebarEntry(K)),true); assert.equal(app.$('.dx-mask'),null);
  // Once 'do not ask' is stored, leaving silently discards and never opens the dialog.
  await openEdit(app); await fns.setEntryHidden(ctrl,'sidebar',ID,true); assert.equal(await fns.guardLeave(ctrl,'sidebar'),true); assert.equal(app.$('.dx-mask'),null); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(entry(app).hidden,false); assert.equal(app.visible(app.sidebarEntry(K)),true);
  await fns.toggleAskAction(ctrl,true); assert.equal(ctrl.state.askOnDiscard,true); assert.equal(stored(app).askOnDiscard,true);
  await openEdit(app); await fns.setEntryHidden(ctrl,'sidebar',ID,true); p=fns.guardLeave(ctrl,'sidebar'); await app.flush(); const save=app.$$('.dx-mask button').find(b=>b.textContent.trim()==='保存'); assert.ok(save); await app.click(save); assert.equal(await p,true); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(entry(app).hidden,true,'Save in guard commits draft'); assert.equal(app.visible(app.sidebarEntry(K)),false); assert.equal(stored(app).layouts[0].sidebar.entries[ID].hidden,true);
}); console.log('PASS guard: keep editing, discard, save, remember do-not-ask, re-enable prompt');

await withApp({},async app=>{ const {ctrl,fns}=app; const SID='nav:模型';
  const esc=()=>app.doc.dispatchEvent(new app.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  // A sidebar-only session is none of the Settings page's business: Escape there asks nothing and closes nothing.
  await openEdit(app); await fns.setEntryHidden(ctrl,'sidebar',ID,true); esc(); await app.flush(); assert.equal(app.$('.dx-mask'),null,'Escape with only the sidebar open does not ask'); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.requestSettingsClose,undefined);
  await app.click(button(app,app.$('.dx-finish-bar'),'取消')); await app.click(app.dlgButton('不保存')); await app.flush(); assert.equal(ctrl.sessions.sidebar.on,false);
  // A dirty Settings session is guarded before the page may close.
  await app.click(app.$('.dx-gear-trigger')); await fns.setEntryHidden(ctrl,'settings',SID,true);
  esc(); await app.flush(); assert.ok(app.$('.dx-mask'),'Escape while dirty asks first'); assert.equal(ctrl.sessions.settings.on,true); await app.click(app.dlgButton('继续整理')); await app.flush(); assert.equal(ctrl.sessions.settings.on,true); assert.equal(ctrl.requestSettingsClose,undefined);
  esc(); await app.flush(); await app.click(app.dlgButton('不保存')); await app.flush(); assert.equal(ctrl.sessions.settings.on,false); assert.equal(ctrl.requestSettingsClose,true); assert.equal(ctrl.state.layouts[0].settings.entries[SID].hidden,false); ctrl.requestSettingsClose=false;
  // Dirty master-off from config is guarded: staying cancels the switch operation too.
  await openEdit(app); await fns.setEntryHidden(ctrl,'sidebar',ID,true); let p=fns.toggleMasterAction(ctrl,false); await app.flush(); assert.ok(app.$('.dx-mask')); await app.click(app.dlgButton('继续整理')); await p; assert.equal(ctrl.state.master,true); assert.equal(ctrl.sessions.sidebar.on,true);
  p=fns.toggleMasterAction(ctrl,false); await app.flush(); await app.click(app.dlgButton('不保存')); await p; assert.equal(ctrl.state.master,false); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(entry(app).hidden,false); assert.equal(app.visible(app.sidebarEntry(K)),true);
}); console.log('PASS guard: Escape interception and guarded switch actions');
