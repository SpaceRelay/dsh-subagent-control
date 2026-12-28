/* Offline checks: reset current layout and factory reset. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,submitDialog} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
function byName(app,name){const l=app.ctrl.state.layouts.find(x=>x.name===name);assert.ok(l,'layout '+name+' in '+app.ctrl.state.layouts.map(x=>x.name));return l;}
function idFor(app,region,label){const m=Object.values(app.ctrl[region].map).find(x=>x.label===label);assert.ok(m,'entry '+label+' on '+region);return m.id;}
async function pickSelect(app,label,value){const sel=app.$('select[aria-label="'+label+'"]');assert.ok(sel,'select '+label);sel.value=value;sel.dispatchEvent(new app.w.Event('change',{bubbles:true}));await app.flush();}
async function confirmAction(app,fn,okLabel){const p=fn();await app.flush();assert.ok(app.$('.dx-mask'),'confirmation dialog open');await app.click(app.dlgButton(okLabel));await p;await app.flush();}
function assertPlain(arr){ for(const id of arr.known){const m=arr.entries[id];assert.equal(m.hidden,false,'entry '+id+' reset visible'); assert.equal(m.pinned,false,'entry '+id+' reset unpinned'); assert.equal(m.drawer,null,'entry '+id+' reset ordinary');} assert.equal(arr.drawers.length,0); assert.equal(arr.order.some(x=>x.startsWith('dr:')),false); }

await withApp({},async app=>{
  await app.mountSection(); const c=app.ctrl, f=app.fns; const originalId=c.state.current.sidebar;
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'日常'}); await p; await app.flush(); const daily=byName(app,'日常'), dailyId=daily.id;
  const pm=idFor(app,'sidebar','插件市场'), visual=idFor(app,'sidebar','视觉创作'), auto=idFor(app,'sidebar','自动化任务'), general=idFor(app,'settings','通用设置'), model=idFor(app,'settings','模型'), im=idFor(app,'settings','IM 机器人');
  f.setEntryHidden(c,'sidebar',pm,true); f.togglePinAction(c,'settings',general,true); f.setEntryHidden(c,'settings',im,true); await app.flush();
  p=f.openDrawerDialog(c,'sidebar',null,{entryId:visual}); await submitDialog(app,{name:'我的口袋',icon:'star',color:'#336699'}); await p; await app.flush();
  f.setCustomWidth(c,333); await app.flush(); const drawerId=daily.sidebar.drawers[0].id;
  assert.equal(daily.width,333); assert.equal(daily.sidebar.drawers[0].members[0],visual); assert.equal(app.visible(app.sidebarEntry('视觉创作')),true); assert.ok(app.$('.dx-drawer-row[data-dx-drawer="'+drawerId+'"]'));
  // Another layout that must survive both reset operations untouched.
  p=f.newBlankLayoutAction(c); await app.flush(); await submitDialog(app,{name:'留着的'}); await p; await app.flush(); const spare=byName(app,'留着的');
  f.setEntryHidden(c,'sidebar',auto,true); await app.flush(); f.setCustomWidth(c,250); await app.flush(); assert.equal(spare.width,250); assert.equal(spare.sidebar.entries[auto].hidden,true);
  await pickSelect(app,'正在用的布局',dailyId); assert.equal(c.state.current.sidebar,dailyId); assert.equal(daily.width,333);
  // Cancelling changes nothing.
  let reset=f.resetCurrentAction(c); await app.flush(); assert.ok(app.$('.dx-mask')); assert.ok(app.$('.dx-mask').textContent.includes('我的口袋')===false); await app.click(app.dlgButton('取消')); await reset; await app.flush();
  assert.equal(daily.width,333); assert.equal(daily.sidebar.entries[pm].hidden,true); assert.equal(daily.settings.entries[general].pinned,true); assert.equal(daily.sidebar.drawers.length,1); assert.equal(spare.width,250);
  // Reset in per-layout width mode restores entries and stored width, only for the current layout.
  await confirmAction(app,()=>f.resetCurrentAction(c),'重置当前布局');
  assert.equal(daily.width,null); assertPlain(daily.sidebar); assertPlain(daily.settings); assert.equal(daily.sidebar.entries[visual].drawer,null); assert.equal(app.visible(app.sidebarEntry('插件市场')),true); assert.equal(app.visible(app.sidebarEntry('视觉创作')),true); assert.equal(app.visible(app.settingsEntry('IM 机器人')),true); assert.equal(app.$('.dx-drawer-row'),null); assert.equal(c.effectiveWidth,280); assert.equal(app.sidebar.style.width,'280px');
  assert.equal(spare.width,250); assert.equal(spare.sidebar.entries[auto].hidden,true); assert.equal(byName(app,'默认布局').width,null); assert.equal(byName(app,'默认布局').sidebar.drawers.length,0); assert.equal(c.state.layouts.length,3); assert.equal(stored(app).layouts.find(x=>x.id===dailyId).width,null); assert.equal(stored(app).layouts.find(x=>x.id===spare.id).sidebar.entries[auto].hidden,true);
  // With one global width, resetting the current layout restores its entries and leaves width values alone.
  f.setCustomWidth(c,333); await app.flush(); assert.equal(daily.width,333);
  await app.click(app.$('[data-dx-config] input[type=radio][value=global]')); assert.equal(c.state.widthMode,'global'); assert.equal(stored(app).widthMode,'global'); assert.equal(c.state.globalWidth,null); assert.equal(c.effectiveWidth,280); assert.equal(daily.width,333);
  f.setCustomWidth(c,260); f.setEntryHidden(c,'sidebar',visual,true); f.togglePinAction(c,'settings',general,true); await app.flush(); assert.equal(c.state.globalWidth,260); assert.equal(daily.width,333); assert.equal(c.effectiveWidth,260); assert.equal(app.sidebar.style.width,'260px');
  await confirmAction(app,()=>f.resetCurrentAction(c),'重置当前布局');
  assertPlain(daily.sidebar); assertPlain(daily.settings); assert.equal(daily.width,333,'global reset spares layout-stored width'); assert.equal(c.state.globalWidth,260,'global width is not cleared'); assert.equal(c.state.widthMode,'global'); assert.equal(c.effectiveWidth,260); assert.equal(app.sidebar.style.width,'260px'); assert.equal(spare.width,250); assert.equal(spare.sidebar.entries[auto].hidden,true);
  await app.click(app.$('[data-dx-config] input[type=radio][value=layout]')); assert.equal(c.state.widthMode,'layout'); assert.equal(c.effectiveWidth,333); assert.equal(app.sidebar.style.width,'333px'); assert.equal(c.state.globalWidth,260,'dormant global value retained while following layouts');
  // Independent mode, different current names: reset both active layouts, leaving other names and prefs alone.
  await app.click(app.$('[data-dx-config] input[type=radio][value=independent]')); assert.equal(c.state.mode,'independent'); await pickSelect(app,'左侧栏正在用',originalId);
  const original=byName(app,'默认布局'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,dailyId); f.setEntryHidden(c,'sidebar',auto,true); await app.flush(); f.setCustomWidth(c,305); await app.flush(); assert.equal(original.width,305); assert.equal(original.sidebar.entries[auto].hidden,true); assert.equal(daily.width,333);
  assert.equal(c.effectiveWidth,305); assert.equal(app.visible(app.sidebarEntry('自动化任务')),false);
  reset=f.resetCurrentAction(c); await app.flush(); assert.ok(app.$('.dx-mask').textContent.includes('默认布局') && app.$('.dx-mask').textContent.includes('日常')); await app.click(app.dlgButton('重置当前布局')); await reset; await app.flush();
  assert.equal(original.width,null); assert.equal(daily.width,null); assertPlain(original.sidebar); assertPlain(original.settings); assertPlain(daily.sidebar); assertPlain(daily.settings); assert.equal(c.state.mode,'independent'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,dailyId); assert.equal(c.effectiveWidth,280); assert.equal(app.sidebar.style.width,'280px'); assert.equal(app.visible(app.sidebarEntry('自动化任务')),true); assert.equal(spare.width,250); assert.equal(spare.sidebar.entries[auto].hidden,true); assert.equal(c.state.globalWidth,260); assert.equal(stored(app).globalWidth,260);
});
console.log('PASS reset current: cancel, clears hidden/pin/drawer/width only for active layout, global width preserved, independent resets both active names only');

await withApp({},async app=>{
  await app.mountSection(); const c=app.ctrl, f=app.fns; const w=app.w; w.localStorage.setItem('host-plugin-pref','keep-me'); const originalId=c.state.current.sidebar;
  const pm=idFor(app,'sidebar','插件市场'), general=idFor(app,'settings','通用设置');
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'自定义'}); await p; await app.flush(); f.setEntryHidden(c,'sidebar',pm,true); f.togglePinAction(c,'settings',general,true); await app.flush(); f.setCustomWidth(c,318); f.toggleAskAction(c,false); f.setFutureAction(c,'remember'); f.setDrawersStartClosedAction(c,true); await app.flush();
  await app.click(app.$('[data-dx-config] input[type=radio][value=global]')); assert.equal(c.state.widthMode,'global'); assert.equal(c.state.globalWidth,null); f.setCustomWidth(c,242); await app.flush(); assert.equal(c.state.globalWidth,242); assert.equal(byName(app,'自定义').width,318);
  await f.toggleGateAction(c,'sidebar',false); await f.toggleGateAction(c,'context',false); await app.flush(); assert.equal(c.state.master,true); assert.equal(c.state.gates.sidebar,false); assert.equal(c.state.gates.context,false); assert.equal(app.$('.dx-tidy-btn'),null);
  const pkg=f.makeExportPackage(c,'current'); pkg.layouts[0].name='外来的布局'; pkg.layouts[0].width=237; f.importText(c,JSON.stringify(pkg)); await app.flush(); assert.equal(byName(app,'外来的布局').width,237); assert.equal(c.state.layouts.length,3);
  const before=stored(app); assert.equal(before.askOnDiscard,false); assert.equal(before.drawersStartClosed,true); assert.equal(before.futureNewEntries,'remember'); assert.equal(before.widthMode,'global'); assert.equal(before.gates.sidebar,false); assert.equal(before.globalWidth,242); assert.equal(before.layouts.length,3);
  let reset=f.factoryResetAction(c); await app.flush(); assert.ok(app.$('.dx-mask')); await app.click(app.dlgButton('取消')); await reset; await app.flush();
  assert.deepEqual(stored(app),before,'cancelling factory reset keeps every stored setting'); assert.equal(c.state.layouts.length,3); assert.equal(c.state.gates.sidebar,false); assert.equal(app.$('.dx-tidy-btn'),null);
  await confirmAction(app,()=>f.factoryResetAction(c),'全部恢复出厂');
  const s=c.state, saved=stored(app);
  assert.deepEqual(saved,JSON.parse(JSON.stringify(s)),'factory state persisted immediately');
  assert.equal(s.version,1); assert.equal(s.master,true); assert.deepEqual(JSON.parse(JSON.stringify(s.gates)),{sidebar:true,settings:true,context:true,page:true}); assert.equal(s.needsReenable,false); assert.equal(s.mode,'linked'); assert.equal(s.askOnDiscard,true); assert.equal(s.drawersStartClosed,false); assert.equal(s.futureNewEntries,'show'); assert.equal(s.widthMode,'layout'); assert.equal(s.globalWidth,null);
  assert.equal(s.layouts.length,1); assert.equal(s.layouts[0].id,originalId); assert.equal(s.layouts[0].name,'默认布局'); assert.equal(s.layouts[0].width,null); assertPlain(s.layouts[0].sidebar); assertPlain(s.layouts[0].settings); assert.equal(s.current.sidebar,originalId); assert.equal(s.current.settings,originalId);
  assert.equal(w.localStorage.getItem('host-plugin-pref'),'keep-me','unrelated Host storage untouched'); assert.equal(app.visible(app.sidebarEntry('插件市场')),true); assert.equal(app.visible(app.settingsEntry('通用设置')),true); assert.equal(app.sidebar.style.width,'280px'); assert.ok(app.$('.dx-tidy-btn'),'sidebar trigger returns'); assert.ok(app.$('.dx-gear-trigger'),'settings trigger returns'); assert.equal(c.effectiveWidth,280);
  // Fresh-edit capability after factory.
  await app.click(app.$('.dx-tidy-btn')); assert.equal(c.sessions.sidebar.on,true); assert.ok(app.$('.dx-finish-bar')); assert.equal(c.sessions.sidebar.dirty,false);
});
console.log('PASS factory reset: confirmation/cancel preserved all stored data, confirm clears layouts/import/prefs/gates/width, Host storage and native UI restored');
