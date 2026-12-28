/* Offline checks: named layouts, independent switching, new entries, reset/factory. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,openEdit,toolbar,submitDialog} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
function idFor(app,region,label){const m=Object.values(app.ctrl[region].map).find(x=>x.label===label);assert.ok(m,'entry '+label+' on '+region+' in '+Object.values(app.ctrl[region].map).map(x=>x.label));return m.id;}
function byName(app,name){const l=app.ctrl.state.layouts.find(x=>x.name===name);assert.ok(l,'layout '+name+' in '+app.ctrl.state.layouts.map(x=>x.name));return l;}
async function pickSelect(app,label,value){const sel=app.$('select[aria-label="'+label+'"]');assert.ok(sel,'select '+label);sel.value=value;sel.dispatchEvent(new app.w.Event('change',{bubbles:true}));await app.flush();}
function dialogButton(app,part){const b=app.$$('.dx-mask button').find(x=>x.textContent.trim().includes(part));assert.ok(b,'dialog button containing '+part+' in '+app.$$('.dx-mask button').map(x=>x.textContent));return b;}
async function confirmAction(app,fn,okLabel){const p=fn();await app.flush();assert.ok(app.$('.dx-mask'),'confirmation dialog open');await app.click(app.dlgButton(okLabel));await p;await app.flush();}

await withApp({},async app=>{
  await app.mountSection(); const c=app.ctrl, f=app.fns, w=app.w;
  const original=c.state.layouts[0], originalId=original.id;
  assert.equal(original.name,'默认布局'); assert.equal(c.state.current.sidebar,originalId);
  let lastDelete=f.deleteLayoutAction(c,originalId); await app.flush(); assert.ok(app.$('.dx-mask')); assert.equal(c.state.layouts.length,1); await app.click(app.dlgButton('知道了')); await lastDelete; assert.equal(c.state.layouts.length,1,'last layout is protected');
  await app.click(app.$$('[data-dx-config] button').find(b=>b.textContent.trim()==='把当前布置另存为新布局'));
  assert.ok(app.$('.dx-mask'),'save-as opens a name prompt'); await submitDialog(app,{name:'日常'});
  assert.equal(c.state.layouts.length,2); const daily=byName(app,'日常'); const dailyId=daily.id;
  assert.equal(c.state.current.sidebar,dailyId); assert.equal(c.state.current.settings,dailyId);
  assert.equal(daily.width,null); assert.deepEqual(Array.from(daily.sidebar.known),Array.from(original.sidebar.known));
  assert.deepEqual(Array.from(daily.sidebar.order),Array.from(original.sidebar.order));
  const pm=idFor(app,'sidebar','插件市场'), model=idFor(app,'settings','模型'), visual=idFor(app,'sidebar','视觉创作'), general=idFor(app,'settings','通用设置');
  f.setEntryHidden(c,'sidebar',pm,true); f.setEntryHidden(c,'settings',model,true); await app.flush(); f.setCustomWidth(c,320); await app.flush();
  assert.equal(app.visible(app.sidebarEntry('插件市场')),false); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(app.sidebar.style.width,'320px');
  assert.equal(stored(app).layouts.find(x=>x.id===dailyId).width,320); assert.equal(stored(app).layouts.find(x=>x.id===originalId).width,null);
  await pickSelect(app,'正在用的布局',originalId);
  assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,originalId);
  assert.equal(app.visible(app.sidebarEntry('插件市场')),true,'pristine layout restored'); assert.equal(app.visible(app.settingsEntry('模型')),true); assert.equal(c.effectiveWidth,280); assert.equal(app.sidebar.style.width,'280px');
  await pickSelect(app,'正在用的布局',dailyId);
  assert.equal(c.state.current.settings,dailyId); assert.equal(app.visible(app.sidebarEntry('插件市场')),false); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(c.effectiveWidth,320); assert.equal(app.sidebar.style.width,'320px');
  // Editing a named layout updates that same layout when saved, with live preview in between.
  await openEdit(app); await app.click(app.$('.dx-gear-trigger')); f.setEntryHidden(c,'sidebar',visual,true); f.togglePinAction(c,'settings',general,true); await app.flush();
  const draftDaily=c.sessions.sidebar.draft.layouts.find(x=>x.id===dailyId); const draftSettingsDaily=c.sessions.settings.draft.layouts.find(x=>x.id===dailyId);
  assert.equal(draftDaily.sidebar.entries[visual].hidden,true); assert.equal(draftSettingsDaily.settings.entries[general].pinned,true); assert.equal(daily.sidebar.entries[visual].hidden,false); assert.equal(daily.settings.entries[general].pinned,false,'persisted layout not touched while drafting');
  await toolbar(app,'完成'); assert.equal(c.sessions.sidebar.on,false); assert.equal(c.sessions.settings.on,true,'the settings side is still tidying'); await app.click(button(app,app.$('.dx-finish-bar.dx-settings-finish'),'完成')); await app.flush(); assert.equal(c.sessions.settings.on,false); assert.equal(c.state.layouts.length,2); assert.equal(c.state.current.sidebar,dailyId);
  const savedDaily=byName(app,'日常'); assert.equal(savedDaily.width,320); assert.equal(savedDaily.sidebar.entries[visual].hidden,true); assert.equal(savedDaily.settings.entries[general].pinned,true);
  assert.equal(stored(app).layouts.find(x=>x.id===dailyId).sidebar.entries[visual].hidden,true); assert.equal(stored(app).layouts.find(x=>x.id===dailyId).settings.entries[general].pinned,true);
  await pickSelect(app,'正在用的布局',originalId); assert.equal(app.visible(app.sidebarEntry('视觉创作')),true); assert.equal(byName(app,'日常').settings.entries[general].pinned,true);
  await pickSelect(app,'正在用的布局',dailyId); assert.equal(app.visible(app.sidebarEntry('视觉创作')),false);
  // A new layout starts from Host defaults, not from the current customised one.
  let p=f.newBlankLayoutAction(c); await app.flush(); await submitDialog(app,{name:'空手起'}); await p; await app.flush();
  const empty=byName(app,'空手起'); assert.equal(c.state.layouts.length,3); assert.equal(c.state.current.sidebar,empty.id); assert.equal(empty.width,null);
  assert.equal(app.visible(app.sidebarEntry('视觉创作')),true); assert.equal(app.visible(app.sidebarEntry('插件市场')),true); assert.equal(app.visible(app.settingsEntry('模型')),true); assert.equal(app.sidebar.style.width,'280px');
  // Rename: your own name is allowed, a collision receives a suffix.
  p=f.renameLayoutAction(c,empty.id); await app.flush(); await submitDialog(app,{name:'日常'}); await p; await app.flush(); assert.equal(byName(app,'日常').id,dailyId); assert.equal(byName(app,'日常 2').id,empty.id);
  p=f.renameLayoutAction(c,empty.id); await app.flush(); await submitDialog(app,{name:'周末'}); await p; await app.flush(); assert.equal(byName(app,'周末').id,empty.id); assert.equal(c.state.current.sidebar,empty.id);
  // Delete cancelled then confirmed; the active slot falls back to an existing layout.
  let dp=f.deleteLayoutAction(c,empty.id); await app.flush(); await app.click(app.dlgButton('取消')); await dp; await app.flush(); assert.equal(c.state.layouts.length,3);
  await confirmAction(app,()=>f.deleteLayoutAction(c,empty.id),'删除'); assert.equal(c.state.layouts.length,2); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,originalId); assert.equal(app.visible(app.sidebarEntry('视觉创作')),true);
  await pickSelect(app,'正在用的布局',dailyId); assert.equal(c.state.current.sidebar,dailyId); assert.equal(app.visible(app.sidebarEntry('视觉创作')),false);
  const snapshot=stored(app);
  await app.dispose();
  const reloaded=await makeApp({storage:snapshot}); try{ assert.equal(reloaded.ctrl.state.layouts.length,2); assert.equal(byName(reloaded,'日常').width,320); assert.equal(reloaded.ctrl.state.current.sidebar,dailyId); assert.equal(reloaded.visible(reloaded.sidebarEntry('插件市场')),false); assert.equal(reloaded.visible(reloaded.sidebarEntry('视觉创作')),false); assert.equal(reloaded.sidebar.style.width,'320px'); clean(reloaded); } finally{ await reloaded.dispose(); }
});
console.log('PASS layouts: initial protected, copy-as-new, live draft save updates current name, switch restores, new blank, collision suffix, rename, delete, reload');

await withApp({},async app=>{
  await app.mountSection(); const c=app.ctrl, f=app.fns;
  const originalId=c.state.current.sidebar; f.setCustomWidth(c,310); await app.flush();
  const pm=idFor(app,'sidebar','插件市场'), model=idFor(app,'settings','模型'), general=idFor(app,'settings','通用设置'), im=idFor(app,'settings','IM 机器人');
  f.setEntryHidden(c,'sidebar',pm,true); await app.flush();
  await app.click(app.$('[data-dx-config] input[type=radio][value=independent]')); assert.equal(c.state.mode,'independent'); assert.equal(stored(app).mode,'independent'); assert.equal(c.state.current.sidebar,originalId); assert.ok(app.$('select[aria-label="左侧栏正在用"]')); assert.ok(app.$('select[aria-label="设置左列正在用"]'));
  let p=f.newBlankLayoutAction(c); await app.flush(); await submitDialog(app,{name:'专注'}); await p; await app.flush(); const focus=byName(app,'专注');
  assert.equal(c.state.current.sidebar,focus.id); assert.equal(c.state.current.settings,focus.id); assert.equal(app.visible(app.sidebarEntry('插件市场')),true); assert.equal(c.effectiveWidth,280);
  f.setEntryHidden(c,'settings',model,true); f.togglePinAction(c,'settings',general,true); await app.flush(); f.setCustomWidth(c,220); await app.flush();
  await pickSelect(app,'左侧栏正在用',originalId);
  assert.equal(c.state.mode,'independent'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,focus.id,'switching sidebar leaves settings alone');
  assert.equal(app.visible(app.sidebarEntry('插件市场')),false); assert.equal(app.visible(app.settingsEntry('模型')),false,'settings still shows its own layout'); assert.equal(c.effectiveWidth,310,'width follows active sidebar layout'); assert.equal(app.sidebar.style.width,'310px');
  assert.equal(byName(app,'专注').width,220); assert.equal(app.$('select[aria-label="左侧栏正在用"]').value,originalId); assert.equal(app.$('select[aria-label="设置左列正在用"]').value,focus.id);
  // Saving a draft while only settings uses 专注 changes that layout, not the other side.
  await app.click(app.$('.dx-gear-trigger')); f.setEntryHidden(c,'settings',im,true); await app.flush(); assert.equal(app.visible(app.settingsEntry('IM 机器人')),false); assert.equal(byName(app,'专注').settings.entries[im].hidden,false); await app.click(button(app,app.$('.dx-finish-bar.dx-settings-finish'),'完成'));
  assert.equal(byName(app,'专注').settings.entries[im].hidden,true); assert.equal(app.visible(app.sidebarEntry('插件市场')),false,'sidebar draft was not changed'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,focus.id);
  await pickSelect(app,'左侧栏正在用',focus.id); assert.equal(c.state.current.settings,focus.id); assert.equal(c.effectiveWidth,220); assert.equal(app.visible(app.sidebarEntry('插件市场')),true); assert.equal(app.visible(app.settingsEntry('模型')),false); await pickSelect(app,'左侧栏正在用',originalId);
  // Converting to linked is a choice when the names differ. Cancel restores the real radio and changes nothing.
  const linkedRadio=()=>app.$('[data-dx-config] input[type=radio][value=linked]');
  await app.click(linkedRadio()); assert.ok(app.$('.dx-mask')); assert.ok(dialogButton(app,'以左侧栏为准')); assert.ok(dialogButton(app,'以设置左列为准')); assert.ok(dialogButton(app,'把两边当前的布置合成'));
  await app.click(app.dlgButton('取消')); assert.equal(c.state.mode,'independent'); assert.equal(linkedRadio().checked,false); assert.equal(app.$('[data-dx-config] input[type=radio][value=independent]').checked,true); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,focus.id);
  await app.click(linkedRadio()); await app.click(dialogButton(app,'以左侧栏为准')); assert.equal(c.state.mode,'linked'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,originalId); assert.equal(stored(app).current.settings,originalId); assert.equal(app.visible(app.settingsEntry('模型')),true,'settings follows sidebar original'); assert.equal(c.effectiveWidth,310); assert.equal(byName(app,'专注').settings.entries[model].hidden,true,'other layout retained');
  // Independent again, switch only settings to 专注, then let settings lead.
  await app.click(app.$('[data-dx-config] input[type=radio][value=independent]')); assert.ok(!app.$('.dx-mask')); await pickSelect(app,'设置左列正在用',focus.id); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,focus.id);
  await app.click(linkedRadio()); await app.click(dialogButton(app,'以设置左列为准')); assert.equal(c.state.mode,'linked'); assert.equal(c.state.current.settings,focus.id); assert.equal(c.state.current.sidebar,focus.id); assert.equal(app.visible(app.sidebarEntry('插件市场')),true); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(c.effectiveWidth,220); assert.equal(byName(app,'默认布局').width,310);
  // Independent once more, with two different names, then combine both visible arrangements into a new named layout.
  await app.click(app.$('[data-dx-config] input[type=radio][value=independent]')); await pickSelect(app,'左侧栏正在用',originalId); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,focus.id);
  await app.click(linkedRadio()); await app.click(dialogButton(app,'把两边当前的布置合成')); assert.ok(app.$('.dx-mask form'),'second prompt asks for name'); await app.click(app.dlgButton('取消')); assert.equal(c.state.mode,'independent'); assert.equal(c.state.layouts.length,2); assert.equal(linkedRadio().checked,false); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,focus.id);
  await app.click(linkedRadio()); await app.click(dialogButton(app,'把两边当前的布置合成')); await submitDialog(app,{name:'合体'}); const merged=byName(app,'合体');
  assert.equal(c.state.layouts.length,3); assert.equal(c.state.mode,'linked'); assert.equal(c.state.current.sidebar,merged.id); assert.equal(c.state.current.settings,merged.id); assert.equal(merged.width,310);
  assert.equal(merged.sidebar.entries[pm].hidden,true); assert.equal(merged.settings.entries[model].hidden,true); assert.equal(merged.settings.entries[general].pinned,true); assert.equal(merged.settings.entries[im].hidden,true);
  assert.equal(byName(app,'默认布局').settings.entries[model].hidden,false); assert.equal(byName(app,'默认布局').settings.entries[general].pinned,false); assert.equal(byName(app,'专注').settings.entries[model].hidden,true); assert.equal(byName(app,'专注').settings.entries[general].pinned,true); assert.equal(byName(app,'专注').width,220);
  assert.equal(app.visible(app.sidebarEntry('插件市场')),false); assert.equal(app.visible(app.settingsEntry('模型')),false); assert.equal(c.effectiveWidth,310);
  // Same current name after merging: switching modes is immediate in either direction.
  await app.click(app.$('[data-dx-config] input[type=radio][value=independent]')); assert.equal(c.state.mode,'independent'); assert.ok(!app.$('.dx-mask')); await app.click(linkedRadio()); assert.equal(c.state.mode,'linked'); assert.ok(!app.$('.dx-mask')); assert.equal(c.state.current.sidebar,merged.id);
});
console.log('PASS independent: per-side switches and saves, cancel rollback, follow sidebar/settings, merge both into new, direct toggle when names match');

await withApp({},async app=>{
  await app.mountSection(); const c=app.ctrl, f=app.fns; const originalId=c.state.current.sidebar;
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'新一套'}); await p; await app.flush(); const fresh=byName(app,'新一套');
  const list=app.$('.wtg9ga_panelList'); const pe=app.doc.createElement('div'); pe.className='wtg9ga_panelEntry'; pe.innerHTML='<button class="wtg9ga_panelRow" aria-label="新来的插件"><span>新来的插件</span></button>'; list.insertBefore(pe,list.lastElementChild);
  const nav=app.$('.AnXs9G_navList'); const cell=app.doc.createElement('button'); cell.type='button'; cell.className='AnXs9G_navCell'; cell.innerHTML='<span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">新来的设置</span>'; nav.insertBefore(cell,app.settingsEntry('界面整理'));
  f.renderAll(c); assert.equal(c.state.futureNewEntries,'show');
  const newSide=idFor(app,'sidebar','新来的插件'), newSet=idFor(app,'settings','新来的设置');
  assert.ok(fresh.sidebar.known.includes(newSide)); assert.ok(fresh.settings.known.includes(newSet)); assert.equal(app.visible(app.sidebarEntry('新来的插件')),true); assert.equal(app.visible(app.settingsEntry('新来的设置')),true); assert.ok(!byName(app,'默认布局').sidebar.known.includes(newSide),'old layout has not met it yet');
  f.setEntryHidden(c,'sidebar',newSide,true); f.setEntryHidden(c,'settings',newSet,true); await app.flush(); assert.equal(app.visible(app.sidebarEntry('新来的插件')),false); assert.equal(app.visible(app.settingsEntry('新来的设置')),false);
  await pickSelect(app,'正在用的布局',originalId); assert.ok(byName(app,'默认布局').sidebar.known.includes(newSide)); assert.ok(byName(app,'默认布局').settings.known.includes(newSet)); assert.equal(app.visible(app.sidebarEntry('新来的插件')),true,'default preference shows later entry in old layout'); assert.equal(app.visible(app.settingsEntry('新来的设置')),true);
  await pickSelect(app,'正在用的布局',fresh.id); assert.equal(app.visible(app.sidebarEntry('新来的插件')),false,'new layout still remembers hidden'); assert.equal(app.visible(app.settingsEntry('新来的设置')),false);
  const saved=stored(app); assert.equal(saved.futureNewEntries,'show'); assert.equal(saved.layouts.find(x=>x.id===fresh.id).sidebar.entries[newSide].hidden,true); assert.equal(saved.layouts.find(x=>x.id===originalId).sidebar.entries[newSide].hidden,false);
});
console.log('PASS future entries/default: new native rows appear on current layout, hidden there, and show by default when an older layout meets them');

await withApp({},async app=>{
  await app.mountSection(); const c=app.ctrl, f=app.fns; const originalId=c.state.current.sidebar;
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'带着走'}); await p; await app.flush(); const carry=byName(app,'带着走');
  const list=app.$('.wtg9ga_panelList'); function addPanel(label){const pe=app.doc.createElement('div');pe.className='wtg9ga_panelEntry';pe.innerHTML='<button class="wtg9ga_panelRow" aria-label="'+label+'"><span>'+label+'</span></button>';list.insertBefore(pe,list.lastElementChild);}
  addPanel('口袋一号'); addPanel('口袋二号'); addPanel('置顶新星'); addPanel('后来藏起');
  const nav=app.$('.AnXs9G_navList'); const cell=app.doc.createElement('button'); cell.type='button'; cell.className='AnXs9G_navCell'; cell.innerHTML='<span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">设置新丁</span>'; nav.insertBefore(cell,app.settingsEntry('界面整理'));
  f.renderAll(c); const a=idFor(app,'sidebar','口袋一号'), b=idFor(app,'sidebar','口袋二号'), pin=idFor(app,'sidebar','置顶新星'), hide=idFor(app,'sidebar','后来藏起'), ns=idFor(app,'settings','设置新丁');
  assert.ok(!byName(app,'默认布局').sidebar.known.includes(a));
  const dp=f.openDrawerDialog(c,'sidebar',null,{entryId:a}); await submitDialog(app,{name:'随行',emoji:'🧰'}); await dp; await app.flush();
  const d=carry.sidebar.drawers[0]; assert.equal(d.name,'随行'); assert.equal(d.icon,'emoji'); assert.equal(d.emoji,'🧰'); assert.deepEqual(Array.from(d.members),[a]);
  f.putEntryInDrawerAction(c,'sidebar',b,d.id); f.togglePinAction(c,'sidebar',pin,true); f.setEntryHidden(c,'sidebar',hide,true); f.setEntryHidden(c,'settings',ns,true); await app.flush();
  assert.equal(carry.settings.entries[ns].hidden,true); assert.equal(carry.sidebar.entries[pin].pinned,true);
  await app.click(app.$('[data-dx-config] input[type=radio][value=remember]')); assert.equal(c.state.futureNewEntries,'remember'); assert.equal(stored(app).futureNewEntries,'remember');
  await pickSelect(app,'正在用的布局',originalId);
  const old=byName(app,'默认布局'); assert.equal(c.state.current.sidebar,originalId);
  for(const id of [a,b,pin,hide,ns]) assert.ok(old.sidebar.known.includes(id)||old.settings.known.includes(id),'remembered '+id);
  assert.equal(old.sidebar.entries[a].drawer,d.id); assert.equal(old.sidebar.entries[b].drawer,d.id); assert.equal(old.sidebar.entries[pin].pinned,true); assert.equal(old.sidebar.entries[hide].hidden,true); assert.equal(old.settings.entries[ns].hidden,true);
  assert.equal(old.sidebar.drawers.length,1); const copied=old.sidebar.drawers[0]; assert.equal(copied.name,'随行'); assert.equal(copied.emoji,'🧰'); assert.deepEqual(Array.from(copied.members),[a,b]); assert.equal(Object.keys(old.sidebar.entries).length,Object.keys(old.sidebar.known).length);
  assert.equal(app.visible(app.sidebarEntry('后来藏起')),false); assert.equal(app.visible(app.settingsEntry('设置新丁')),false); assert.equal(app.visible(app.sidebarEntry('口袋一号')),true); assert.equal(app.visible(app.sidebarEntry('置顶新星')),true); assert.ok(app.$('.dx-drawer-row[data-dx-drawer="'+d.id+'"]'));
  assert.ok(old.sidebar.entries[pin].pinned); const beforeOrder=Array.from(old.sidebar.order); assert.equal(beforeOrder[0],pin,'pinned new entry keeps top group'); assert.ok(old.sidebar.order.indexOf(pin)<old.sidebar.order.indexOf('top:brand'));
  await pickSelect(app,'正在用的布局',carry.id); assert.equal(c.state.current.sidebar,carry.id); assert.equal(app.visible(app.sidebarEntry('后来藏起')),false); assert.equal(app.visible(app.sidebarEntry('口袋一号')),true); assert.equal(carry.sidebar.drawers.length,1);
  const saved=stored(app); assert.equal(saved.futureNewEntries,'remember'); assert.equal(saved.layouts.find(x=>x.id===originalId).sidebar.entries[hide].hidden,true); assert.equal(saved.layouts.find(x=>x.id===originalId).sidebar.drawers[0].members.length,2);
});
console.log('PASS future entries/remember: hidden, pin and named drawer travel into an older layout, only for entries it did not know');
