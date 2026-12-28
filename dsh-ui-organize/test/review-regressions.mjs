/* Offline regressions for review findings: guarded Settings close, radio rollback, normalization, drawer state, CSS bundle. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {makeApp,root} from './harness.mjs';
import {stored,clean,openEdit,toolbar,menu,submitDialog,drawerRow,listOrder} from './helpers.mjs';
const K='视觉创作', ID='panel:'+K;
const layout=app=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.sidebar);
const entry=app=>layout(app).sidebar.entries[ID];
const SID='nav:模型'; const sentry=app=>layout(app).settings.entries[SID];
const withApp=async(opts,fn)=>{const app=await makeApp(opts);try{await fn(app);}finally{await app.dispose();}clean(app);};
const down=(app,el)=>el.dispatchEvent(new app.w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,button:0}));
const clickEv=(app,el)=>el.dispatchEvent(new app.w.MouseEvent('click',{bubbles:true,cancelable:true,button:0}));

// Bundle readiness: regression guard for the supplemental rules being omitted by build.mjs.
{ const built=fs.readFileSync(path.join(root,'client.js'),'utf8'); assert.ok(built.includes('const EX_CSS_TEXT = "'), 'supplemental CSS constant is emitted'); const m=built.match(/const EX_CSS_TEXT = ("(?:[^"\\]|\\.)*");/); assert.ok(m && m[1].length>2000, 'supplemental CSS is non-empty'); const ex=JSON.parse(m[1]); assert.ok(ex.includes('.dx-settings-nav')); assert.ok(ex.includes('.dx-resize-handle')); console.log('PASS regression: supplemental styles present in built artifact'); }

// Real pointer press followed by click must both be blocked; Continue preserves the draft and Discard then closes Settings once.
await withApp({},async app=>{ const {ctrl}=app; await app.click(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.settings.on,true); await app.fns.setEntryHidden(ctrl,'settings',SID,true); const mask=app.$('.AnXs9G_mask'); let hostClosed=0; app.$('.AnXs9G_overlay').addEventListener('click',()=>{hostClosed++;});
  const press=new app.w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,button:0}); mask.dispatchEvent(press); assert.equal(press.defaultPrevented,true); const follow=new app.w.MouseEvent('click',{bubbles:true,cancelable:true}); mask.dispatchEvent(follow); assert.equal(follow.defaultPrevented,true); assert.equal(hostClosed,0,'host click is blocked while the prompt is pending/present'); await app.flush(); assert.ok(app.dlgButton('继续整理'));
  await app.click(app.dlgButton('继续整理')); await app.flush(); assert.equal(ctrl.sessions.settings.on,true); assert.equal(ctrl.sessions.settings.dirty,true); assert.equal(hostClosed,0); assert.equal(sentry(app).hidden,false); assert.equal(app.visible(app.settingsEntry('模型')),false,'draft preview still applied');
  await app.click(mask); await app.flush(); assert.ok(app.$('.dx-dialog')); assert.equal(hostClosed,0); await app.click(app.dlgButton('不保存')); await app.flush(); assert.equal(hostClosed,1,'discard lets the host close exactly once'); assert.equal(ctrl.sessions.settings.on,false); assert.equal(ctrl.sessions.settings.dirty,false); assert.equal(ctrl.requestSettingsClose,true); assert.equal(sentry(app).hidden,false); assert.equal(app.visible(app.settingsEntry('模型')),true);
}); console.log('PASS regression: mask pointerdown+click, stay, discard then close once');

// A plain click on the host close button (no pointerdown) is enough to require the guard. Save commits and then closes.
await withApp({},async app=>{ const {ctrl}=app; await app.click(app.$('.dx-gear-trigger')); await app.fns.setEntryHidden(ctrl,'settings',SID,true); const close=app.$('.AnXs9G_close'); let hostClosed=0; close.addEventListener('click',()=>{hostClosed++;});
  const ev=new app.w.MouseEvent('click',{bubbles:true,cancelable:true}); close.dispatchEvent(ev); assert.equal(ev.defaultPrevented,true); assert.equal(hostClosed,0); await app.flush(); assert.ok(app.dlgButton('保存')); await app.click(app.dlgButton('保存')); await app.flush(); assert.equal(hostClosed,1); assert.equal(ctrl.sessions.settings.on,false); assert.equal(sentry(app).hidden,true); assert.equal(stored(app).layouts[0].settings.entries[SID].hidden,true); assert.equal(app.visible(app.settingsEntry('模型')),false);
}); console.log('PASS regression: Settings close button asks, Save commits before closing');

// Persistent do-not-ask: discarding silently still closes after the click is allowed through.
await withApp({},async app=>{ const {ctrl}=app; await app.mountSection(); await app.fns.toggleAskAction(ctrl,false); await app.click(app.$('.dx-gear-trigger')); await app.fns.setEntryHidden(ctrl,'settings',SID,true); const mask=app.$('.AnXs9G_mask'); let hostClosed=0; app.$('.AnXs9G_overlay').addEventListener('click',()=>{hostClosed++;}); const ev=new app.w.MouseEvent('click',{bubbles:true,cancelable:true}); mask.dispatchEvent(ev); assert.equal(hostClosed,0); await app.flush(); assert.equal(app.$('.dx-dialog'),null); assert.equal(hostClosed,1); assert.equal(ctrl.sessions.settings.on,false); assert.equal(sentry(app).hidden,false);
}); console.log('PASS regression: suppressed prompt still discards and closes');

// Toolbar Cancel uses the same guard. Continue keeps the draft; a later Cancel and Discard revert it.
await withApp({},async app=>{ const {ctrl}=app; await openEdit(app); await app.fns.setEntryHidden(ctrl,'sidebar',ID,true); await toolbar(app,'取消'); await app.flush(); assert.ok(app.dlgButton('继续整理')); await app.click(app.dlgButton('继续整理')); await app.flush(); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,true); assert.equal(app.visible(app.sidebarEntry(K)),false); assert.ok(app.$('.dx-finish-bar')); await toolbar(app,'取消'); await app.flush(); await app.click(app.dlgButton('不保存')); await app.flush(); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(app.visible(app.sidebarEntry(K)),true); assert.equal(app.$('.dx-finish-bar'),null);
}); console.log('PASS regression: toolbar cancel prompts, Continue keeps draft, Discard reverts');

// Native radio toggles before its change handler. A guarded/cancelled mode change must rebuild the radio from truth.
await withApp({},async app=>{ const {ctrl,fns}=app; await app.mountSection(); await openEdit(app); await app.fns.setEntryHidden(ctrl,'sidebar',ID,true); let linked=app.$('[data-dx-config] input[name^="dx-mode-"][value="linked"]'), independent=app.$('[data-dx-config] input[name^="dx-mode-"][value="independent"]'); assert.equal(linked.checked,true); await app.click(independent); assert.ok(app.dlgButton('继续整理')); await app.click(app.dlgButton('继续整理')); await app.flush(); linked=app.$('[data-dx-config] input[name^="dx-mode-"][value="linked"]'); independent=app.$('[data-dx-config] input[name^="dx-mode-"][value="independent"]'); assert.equal(ctrl.state.mode,'linked'); assert.equal(linked.checked,true); assert.equal(independent.checked,false,'radio does not show a rejected mode'); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,true);
  await toolbar(app,'取消'); await app.flush(); await app.click(app.dlgButton('不保存')); await app.flush(); const s=ctrl.state; s.mode='independent'; const other=JSON.parse(JSON.stringify(s.layouts[0])); other.id='layout-other'; other.name='另一套'; s.layouts.push(other); s.current.settings=other.id; fns.renderAll(ctrl); await app.flush(); linked=app.$('[data-dx-config] input[name^="dx-mode-"][value="linked"]'); independent=app.$('[data-dx-config] input[name^="dx-mode-"][value="independent"]'); assert.equal(independent.checked,true); await app.click(linked); await app.click(app.dlgButton('取消')); await app.flush(); linked=app.$('[data-dx-config] input[name^="dx-mode-"][value="linked"]'); independent=app.$('[data-dx-config] input[name^="dx-mode-"][value="independent"]'); assert.equal(ctrl.state.mode,'independent'); assert.equal(independent.checked,true); assert.equal(linked.checked,false,'cancelled merge dialog restores independent radio');
}); console.log('PASS regression: rejected or cancelled linked-mode change restores native radio');

let base; await withApp({},async app=>{base=stored(app);});
base.layouts[0].sidebar.entries[ID]={hidden:true,pinned:true,drawer:'dr:ghost'};
await withApp({storage:base},async app=>{ const {ctrl}=app; await app.mountSection(); const m=layout(app).sidebar.entries[ID]; assert.equal(m.pinned,true); assert.equal(m.hidden,false,'pinned entry cannot stay hidden after normalization'); assert.equal(m.drawer,null,'pinned entry cannot stay in a drawer'); assert.equal(app.visible(app.sidebarEntry(K)),true); const pinned=listOrder(app); assert.equal(pinned[0].id,ID);
}); console.log('PASS regression: imported/restored pinned+hidden entry is visible and unlocked');

await withApp({},async app=>{ const {ctrl}=app; await app.rightClick(app.sidebarEntry(K)); await menu(app,'收进新分组…'); await submitDialog(app,{name:'箭头测试',emoji:'🧪',color:'#345678'}); const id=layout(app).sidebar.drawers[0].id; let row=drawerRow(app,id); assert.equal(row.getAttribute('data-expanded'),'true'); assert.equal(row.querySelector('.dx-drawer-head').getAttribute('aria-expanded'),'true'); await app.click(row.querySelector('.dx-drawer-head')); row=drawerRow(app,id); assert.equal(row.getAttribute('data-expanded'),'false'); assert.equal(row.querySelector('.dx-drawer-head').getAttribute('aria-expanded'),'false');
}); console.log('PASS regression: drawer row and head agree on expanded state for arrow rotation');

console.log('ALL REVIEW REGRESSIONS PASSED');