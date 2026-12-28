/* Offline checks, second review round: draft dirty marking and remembered-entry order (plain and pinned). */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,submitDialog,openEdit,toolbar,drag} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const J=v=>JSON.parse(JSON.stringify(v));
const idFor=(c,label)=>{const m=Object.values(c.sidebar.map).find(x=>x.label===label);assert.ok(m,'entry '+label);return m.id;};
function addPanel(app,label){const list=app.$('.wtg9ga_panelList');const pe=app.doc.createElement('div');pe.className='wtg9ga_panelEntry';pe.innerHTML='<button class="wtg9ga_panelRow" aria-label="'+label+'"><span>'+label+'</span></button>';list.insertBefore(pe,list.lastElementChild);return pe;}
const pinnedOrder=a=>a.order.filter(t=>a.entries[t]&&a.entries[t].pinned);

/* 4. Opening or closing a drawer while editing is a draft change: it marks the draft dirty and asks before discarding. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns;
  let p=f.openDrawerDialog(c,'sidebar',null); await submitDialog(app,{name:'小匣'}); await p; await app.flush();
  const d=c.state.layouts[0].sidebar.drawers[0]; assert.equal(d.name,'小匣'); assert.equal(d.expanded,true); assert.deepEqual(J(d.members),[]);
  await openEdit(app); assert.equal(c.sessions.sidebar.dirty,false); assert.equal(f.arrangementOf(c.sessions.sidebar.draft,'sidebar').drawers[0].expanded,true); assert.equal(app.$('.dx-finish-status[data-dirty="true"]'),null);
  f.setDrawerExpanded(c,'sidebar',d.id,false); await app.flush();
  assert.equal(c.sessions.sidebar.on,true); assert.equal(c.sessions.sidebar.dirty,true,'folding a drawer during an edit is an unsaved change');
  assert.equal(f.arrangementOf(c.sessions.sidebar.draft,'sidebar').drawers[0].expanded,false); assert.equal(c.state.layouts[0].sidebar.drawers[0].expanded,true,'saved state waits for save');
  assert.ok(app.$('.dx-finish-status[data-dirty="true"]'),'unsaved marker shows'); assert.equal(stored(app).layouts[0].sidebar.drawers[0].expanded,true);
  await toolbar(app,'取消'); assert.ok(app.$('.dx-mask'),'cancel asks before dropping a dirty draft');
  await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(c.sessions.sidebar.on,false); assert.equal(c.state.layouts[0].sidebar.drawers[0].expanded,true,'discard restores the saved state'); assert.equal(app.$('.dx-finish-bar'),null);
  f.setDrawerExpanded(c,'sidebar',d.id,false); await app.flush();
  assert.equal(c.sessions.sidebar.dirty,false); assert.equal(c.state.layouts[0].sidebar.drawers[0].expanded,false,'outside an edit it still applies at once'); assert.equal(stored(app).layouts[0].sidebar.drawers[0].expanded,false);
});
console.log('PASS drawer fold during edit: marks the draft unsaved, asks on cancel, discards cleanly; outside an edit it still applies at once');

/* 7. Changing the width during an edit marks the draft unsaved without rebuilding the toolbar. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns;
  await openEdit(app); const bar=app.$('.dx-finish-bar'); assert.ok(bar); assert.equal(app.$('.dx-finish-status[data-dirty="true"]'),null);
  f.setCustomWidth(c,340); await app.flush();
  assert.equal(c.sessions.sidebar.dirty,true); const mark=app.$('.dx-finish-status[data-dirty="true"]'); assert.ok(mark,'unsaved marker appears right away');
  assert.equal(app.$('.dx-finish-bar'),bar,'toolbar patched in place, not rebuilt'); assert.equal(bar.querySelector('.dx-finish-status'),mark,'the mark is the status text of the finish bar');
  assert.equal(f.activeLayout(c.sessions.sidebar.draft,'sidebar').width,340); assert.equal(c.state.layouts[0].width,null,'saved layout untouched');
  assert.equal(c.effectiveWidth,340); assert.equal(app.sidebar.style.getPropertyValue('width'),'340px'); assert.equal(stored(app).layouts[0].width,null);
  f.setCustomWidth(c,300,true); await app.flush();
  assert.equal(app.$('.dx-finish-bar'),bar,'handle-drag path patches the same toolbar'); assert.equal(app.$('.dx-finish-status[data-dirty="true"]'),mark,'marker is not duplicated'); assert.equal(c.effectiveWidth,300);
  await toolbar(app,'取消'); await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(c.sessions.sidebar.on,false); assert.equal(c.state.layouts[0].width,null); assert.notEqual(c.effectiveWidth,340,'width returns to the host value');
});
console.log('PASS width change during edit: unsaved marker appears in place for both the number control and the drag handle path, nothing is saved until save');

/* 5a. Remembered plain entries land next to the neighbours they had, not at the end. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar;
  f.setFutureAction(c,'remember'); await app.flush();
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'副本'}); await p; await app.flush(); assert.notEqual(c.state.current.sidebar,originalId);
  const before=JSON.parse(JSON.stringify(c.state.layouts.find(l=>l.id===originalId).sidebar));
  addPanel(app,'新早'); addPanel(app,'新中'); addPanel(app,'新晚'); f.renderAll(c); await app.flush();
  const e1=idFor(c,'新早'),e2=idFor(c,'新中'),e3=idFor(c,'新晚'),auto=idFor(c,'自动化任务'),zcode=idFor(c,'ZCode 账号池'),skill=idFor(c,'技能中心');
  await openEdit(app);
  await drag(app,app.sidebarEntry('新早'),app.sidebarEntry('自动化任务'),'before');
  await drag(app,app.sidebarEntry('新中'),app.sidebarEntry('ZCode 账号池'),'before');
  await drag(app,app.sidebarEntry('新晚'),app.sidebarEntry('技能中心'),'before');
  await toolbar(app,'完成'); const source=f.arrangementOf(c.state,'sidebar');
  assert.ok(source.order.indexOf(e1)<source.order.indexOf(auto)); assert.ok(source.order.indexOf(e2)<source.order.indexOf(zcode)); assert.ok(source.order.indexOf(e3)<source.order.indexOf(skill));
  f.switchLayoutNow(c,'sidebar',originalId); await app.flush(); const target=f.arrangementOf(c.state,'sidebar');
  assert.deepEqual(J(target.order),J(source.order),'remembered entries keep their source neighbours');
  assert.deepEqual(J(target.order.filter(t=>![e1,e2,e3].includes(t))),J(before.order),'target order for its own entries is unchanged');
  for(const id of before.known) assert.deepEqual(J(target.entries[id]),J(before.entries[id]),'existing entry settings preserved: '+id);
  for(const id of [e1,e2,e3]){ assert.equal(target.entries[id].hidden,false); assert.equal(target.entries[id].pinned,false); assert.equal(target.entries[id].drawer,null); }
});
console.log('PASS remember plain entries: three new entries keep their source neighbours in the older layout, existing order and per-entry settings untouched');

/* 5b. Remembered pinned entries keep their pinned order in the older layout. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar,D=idFor(c,'视觉创作');
  f.setFutureAction(c,'remember'); await app.flush(); f.togglePinAction(c,'sidebar',D,true); await app.flush();
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'副本'}); await p; await app.flush();
  addPanel(app,'顶新'); addPanel(app,'底新'); f.renderAll(c); await app.flush();
  const t1=idFor(c,'顶新'),t2=idFor(c,'底新');
  f.togglePinAction(c,'sidebar',t1,true); await app.flush(); f.togglePinAction(c,'sidebar',t2,true); await app.flush();
  await openEdit(app); await drag(app,app.sidebarEntry('底新'),app.sidebarEntry('视觉创作'),'before');
  assert.deepEqual(J(pinnedOrder(f.arrangementOf(c.sessions.sidebar.draft,'sidebar'))),[t2,D,t1]);
  await toolbar(app,'完成'); f.switchLayoutNow(c,'sidebar',originalId); await app.flush();
  const target=f.arrangementOf(c.state,'sidebar');
  assert.deepEqual(J(pinnedOrder(target)),[t2,D,t1],'pinned order carries over');
  assert.equal(target.entries[t1].pinned,true); assert.equal(target.entries[t2].pinned,true); assert.equal(target.entries[D].pinned,true); assert.equal(target.entries[D].hidden,false);
  assert.equal(target.order.findIndex(t=>!(target.entries[t]&&target.entries[t].pinned)),3,'pinned group still leads the column');
});
console.log('PASS remember pinned entries: new pins keep their pinned order around an existing pin, and the pinned group still leads');
