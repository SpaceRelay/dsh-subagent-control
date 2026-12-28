/* Offline behavioral checks: normal mode actions, undo scope, pins, drawers. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,submitDialog,menu,drawerRow,openEdit,toolbar,entry,drag,listOrder} from './helpers.mjs';
const S='sidebar', K='视觉创作', ID='panel:'+K, own='t:page:ui-organize';
const section=(app)=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.sidebar);
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }

// 1. First enable is visually untouched; normal actions persist immediately.
await withApp({},async app=>{
  const {ctrl}=app; assert.equal(ctrl.state.master,true); assert.equal(ctrl.sessions.sidebar.on,false); clean(app);
  assert.equal(Object.keys(ctrl.state.gates).filter(k=>ctrl.state.gates[k]).length,4);
  assert.equal(app.sidebar.style.width,'280px');
  for(const key of ['插件','视觉创作']) assert.equal(app.visible(app.sidebarEntry(key)),true); assert.equal(app.visible(ctrl.sidebar.map['panel:more'].node),true);
  for(const key of ['模型','界面整理']) assert.equal(app.visible(app.settingsEntry(key)),true);
  const originalOrder=ctrl.sidebar.entries.filter(e=>e.zone==='main').map(e=>e.id);
  assert.equal(ctrl.state.widthMode,'layout'); assert.equal(section(app).width,null);
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来');
  assert.equal(section(app).sidebar.entries[ID].hidden,true); assert.equal(app.visible(app.sidebarEntry(K)),false); assert.equal(stored(app).layouts.find(l=>l.id===ctrl.state.current.sidebar).sidebar.entries[ID].hidden,true);
  assert.ok(app.$('.dx-toast-action'),'hiding offers undo'); await app.click(app.$('.dx-toast-action'));
  assert.equal(section(app).sidebar.entries[ID].hidden,false); assert.equal(app.visible(app.sidebarEntry(K)),true); assert.ok(app.$('.dx-toast'),'undo says what it undid'); assert.ok(app.$('.dx-toast').textContent.includes('已撤销'));
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'置顶');
  assert.equal(section(app).sidebar.entries[ID].pinned,true); assert.ok(app.$('.dx-toast-action'),'pin offers undo');
  const sorted=listOrder(app);
  assert.equal(sorted[0].id,ID,'pinned item leads the native entries');
  assert.equal(ctrl.sidebar.entries.filter(e=>e.zone==='main').length,originalOrder.length); assert.deepEqual(ctrl.sidebar.entries.filter(e=>e.zone==='main').map(e=>e.id),originalOrder,'initial discovered order untouched');
  await app.rightClick(app.sidebarEntry(K)); const hideItem=app.$$('.dx-menu-item').find(x=>x.textContent.trim()==='藏起来'); assert.equal(hideItem.getAttribute('aria-disabled'),'true'); assert.ok(app.$('.dx-menu-hint'));
  await menu(app,'取消置顶'); assert.equal(section(app).sidebar.entries[ID].pinned,false); assert.ok(app.$('.dx-toast-action'),'unpin offers undo');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS normal: first-run, hide/undo, pin/unpin');

// 2. Right-click context gate is independent; disabled context hides menus only.
await withApp({},async app=>{ const {ctrl}=app; await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来'); await app.click(app.$('.dx-toast-action'));
    await app.click(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.settings.on,true,'the gear opens the settings session only'); assert.equal(ctrl.sessions.sidebar.on,false); await toolbar(app,'取消'); assert.equal(ctrl.sessions.settings.on,false);
});

// 3. Named drawers: emoji + free colour, undo scope, remembered open state and reload.
let saved=null; await withApp({},async app=>{ const {ctrl,fns}=app;
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'收进新分组…');
  await submitDialog(app,{name:'创作',emoji:'✨',color:'#123456'});
  let a=section(app).sidebar; let d=a.drawers[0]; assert.ok(d); assert.equal(a.drawers.length,1);
  assert.equal(d.name,'创作'); assert.equal(d.icon,'emoji'); assert.equal(d.emoji,'✨'); assert.equal(d.color,'#123456'); assert.equal(d.expanded,true); assert.deepEqual([...d.members],[ID]); assert.equal(a.entries[ID].drawer,d.id);
  assert.ok(drawerRow(app,d.id)); assert.equal(app.visible(app.sidebarEntry(K)),true,'expanded drawer shows its member'); assert.ok(app.$('.dx-toast-action'),'put into new drawer offers undo');
  await app.click(app.$('.dx-toast-action')); a=section(app).sidebar; assert.equal(a.drawers.length,0); assert.equal(a.entries[ID].drawer,null); assert.equal(app.visible(app.sidebarEntry(K)),true);
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'收进新分组…'); await submitDialog(app,{name:'常用',emoji:'📚',color:'#234567'});
  a=section(app).sidebar; d=a.drawers[0]; const did=d.id; assert.equal(d.emoji,'📚'); assert.equal(d.color,'#234567');
  await app.click(drawerRow(app,did).querySelector('.dx-drawer-head'));
  assert.equal(section(app).sidebar.drawers[0].expanded,false); assert.equal(app.visible(app.sidebarEntry(K)),false,'folded drawer hides content'); assert.equal(stored(app).layouts.find(l=>l.id===ctrl.state.current.sidebar).sidebar.drawers[0].expanded,false);
  saved=stored(app);
}); clean({errors:[]});
await withApp({storage:saved},async app=>{ const {ctrl}=app; const a=section(app).sidebar; assert.equal(a.drawers.length,1); const did=a.drawers[0].id; assert.equal(a.drawers[0].expanded,false,'fold state survives reload'); assert.equal(app.visible(app.sidebarEntry(K)),false);
  await app.click(drawerRow(app,did).querySelector('.dx-drawer-head')); assert.equal(section(app).sidebar.drawers[0].expanded,true); saved=stored(app);
});
await withApp({storage:saved},async app=>{ const a=section(app).sidebar; assert.equal(a.drawers[0].expanded,true,'expanded state survives reload');
  await app.click(drawerRow(app,a.drawers[0].id).querySelector('.dx-drawer-head')); assert.equal(section(app).sidebar.drawers[0].expanded,false);
});
console.log('PASS drawers: create with emoji/custom colour, undo, open/close memory');

// 4. Always-closed preference affects reload, newly created drawers and layout switches.
await withApp({},async app=>{ const {ctrl,fns}=app;
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'收进新分组…'); await submitDialog(app,{name:'创作',emoji:'✨',color:'#123456'});
  let did=section(app).sidebar.drawers[0].id; assert.equal(section(app).sidebar.drawers[0].expanded,true);
  await fns.setDrawersStartClosedAction(ctrl,true); assert.equal(ctrl.state.drawersStartClosed,true); assert.equal(stored(app).drawersStartClosed,true); assert.equal(section(app).sidebar.drawers[0].expanded,false,'switching the habit on folds existing drawers immediately');
  await app.click(drawerRow(app,did).querySelector('.dx-drawer-head')); assert.equal(section(app).sidebar.drawers[0].expanded,true,'can still open during this session'); assert.equal(app.visible(app.sidebarEntry(K)),true);
  saved=stored(app);
});
await withApp({storage:saved},async app=>{ const {ctrl}=app; assert.equal(section(app).sidebar.drawers[0].expanded,false,'always start folded after reload'); assert.equal(app.visible(app.sidebarEntry(K)),false);
  await app.rightClick(app.sidebarEntry('技能中心')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'工具',icon:'tool',color:'#22aa66'});
  const d=section(app).sidebar.drawers.find(x=>x.name==='工具'); assert.equal(d.expanded,false); assert.equal(d.icon,'tool'); assert.equal(d.color,'#22aa66'); assert.ok(drawerRow(app,d.id)); assert.equal(app.visible(app.sidebarEntry('技能中心')),false);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS drawers: always-start-folded preference');
