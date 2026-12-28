/* Offline behavioral checks: editing draft, both regions, drag/drop, pin reorder. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,submitDialog,menu,drawerRow,openEdit,toolbar,drag} from './helpers.mjs';
const S='sidebar', K='视觉创作', ID='panel:'+K;
const sec=app=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.sidebar);
const draft=app=>app.ctrl.sessions.sidebar.draft.layouts.find(l=>l.id===app.ctrl.sessions.sidebar.draft.current.sidebar);
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};

await withApp({},async app=>{ const {ctrl,fns}=app; await openEdit(app);
  assert.ok(app.$('.dx-finish-bar')); assert.notEqual(ctrl.sessions.sidebar.draft,ctrl.state); assert.equal(ctrl.sessions.sidebar.dirty,false);
  await fns.setEntryHidden(ctrl,'sidebar',ID,true); assert.equal(ctrl.sessions.sidebar.dirty,true); assert.equal(ctrl.state.layouts[0].sidebar.entries[ID].hidden,false,'state not changed yet'); assert.equal(stored(app).layouts[0].sidebar.entries[ID].hidden,false,'storage not changed yet'); assert.equal(draft(app).sidebar.entries[ID].hidden,true); assert.equal(app.visible(app.sidebarEntry(K)),false,'preview applies immediately'); assert.ok(app.$('.dx-finish-status[data-dirty="true"]'));
  let pile=app.$('.dx-hidden-pile[data-dx-pile="sidebar"]'); assert.ok(pile); assert.equal(pile.querySelector('.dx-pile-head').getAttribute('aria-expanded'),'false');
  await app.click(pile.querySelector('.dx-pile-head')); pile=app.$('.dx-hidden-pile[data-dx-pile="sidebar"]'); assert.equal(pile.querySelector('.dx-pile-head').getAttribute('aria-expanded'),'true'); const item=pile.querySelector('.dx-pile-item'); assert.ok(item); assert.ok(item.textContent.includes(K));
  await app.click(item); assert.equal(draft(app).sidebar.entries[ID].hidden,false); assert.equal(app.visible(app.sidebarEntry(K)),true,'returned in place');
  await fns.setEntryHidden(ctrl,'sidebar',ID,true); await toolbar(app,'取消'); await app.flush(); assert.ok(app.$('.dx-mask'),'dirty toolbar cancel asks first'); assert.equal(ctrl.sessions.sidebar.on,true); await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(ctrl.sessions.sidebar.draft,null); assert.equal(app.$('.dx-finish-bar'),null); assert.equal(ctrl.state.layouts[0].sidebar.entries[ID].hidden,false); assert.equal(app.visible(app.sidebarEntry(K)),true); assert.equal(stored(app).layouts[0].sidebar.entries[ID].hidden,false);
}); console.log('PASS editing: live preview, hidden pile restore, cancel');

let saved=null; await withApp({},async app=>{ const {ctrl,fns}=app; await openEdit(app); await app.click(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.settings.on,true);
  await fns.setEntryHidden(ctrl,'sidebar',ID,true); await fns.setEntryHidden(ctrl,'settings','nav:模型',true); await fns.setEntryHidden(ctrl,'settings','t:page:ui-organize',true);
  assert.equal(app.visible(app.sidebarEntry(K)),false); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(app.visible(app.settingsEntry('界面整理')),false);
  assert.equal(app.$('.dx-hidden-pile[data-dx-pile="settings"] .dx-pile-title').textContent,'已藏起 · 2 项'); assert.equal(app.visible(app.settingsEntry('通用设置')),true);
  assert.equal(sec(app).sidebar.entries[ID].hidden,false,'still a draft before save'); assert.equal(sec(app).settings.entries['nav:模型'].hidden,false);
  await toolbar(app,'完成'); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(ctrl.sessions.sidebar.dirty,false);
  assert.equal(ctrl.sessions.settings.on,true,'saving the sidebar leaves the settings session open'); assert.ok(app.$('.dx-finish-bar.dx-settings-finish'));
  assert.equal(sec(app).sidebar.entries[ID].hidden,true); assert.equal(sec(app).settings.entries['nav:模型'].hidden,false,'the settings draft is not written yet');
  assert.equal(app.visible(app.settingsEntry('模型')),false,'the settings preview is still applied');
  await app.click(button(app,app.$('.dx-finish-bar.dx-settings-finish'),'完成')); await app.flush();
  assert.equal(ctrl.sessions.settings.on,false); assert.equal(app.$('.dx-finish-bar'),null);
  assert.equal(sec(app).sidebar.entries[ID].hidden,true); assert.equal(sec(app).settings.entries['nav:模型'].hidden,true); assert.equal(sec(app).settings.entries['t:page:ui-organize'].hidden,true);
  assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(app.visible(app.settingsEntry('界面整理')),false); saved=stored(app); assert.equal(saved.layouts[0].sidebar.entries[ID].hidden,true); assert.equal(saved.layouts[0].settings.entries['nav:模型'].hidden,true);
});
await withApp({storage:saved},async app=>{ const {ctrl}=app; assert.equal(app.visible(app.sidebarEntry(K)),false); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(app.visible(app.settingsEntry('界面整理')),false); assert.equal(app.$('.dx-hidden-pile'),null,'hidden pile only in editing');
  assert.ok(app.$('.dx-tidy-btn')); assert.ok(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(ctrl.sessions.settings.on,false);
}); console.log('PASS editing: each side saves on its own; hidden stays hidden after reload');

await withApp({},async app=>{ const {ctrl,fns}=app; await openEdit(app);
  await toolbar(app,'新建分组'); await submitDialog(app,{name:'工具匣',emoji:'🧰',color:'#abcdef'});
  let a=draft(app).sidebar; assert.equal(a.drawers.length,1); let d=a.drawers[0]; const did=d.id; assert.equal(d.expanded,true); assert.equal(sec(app).sidebar.drawers.length,0,'drawer is only in draft'); assert.ok(drawerRow(app,did)); assert.ok(app.$('.dx-drawer-empty')); assert.ok(app.$('.dx-drawer-empty').textContent.includes('空分组'));
  // Drop an ordinary entry directly onto the existing drawer row: it folds into that drawer.
  await drag(app,app.sidebarEntry(K),drawerRow(app,did),'into'); a=draft(app).sidebar; assert.equal(a.entries[ID].drawer,did); assert.deepEqual([...a.drawers[0].members],[ID]); assert.equal(app.visible(app.sidebarEntry(K)),true); assert.ok(app.$('.dx-finish-bar'),'still editing');
  // Drag one ordinary entry onto another's middle: prompt for a new named drawer, target then dragged entry.
  await drag(app,app.sidebarEntry('自动化任务'),app.sidebarEntry('技能中心'),'into'); assert.ok(app.$('.dx-mask'),'dropping on an entry opens drawer dialog'); assert.equal(draft(app).sidebar.drawers.length,1,'not created before confirmation');
  await submitDialog(app,{name:'一组',icon:'star',color:'#336699'}); a=draft(app).sidebar; assert.equal(a.drawers.length,2); let d2=a.drawers.find(x=>x.name==='一组'); assert.ok(d2); assert.equal(d2.expanded,true); assert.deepEqual([...d2.members],['panel:技能中心','panel:自动化任务']); assert.equal(a.entries['panel:技能中心'].drawer,d2.id); assert.equal(a.entries['panel:自动化任务'].drawer,d2.id); assert.equal(a.entries['panel:插件'].drawer,null,'plain entry untouched');
  // Pin two items, including one currently inside a drawer; pins pull members out.
  await fns.togglePinAction(ctrl,'sidebar','panel:插件',true); await fns.togglePinAction(ctrl,'sidebar',ID,true); a=draft(app).sidebar; assert.equal(a.entries['panel:插件'].pinned,true); assert.equal(a.entries[ID].pinned,true); assert.equal(a.entries[ID].drawer,null); assert.equal(a.drawers[0].members.length,0);
  const pinned=()=>draft(app).sidebar.order.filter(x=>draft(app).sidebar.entries[x]&&draft(app).sidebar.entries[x].pinned); assert.deepEqual([...pinned()],['panel:插件',ID]);
  await drag(app,app.sidebarEntry(K),app.sidebarEntry('插件'),'before'); assert.deepEqual([...pinned()],[ID,'panel:插件'],'drag pinned onto pinned changes their relative order'); assert.ok(app.$('.dx-finish-bar'));
  assert.equal(sec(app).sidebar.entries[ID].pinned,false,'state untouched until save');
  // Pinned group isolation: ordinary entries/drawers cannot be dropped before/after/onto pinned entries; pinned cannot go onto ordinary.
  const beforeOrder=[...draft(app).sidebar.order]; let over=await drag(app,app.sidebarEntry('插件市场'),app.sidebarEntry('插件'),'before'); assert.equal(over.defaultPrevented,false); assert.deepEqual([...draft(app).sidebar.order],beforeOrder);
  over=await drag(app,drawerRow(app,d2.id),app.sidebarEntry('插件'),'after'); assert.equal(over.defaultPrevented,false); assert.deepEqual([...draft(app).sidebar.order],beforeOrder);
  over=await drag(app,app.sidebarEntry(K),app.sidebarEntry('技能中心'),'after'); assert.equal(over.defaultPrevented,false); assert.deepEqual([...draft(app).sidebar.order],beforeOrder);
  // While pinned, hide/drawer actions refuse for the draft.
  await fns.setEntryHidden(ctrl,'sidebar','panel:插件',true); assert.equal(draft(app).sidebar.entries['panel:插件'].hidden,false); await fns.putEntryInDrawerAction(ctrl,'sidebar','panel:插件',did); assert.equal(draft(app).sidebar.entries['panel:插件'].drawer,null);
  await toolbar(app,'完成');
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(sec(app).sidebar.entries[ID].pinned,true); assert.equal(sec(app).sidebar.entries[ID].drawer,null); assert.equal(sec(app).sidebar.entries['panel:工具匣'],undefined); assert.equal(sec(app).sidebar.drawers.length,2); let order=sec(app).sidebar.order.filter(x=>sec(app).sidebar.entries[x]&&sec(app).sidebar.entries[x].pinned); assert.deepEqual([...order],[ID,'panel:插件']);
}); console.log('PASS editing: new drawer, drop onto drawer, entry-to-entry drawer prompt, pin drag reorder and isolation, save');
