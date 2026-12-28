/* Offline check: group rows read as folders, members carry the group rail, the width handle shows a number while dragging, and nothing of ours sits in the sidebar footer. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {clean,menu,submitDialog,openEdit,toolbar} from './helpers.mjs';
const S='sidebar', K='视觉创作', K2='插件';
const section=(app)=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.sidebar);
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
async function settle(app){ await app.flush(); await app.flush(); await new Promise(function(r){ setTimeout(r,5); }); await app.flush(); }
async function groupWith(app,key,name,color){ await app.rightClick(app.sidebarEntry(key)); await app.flush(); await menu(app,'收进新分组…'); await submitDialog(app,{name:name,color:color}); await settle(app); }
async function hide(app,key){ await app.rightClick(app.sidebarEntry(key)); await app.flush(); await menu(app,'藏起来'); await settle(app); }
const btn=(root,label)=>Array.from(root.querySelectorAll('button')).find(b=>b.textContent.trim()===label);
const hiddenCard=(app)=>app.$$('[data-dx-config] .dx-card').find(c=>{ const h=c.querySelector('h3'); return h && h.textContent.trim()==='藏起来的入口'; });
const oursInFooter=(app)=>Array.from(app.$('.wtg9ga_footArea').querySelectorAll('*')).filter(el=>el.className && String(el.className).split(/\s+/).some(c=>c.indexOf('dx-')===0));

// 1. A group row is icon, name, count, chevron; the count is a plain number; the more button opens the group menu.
await withApp({},async app=>{
  const {ctrl,fns}=app;
  await groupWith(app,K,'素材','#ff8800');
  const arr=fns.arrangementOf(ctrl.state,'sidebar'); const d=arr.drawers[0]; assert.ok(d,'a group exists'); assert.equal(d.name,'素材');
  const row=app.$('.dx-drawer-row'); assert.ok(row,'group row rendered');
  const head=row.querySelector('.dx-drawer-head');
  assert.deepEqual(Array.from(head.children).map(c=>c.className),['dx-drawer-icon','dx-drawer-name-wrap','dx-drawer-count','dx-drawer-chev']);
  assert.equal(head.querySelector('.dx-drawer-name').textContent,'素材');
  assert.equal(head.querySelector('.dx-drawer-count').textContent,'1');
  assert.equal(row.querySelector('.dx-drawer-empty-mark'),null);
  assert.equal(head.querySelectorAll('.dx-drawer-icon svg path[fill="currentColor"]').length,1,'default group icon is the solid folder');
  await app.click(head); await settle(app);
  assert.equal(fns.arrangementOf(ctrl.state,'sidebar').drawers[0].expanded,false,'head click folds the group');
  await app.click(app.$('.dx-drawer-head')); await settle(app);
  assert.equal(fns.arrangementOf(ctrl.state,'sidebar').drawers[0].expanded,true,'and unfolds it');
  const more=app.$('.dx-drawer-more'); assert.ok(more,'more button'); assert.equal(more.getAttribute('aria-label'),'更多操作');
  more.dispatchEvent(new app.w.MouseEvent('click',{bubbles:true,cancelable:true})); await settle(app);
  const labels=app.$$('.dx-menu-item').map(x=>x.textContent.trim());
  assert.ok(labels.some(x=>x.indexOf('改名')===0),'rename entry: '+labels.join('|'));
  assert.ok(labels.some(x=>x.indexOf('解散分组')===0),'dissolve entry: '+labels.join('|'));
});
console.log('PASS groups: row structure, plain count, more button');

// 2. An empty group says so on the row; the long hint line only appears while tidying.
await withApp({},async app=>{
  const {ctrl,fns}=app;
  const arr=fns.arrangementOf(ctrl.state,'sidebar');
  const d={id:'dr:test',name:'空组',icon:'folder',emoji:'',color:'#00aa88',expanded:true,members:[]};
  arr.drawers.push(d); arr.order.splice(arr.order.indexOf('panel:'+K),0,'dr:'+d.id);
  fns.renderAll(ctrl); await settle(app);
  const row=app.$('.dx-drawer-row'); assert.ok(row);
  assert.ok(row.classList.contains('dx-empty'));
  assert.equal(row.querySelector('.dx-drawer-empty-mark').textContent,'（空）');
  assert.equal(row.querySelector('.dx-drawer-count').textContent,'0');
  assert.equal(app.$('.dx-drawer-empty'),null,'no hint line in normal mode');
  await openEdit(app); await settle(app);
  const hint=app.$('.dx-drawer-empty'); assert.ok(hint,'hint line while tidying'); assert.ok(hint.textContent.indexOf('空分组')>=0);
});
console.log('PASS groups: empty group mark, hint line only while tidying');

// 3. Members carry a 2px rail in the group colour; taking one out clears it.
await withApp({},async app=>{
  const {ctrl,fns}=app;
  await groupWith(app,K,'素材','#ff8800');
  const node=app.sidebarEntry(K);
  assert.ok(node.classList.contains('dx-group-line'),'member carries the rail class');
  assert.equal(node.style.getPropertyValue('--dx-group-color'),'#ff8800');
  assert.equal(node.style.getPropertyValue('margin-left'),'22px');
  const other=app.sidebarEntry(K2);
  assert.equal(other.classList.contains('dx-group-line'),false); assert.equal(other.style.getPropertyValue('--dx-group-color'),'');
  await app.rightClick(node); await app.flush(); await menu(app,'从分组里取出来'); await settle(app);
  const n2=app.sidebarEntry(K);
  assert.equal(n2.classList.contains('dx-group-line'),false); assert.equal(n2.classList.contains('dx-in-drawer'),false);
  assert.equal(n2.style.getPropertyValue('--dx-group-color'),''); assert.equal(n2.style.getPropertyValue('margin-left'),'');
  assert.equal(n2.getAttribute('data-dx-member'),null);
});
console.log('PASS groups: member rail and clean-up after taking out');

// 4. Hidden entries add nothing to the sidebar footer; they are put back from the pile while tidying.
await withApp({},async app=>{
  assert.deepEqual(oursInFooter(app),[],'nothing of ours in the footer to begin with');
  await hide(app,K);
  assert.equal(app.$('.dx-hidden-row'),null);
  assert.deepEqual(oursInFooter(app),[],'hidden entries add nothing to the footer');
  assert.equal(app.visible(app.sidebarEntry(K)),false);
  await openEdit(app); await settle(app);
  assert.deepEqual(oursInFooter(app),[],'nothing of ours in the footer while tidying');
  const pile=app.$('.dx-hidden-pile'); assert.ok(pile,'the pile lists hidden entries while tidying');
  await app.click(pile.querySelector('.dx-pile-head')); await settle(app);
  const pile2=app.$('.dx-hidden-pile'); assert.ok(pile2.textContent.indexOf(K)>=0,'the pile names the hidden entry once opened');
  await app.click(pile2.querySelector('.dx-pile-item')); await settle(app);
  assert.equal(app.$$('.dx-pile-item').length,0,'the pile has no entries left');
  await toolbar(app,'完成'); await settle(app);
  assert.equal(app.visible(app.sidebarEntry(K)),true);
  assert.deepEqual(oursInFooter(app),[],'footer still clean afterwards');
});
console.log('PASS groups: footer stays clean, hidden entries return from the pile');

// 5. The width handle shows the number while dragging and stops when the pointer is released.
await withApp({},async app=>{
  const {ctrl,fns,w}=app; const handle=app.$('.dx-resize-handle'); assert.ok(handle);
  const bubble=handle.querySelector('.dx-resize-bubble'); assert.ok(bubble,'bubble exists'); assert.equal(bubble.textContent,'');
  const old=app.sidebar.getBoundingClientRect; app.sidebar.getBoundingClientRect=()=>({width:280,height:600,top:0,left:0,right:280,bottom:600});
  try {
    handle.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,button:0,clientX:280,clientY:100}));
    assert.ok(handle.classList.contains('dx-resizing'));
    assert.equal(bubble.textContent,'280'); assert.equal(bubble.style.left,'292px'); assert.equal(bubble.style.top,'100px');
    w.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,clientX:320,clientY:110})); await app.flush();
    assert.equal(bubble.style.left,'332px'); assert.equal(bubble.style.top,'110px');
    await new Promise(r=>setTimeout(r,30)); await app.flush();
    assert.equal(bubble.textContent,'320');
    w.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true,clientX:320})); await app.flush();
    assert.equal(app.$('.dx-resize-handle').classList.contains('dx-resizing'),false);
    assert.equal(section(app).width,320);
  } finally { app.sidebar.getBoundingClientRect=old; }
});
console.log('PASS groups: width bubble follows the drag');

// 6. Nothing is left on a row after it left a group and was hidden and put back from the settings page.
await withApp({},async app=>{
  const {ctrl,fns}=app;
  await groupWith(app,K,'素材','#ff8800');
  await app.rightClick(app.sidebarEntry(K)); await app.flush(); await menu(app,'从分组里取出来'); await settle(app);
  await hide(app,K);
  await app.mountSection(); await settle(app);
  const card=hiddenCard(app); assert.ok(card,'hidden entries card in the settings page');
  await app.click(btn(card,'放回来')); await settle(app);
  const node=app.sidebarEntry(K);
  assert.equal(app.visible(node),true);
  assert.equal(app.$('.dx-hidden-row'),null);
  for(const c of ['dx-group-line','dx-in-drawer','dx-item','dx-new-item','dx-drop-before','dx-drop-after','dx-drop-into']) assert.equal(node.classList.contains(c),false,'no leftover class '+c);
  for(const a of ['data-dx-member','data-dx-drawer']) assert.equal(node.getAttribute(a),null,'no leftover attribute '+a);
  assert.equal(node.style.getPropertyValue('--dx-group-color'),''); assert.equal(node.style.getPropertyValue('margin-left'),'');
});
console.log('PASS groups: no leftovers after group, hide and restore');
