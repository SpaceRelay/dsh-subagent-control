/* Offline checks, second review round: remembered entries that belong to drawers. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {clean,submitDialog,openEdit,toolbar,drag} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const J=v=>JSON.parse(JSON.stringify(v));
const idFor=(c,label)=>{const m=Object.values(c.sidebar.map).find(x=>x.label===label);assert.ok(m,'entry '+label);return m.id;};
function addPanel(app,label){const list=app.$('.wtg9ga_panelList');const pe=app.doc.createElement('div');pe.className='wtg9ga_panelEntry';pe.innerHTML='<button class="wtg9ga_panelRow" aria-label="'+label+'"><span>'+label+'</span></button>';list.insertBefore(pe,list.lastElementChild);return pe;}

/* 5c. New members of a drawer that already exists in the older layout are woven in at their source positions. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar,A=idFor(c,'插件'),C=idFor(c,'自动化任务'),D=idFor(c,'视觉创作');
  f.setFutureAction(c,'remember'); await app.flush();
  let p=f.openDrawerDialog(c,'sidebar',null,{entryId:A}); await submitDialog(app,{name:'旧口袋'}); await p; await app.flush();
  const drawerId=c.state.layouts[0].sidebar.drawers[0].id;
  f.putEntryInDrawerAction(c,'sidebar',C,drawerId); await app.flush(); f.putEntryInDrawerAction(c,'sidebar',D,drawerId); await app.flush();
  assert.deepEqual(J(c.state.layouts[0].sidebar.drawers[0].members),[A,C,D]);
  p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'副本'}); await p; await app.flush();
  const src=()=>f.arrangementOf(c.state,'sidebar');
  p=f.openDrawerDialog(c,'sidebar',drawerId); await submitDialog(app,{name:'源改名'}); await p; await app.flush();
  assert.equal(src().drawers[0].name,'源改名'); assert.equal(c.state.layouts.find(l=>l.id===originalId).sidebar.drawers[0].name,'旧口袋');
  f.togglePinAction(c,'sidebar',D,true); await app.flush();
  addPanel(app,'新甲'); addPanel(app,'新乙'); f.renderAll(c); await app.flush();
  const n1=idFor(c,'新甲'),n2=idFor(c,'新乙');
  f.putEntryInDrawerAction(c,'sidebar',n1,drawerId); await app.flush(); f.putEntryInDrawerAction(c,'sidebar',n2,drawerId); await app.flush();
  assert.deepEqual(J(src().drawers[0].members),[A,C,n1,n2]); assert.equal(src().entries[D].pinned,true);
  await openEdit(app);
  await drag(app,app.sidebarEntry('新甲'),app.sidebarEntry('插件'),'before');
  await drag(app,app.sidebarEntry('新乙'),app.sidebarEntry('自动化任务'),'before');
  assert.deepEqual(J(f.arrangementOf(c.sessions.sidebar.draft,'sidebar').drawers[0].members),[n1,A,n2,C]);
  await toolbar(app,'完成'); f.switchLayoutNow(c,'sidebar',originalId); await app.flush();
  const target=f.arrangementOf(c.state,'sidebar'),d=target.drawers[0];
  assert.equal(target.drawers.length,1,'no duplicate drawer'); assert.equal(d.id,drawerId); assert.equal(d.name,'旧口袋','the older layout keeps its own drawer name');
  assert.deepEqual(J(d.members),[n1,A,n2,C,D],'new members land at their source positions, older members keep theirs');
  assert.equal(target.entries[D].drawer,drawerId,'entry pinned only in the source stays a member here'); assert.equal(target.entries[D].pinned,false);
  for(const id of [n1,n2]){ assert.equal(target.entries[id].drawer,drawerId); assert.equal(target.entries[id].hidden,false); }
});
console.log('PASS remember drawer members: new members are woven into the existing drawer at their source positions; older name, members and settings stay');

/* 5d. A drawer created only in the newer layout is carried over with its member order and its place in the column. */
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar;
  f.setFutureAction(c,'remember'); await app.flush();
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'副本'}); await p; await app.flush();
  addPanel(app,'新三'); addPanel(app,'新一'); addPanel(app,'新二'); f.renderAll(c); await app.flush();
  const n1=idFor(c,'新三'),n2=idFor(c,'新一'),n3=idFor(c,'新二'),D=idFor(c,'视觉创作'),C=idFor(c,'自动化任务'),skill=idFor(c,'技能中心');
  await openEdit(app);
  await drag(app,app.sidebarEntry('新一'),app.sidebarEntry('视觉创作'),'before');
  p=f.openDrawerDialog(c,'sidebar',null,{entryId:n2}); await submitDialog(app,{name:'新口袋'}); await p; await app.flush();
  const draft=f.arrangementOf(c.sessions.sidebar.draft,'sidebar'); assert.equal(draft.drawers.length,1); const drawerId=draft.drawers[0].id;
  f.putEntryInDrawerAction(c,'sidebar',n1,drawerId); await app.flush(); f.putEntryInDrawerAction(c,'sidebar',n3,drawerId); await app.flush();
  assert.deepEqual(J(f.arrangementOf(c.sessions.sidebar.draft,'sidebar').drawers[0].members),[n2,n1,n3]);
  await toolbar(app,'完成'); f.switchLayoutNow(c,'sidebar',originalId); await app.flush();
  const target=f.arrangementOf(c.state,'sidebar'),d=target.drawers[0],tok='dr:'+d.id;
  assert.equal(target.drawers.length,1); assert.equal(d.name,'新口袋'); assert.deepEqual(J(d.members),[n2,n1,n3],'member order follows the source drawer, not discovery order');
  assert.ok(target.order.indexOf(C)<target.order.indexOf(tok),'drawer sits where it was created'); assert.ok(target.order.indexOf(tok)<target.order.indexOf(n2)); assert.ok(target.order.indexOf(n2)<target.order.indexOf(D));
  assert.ok(target.order.indexOf(skill)<target.order.indexOf(n1)); assert.ok(target.order.indexOf(n1)<target.order.indexOf(n3),'entries left outside the drawer keep their source order');
  for(const id of [n1,n2,n3]) assert.equal(target.entries[id].drawer,drawerId);
});
console.log('PASS remember new drawer: carried over with its member order and its position in the column, not appended at the end');
