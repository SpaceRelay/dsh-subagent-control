/* Offline regressions for host-driven renders: ignore unrelated page updates, but still notice real changes to the native controls this plugin manages. These tests use jsdom; they do not launch the desktop GUI. */
import assert from 'node:assert/strict';
import {makeApp, settingsFixture, targetSettingsFixture} from './harness.mjs';
import {clean} from './helpers.mjs';
const withApp=async(opts,fn)=>{
  let callbacks=0; const previous=opts.beforeBoot;
  const app=await makeApp({...opts,beforeBoot:async w=>{
    if(previous)await previous(w);
    const Native=w.MutationObserver;
    /* Count actual observer callbacks, not just scheduled animation frames. A quiet page should not even wake the organizer observer. */
    w.MutationObserver=class extends Native{constructor(cb){super(function(records,observer){callbacks+=1;return cb.call(this,records,observer);});}};
  }});
  app.observerCallbacks={take(){const n=callbacks;callbacks=0;return n;}};
  let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);
};
function trackFrames(app){
  let scheduled=0; const original=app.w.requestAnimationFrame;
  app.w.requestAnimationFrame=function(cb){ scheduled+=1; return original(cb); };
  return {take(){const n=scheduled;scheduled=0;return n;}};
}
const panelMeta=(app,label)=>Object.values(app.ctrl.sidebar.map).find(m=>m.kind==='panel'&&m.label===label);
const navMeta=(app,label)=>Object.values(app.ctrl.settings.map).find(m=>m.kind==='cell'&&m.label===label);

/* DSH 0.3 markup. Streaming output, Settings content and workspace activity must not rebuild the organizer. */
await withApp({},async app=>{
  const {ctrl,doc}=app, raf=trackFrames(app), callbacks=app.observerCallbacks; callbacks.take();
  assert.equal(ctrl.sidebar.ok,true); assert.equal(ctrl.settings.ok,true); assert.equal(ctrl.warnings.length,0);
  /* Chat lives inside the app's main area, not among the app shell's direct children. Mount that area once; its later updates are outside the watch. */
  const main=doc.createElement('main'); app.$('#app').appendChild(main); await app.flush(); assert.equal(raf.take(),0,'mounting the main area does not rebuild the organizer'); callbacks.take();
  const chat=doc.createElement('section'); chat.className='chat-stream'; chat.innerHTML='<article><p>正在输出</p><pre><code>const x = 1;</code></pre></article>'; main.appendChild(chat); await app.flush(); assert.equal(raf.take(),0,'a new chat message does not schedule organizer work'); assert.equal(callbacks.take(),0,'chat messages do not wake the organizer observer');
  chat.querySelector('p').textContent='输出完成'; const more=doc.createElement('p'); more.innerHTML='<span>下一段</span>'; chat.appendChild(more); await app.flush(); assert.equal(raf.take(),0,'more chat content does not schedule organizer work'); assert.equal(callbacks.take(),0);
  chat.remove(); await app.flush(); assert.equal(raf.take(),0,'removing chat history does not schedule organizer work'); assert.equal(callbacks.take(),0);
  const options=app.$('.AnXs9G_options'); const article=doc.createElement('article'); article.innerHTML='<h2>设置正文</h2><p>内容更新</p>'; options.appendChild(article); await app.flush(); assert.equal(raf.take(),0,'editing Settings content does not schedule organizer work'); assert.equal(callbacks.take(),0,'Settings content does not wake the organizer observer');
  article.querySelector('p').textContent='已更新'; article.remove(); await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0);
  assert.equal(ctrl.sidebar.entries.length>0,true); assert.equal(ctrl.settings.entries.length>0,true);
  assert.deepEqual(app.errors,[]);
});
console.log('PASS host-mutations legacy quiet: chat and settings content changes schedule no renders');

await withApp({},async app=>{
  const {ctrl,doc}=app, raf=trackFrames(app); const f=app.fns;
  const list=ctrl.sidebar.panelList, more=list.querySelector('.wtg9ga_moreAnchor');
  const pe=doc.createElement('div'); pe.className='wtg9ga_panelEntry'; pe.innerHTML='<button class="wtg9ga_panelRow" aria-label="新装插件"><span>新装插件</span></button>'; list.insertBefore(pe,more); await app.flush();
  assert.equal(raf.take(),1,'adding a native panel entry schedules one frame'); let m=panelMeta(app,'新装插件'); assert.ok(m); assert.equal(m.node,pe); assert.equal(m.row,pe.querySelector('button')); assert.equal(pe.getAttribute('data-dx-id'),m.id); assert.ok(ctrl.state.layouts[0].sidebar.known.includes(m.id),'the new entry is remembered');
  pe.remove(); await app.flush(); assert.equal(raf.take(),1,'removing a native panel entry schedules one frame'); assert.equal(panelMeta(app,'新装插件'),undefined);
  const footer=ctrl.sidebar.footerActions; const action=doc.createElement('button'); action.setAttribute('aria-label','动态操作'); action.textContent='动态操作'; footer.appendChild(action); await app.flush(); assert.equal(raf.take(),1); m=Object.values(ctrl.sidebar.map).find(x=>x.label==='动态操作'); assert.ok(m); assert.equal(m.node,action); assert.equal(action.getAttribute('data-dx-bound'),'entry'); assert.equal(action.getAttribute('data-dx-id'),m.id);
  action.remove(); await app.flush(); assert.equal(raf.take(),1); assert.equal(Object.values(ctrl.sidebar.map).some(x=>x.label==='动态操作'),false);
  const navList=ctrl.settings.navList; const cell=doc.createElement('button'); cell.type='button'; cell.className='AnXs9G_navCell'; cell.innerHTML='<span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">新设置页</span>'; navList.insertBefore(cell,navList.querySelector('.AnXs9G_active')); await app.flush();
  assert.equal(raf.take(),1,'adding a native settings row schedules one frame'); m=navMeta(app,'新设置页'); assert.ok(m); assert.equal(m.node,cell); assert.equal(cell.getAttribute('data-dx-id'),m.id); assert.equal(cell.getAttribute('data-dx-zone'),'list');
  cell.remove(); await app.flush(); assert.equal(raf.take(),1); assert.equal(navMeta(app,'新设置页'),undefined);
  const oldActions=ctrl.settings.actions; const fresh=doc.createElement('div'); fresh.className='AnXs9G_actions'; oldActions.replaceWith(fresh); await app.flush(); assert.equal(raf.take(),1,'replacing the settings actions reattaches the organizer gear'); assert.equal(ctrl.settings.actions,fresh); assert.equal(app.$('.dx-gear-trigger').parentElement,fresh); assert.equal(app.$$('.dx-gear-trigger').length,1);
  assert.deepEqual(app.errors,[]);
});
console.log('PASS host-mutations legacy managed: new native rows are adopted, removals are noticed, replaced settings actions regain the gear');

await withApp({},async app=>{
  const {ctrl,doc}=app, raf=trackFrames(app), callbacks=app.observerCallbacks; callbacks.take();
  const area=ctrl.sidebar.regionArea, areaButton=area.querySelector('button'); areaButton.textContent='工作区（已切换）'; const badge=doc.createElement('span'); badge.textContent='3'; area.appendChild(badge); await app.flush(); assert.equal(raf.take(),0,'activity inside the workspace area is not a reason to rebuild'); assert.equal(callbacks.take(),0,'workspace activity does not wake the organizer observer');
  const fresh=doc.createElement('div'); fresh.className='wtg9ga_regionArea'; fresh.innerHTML='<button aria-label="新工作区">新工作区</button>'; area.replaceWith(fresh); await app.flush(); assert.equal(raf.take(),1,'replacing the workspace area itself is a native structure change');
  assert.equal(ctrl.sidebar.regionArea,fresh); assert.equal(ctrl.sidebar.map['area:workspaces'].node,fresh); assert.equal(fresh.getAttribute('data-dx-bound'),'entry'); assert.equal(fresh.getAttribute('data-dx-id'),'area:workspaces'); assert.equal(ctrl.sidebar.regionArea.querySelector('button').textContent,'新工作区');
  assert.deepEqual(app.errors,[]);
});
console.log('PASS host-mutations workspace area: inner activity stays quiet while replacing the native area is adopted');

/* DSH 0.4 markup: keep the same selective refresh with the target host, including a custom width whose style rule must survive unrelated updates. */
await withApp({targetHost:true},async app=>{
  const {ctrl,doc}=app, raf=trackFrames(app), callbacks=app.observerCallbacks, f=app.fns; callbacks.take();
  assert.equal(ctrl.sidebar.prefix,'hHd-Xa'); assert.equal(ctrl.settings.prefix,'VOzbGW'); assert.equal(ctrl.sidebar.ok,true); assert.equal(ctrl.settings.ok,true);
  f.setCustomWidth(ctrl,322); await app.flush(); raf.take(); callbacks.take(); const root=ctrl.sidebar.root; assert.equal(ctrl.effectiveWidth,322); assert.equal(root.style.width,'322px');
  const main=app.$('.centerCol .mainPanel'); const msg=doc.createElement('article'); msg.className='chat-stream'; msg.innerHTML='<div><p>流式回复</p><pre><code>hello</code></pre></div>'; main.appendChild(msg); await app.flush(); assert.equal(raf.take(),0,'target chat output does not schedule organizer work'); assert.equal(callbacks.take(),0,'target chat output does not wake the organizer observer');
  msg.querySelector('p').textContent='回复完成'; const code=msg.querySelector('code'); code.textContent='hello world'; await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0); msg.remove(); await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0);
  const options=app.$('.VOzbGW_options'); const article=doc.createElement('article'); article.innerHTML='<h2>设置正文</h2><p>内容更新</p>'; options.appendChild(article); await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0,'target Settings content does not wake the organizer observer'); article.querySelector('p').textContent='已更新'; article.remove(); await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0);
  const area=ctrl.sidebar.regionArea; area.querySelector('button').textContent='工作区动态'; area.appendChild(doc.createElement('span')); await app.flush(); assert.equal(raf.take(),0,'target workspace activity does not rebuild'); assert.equal(callbacks.take(),0,'target workspace activity does not wake the organizer observer');
  const list=ctrl.sidebar.panelList, more=list.querySelector('.hHd-Xa_moreAnchor'); const pe=app.sidebarEntry('技能').cloneNode(true);
  for(const attr of ['data-dx-bound','data-dx-id','data-dx-zone','data-dx-member']) pe.removeAttribute(attr); pe.removeAttribute('style');
  pe.querySelector('.hHd-Xa_panelRow').setAttribute('aria-label','性能测试面板'); pe.querySelector('.hHd-Xa_panelTitle').textContent='性能测试面板'; pe.querySelector('path').setAttribute('d','M9 1h4v4H9z'); list.insertBefore(pe,more); await app.flush();
  assert.equal(raf.take(),1,'a target native panel entry schedules one frame'); const m=panelMeta(app,'性能测试面板'); assert.ok(m); assert.equal(m.node,pe); assert.equal(pe.getAttribute('data-dx-id'),m.id); assert.equal(ctrl.effectiveWidth,322); assert.equal(ctrl.hostGridActive,true); assert.equal(root.style.width,'322px'); assert.ok(doc.getElementById('dx-ui-organize-host-grid').textContent.includes('grid-template-columns:322px')); assert.equal(ctrl.sidebar.root,root);
  pe.remove(); await app.flush(); assert.equal(raf.take(),1); assert.equal(panelMeta(app,'性能测试面板'),undefined); assert.equal(ctrl.effectiveWidth,322); assert.equal(root.style.width,'322px');
  const freshArea=doc.createElement('div'); freshArea.className='hHd-Xa_regionArea'; freshArea.innerHTML='<button aria-label="新工作区">新工作区</button>'; area.replaceWith(freshArea); await app.flush(); assert.equal(raf.take(),1); assert.equal(ctrl.sidebar.regionArea,freshArea); assert.equal(ctrl.sidebar.map['area:workspaces'].node,freshArea); assert.equal(freshArea.getAttribute('data-dx-bound'),'entry');
  const footer=ctrl.sidebar.footerActions; const action=doc.createElement('button'); action.setAttribute('aria-label','动态操作'); action.textContent='动态操作'; footer.appendChild(action); await app.flush(); assert.equal(raf.take(),1); const fm=Object.values(ctrl.sidebar.map).find(x=>x.label==='动态操作'); assert.ok(fm); assert.equal(fm.node,action); assert.equal(action.getAttribute('data-dx-id'),fm.id); action.remove(); await app.flush(); assert.equal(raf.take(),1);
  const oldActions=ctrl.settings.actions; const freshActions=doc.createElement('div'); freshActions.className='VOzbGW_actions'; oldActions.replaceWith(freshActions); await app.flush(); assert.equal(raf.take(),1); assert.equal(ctrl.settings.actions,freshActions); assert.equal(app.$('.dx-gear-trigger').parentElement,freshActions); assert.equal(app.$$('.dx-gear-trigger').length,1);
  const navList=ctrl.settings.navList; const cell=app.settingsEntry('模型').cloneNode(true); cell.removeAttribute('class'); cell.classList.add('VOzbGW_navCell'); cell.removeAttribute('aria-current'); cell.removeAttribute('data-dx-bound'); cell.removeAttribute('data-dx-id'); cell.removeAttribute('style'); cell.querySelector('.VOzbGW_navLabel').textContent='性能设置页'; navList.insertBefore(cell,navList.firstElementChild); await app.flush(); assert.equal(raf.take(),1); const nm=navMeta(app,'性能设置页'); assert.ok(nm); assert.equal(nm.node,cell); assert.equal(cell.getAttribute('data-dx-id'),nm.id); assert.equal(cell.getAttribute('data-dx-zone'),'list');
  assert.equal(ctrl.effectiveWidth,322); assert.equal(root.style.width,'322px'); assert.equal(ctrl.sidebar.root,root); assert.ok(doc.getElementById('dx-ui-organize-host-grid').textContent.includes('grid-template-columns:322px'));
  await app.flush(); assert.equal(raf.take(),0,'the selective render settles without feeding itself');
  assert.deepEqual(app.errors,[]);
});
console.log('PASS host-mutations target: selective refresh adopts native changes and leaves chat, settings content and workspace activity alone');


/* The desktop host portals Settings directly into body as an empty layer that is filled later. Exercise that lifecycle, including closing and reopening, without the test mount point. */
for(const variant of [{name:'legacy',targetHost:false,prefix:'AnXs9G'},{name:'target',targetHost:true,prefix:'VOzbGW'}]){
  await withApp({targetHost:variant.targetHost,settingsOpen:false},async app=>{
    const {ctrl,doc}=app, raf=trackFrames(app), callbacks=app.observerCallbacks; const prefix=variant.prefix, fixture=variant.targetHost?targetSettingsFixture:settingsFixture;
    assert.equal(ctrl.sidebar.ok,true); assert.equal(ctrl.settings.open,false); raf.take(); callbacks.take();
    const openLayer=doc.createElement('div'); openLayer.setAttribute('data-document-portal',''); openLayer.style.display='contents'; doc.body.appendChild(openLayer); await app.flush();
    assert.equal(raf.take(),0,'an empty portal layer does not schedule organizer work'); assert.ok(callbacks.take()>0,'the body anchor is notified when the host creates its portal layer');
    const overlay=doc.createElement('div'); overlay.className=prefix+'_overlay'; overlay.setAttribute('role','presentation'); openLayer.appendChild(overlay); await app.flush();
    assert.equal(raf.take(),0,'an empty portal overlay does not schedule organizer work'); assert.ok(callbacks.take()>0,'the new portal layer is watched without a render');
    const parsed=doc.createElement('template'); parsed.innerHTML=fixture; const source=parsed.content.firstElementChild;
    while(source.firstChild) overlay.appendChild(source.firstChild);
    await app.flush(); assert.equal(raf.take(),1,'filling the portal mounts the Settings organizer exactly once'); assert.ok(callbacks.take()>0);
    assert.equal(ctrl.settings.open,true); assert.equal(ctrl.settings.ok,true); assert.equal(ctrl.settings.prefix,prefix); assert.equal(ctrl.settings.overlay,overlay); assert.equal(ctrl.settings.panel,app.panel()); assert.equal(app.$('.dx-gear-trigger').parentElement,ctrl.settings.actions); assert.equal(app.$$('.dx-gear-trigger').length,1);
    callbacks.take();
    const options=app.$('.'+prefix+'_options'); const article=doc.createElement('article'); article.innerHTML='<h2>设置正文</h2><p>内容更新</p>'; options.appendChild(article); article.querySelector('p').textContent='已更新'; article.remove(); await app.flush();
    assert.equal(raf.take(),0,'portal Settings content does not schedule organizer work'); assert.equal(callbacks.take(),0,'portal Settings content does not wake the organizer observer');
    const footer=ctrl.sidebar.footerActions; const extra=doc.createElement('button'); extra.setAttribute('aria-label','门户打开时新增'); extra.textContent='门户打开时新增'; footer.appendChild(extra); await app.flush();
    assert.equal(raf.take(),1,'sidebar changes are still adopted while portal Settings is open'); const extraMeta=Object.values(ctrl.sidebar.map).find(m=>m.label==='门户打开时新增'); assert.ok(extraMeta); assert.equal(extraMeta.node,extra); assert.equal(extra.getAttribute('data-dx-id'),extraMeta.id);
    extra.remove(); await app.flush(); assert.equal(raf.take(),1); callbacks.take();
    openLayer.remove(); await app.flush(); assert.equal(raf.take(),1,'closing the portal schedules one render'); assert.ok(callbacks.take()>0,'removing the portal layer is noticed through its body anchor');
    assert.equal(ctrl.settings.open,false); assert.equal(ctrl.settings.panel,null); assert.equal(app.$$('.dx-gear-trigger').length,0); assert.equal(ctrl.sidebar.ok,true);
    const main=doc.createElement('main'); app.$('#app').appendChild(main); await app.flush(); assert.equal(raf.take(),0); callbacks.take();
    const chat=doc.createElement('article'); main.appendChild(chat); chat.innerHTML='<p>关闭设置后的聊天更新</p>'; await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0,'after closing Settings, chat again stays outside the watch');
    /* Reopen through an empty layer and an incomplete dialog, as a staged React mount would. The first render only establishes a temporary watch on the incomplete dialog. */
    const layer2=doc.createElement('div'); layer2.setAttribute('data-document-portal',''); layer2.style.display='contents'; doc.body.appendChild(layer2); await app.flush(); assert.equal(raf.take(),0); assert.ok(callbacks.take()>0);
    const overlay2=doc.createElement('div'); overlay2.className=prefix+'_overlay'; overlay2.setAttribute('role','presentation'); layer2.appendChild(overlay2); await app.flush(); assert.equal(raf.take(),0); assert.ok(callbacks.take()>0);
    const panel2=doc.createElement('div'); panel2.className=prefix+'_panel'; panel2.setAttribute('role','dialog'); panel2.setAttribute('data-shortcut-modal','settings'); overlay2.appendChild(panel2); await app.flush();
    assert.equal(raf.take(),1,'an incomplete reopened dialog gets one render to establish its temporary watch'); assert.equal(ctrl.settings.open,true); assert.equal(ctrl.settings.ok,false); assert.equal(ctrl.settings.panel,panel2); assert.equal(app.$$('.dx-gear-trigger').length,0);
    callbacks.take(); const parsed2=doc.createElement('template'); parsed2.innerHTML=fixture; const sourcePanel=parsed2.content.querySelector('.'+prefix+'_panel'); while(sourcePanel.firstChild) panel2.appendChild(sourcePanel.firstChild);
    await app.flush(); assert.equal(raf.take(),1,'filling the reopened dialog schedules the render that learns its layout'); assert.ok(callbacks.take()>0); assert.equal(ctrl.settings.open,true); assert.equal(ctrl.settings.ok,true); assert.equal(ctrl.settings.prefix,prefix); assert.equal(ctrl.settings.overlay,overlay2); assert.equal(app.$('.dx-gear-trigger').parentElement,ctrl.settings.actions); assert.equal(app.$$('.dx-gear-trigger').length,1);
    callbacks.take(); const options2=app.$('.'+prefix+'_options'); const note=doc.createElement('p'); note.textContent='重开后的正文'; options2.appendChild(note); note.textContent='更新'; note.remove(); await app.flush(); assert.equal(raf.take(),0); assert.equal(callbacks.take(),0,'the reopened dialog returns to the narrow watch');
    layer2.remove(); await app.flush(); assert.equal(raf.take(),1); assert.equal(ctrl.settings.open,false); assert.equal(app.$$('.dx-gear-trigger').length,0); assert.deepEqual(app.errors,[]);
  });
  console.log('PASS host-mutations '+variant.name+' portal: empty layers and staged mounts are adopted; closing and reopening restores the narrow watch; Settings content never wakes the organizer');
}
