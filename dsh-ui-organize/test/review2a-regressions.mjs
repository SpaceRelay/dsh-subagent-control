/* Offline checks for the second review round: host teardown, unpin order, new-drawer position. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,submitDialog,menu,drawerRow,openEdit,toolbar,drag} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const J=v=>JSON.parse(JSON.stringify(v));
const idFor=(c,label)=>{const m=Object.values(c.sidebar.map).find(x=>x.label===label);assert.ok(m,'entry '+label);return m.id;};
const orderNum=n=>Number(n.style.getPropertyValue('order'));

/* 1. Host disable then enable: the saved switches come back as the user left them; layouts, width, drawers and pin survive. Only a manual all-off stays dormant. */
let afterTeardown=null, beforeTeardown=null;
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,skill=idFor(c,'技能中心'),visual=idFor(c,'视觉创作');
  f.setCustomWidth(c,312); await app.flush(); assert.equal(c.effectiveWidth,312);
  let p=f.openDrawerDialog(c,'sidebar',null,{entryId:skill}); await submitDialog(app,{name:'工具箱'}); await p; await app.flush();
  f.togglePinAction(c,'sidebar',visual,true); await app.flush();
  beforeTeardown=stored(app); assert.equal(beforeTeardown.needsReenable,false);
  await app.dispose();
  afterTeardown=stored(app);
  assert.equal(afterTeardown.needsReenable,false,'host teardown is not a manual all-off'); assert.equal(afterTeardown.master,true);
  assert.deepEqual(J(afterTeardown.gates),{sidebar:true,settings:true,context:true,page:true},'teardown leaves every switch untouched');
  assert.equal(afterTeardown.layouts[0].width,312,'width survives teardown'); assert.equal(afterTeardown.layouts[0].sidebar.drawers[0].name,'工具箱');
});
await withApp({storage:afterTeardown},async app=>{
  const c=app.ctrl,arr=c.state.layouts[0].sidebar,d=arr.drawers[0],skill=idFor(c,'技能中心'),visual=idFor(c,'视觉创作');
  assert.equal(c.state.master,true); assert.equal(c.state.needsReenable,false);
  assert.deepEqual(J(c.state.gates),{sidebar:true,settings:true,context:true,page:true},'re-enabling by the host restores every saved switch');
  assert.equal(c.effectiveWidth,312); assert.equal(app.sidebar.style.getPropertyValue('width'),'312px');
  assert.equal(arr.entries[visual].pinned,true); assert.equal(d.name,'工具箱'); assert.deepEqual(J(d.members),[skill]); assert.equal(arr.entries[skill].drawer,d.id);
  assert.ok(drawerRow(app,d.id),'drawer row still rendered');
  assert.ok(app.$('.dx-tidy-btn'),'sidebar pencil is back after re-enable'); assert.ok(app.$('.dx-gear-trigger'),'settings gear is back after re-enable');
  await app.rightClick(app.sidebarEntry('视觉创作')); assert.ok(app.$('.dx-menu'),'right-click menu is back after re-enable');
  app.doc.body.dispatchEvent(new app.w.Event('pointerdown',{bubbles:true})); await app.flush();
  assert.equal(app.visible(app.settingsEntry('模型')),true,'host settings rows untouched'); assert.equal(app.visible(app.settingsEntry('界面整理')),true,'own settings page stays reachable');
  assert.equal(stored(app).needsReenable,false);
});
/* 1b. A partly closed set of switches survives host teardown exactly: context menu stays off, the other handles return. */
let partlyOff=null;
await withApp({storage:afterTeardown},async app=>{
  const c=app.ctrl;
  await app.fns.toggleGateAction(c,'context',false); await app.flush();
  assert.deepEqual(J(c.state.gates),{sidebar:true,settings:true,context:false,page:true});
  assert.equal(app.$('.dx-menu-item'),null);
  partlyOff=stored(app);
  await app.dispose();
  assert.deepEqual(stored(app),partlyOff,'teardown writes no switch changes');
});
await withApp({storage:partlyOff},async app=>{
  const c=app.ctrl;
  assert.equal(c.state.master,true); assert.equal(c.state.needsReenable,false);
  assert.deepEqual(J(c.state.gates),{sidebar:true,settings:true,context:false,page:true},'the switches the user chose are kept, not reset to page only');
  assert.ok(app.$('.dx-tidy-btn')); assert.ok(app.$('.dx-gear-trigger'));
  await app.rightClick(app.sidebarEntry('插件')); assert.equal(app.$('.dx-menu-item'),null,'a switch the user turned off stays off');
});
/* 1c. Manually closing all four gates stays dormant across host teardown and comes back as the settings page only. */
let allOff=null;
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns;
  for(const k of ['sidebar','settings','context','page']){ await f.toggleGateAction(c,k,false); await app.flush(); }
  assert.equal(c.state.master,false); assert.equal(c.state.needsReenable,true); assert.equal(app.$('.dx-tidy-btn'),null);
  allOff=stored(app); assert.equal(allOff.needsReenable,true);
  await app.dispose();
  assert.equal(stored(app).needsReenable,true,'manual all-off marker survives teardown');
});
await withApp({storage:allOff},async app=>{
  const c=app.ctrl;
  assert.equal(c.state.master,true); assert.equal(c.state.needsReenable,false);
  assert.deepEqual(J(c.state.gates),{sidebar:false,settings:false,context:false,page:true},'manual all-off reopens only the settings page');
  assert.equal(app.$('.dx-tidy-btn'),null); assert.equal(app.$('.dx-gear-trigger'),null); await app.rightClick(app.sidebarEntry('插件')); assert.equal(app.$('.dx-menu-item'),null,'right-click stays off too'); assert.equal(app.$('.dx-menu'),null);
});
/* 1d. A lone marker written by the previous version's teardown hook (master and gates still on) must not hide the handles. */
await withApp({storage:Object.assign({},afterTeardown,{needsReenable:true})},async app=>{
  const c=app.ctrl;
  assert.equal(c.state.master,true);
  assert.deepEqual(J(c.state.gates),{sidebar:true,settings:true,context:true,page:true},'a stale teardown marker keeps the saved switches');
  assert.equal(c.state.needsReenable,false);
  assert.ok(app.$('.dx-tidy-btn')); assert.ok(app.$('.dx-gear-trigger'));
  await app.rightClick(app.sidebarEntry('视觉创作')); assert.ok(app.$('.dx-menu'),'right-click menu still available');
  assert.equal(stored(app).needsReenable,false);
});
/* 1e. A lone stale marker with the master switch deliberately off (gates all on) stays off, as the user saved it. */
await withApp({storage:Object.assign({},afterTeardown,{master:false,needsReenable:true})},async app=>{
  const c=app.ctrl;
  assert.equal(c.state.master,false,'a stale marker does not wake a deliberately paused master switch');
  assert.equal(c.state.needsReenable,false);
  assert.deepEqual(J(c.state.gates),{sidebar:true,settings:true,context:true,page:true});
  assert.equal(app.$('.dx-tidy-btn'),null); assert.equal(app.$('.dx-gear-trigger'),null);
});
await withApp({storage:beforeTeardown},async app=>{
  const c=app.ctrl;
  assert.deepEqual(J(c.state.gates),{sidebar:true,settings:true,context:true,page:true},'an ordinary reload keeps every switch as it was');
  assert.equal(c.state.master,true); assert.equal(c.state.needsReenable,false); assert.equal(c.effectiveWidth,312);
  assert.ok(app.$('.dx-tidy-btn')); assert.ok(app.$('.dx-gear-trigger'));
});
console.log('PASS host disable/enable: switches come back as last saved, layouts/width/drawers/pin survive; manual all-off still reopens only the settings page');

/* 2. Unpinning moves the entry behind the remaining pinned group instead of leaving it in place. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,A=idFor(c,'插件市场'),B=idFor(c,'自动化任务'); const arr=()=>c.state.layouts[0].sidebar; const total=arr().order.length; assert.ok(total>=7,'sidebar arrangement covers the whole column');
  f.togglePinAction(c,'sidebar',A,true); await app.flush(); f.togglePinAction(c,'sidebar',B,true); await app.flush();
  assert.deepEqual(J(arr().order.slice(0,2)),[A,B]);
  f.togglePinAction(c,'sidebar',A,false); await app.flush();
  assert.equal(arr().entries[A].pinned,false); assert.equal(arr().entries[B].pinned,true);
  assert.deepEqual(J(arr().order.slice(0,2)),[B,A],'unpinned entry sits right behind the last remaining pin');
  assert.equal(arr().order.length,total,'no token lost or duplicated'); assert.equal(new Set(arr().order).size,total,'no duplicate tokens'); assert.equal(arr().order.filter(x=>x===A).length,1);
  const saved=stored(app).layouts[0].sidebar; assert.deepEqual(J(saved.order.slice(0,2)),[B,A],'normal mode saves immediately'); assert.equal(saved.entries[A].pinned,false);
});
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,A=idFor(c,'插件市场'),B=idFor(c,'自动化任务');
  f.togglePinAction(c,'sidebar',A,true); await app.flush(); f.togglePinAction(c,'sidebar',B,true); await app.flush();
  await openEdit(app); f.togglePinAction(c,'sidebar',A,false); await app.flush();
  assert.deepEqual(J(f.arrangementOf(c.sessions.sidebar.draft,'sidebar').order.slice(0,2)),[B,A]); assert.deepEqual(J(c.state.layouts[0].sidebar.order.slice(0,2)),[A,B],'state untouched until save');
  await toolbar(app,'完成');
  assert.deepEqual(J(c.state.layouts[0].sidebar.order.slice(0,2)),[B,A]); assert.deepEqual(J(stored(app).layouts[0].sidebar.order.slice(0,2)),[B,A]);
});
console.log('PASS unpin: entry drops behind the remaining pinned group, in normal mode (saved at once) and in a draft (saved on demand)');

/* 3. A new drawer appears where the entry it swallows used to sit, not at the very end. */
await withApp({},async app=>{
  const c=app.ctrl,V=idFor(c,'视觉创作');
  await app.rightClick(app.sidebarEntry('视觉创作')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'小口袋'}); await app.flush();
  const arr=c.state.layouts[0].sidebar,d=arr.drawers[0],tok='dr:'+d.id;
  assert.equal(arr.order.indexOf(tok)+1,arr.order.indexOf(V),'drawer token sits immediately before the entry it took');
  assert.deepEqual(J(d.members),[V]); assert.equal(arr.entries[V].drawer,d.id); assert.equal(d.expanded,true);
  const row=drawerRow(app,d.id); assert.ok(row); assert.ok(orderNum(row)<orderNum(app.sidebarEntry('ZCode 账号池')),'drawer renders ahead of the next entry');
  assert.equal(app.visible(app.sidebarEntry('视觉创作')),true);
});
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,A=idFor(c,'插件'),B=idFor(c,'插件市场');
  await openEdit(app);
  await drag(app,app.sidebarEntry('插件'),app.sidebarEntry('插件市场'),'into'); await submitDialog(app,{name:'拖出来的'}); await app.flush();
  const draft=f.arrangementOf(c.sessions.sidebar.draft,'sidebar'),d=draft.drawers[0],tok='dr:'+d.id;
  assert.equal(draft.order.indexOf(tok)+1,draft.order.indexOf(B),'drawer token lands immediately before the drop target'); assert.ok(draft.order.indexOf(A)<draft.order.indexOf(tok),'source token stays where it was');
  assert.deepEqual(J(d.members),[B,A]); assert.equal(c.sessions.sidebar.dirty,true);
  const row=drawerRow(app,d.id); assert.ok(row); assert.ok(orderNum(row)<orderNum(app.sidebarEntry('自动化任务')));
  assert.equal(app.sidebarEntry('插件').getAttribute('data-dx-member'),d.id); assert.equal(app.sidebarEntry('插件市场').getAttribute('data-dx-member'),d.id);
  await toolbar(app,'完成');
  const arr=c.state.layouts[0].sidebar,saved=stored(app).layouts[0].sidebar;
  assert.equal(arr.order.indexOf(tok)+1,arr.order.indexOf(B)); assert.ok(arr.order.indexOf(A)<arr.order.indexOf(tok)); assert.deepEqual(J(arr.drawers[0].members),[B,A]);
  assert.equal(saved.order.indexOf(tok)+1,saved.order.indexOf(B)); assert.deepEqual(J(saved.drawers[0].members),[B,A]);
});
console.log('PASS new drawer position: right-click and drag-created drawers take the place of the entry they swallow');
