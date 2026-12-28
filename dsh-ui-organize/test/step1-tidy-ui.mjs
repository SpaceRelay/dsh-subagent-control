/* Offline checks for the first step of the interface plan: the tidy row on top of the panel list, the tools row while tidying, the finish bar at the bottom, the plain wording and the drop labels. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,submitDialog,openEdit,toolbar,pointer,drawerRow,menu} from './helpers.mjs';
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
const ID='panel:视觉创作';
const RECT={top:100,bottom:140,left:0,right:200,width:200,height:40};
async function hover(app,src,dst){ const os=src.getBoundingClientRect, od=dst.getBoundingClientRect; src.getBoundingClientRect=()=>RECT; dst.getBoundingClientRect=()=>RECT; const doc=app.w.document, had=typeof doc.elementFromPoint==='function', oldFrom=doc.elementFromPoint; doc.elementFromPoint=()=>dst;
  try { pointer(app,src,'pointerdown',100,90); pointer(app,src,'pointermove',100,96); pointer(app,dst,'pointermove',100,120); await app.flush();
    const over={defaultPrevented:!!app.ctrl.drop}; const label=dst.getAttribute('data-dx-drop-label'); const into=dst.classList.contains('dx-drop-into');
    app.w.dispatchEvent(new app.w.Event('pointercancel',{bubbles:true})); await app.flush();
    return {over,label,into};
  } finally { src.getBoundingClientRect=os; dst.getBoundingClientRect=od; if(had) doc.elementFromPoint=oldFrom; else delete doc.elementFromPoint; } }

// 1. Fresh install shows one tidy row on top of the panel list and nothing else; pressing it opens the tools row and the finish bar.
await withApp({},async app=>{ const s=app.ctrl.sidebar;
  const row=app.$('.dx-tidy-row'); assert.ok(row,'tidy row exists'); assert.equal(row.parentNode,s.panelList); assert.equal(s.panelList.firstElementChild,row);
  const btn=app.$('.dx-tidy-btn'); assert.ok(btn); assert.equal(btn.textContent.trim(),'整理'); assert.equal(btn.getAttribute('aria-label'),'整理');
  assert.equal(app.$('.dx-tools'),null); assert.equal(app.$('.dx-finish-bar'),null); assert.equal(app.$('.dx-sidebar-edit'),null);
  assert.equal(app.sidebar.hasAttribute('data-dx-custom'),false);
  await app.click(btn);
  const c=app.ctrl; assert.equal(c.sessions.sidebar.on,true); assert.equal(app.sidebar.classList.contains('dx-editing'),true); assert.equal(app.$('.dx-tidy-btn'),null);
  const tools=app.$('.dx-tools'); assert.ok(tools); assert.equal(tools.parentNode,c.sidebar.panelList); assert.equal(c.sidebar.panelList.firstElementChild,tools); assert.ok(button(app,tools,'新建分组'));
  const sel=app.$('.dx-tool-select'); assert.ok(sel); assert.deepEqual(JSON.parse(JSON.stringify(Array.from(sel.options).map(o=>o.textContent))),JSON.parse(JSON.stringify(c.state.layouts.map(l=>l.name)))); assert.equal(sel.value,c.state.current.sidebar);
  const bar=app.$('.dx-finish-bar'); assert.ok(bar); assert.equal(bar.parentNode,c.sidebar.root); assert.equal(bar.parentNode.lastElementChild,bar);
  assert.equal(bar.querySelector('.dx-finish-status').textContent,'整理中'); assert.ok(button(app,bar,'取消')); assert.ok(button(app,bar,'完成'));
  for(const m of c.sidebar.entries) assert.ok(m.node.getAttribute('data-dx-zone'),'entry zone '+m.id);
});
console.log('PASS tidy row: one entry point on top of the panel list, tools row and finish bar while tidying');

// 2. A change marks the draft as not saved; pressing Done stores it and closes the bar.
await withApp({},async app=>{ const {ctrl,fns}=app; await openEdit(app);
  fns.setEntryHidden(ctrl,'sidebar',ID,true); await app.flush();
  const st=app.$('.dx-finish-status'); assert.equal(st.textContent,'还没保存'); assert.equal(st.getAttribute('data-dirty'),'true');
  await toolbar(app,'完成');
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(app.$('.dx-finish-bar'),null); assert.ok(app.$('.dx-tidy-btn')); assert.equal(app.sidebar.classList.contains('dx-editing'),false);
  assert.equal(app.visible(app.sidebarEntry('视觉创作')),false); const saved=stored(app); assert.equal(saved.layouts.find(l=>l.id===saved.current.sidebar).sidebar.entries[ID].hidden,true);
});
console.log('PASS finish: the unsaved mark follows the draft, Done stores the layout and closes the bar');

// 3. Leaving with unsaved changes asks first, in plain words.
await withApp({},async app=>{ const {ctrl,fns}=app; await openEdit(app); fns.setEntryHidden(ctrl,'sidebar',ID,true); await app.flush();
  await toolbar(app,'取消'); assert.ok(app.$('.dx-mask')); assert.equal(app.$('.dx-dialog-title').textContent,'还没保存');
  assert.ok(app.dlgButton('不保存')); assert.ok(app.dlgButton('继续整理')); assert.ok(app.dlgButton('保存'));
  await app.click(app.dlgButton('继续整理')); assert.equal(ctrl.sessions.sidebar.on,true); assert.ok(app.$('.dx-finish-bar'));
  await toolbar(app,'取消'); await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(app.visible(app.sidebarEntry('视觉创作')),true); assert.equal(app.$('.dx-finish-bar'),null);
});
console.log('PASS guard: leaving with unsaved changes asks, keep tidying and discard both work');

// 4. The layout picker in the tools row switches layouts while tidying.
await withApp({},async app=>{ const {ctrl,fns}=app; let p=fns.saveAsLayoutAction(ctrl); await app.flush(); await submitDialog(app,{name:'日常'}); await p; await app.flush();
  const daily=ctrl.state.layouts.find(l=>l.name==='日常'); assert.ok(daily); assert.equal(ctrl.state.current.sidebar,daily.id);
  await openEdit(app); const sel=app.$('.dx-tool-select'); assert.equal(sel.value,daily.id);
  sel.value=ctrl.state.layouts[0].id; sel.dispatchEvent(new app.w.Event('change',{bubbles:true})); await app.flush(); await app.flush();
  assert.equal(ctrl.state.current.sidebar,ctrl.state.layouts[0].id); assert.equal(ctrl.sessions.sidebar.on,true,'still tidying after switching'); assert.equal(app.$('.dx-tool-select').value,ctrl.state.layouts[0].id);
  fns.setEntryHidden(ctrl,'sidebar',ID,true); await app.flush(); assert.equal(ctrl.sessions.sidebar.dirty,true);
  let s2=app.$('.dx-tool-select'); s2.value=daily.id; s2.dispatchEvent(new app.w.Event('change',{bubbles:true})); await app.flush(); await app.flush();
  assert.ok(app.$('.dx-mask'),'unsaved changes ask before switching'); await app.click(app.dlgButton('继续整理')); await app.flush(); await app.flush();
  assert.equal(ctrl.state.current.sidebar,ctrl.state.layouts[0].id,'keeping tidying stays on the old layout'); assert.equal(app.$('.dx-tool-select').value,ctrl.state.layouts[0].id); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,true);
  s2=app.$('.dx-tool-select'); s2.value=daily.id; s2.dispatchEvent(new app.w.Event('change',{bubbles:true})); await app.flush(); await app.flush();
  await app.click(app.dlgButton('不保存')); await app.flush(); await app.flush();
  assert.equal(ctrl.state.current.sidebar,daily.id); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,false); assert.equal(app.visible(app.sidebarEntry('视觉创作')),true); assert.equal(app.$('.dx-tool-select').value,daily.id);
});
console.log('PASS layout picker: switching layouts from the tools row keeps the picker in sync');

// 5. Drop labels: in the middle of an entry means a new group, onto a group means put inside; both clear afterwards.
await withApp({},async app=>{ const {ctrl}=app;
  await app.rightClick(app.sidebarEntry('技能中心')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'工具箱'});
  const did=ctrl.state.layouts.find(l=>l.id===ctrl.state.current.sidebar).sidebar.drawers[0].id; const row=drawerRow(app,did); assert.ok(row);
  await openEdit(app);
  const src=app.sidebarEntry('视觉创作'); let h=await hover(app,src,app.sidebarEntry('插件'));
  assert.equal(h.over.defaultPrevented,true); assert.equal(h.label,'松手新建分组'); assert.equal(h.into,true);
  await app.flush(); assert.equal(app.sidebarEntry('插件').hasAttribute('data-dx-drop-label'),false); assert.equal(app.sidebarEntry('插件').classList.contains('dx-drop-into'),false);
  h=await hover(app,src,app.$('.dx-drawer-row')); assert.equal(h.label,'收进「工具箱」'); assert.equal(h.into,true);
  await app.flush(); assert.equal(app.$('.dx-drawer-row').hasAttribute('data-dx-drop-label'),false);
});
console.log('PASS drop labels: new group and put-in-group targets say what will happen');

// 6. The settings page uses plain words and none of the old ones.
await withApp({},async app=>{ await app.mountSection(); const text=app.$('[data-dx-config]').textContent;
  for(const s of ['总开关','哪些地方可以整理','左侧栏的「整理」按钮','默认布局','恢复默认宽度']) assert.ok(text.includes(s),'wording present: '+s);
  for(const s of ['总闸','四扇门','宿主原样','抽屉','钉住','放弃改动']) assert.equal(text.includes(s),false,'old wording gone: '+s);
});
console.log('PASS wording: the settings page speaks plain words');
