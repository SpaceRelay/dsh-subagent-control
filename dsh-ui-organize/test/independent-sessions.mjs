/* Offline checks: the sidebar and the Settings page keep separate tidying sessions and never drag each other along. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,pointer} from './helpers.mjs';
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
const ID='panel:视觉创作', SID='nav:模型';
const sideBar=app=>app.$('.dx-finish-bar:not(.dx-settings-finish)');
const setBar=app=>app.$('.dx-finish-bar.dx-settings-finish');
const status=bar=>bar.querySelector('.dx-finish-status').textContent;
const mark=bar=>bar.querySelector('.dx-finish-status').getAttribute('data-dirty');

/* 1. Each entry point opens only its own side. */
await withApp({},async app=>{ const {ctrl}=app;
  assert.equal(app.panel().classList.contains('dx-editing'),false);
  await app.click(app.$('.dx-gear-trigger'));
  assert.equal(ctrl.sessions.settings.on,true); assert.equal(ctrl.sessions.sidebar.on,false);
  assert.equal(app.panel().classList.contains('dx-editing'),true,'the Settings panel is marked'); assert.equal(app.sidebar.classList.contains('dx-editing'),false,'the sidebar is not');
  assert.ok(setBar(app)); assert.equal(sideBar(app),null); assert.equal(app.$('.dx-tools'),null);
  assert.ok(app.$('.dx-tidy-btn'),'the sidebar tidy button is still there'); assert.equal(app.$('.dx-gear-trigger').getAttribute('data-active'),'true');
  await app.click(app.$('.dx-tidy-btn'));
  assert.equal(ctrl.sessions.sidebar.on,true); assert.ok(sideBar(app)); assert.ok(setBar(app)); assert.ok(app.$('.dx-tools'));
  assert.equal(app.sidebar.classList.contains('dx-editing'),true);
});
console.log('PASS independent: the gear opens Settings only, the tidy button opens the sidebar only');

/* 2. Changes on one side mark only that side; saving one side keeps the other side's draft and leaves it open. */
await withApp({},async app=>{ const {ctrl,fns}=app;
  await app.click(app.$('.dx-tidy-btn')); await app.click(app.$('.dx-gear-trigger'));
  fns.setEntryHidden(ctrl,'sidebar',ID,true); await app.flush();
  assert.equal(mark(sideBar(app)),'true'); assert.equal(mark(setBar(app)),null,'the settings bar stays clean');
  fns.setEntryHidden(ctrl,'settings',SID,true); await app.flush();
  assert.equal(mark(setBar(app)),'true');
  // Save the settings side: the sidebar draft must survive untouched.
  await app.click(button(app,setBar(app),'完成')); await app.flush();
  assert.equal(ctrl.sessions.settings.on,false); assert.equal(ctrl.sessions.sidebar.on,true);
  assert.equal(setBar(app),null); assert.ok(sideBar(app)); assert.equal(mark(sideBar(app)),'true');
  assert.equal(app.visible(app.sidebarEntry('视觉创作')),false,'the sidebar preview is still applied');
  let st=stored(app); assert.equal(st.layouts[0].settings.entries[SID].hidden,true); assert.equal(st.layouts[0].sidebar.entries[ID].hidden,false,'the sidebar draft is not in storage yet');
  // Save the sidebar side too.
  await app.click(button(app,sideBar(app),'完成')); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(sideBar(app),null);
  st=stored(app); assert.equal(st.layouts[0].sidebar.entries[ID].hidden,true); assert.equal(st.layouts[0].settings.entries[SID].hidden,true);
});
console.log('PASS independent: marks and saves stay on their own side');

/* 3. Closing Settings with only a sidebar session open is not blocked, and the sidebar session survives. */
await withApp({},async app=>{ const {ctrl,fns}=app;
  await app.click(app.$('.dx-tidy-btn')); fns.setEntryHidden(ctrl,'sidebar',ID,true); await app.flush();
  let hostClosed=0; app.$('.AnXs9G_overlay').addEventListener('click',()=>{hostClosed++;});
  const ev=new app.w.MouseEvent('click',{bubbles:true,cancelable:true}); app.$('.AnXs9G_mask').dispatchEvent(ev); await app.flush();
  assert.equal(ev.defaultPrevented,false); assert.equal(hostClosed,1); assert.equal(app.$('.dx-dialog'),null,'no prompt for the other side');
  assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,true); assert.equal(app.visible(app.sidebarEntry('视觉创作')),false);
});
console.log('PASS independent: closing Settings does not touch a sidebar session');

/* 4. Menus and dragging follow their own side: with the right-click switch off, only the side being tidied offers a menu, and a drag only starts there. */
await withApp({},async app=>{ const {ctrl,fns}=app; const esc=()=>app.doc.dispatchEvent(new app.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  await fns.toggleGateAction(ctrl,'context',false); await app.flush();
  assert.equal(ctrl.state.gates.context,false);
  await app.click(app.$('.dx-gear-trigger'));
  await app.rightClick(app.sidebarEntry('插件')); assert.equal(app.$('.dx-menu-item'),null,'the settings session does not unlock the sidebar menu');
  await app.rightClick(app.settingsEntry('模型')); assert.ok(app.$('.dx-menu-item'),'the settings menu is there');
  esc(); await app.flush(); assert.equal(app.$('.dx-menu-item'),null,'Escape closes the menu');
  assert.equal(ctrl.sessions.settings.on,true,'and leaves the session alone'); assert.equal(ctrl.requestSettingsClose,undefined);
  // A pointer drag in the sidebar does not start while only Settings is being tidied.
  const src=app.sidebarEntry('插件');
  pointer(app,src,'pointerdown',100,90); pointer(app,src,'pointermove',100,96); await app.flush(); assert.ok(!ctrl.drag && !ctrl.press,'no drag outside the sidebar session');
  app.w.dispatchEvent(new app.w.Event('pointercancel',{bubbles:true})); await app.flush();
  await app.click(app.$('.dx-tidy-btn'));
  pointer(app,src,'pointerdown',100,90); assert.ok(ctrl.press,'the press is recorded once the sidebar is being tidied'); pointer(app,src,'pointermove',100,96); await app.flush(); assert.ok(ctrl.drag,'moving a few pixels starts the drag');
  app.w.dispatchEvent(new app.w.Event('pointercancel',{bubbles:true})); await app.flush(); assert.equal(ctrl.drag,null,'a cancelled drag leaves nothing behind'); assert.equal(ctrl.press,null);
  await app.rightClick(app.sidebarEntry('插件')); assert.ok(app.$('.dx-menu-item'),'the sidebar menu is there'); esc(); await app.flush();
  await app.rightClick(app.settingsEntry('模型')); assert.ok(app.$('.dx-menu-item'),'the settings menu is still there');
});
console.log('PASS independent: menus and dragging belong to the side being tidied');

/* 5. A layout-wide action settles both sides one after the other; keeping either side open cancels the action. */
await withApp({},async app=>{ const {ctrl,fns}=app;
  await app.click(app.$('.dx-tidy-btn')); await app.click(app.$('.dx-gear-trigger'));
  fns.setEntryHidden(ctrl,'sidebar',ID,true); fns.setEntryHidden(ctrl,'settings',SID,true); await app.flush();
  let p=fns.switchLayoutAction(ctrl,'sidebar',ctrl.state.layouts[0].id); await app.flush();
  assert.ok(app.$('.dx-mask'),'the first side asks');
  await app.click(app.dlgButton('继续整理')); await app.flush(); await p;
  assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.settings.on,true,'both drafts are kept');
  // Discard both: the action then goes through.
  p=fns.switchLayoutAction(ctrl,'sidebar',ctrl.state.layouts[0].id); await app.flush();
  await app.click(app.dlgButton('不保存')); await app.flush(); assert.ok(app.$('.dx-mask'),'the second side asks next');
  await app.click(app.dlgButton('不保存')); await app.flush(); await p;
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(ctrl.sessions.settings.on,false);
});
console.log('PASS independent: a layout-wide action asks each side in turn');
