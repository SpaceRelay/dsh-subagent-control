/* Offline compatibility regressions for the DSH 0.4.x client DOM. These tests exercise real DOM ownership
   and React-like attribute rewrites in jsdom; they do not launch the desktop GUI. */
import assert from 'node:assert/strict';
import {makeApp,targetSidebarFixture,targetSettingsFixture} from './harness.mjs';
import {stored,clean} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const entryId=(s,kind,label)=>{const m=Object.values(s.map).find(x=>x.kind===kind&&x.row&&x.row.getAttribute('aria-label')===label);assert.ok(m,'missing '+kind+' '+label);return m.id;};
const gridId='dx-ui-organize-host-grid';
const rootWidthRule=(value,rest)=>'grid-template-columns:'+value+'px '+rest+'!important';

await withApp({targetHost:true},async app=>{
  const {ctrl,doc,w}=app;
  assert.equal(ctrl.sidebar.ok,true); assert.equal(ctrl.sidebar.prefix,'hHd-Xa'); assert.equal(ctrl.settings.ok,true); assert.equal(ctrl.settings.prefix,'VOzbGW'); assert.equal(ctrl.warnings.length,0);
  assert.equal(ctrl.sidebar.hostFrame,doc.querySelector('.frame')); assert.equal(ctrl.sidebar.drawer,false);
  assert.equal(ctrl.settings.overlay,doc.querySelector('.VOzbGW_overlay')); assert.ok(app.$('.VOzbGW_navList.dx-settings-nav'));
  for(const label of ['对话','插件','自动化任务','技能']){assert.ok(entryId(ctrl.sidebar,'panel',label));}
  assert.ok(ctrl.sidebar.map['panel:more']); assert.ok(ctrl.sidebar.map['area:workspaces']); assert.ok(ctrl.sidebar.map['top:brand']); assert.ok(ctrl.sidebar.map['top:toggle']); assert.ok(Object.values(ctrl.sidebar.map).some(m=>m.box==='new')); assert.equal(ctrl.sidebar.entries.filter(m=>m.kind==='panel').length,4);
  assert.deepEqual(Object.keys(ctrl.settings.map).sort(),['nav:模型','nav:通用设置','nav:账号与余额','t:page:ui-organize'].sort()); assert.equal(ctrl.settings.map['t:page:ui-organize'].own,true); assert.ok(app.settingsEntry('界面整理').hasAttribute('data-dx-own-page'));
  const plugin=entryId(ctrl.sidebar,'panel','插件'), automation=entryId(ctrl.sidebar,'panel','自动化任务');
  app.fns.setEntryHidden(ctrl,'sidebar',plugin,true); await app.flush(); assert.equal(app.visible(app.sidebarEntry('插件')),false); assert.equal(stored(app).layouts[0].sidebar.entries[plugin].hidden,true,plugin);
  app.fns.togglePinAction(ctrl,'sidebar',automation,true); await app.flush(); assert.equal(app.visible(app.sidebarEntry('自动化任务')),true); assert.equal(app.sidebarEntry('自动化任务').style.getPropertyPriority('order'),'important');
  app.fns.setEntryHidden(ctrl,'settings','nav:模型',true); await app.flush(); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(stored(app).layouts[0].settings.entries['nav:模型'].hidden,true);
  await app.mountSection(); assert.ok(app.$('[data-dx-config]')); assert.equal(app.$('[data-dx-config] input[type=number]').value,'280');
  assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host: discovers new sidebar/settings hashes, owns actions and settings row, hides and pins live nodes');

await withApp({targetHost:true,beforeBoot:w=>{Object.defineProperty(w,'innerWidth',{value:1280,configurable:true});}},async app=>{
  const {ctrl,doc,w}=app; const root=app.sidebar, frame=doc.querySelector('.frame'), sheet=()=>doc.getElementById(gridId);
  const original='minmax(0px, 1fr) minmax(0px, 0px)';
  assert.equal(ctrl.hostCaptured,true); assert.equal(ctrl.hostDefaultWidth,280); assert.equal(ctrl.hostRawWidth,'280px'); assert.equal(ctrl.effectiveWidth,280);
  let handle=app.$('.dx-resize-handle'); assert.ok(handle); assert.equal(handle.parentElement,root); assert.ok(handle.classList.contains('dx-inside-handle')); assert.equal(sheet(),null); assert.equal(frame.hasAttribute('data-dx-host-frame'),false); assert.equal(root.hasAttribute('data-dx-host-width'),false);
  await app.mountSection();
  app.fns.setCustomWidth(ctrl,333); await app.flush();
  assert.equal(stored(app).layouts[0].width,333); assert.equal(ctrl.effectiveWidth,333); assert.equal(root.style.width,'333px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.equal(root.getAttribute('data-dx-host-width'),'active'); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom');
  assert.equal(ctrl.hostGridActive,true); assert.equal(ctrl.hostGridFrame,frame); assert.ok(sheet()&&sheet().isConnected); const expectedRule='[data-dx-host-frame="dx-organize-custom"]{grid-template-columns:333px '+original+'!important;transition:none!important}[data-dx-host-frame="dx-organize-custom"]>[data-side="sidebar"]{display:none!important}[data-dx-host-frame="dx-organize-custom"] [data-dx-host-width]{width:333px!important}';
  assert.equal(sheet().textContent,expectedRule); assert.equal(frame.style.gridTemplateColumns,'280px '+original,'native inline tracks are not rewritten by the plugin');
  // Opening the native right bar rewrites the frame's other two tracks from React. The next frame copies them verbatim and keeps the chosen sidebar width.
  const withRight='minmax(400px, 1fr) minmax(0px, 420px)'; frame.style.gridTemplateColumns='280px '+withRight; await app.flush();
  assert.equal(ctrl.effectiveWidth,333); assert.equal(root.style.width,'333px'); assert.ok(sheet().textContent.includes('grid-template-columns:333px '+withRight+'!important')); assert.equal(frame.style.gridTemplateColumns,'280px '+withRight); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom');
  // The host rewrites its own first track too (window or panel change); the saved width still wins in our stylesheet.
  frame.style.gridTemplateColumns='260px '+withRight; await app.flush(); assert.ok(sheet().textContent.includes('grid-template-columns:333px '+withRight+'!important')); assert.equal(root.style.width,'333px');
  app.fns.setCustomWidth(ctrl,99999); await app.flush(); const max=Math.min(Math.max(120,w.innerWidth-360),w.innerWidth-400-420); assert.equal(max,460); assert.equal(stored(app).layouts[0].width,max); assert.equal(ctrl.effectiveWidth,max); assert.ok(sheet().textContent.includes('grid-template-columns:'+max+'px '+withRight+'!important'));
  app.fns.setCustomWidth(ctrl,2); await app.flush(); assert.equal(ctrl.effectiveWidth,120); assert.ok(sheet().textContent.includes('grid-template-columns:120px '+withRight+'!important'));
  app.fns.resetWidthToHost(ctrl); await app.flush(); assert.equal(stored(app).layouts[0].width,null); assert.equal(ctrl.effectiveWidth,280); assert.equal(root.style.width,'280px'); assert.equal(root.style.getPropertyPriority('width'),''); assert.equal(root.hasAttribute('data-dx-host-width'),false); assert.equal(frame.hasAttribute('data-dx-host-frame'),false); assert.equal(sheet(),null); assert.equal(ctrl.hostGridActive,false); assert.equal(frame.style.gridTemplateColumns,'260px '+withRight,'reset leaves the host tracks exactly as the host wrote them'); handle=app.$('.dx-resize-handle'); assert.ok(handle); assert.ok(handle.classList.contains('dx-inside-handle'));
  assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host width: CSS rule carries the native right bar tracks, bounds clamp, reset clears only plugin tracks');

await withApp({targetHost:true,beforeBoot:w=>{Object.defineProperty(w,'innerWidth',{value:1280,configurable:true});}},async app=>{
  const {ctrl,doc,w}=app; const root=app.sidebar, frame=doc.querySelector('.frame'), sheet=()=>doc.getElementById(gridId), col=doc.querySelector('.rightbarCol');
  app.fns.setCustomWidth(ctrl,333); await app.flush(); assert.equal(ctrl.effectiveWidth,333); assert.ok(sheet().textContent.includes('grid-template-columns:333px minmax(0px, 1fr) minmax(0px, 0px)!important'));
  await app.mountSection(); const range=app.$('.dx-range'); assert.equal(range.max,'920');
  // The host opens a 576px right panel at the default 280px sidebar. The plugin may use the free centre slack, but cannot squeeze that track: the panel itself stays 576px wide.
  const normal='minmax(400px, 1fr) minmax(0px, 576px)'; col.innerHTML='<div class="panel" style="width:576px">right</div>'; frame.style.gridTemplateColumns='280px '+normal; await app.flush();
  assert.equal(ctrl.effectiveWidth,304); assert.equal(stored(app).layouts[0].width,333,'the saved preference is not overwritten by responsive clamping'); assert.equal(root.style.width,'304px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.ok(sheet().textContent.includes('grid-template-columns:304px '+normal+'!important')); assert.equal(frame.style.gridTemplateColumns,'280px '+normal,'native tracks and the panel width are untouched'); assert.equal(app.$('.dx-range').max,'304'); assert.equal(app.$('.dx-width-number').max,'304'); assert.equal(app.$('.dx-width-number').value,'304');
  // A wider frame gives back room; the preferred width takes effect as soon as it fits in full.
  frame.style.gridTemplateColumns='280px minmax(400px, 1fr) minmax(0px, 500px)'; await app.flush(); assert.equal(ctrl.effectiveWidth,333); assert.ok(sheet().textContent.includes('grid-template-columns:333px minmax(400px, 1fr) minmax(0px, 500px)!important')); assert.equal(app.$('.dx-range').max,'380');
  // Typing or dragging beyond the live limit clamps the painted width and respects the host's full right panel.
  app.fns.setCustomWidth(ctrl,800); await app.flush(); assert.equal(ctrl.effectiveWidth,380); assert.equal(stored(app).layouts[0].width,380); assert.ok(sheet().textContent.includes('grid-template-columns:380px minmax(400px, 1fr) minmax(0px, 500px)!important'));
  // A browser lays borders out in fractional CSS pixels; keep the integer sidebar inside the available budget.
  frame.getBoundingClientRect=()=>({width:1263.6}); frame.style.gridTemplateColumns='280px '+normal; await app.flush(); assert.equal(ctrl.effectiveWidth,287); assert.ok(sheet().textContent.includes('grid-template-columns:287px '+normal+'!important')); assert.equal(frame.style.gridTemplateColumns,'280px '+normal);
  // Restoring native width, collapsing, or closing the right panel never edits the host's template or panel.
  app.fns.resetWidthToHost(ctrl); await app.flush(); assert.equal(ctrl.effectiveWidth,280); assert.equal(root.style.getPropertyPriority('width'),''); assert.equal(sheet(),null); assert.equal(col.querySelector('.panel').style.width,'576px'); assert.equal(frame.style.gridTemplateColumns,'280px '+normal);
  assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host right panel: reserves its full width and centre minimum, updates live range, restores saved width on close');

await withApp({targetHost:true},async app=>{
  const {ctrl,doc}=app; let root=app.sidebar; const frame=doc.querySelector('.frame'), sheet=()=>doc.getElementById(gridId);
  app.fns.setCustomWidth(ctrl,322); await app.flush(); assert.equal(root.style.width,'322px');
  // React writes its own state back after a render: same node, ordinary inline width. The controller restores the preference without adding another rule/handle.
  root.style.setProperty('width','280px',''); await app.flush(); assert.equal(root.style.width,'322px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.equal(ctrl.effectiveWidth,322); assert.equal(doc.querySelectorAll('.dx-resize-handle').length,1); assert.equal(doc.querySelectorAll('#'+gridId).length,1); assert.ok(sheet().textContent.includes('grid-template-columns:322px minmax(0px, 1fr) minmax(0px, 0px)!important'));
  root.setAttribute('style','width: 280px;'); await app.flush(); assert.equal(root.style.width,'322px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.equal(root.getAttribute('data-dx-host-width'),'active'); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom'); assert.equal(ctrl.effectiveWidth,322);
  // Replacing the whole root is what the host can do on a layout change. Discovery, the handle and the rule follow the new node.
  const old=root, fresh=old.cloneNode(true); fresh.querySelectorAll('.dx-resize-handle').forEach(n=>n.remove()); fresh.className='hHd-Xa_root hHd-Xa_wide'; fresh.setAttribute('style','width: 280px'); old.replaceWith(fresh); await app.flush(); root=fresh;
  assert.equal(ctrl.sidebar.root,root); assert.equal(ctrl.sidebar.ok,true); assert.equal(ctrl.sidebar.prefix,'hHd-Xa'); assert.equal(root.style.width,'322px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.equal(ctrl.hostGridFrame,frame); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom'); assert.equal(root.getAttribute('data-dx-host-width'),'active'); assert.equal(doc.querySelectorAll('.dx-resize-handle').length,1); assert.equal(app.$('.dx-resize-handle').parentElement,root); assert.equal(old.querySelector('.dx-resize-handle'),null);
  assert.ok(Object.values(ctrl.sidebar.map).length>=11,'fresh nodes are rediscovered and rebound'); assert.ok(app.visible(app.sidebarEntry('插件')));
  // Collapsing is owned by the host's class token; our supplemental class follows it and the expanded width is temporarily released.
  root.classList.remove('hHd-Xa_wide'); root.classList.add('hHd-Xa_collapsed'); root.removeAttribute('style'); await app.flush();
  assert.equal(ctrl.sidebar.collapsed,true); assert.ok(root.classList.contains('dx-host-collapsed')); assert.equal(ctrl.effectiveWidth,280); assert.equal(root.style.getPropertyValue('width'),''); assert.equal(root.hasAttribute('data-dx-host-width'),false); assert.equal(frame.hasAttribute('data-dx-host-frame'),false); assert.equal(sheet(),null); assert.equal(ctrl.hostGridActive,false); assert.ok(app.$('.dx-resize-handle').classList.contains('dx-collapsed-handle'));
  root.classList.remove('hHd-Xa_collapsed'); root.classList.add('hHd-Xa_wide'); root.setAttribute('style','width: 280px;'); await app.flush();
  assert.equal(ctrl.sidebar.collapsed,false); assert.equal(root.classList.contains('dx-host-collapsed'),false); assert.equal(ctrl.effectiveWidth,322); assert.equal(root.style.width,'322px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.equal(root.getAttribute('data-dx-host-width'),'active'); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom'); assert.ok(sheet()&&sheet().textContent.includes('grid-template-columns:322px')); assert.equal(app.$('.dx-resize-handle').classList.contains('dx-collapsed-handle'),false);
  assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host rerenders: inline width resets, replaced root, collapse and expand all resync');

await withApp({targetHost:true},async app=>{
  const {ctrl,doc}=app; const root=app.sidebar, frame=doc.querySelector('.frame'), col=root.parentElement, sheet=()=>doc.getElementById(gridId);
  app.fns.setCustomWidth(ctrl,328); await app.flush(); assert.equal(root.style.width,'328px'); assert.ok(app.$('.dx-resize-handle')); assert.ok(sheet());
  // Narrow window: the host moves the sidebar into its drawer and takes ownership of both widths.
  frame.setAttribute('data-sidebar-drawer',''); root.setAttribute('role','dialog'); root.setAttribute('style','width: 280px'); col.style.width='280px'; await app.flush();
  assert.equal(ctrl.sidebar.drawer,true); assert.equal(ctrl.sidebar.ok,true); assert.equal(ctrl.effectiveWidth,280); assert.equal(app.$('.dx-resize-handle'),null); assert.equal(root.hasAttribute('data-dx-host-width'),false); assert.equal(frame.hasAttribute('data-dx-host-frame'),false); assert.equal(sheet(),null); assert.equal(ctrl.hostGridActive,false); assert.equal(root.style.getPropertyPriority('width'),''); assert.equal(root.style.width,'280px'); assert.equal(col.style.width,'280px','drawer column width belongs to the host');
  // A preference changed while drawer is open is remembered but not painted onto the overlay.
  app.fns.setCustomWidth(ctrl,340); await app.flush(); assert.equal(stored(app).layouts[0].width,340); assert.equal(ctrl.effectiveWidth,280); assert.equal(root.style.width,'280px'); assert.equal(root.style.getPropertyPriority('width'),''); assert.equal(app.$('.dx-resize-handle'),null); assert.equal(sheet(),null); assert.equal(frame.hasAttribute('data-dx-host-frame'),false);
  frame.removeAttribute('data-sidebar-drawer'); root.removeAttribute('role'); root.setAttribute('style','width: 280px;'); col.removeAttribute('style'); await app.flush();
  assert.equal(ctrl.sidebar.drawer,false); assert.equal(ctrl.hostGridFrame,frame); assert.equal(ctrl.effectiveWidth,340); assert.equal(root.style.width,'340px'); assert.equal(root.style.getPropertyPriority('width'),'important'); assert.equal(root.getAttribute('data-dx-host-width'),'active'); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom'); assert.ok(sheet()&&sheet().textContent.includes('grid-template-columns:340px minmax(0px, 1fr) minmax(0px, 0px)!important')); assert.equal(app.$('.dx-resize-handle').parentElement,root); assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host drawer: releases overlay width and tracks, hides handle, restores saved width after docking');

await withApp({targetHost:true},async app=>{
  const {ctrl,doc}=app; const root=app.sidebar, frame=doc.querySelector('.frame'), sheet=()=>doc.getElementById(gridId);
  app.fns.setCustomWidth(ctrl,318); await app.flush(); assert.ok(sheet()); assert.equal(root.style.width,'318px');
  await app.fns.toggleMasterAction(ctrl,false); await app.flush(); assert.equal(ctrl.state.master,false); assert.equal(sheet(),null); assert.equal(frame.hasAttribute('data-dx-host-frame'),false); assert.equal(root.hasAttribute('data-dx-host-width'),false); assert.equal(root.style.width,'280px'); assert.equal(root.style.getPropertyPriority('width'),''); assert.equal(app.$('.dx-resize-handle'),null); assert.equal(ctrl.hostGridActive,false);
  await app.fns.toggleMasterAction(ctrl,true); await app.flush(); assert.equal(ctrl.state.master,true); assert.equal(ctrl.effectiveWidth,318); assert.equal(root.style.width,'318px'); assert.ok(sheet()&&sheet().textContent.includes('grid-template-columns:318px minmax(0px, 1fr) minmax(0px, 0px)!important')); assert.equal(frame.getAttribute('data-dx-host-frame'),'dx-organize-custom'); assert.ok(app.$('.dx-resize-handle'));
  await app.dispose(); assert.equal(doc.getElementById(gridId),null); assert.equal(frame.hasAttribute('data-dx-host-frame'),false); assert.equal(root.hasAttribute('data-dx-width'),false); assert.equal(root.hasAttribute('data-dx-host-width'),false); assert.equal(root.style.width,'280px'); assert.equal(root.style.getPropertyPriority('width'),''); assert.equal(root.querySelector('.dx-resize-handle'),null); assert.equal(root.classList.contains('dx-host-collapsed'),false); assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host lifecycle: master off restores native width; on restores preference; dispose clears tracks, handle and markers');

await withApp({targetHost:true},async app=>{
  const {ctrl,doc,w}=app; assert.ok(app.$('.dx-gear-trigger')); await app.click(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.settings.on,true); app.fns.setEntryHidden(ctrl,'settings','nav:模型',true); await app.flush(); assert.equal(app.visible(app.settingsEntry('模型')),false);
  const close=app.$('.VOzbGW_close'); let hostClosed=0; close.addEventListener('click',()=>{hostClosed++;}); const ev=new w.MouseEvent('click',{bubbles:true,cancelable:true}); close.dispatchEvent(ev); assert.equal(ev.defaultPrevented,true); assert.equal(hostClosed,0); await app.flush(); assert.ok(app.dlgButton('保存')); await app.click(app.dlgButton('保存')); await app.flush(); assert.equal(hostClosed,1); assert.equal(ctrl.sessions.settings.on,false); assert.equal(ctrl.requestSettingsClose,true); assert.equal(stored(app).layouts[0].settings.entries['nav:模型'].hidden,true); assert.equal(app.visible(app.settingsEntry('模型')),false);
  // A second dirty session dismisses via Escape after Discard, using the new module hash for the close target.
  await app.click(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.settings.on,true); app.fns.setEntryHidden(ctrl,'settings','nav:通用设置',true); await app.flush(); assert.equal(app.visible(app.settingsEntry('通用设置')),false); const esc=new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}); doc.dispatchEvent(esc); assert.equal(esc.defaultPrevented,true); await app.flush(); assert.ok(app.dlgButton('不保存')); await app.click(app.dlgButton('不保存')); await app.flush(); assert.equal(hostClosed,2); assert.equal(ctrl.sessions.settings.on,false); assert.equal(app.visible(app.settingsEntry('通用设置')),true); assert.equal(stored(app).layouts[0].settings.entries['nav:通用设置'].hidden,false,'discard leaves the saved entry untouched'); assert.deepEqual(app.errors,[]);
});
console.log('PASS target-host settings: DOM-derived hashes guard close button and Escape, save/discard reach the native close target');
