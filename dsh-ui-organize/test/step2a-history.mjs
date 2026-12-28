/* Offline checks for the undo/redo stack: toasts, shortcuts, drafts, layout steps, the limit and the width drag. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,menu,openEdit,toolbar,drag,submitDialog} from './helpers.mjs';
const K='视觉创作', ID='panel:'+K, K2='技能中心', ID2='panel:'+K2, MKT='panel:插件市场', SID='nav:模型';
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
const section=(app)=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.sidebar);
const key=(app,k,mods)=>{ const ev=new app.w.KeyboardEvent('keydown',Object.assign({key:k,bubbles:true,cancelable:true},mods||{})); app.doc.dispatchEvent(ev); return ev; };
const undoBtn=(app)=>app.$('.dx-tools [data-dx-history="undo"]'), redoBtn=(app)=>app.$('.dx-tools [data-dx-history="redo"]');
const draft=(app)=>app.fns.arrangementOf(app.ctrl.sessions.sidebar.draft,'sidebar');

// 1. Normal mode: every action shows one toast carrying its own undo, and the shortcuts walk the same stack.
await withApp({},async app=>{ const {ctrl,fns}=app;
  assert.equal(fns.canUndo(ctrl),false); assert.equal(fns.canRedo(ctrl),false);
  assert.equal(key(app,'z',{ctrlKey:true}).defaultPrevented,false,'an empty stack is left to the host');
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来');
  assert.equal(section(app).sidebar.entries[ID].hidden,true); assert.equal(fns.canUndo(ctrl),true);
  assert.equal(app.$$('.dx-toast').length,1,'one action, one toast'); assert.equal(app.$$('.dx-toast-action').length,1);
  await app.rightClick(app.sidebarEntry(K2)); await menu(app,'置顶');
  assert.equal(section(app).sidebar.entries[ID2].pinned,true); assert.equal(app.$$('.dx-toast-action').length,2,'each action carries its own undo');
  await app.click(app.$('.dx-toast-action'));
  assert.equal(section(app).sidebar.entries[ID2].pinned,false,'the newest toast undoes the pin'); assert.equal(section(app).sidebar.entries[ID].hidden,true,'and leaves the earlier one alone');
  assert.ok(app.$('.dx-toast').textContent.includes('已撤销'));
  key(app,'z',{ctrlKey:true}); await app.flush();
  assert.equal(section(app).sidebar.entries[ID].hidden,false,'Ctrl+Z undoes the hide'); assert.equal(app.visible(app.sidebarEntry(K)),true);
  assert.equal(stored(app).layouts[0].sidebar.entries[ID].hidden,false,'and the storage agrees');
  key(app,'z',{ctrlKey:true,shiftKey:true}); await app.flush(); assert.equal(section(app).sidebar.entries[ID].hidden,true,'Ctrl+Shift+Z is redo too');
  key(app,'z',{ctrlKey:true}); await app.flush(); key(app,'y',{ctrlKey:true}); await app.flush(); assert.equal(section(app).sidebar.entries[ID].hidden,true,'Ctrl+Y brings it back');
  assert.equal(fns.canRedo(ctrl),true); key(app,'y',{ctrlKey:true}); await app.flush(); assert.equal(key(app,'y',{ctrlKey:true}).defaultPrevented,false,'an empty redo stack is left to the host');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: toast undo, Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z');

// 2. A text field keeps its own undo, and an open menu owns the keyboard.
await withApp({},async app=>{ const {ctrl,fns}=app; await app.mountSection();
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来'); assert.equal(fns.canUndo(ctrl),true);
  const num=app.$('[data-dx-config] input[type=number]'); assert.ok(num);
  const ev=new app.w.KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true}); num.dispatchEvent(ev); await app.flush();
  assert.equal(ev.defaultPrevented,false,'a text field keeps its own undo'); assert.equal(section(app).sidebar.entries[ID].hidden,true);
  await app.rightClick(app.sidebarEntry(K2)); assert.ok(ctrl.menuEl,'a menu is open');
  assert.equal(key(app,'z',{ctrlKey:true}).defaultPrevented,false,'an open menu keeps the shortcut');
  key(app,'Escape'); await app.flush(); assert.equal(ctrl.menuEl,null);
  assert.equal(section(app).sidebar.entries[ID].hidden,true); assert.equal(fns.canUndo(ctrl),true);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: shortcuts leave fields and menus alone');

// 3. Inside a draft the steps are quiet, the tools row walks them, and the saved layout only moves on 完成.
await withApp({},async app=>{ const {ctrl,fns}=app;
  await openEdit(app); assert.equal(undoBtn(app).disabled,true,'nothing to undo yet'); assert.equal(redoBtn(app).disabled,true);
  const home=section(app).sidebar.order.indexOf(ID);
  await drag(app,app.sidebarEntry(K),app.sidebarEntry('插件市场'),'before'); await app.flush();
  const moved=()=>draft(app).order.indexOf(ID)===draft(app).order.indexOf(MKT)-1;
  assert.equal(moved(),true,'the draft shows the move'); assert.equal(ctrl.sessions.sidebar.dirty,true); assert.equal(fns.canUndo(ctrl),true);
  assert.equal(app.$$('.dx-toast').length,0,'steps inside a draft stay quiet');
  await app.click(undoBtn(app)); assert.equal(moved(),false,'the tools-row undo takes the draft back'); assert.equal(ctrl.sessions.sidebar.dirty,false); assert.equal(redoBtn(app).disabled,false);
  assert.equal(section(app).sidebar.order.indexOf(ID),home,'the saved layout never moved');
  await app.click(redoBtn(app)); assert.equal(moved(),true,'and redo puts it back');
  await toolbar(app,'完成'); assert.equal(section(app).sidebar.order.indexOf(ID),section(app).sidebar.order.indexOf(MKT)-1,'saving keeps the move'); assert.equal(ctrl.sessions.sidebar.on,false);
  key(app,'z',{ctrlKey:true}); await app.flush();
  assert.equal(section(app).sidebar.order.indexOf(ID),home,'Ctrl+Z after saving takes the saved layout back'); assert.equal(stored(app).layouts[0].sidebar.order.indexOf(ID),home);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
// 3b. A thrown-away draft takes its own steps with it.
await withApp({},async app=>{ const {ctrl,fns}=app;
  await openEdit(app); await drag(app,app.sidebarEntry(K),app.sidebarEntry('插件市场'),'before'); await app.flush(); assert.equal(fns.canUndo(ctrl),true);
  await toolbar(app,'取消'); await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(fns.canUndo(ctrl),false,'a thrown-away draft takes its steps with it'); assert.equal(fns.canRedo(ctrl),false);
  assert.equal(section(app).sidebar.order.indexOf(ID),section(app).sidebar.order.indexOf(MKT)+2);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: quiet draft steps, tools row, save then undo, discard drops steps');

// 4. A layout-level action is one whole-state step.
await withApp({},async app=>{ const {ctrl,fns}=app; const n0=ctrl.state.layouts.length; const first=ctrl.state.current.sidebar;
  const p=fns.saveAsLayoutAction(ctrl); await app.flush(); await submitDialog(app,{name:'副本'}); await p; await app.flush();
  assert.equal(ctrl.state.layouts.length,n0+1); assert.equal(ctrl.state.current.sidebar,ctrl.state.layouts[n0].id); assert.equal(fns.canUndo(ctrl),true);
  key(app,'z',{ctrlKey:true}); await app.flush(); assert.equal(ctrl.state.layouts.length,n0,'the copy is gone again'); assert.equal(ctrl.state.current.sidebar,first);
  key(app,'y',{ctrlKey:true}); await app.flush(); assert.equal(ctrl.state.layouts.length,n0+1,'and comes back'); assert.equal(ctrl.state.current.sidebar,ctrl.state.layouts[n0].id);
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来'); assert.equal(fns.canRedo(ctrl),false,'a new step clears the redo stack');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: layout-level step, undo, redo, redo cleared by a new step');

// 5. The stack keeps the newest fifty steps.
await withApp({},async app=>{ const {ctrl,fns}=app;
  for(let i=0;i<55;i++) fns.setCustomWidth(ctrl,200+i);
  await app.flush();
  assert.equal(fns.historyOf(ctrl).undo.length,50,'the stack keeps the newest fifty steps'); assert.equal(fns.canRedo(ctrl),false);
  for(let i=0;i<50;i++) fns.undoStep(ctrl);
  await app.flush();
  assert.equal(section(app).width,204,'the oldest five steps are beyond reach'); assert.equal(fns.canUndo(ctrl),false);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: fifty-step limit');

// 6. One width drag is one step, and a cancelled drag records nothing.
await withApp({},async app=>{ const {ctrl,fns,w}=app; const handle=()=>app.$('.dx-resize-handle'); assert.ok(handle());
  const old=app.sidebar.getBoundingClientRect; app.sidebar.getBoundingClientRect=()=>({width:280,height:600,top:0,left:0,right:280,bottom:600});
  const down=(x)=>handle().dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,button:0,clientX:x}));
  const move=(x)=>w.dispatchEvent(new w.MouseEvent('pointermove',{bubbles:true,clientX:x}));
  try {
    down(280); for(const x of [300,320,340]){ move(x); await app.flush(); }
    assert.equal(fns.canUndo(ctrl),false,'dragging is not a step yet'); assert.equal(stored(app).layouts[0].width,null,'and writes nothing');
    w.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true,clientX:340})); await app.flush();
    assert.equal(section(app).width,340); assert.equal(fns.historyOf(ctrl).undo.length,1,'one drag is one step');
    key(app,'z',{ctrlKey:true}); await app.flush(); assert.equal(section(app).width,null,'undo takes the width back'); assert.equal(app.sidebar.style.width,'280px');
    key(app,'y',{ctrlKey:true}); await app.flush(); assert.equal(section(app).width,340);
    down(340); move(400); await app.flush(); w.dispatchEvent(new w.MouseEvent('pointercancel',{bubbles:true})); await app.flush();
    assert.equal(section(app).width,340); assert.equal(fns.historyOf(ctrl).undo.length,1,'a cancelled drag records nothing');
  } finally { app.sidebar.getBoundingClientRect=old; }
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: width drag is one step, cancelled drag none');

// 7. The settings column has its own steps.
await withApp({},async app=>{ const {ctrl,fns}=app;
  fns.setEntryHidden(ctrl,'settings',SID,true); await app.flush(); assert.equal(app.visible(app.settingsEntry('模型')),false);
  assert.equal(fns.canUndo(ctrl),true); assert.equal(app.$$('.dx-toast').length,1,'the settings column gets its own toast');
  key(app,'z',{ctrlKey:true}); await app.flush(); assert.equal(app.visible(app.settingsEntry('模型')),true,'and its own undo'); assert.equal(section(app).sidebar.entries[ID].hidden,false,'the sidebar is untouched');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS history: settings column steps');