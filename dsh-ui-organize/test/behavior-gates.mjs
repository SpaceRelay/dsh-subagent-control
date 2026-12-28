/* Offline behavioral checks: master switch, four entry gates, all-off recovery. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,submitDialog,menu,drawerRow,openEdit,toolbar} from './helpers.mjs';
let allOffSnap=null; async function reloadGateCheck(snap){ await withApp({storage:snap},async app=>{ const {ctrl}=app; assert.equal(ctrl.state.master,true,'re-enable wakes master'); assert.equal(ctrl.state.needsReenable,false); assert.equal(ctrl.state.gates.page,true); for(const k of ['sidebar','settings','context']) assert.equal(ctrl.state.gates[k],false); assert.equal(stored(app).gates.page,true); assert.equal(app.$('.dx-tidy-btn'),null); assert.equal(app.$('.dx-gear-trigger'),null); assert.equal(app.$('.dx-resize-handle').className.includes('dx-resize-handle'),true); assert.equal(app.sidebar.style.width,'260px','custom width survives'); assert.equal(app.visible(app.sidebarEntry(K)),false,'hidden survives'); assert.ok(app.$('.dx-drawer-row')); assert.equal(app.visible(app.settingsEntry('界面整理')),true); await app.rightClick(app.sidebarEntry('插件')); assert.equal(app.$('.dx-menu-item'),null,'context stays off after re-enable'); await app.mountSection(); const s=sw(app,'左侧栏的「整理」按钮'); assert.equal(s.getAttribute('aria-checked'),'false'); await app.click(s); assert.equal(ctrl.state.gates.sidebar,true); assert.ok(app.$('.dx-tidy-btn'),'can reopen individually from config'); }); }
console.log('reload helper ready');
const K='视觉创作', ID='panel:'+K;
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const sw=(app,label)=>{const n=app.$$('[role=switch]',app.$('[data-dx-config]')).find(x=>x.getAttribute('aria-label')===label);assert.ok(n,'switch '+label);return n;};
const gateLabels={'sidebar':'左侧栏的「整理」按钮','settings':'设置右上角的铅笔','context':'右键菜单','page':'这里的配置页'};

await withApp({},async app=>{ const {ctrl,fns}=app;
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来'); await app.rightClick(app.sidebarEntry('技能中心')); await menu(app,'置顶');
  await app.rightClick(app.sidebarEntry('插件市场')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'栏目',icon:'folder',color:'#4C9A8A'});
  fns.setCustomWidth(ctrl,260); await app.flush(); assert.equal(app.sidebar.style.width,'260px');
  await app.mountSection(); assert.ok(app.$('[data-dx-config]'));
  // Each entry-point switch has its own effect; closing only removes that handle.
  assert.ok(app.$('.dx-tidy-btn')); await app.click(sw(app,gateLabels.sidebar)); assert.equal(ctrl.state.gates.sidebar,false); assert.equal(ctrl.state.master,true); assert.equal(app.$('.dx-tidy-btn'),null); assert.ok(app.$('.dx-gear-trigger'));
  await app.click(sw(app,gateLabels.settings)); assert.equal(ctrl.state.gates.settings,false); assert.equal(app.$('.dx-gear-trigger'),null); assert.ok(app.$('.dx-resize-handle'));
  await app.rightClick(app.sidebarEntry('插件')); assert.ok(app.$('.dx-menu-item'),'context menu available while its gate is on'); app.doc.body.dispatchEvent(new app.w.Event('pointerdown',{bubbles:true})); await app.flush(); assert.equal(app.$('.dx-menu'),null);
  await app.click(sw(app,gateLabels.context)); assert.equal(ctrl.state.gates.context,false); await app.rightClick(app.sidebarEntry('插件')); assert.equal(app.$('.dx-menu-item'),null,'closed context gate means no normal right-click menu');
  assert.equal(ctrl.state.master,true); assert.equal(app.visible(app.settingsEntry('界面整理')),true);
  const before=structuredClone(ctrl.state.layouts); const gateClick=sw(app,gateLabels.page); gateClick.dispatchEvent(new app.w.MouseEvent('click',{bubbles:true,cancelable:true})); await app.flush();
  assert.equal(ctrl.state.gates.page,false); assert.equal(ctrl.state.master,false); assert.equal(ctrl.state.needsReenable,true); assert.ok(app.$('.dx-mask'),'closing the last gate explains what happened'); assert.equal(app.$('.dx-dialog-title').textContent,'所有入口都关了');
  await app.click(button(app,app.$('.dx-mask'),'知道了'));
  assert.equal(app.sidebar.getAttribute('data-dx-flat'),null); assert.equal(app.$('.dx-tidy-btn'),null); assert.equal(app.$('.dx-gear-trigger'),null); assert.equal(app.$('.dx-resize-handle'),null); assert.equal(app.$('.dx-drawer-row'),null); assert.equal(app.$('.dx-hidden-pile'),null);
  assert.equal(app.visible(app.sidebarEntry(K)),true,'temporarily reverted hidden entry'); assert.equal(app.visible(app.sidebarEntry('技能中心')),true); assert.equal(app.sidebar.style.width,'280px','host width restored');
  for(const e of ctrl.sidebar.entries) if(e.zone==='main'){assert.equal(e.node.style.order,''); assert.equal(e.node.style.display,'');}
  // Turning the master off did not erase the saved layout or preferences.
  assert.deepEqual(stored(app).layouts,before); assert.equal(ctrl.state.layouts.find(l=>l.id===ctrl.state.current.sidebar).sidebar.entries[ID].hidden,true);
  assert.equal(stored(app).master,false); assert.equal(stored(app).needsReenable,true); allOffSnap=stored(app);
});
console.log('PASS gates: each handle independent, last gate disables and explains, state retained');
await reloadGateCheck(allOffSnap);
console.log('PASS gates: re-enable opens only the config page, keeping layout/width/drawers');
