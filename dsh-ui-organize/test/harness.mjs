/* Offline DOM harness. Development-only; not part of the shipped plugin. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const here=path.dirname(fileURLToPath(import.meta.url));
export const root=path.resolve(here,'..');
/* Resolve the development-only dependencies from this package's node_modules. */
const req=createRequire(import.meta.url);
export const React=req('react');
export const {JSDOM}=req('jsdom');
export const bundle=fs.readFileSync(path.join(root,'client.js'),'utf8');
export const nativeFixture=`<div class="wtg9ga_root wtg9ga_wide" style="width: 280px">
  <div class="wtg9ga_logoRow"><button class="wtg9ga_brand"><span>DeepSeek Harness</span></button><button data-sidebar-toggle aria-label="收起侧栏"><span>tog</span></button></div>
  <div class="wtg9ga_newSessionRow"><div data-slot="sidebar.session.action"><div data-slot-children="sidebar.session.action"><button class="wtg9ga_newSession" aria-label="新会话"><span>新会话</span></button></div></div></div>
  <div class="wtg9ga_scrollRegion"><div class="wtg9ga_scrollArea">
    <div class="wtg9ga_panelList">
      <div class="wtg9ga_panelEntry"><button class="wtg9ga_panelRow" aria-label="插件"><span>插件</span></button></div>
      <div class="wtg9ga_panelEntry"><button class="wtg9ga_panelRow" aria-label="插件市场"><span>插件市场</span></button></div>
      <div class="wtg9ga_panelEntry"><button class="wtg9ga_panelRow" aria-label="自动化任务"><span>自动化任务</span></button></div>
      <div class="wtg9ga_panelEntry"><button class="wtg9ga_panelRow" aria-label="视觉创作"><span>视觉创作</span></button></div>
      <div class="wtg9ga_panelEntry"><button class="wtg9ga_panelRow" aria-label="ZCode 账号池"><span>ZCode 账号池</span></button></div>
      <div class="wtg9ga_panelEntry"><button class="wtg9ga_panelRow" aria-label="技能中心"><span>技能中心</span></button></div>
      <div class="wtg9ga_moreAnchor"><button aria-haspopup="menu" aria-label="更多"><span>更多</span></button></div>
    </div>
    <div class="wtg9ga_regionArea"><button aria-label="默认工作区">工作区</button></div>
  </div><span class="wtg9ga_scrollFade"></span></div>
  <div class="wtg9ga_footArea"><div class="wtg9ga_footerActions"><button aria-label="帮助">帮助</button><div data-slot="sidebar.footer.action"><button aria-label="账户">账户</button></div></div><div class="wtg9ga_settingsArea"><button aria-label="设置">设置</button></div></div>
</div>`;
export const settingsFixture=`<div class="AnXs9G_overlay"><div class="AnXs9G_mask"></div><div class="AnXs9G_panel" role="dialog" data-shortcut-modal="settings">
  <div class="AnXs9G_navTitle">设置</div>
  <nav class="AnXs9G_nav"><div class="AnXs9G_navList">
    <button class="AnXs9G_navCell AnXs9G_active" type="button" aria-current="true"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">账号与余额</span></button>
    <button class="AnXs9G_navCell" type="button"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">通用设置</span></button>
    <button class="AnXs9G_navCell" type="button"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">模型</span></button>
    <button class="AnXs9G_navCell" type="button"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">模型可见性</span></button>
    <button class="AnXs9G_navCell" type="button"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">Agent 预设</span></button>
    <button class="AnXs9G_navCell" type="button"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">IM 机器人</span></button>
    <button class="AnXs9G_navCell" type="button"><span class="AnXs9G_navIcon"></span><span class="AnXs9G_navLabel">界面整理</span></button>
  </div></nav>
  <div class="AnXs9G_header"><div class="AnXs9G_actions"></div><button class="AnXs9G_close" aria-label="关闭">x</button></div>
  <div class="AnXs9G_options"></div>
</div></div>`;
/* DSH 0.4.x structures, transcribed from the client components. Neither release's CSS-module
   prefix is hard-coded by the plugin; these fixtures deliberately use new prefixes. */
export const targetSidebarFixture=`<div class="frame qQ_frame" style="grid-template-columns: 280px minmax(0px, 1fr) minmax(0px, 0px);">
  <div class="sidebarCol"><div class="hHd-Xa_root hHd-Xa_wide" style="width: 280px">
    <div class="hHd-Xa_logoRow"><button class="hHd-Xa_brand hHd-Xa_wide" aria-label="新会话"><span class="hHd-Xa_brandIdentity"><span class="hHd-Xa_brandMark"><span class="hHd-Xa_copyVersion"><svg></svg></span></span><span class="hHd-Xa_brandName">DeepSeek Harness</span></span></button><button type="button" data-sidebar-toggle class="hHd-Xa_iconButton hHd-Xa_toggle" aria-label="收起侧栏"><svg></svg></button></div>
    <div class="hHd-Xa_newSessionRow"><div data-slot="sidebar.session.action"><button type="button" class="hHd-Xa_newSession" aria-label="新会话"><span class="hHd-Xa_newSessionLabelMask"><span class="hHd-Xa_newSessionContent">新会话</span></span></button></div></div>
    <div class="hHd-Xa_scrollRegion"><div class="hHd-Xa_scrollArea" data-sidebar-scrollport><nav class="hHd-Xa_panelList" aria-label="面板">
      <div class="hHd-Xa_panelEntry hHd-Xa_panelEntryWide hHd-Xa_panelEntryActive"><button type="button" class="hHd-Xa_panelRow" aria-label="对话"><span class="hHd-Xa_panelGlyph"><svg viewBox="0 0 16 16"><path d="M2 2h12v12H2z"></path></svg></span><span class="hHd-Xa_panelTitle hHd-Xa_wide">对话</span></button></div>
      <div class="hHd-Xa_panelEntry hHd-Xa_panelEntryWide"><button type="button" class="hHd-Xa_panelRow" aria-label="插件"><span class="hHd-Xa_panelGlyph"><svg viewBox="0 0 16 16"><path d="M3 3h10v10H3z"></path></svg></span><span class="hHd-Xa_panelTitle hHd-Xa_wide">插件</span></button></div>
      <div class="hHd-Xa_panelEntry hHd-Xa_panelEntryWide"><button type="button" class="hHd-Xa_panelRow" aria-label="自动化任务"><span class="hHd-Xa_panelGlyph"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5"></circle></svg></span><span class="hHd-Xa_panelTitle hHd-Xa_wide">自动化任务</span></button></div>
      <div class="hHd-Xa_panelEntry hHd-Xa_panelEntryWide"><button type="button" class="hHd-Xa_panelRow" aria-label="技能"><span class="hHd-Xa_panelGlyph"><svg viewBox="0 0 16 16"><path d="M8 1l2 6H4z"></path></svg></span><span class="hHd-Xa_panelTitle hHd-Xa_wide">技能</span></button></div>
      <div class="hHd-Xa_moreAnchor"><button type="button" class="hHd-Xa_panelRow" aria-label="更多" aria-haspopup="menu"><span class="hHd-Xa_panelGlyph"><svg viewBox="0 0 16 16"><path d="M2 8h12"></path></svg></span><span class="hHd-Xa_panelTitle hHd-Xa_wide">更多</span></button></div>
    </nav><div class="hHd-Xa_regionArea"><button aria-label="工作区">工作区</button></div></div><span class="hHd-Xa_scrollFade" aria-hidden="true"></span></div>
    <div class="hHd-Xa_footArea"><div class="hHd-Xa_footerActions"><button aria-label="帮助">帮助</button></div><div class="hHd-Xa_settingsArea"><button aria-label="设置">设置</button></div></div>
  </div></div>
  <div class="centerCol"><div class="mainPanel">main</div></div>
  <div class="rightbarCol"><div class="rightbarBody" style="width:0px">right</div></div>
  <div class="qQ_handle" data-side="sidebar" style="left:280px"></div>
</div>`;
export const targetSettingsFixture=`<div class="VOzbGW_overlay" role="presentation"><div class="VOzbGW_mask" aria-hidden="true"></div><div tabindex="-1" data-shortcut-modal="settings" class="VOzbGW_panel" role="dialog" aria-modal="true">
  <div class="VOzbGW_navTitle">设置</div>
  <nav class="VOzbGW_nav"><div class="VOzbGW_navList">
    <button type="button" class="VOzbGW_navCell VOzbGW_active" aria-current="true"><span class="VOzbGW_navIcon"></span><span class="VOzbGW_navLabel">账号与余额</span></button>
    <button type="button" class="VOzbGW_navCell"><span class="VOzbGW_navIcon"></span><span class="VOzbGW_navLabel">通用设置</span></button>
    <button type="button" class="VOzbGW_navCell"><span class="VOzbGW_navIcon"></span><span class="VOzbGW_navLabel">模型</span></button>
    <button type="button" class="VOzbGW_navCell"><span class="VOzbGW_navIcon"></span><span class="VOzbGW_navLabel">界面整理</span></button>
  </div></nav>
  <div class="VOzbGW_header"><div class="VOzbGW_actions"></div><button type="button" class="VOzbGW_close" aria-label="关闭">x</button></div>
  <div class="VOzbGW_options"></div>
</div></div>`;
export async function makeApp(opts={}){
  const dom=new JSDOM('<!doctype html><html lang="zh-CN"><head></head><body><div id="app"></div><div id="settings-root"></div></body></html>',{url:'http://localhost/',pretendToBeVisual:false,runScripts:'outside-only'});
  const w=dom.window; const errors=[]; globalThis.window=w; globalThis.document=w.document; const ReactDOM=req('react-dom/client');
  w.console.warn=(...a)=>{errors.push(a.map(x=>x&&x.stack||String(x)).join(' '));};
  w.console.error=(...a)=>{errors.push(a.map(x=>x&&x.stack||String(x)).join(' '));};
  let rafId=0; const rafs=new Map();
  w.requestAnimationFrame=(cb)=>{const id=++rafId;rafs.set(id,cb);return id;}; w.cancelAnimationFrame=(id)=>rafs.delete(id);
  const tick=()=>new Promise(r=>setTimeout(r,0));
  async function flush(n=30){ for(let i=0;i<n;i++){ await tick(); if(!rafs.size)break; const q=[...rafs.values()]; rafs.clear(); for(const cb of q)cb(Date.now()); } await tick(); return rafs.size; }
  w.__ModuleLoader__={load(def){this.def=def;}};
  let localeListeners=new Set(); let lang=opts.lang||'zh'; let locale={getLocale(){return {active:lang};},subscribe(fn){localeListeners.add(fn);return ()=>localeListeners.delete(fn);}};
  const slots=[]; const disposers=[];
  const ctx={locale,effect(fn){const d=fn();if(typeof d==='function')disposers.push(d);return d;},slots:{inject(name,fn){return fn();},register(def,component){slots.push({def,component});return ()=>{};}}};
  if(opts.storage)w.localStorage.setItem('dsh-ui-organize:v1',JSON.stringify(opts.storage));
  if(opts.rawStorage)w.localStorage.setItem('dsh-ui-organize:v1',opts.rawStorage);
  if(opts.legacyStorage)w.localStorage.setItem('dsh-ui-tidy:v1',JSON.stringify(opts.legacyStorage));
  /* The first-run guide is off unless a test asks for it with {guide:true}; every other suite works on an install that has already seen it. */
  if(opts.guide!==true && !opts.rawStorage && !opts.legacyStorage){const seed=opts.storage?JSON.parse(JSON.stringify(opts.storage)):{};seed.guideSeen=true;w.localStorage.setItem('dsh-ui-organize:v1',JSON.stringify(seed));}
  if(opts.beforeBoot)await opts.beforeBoot(w);
  w.require=(name)=>name==='react'?React:req(name);
  const testFns=['setEntryHidden','setDrawerExpanded','dissolveDrawerAction','openDrawerDialog','putEntryInDrawerAction','takeOutDrawerAction','togglePinAction','openEntryMenu','openDrawerMenu','startEdit','discardDraft','saveDraft','guardLeave','showToast','setCustomWidth','resetWidthToHost','toggleMasterAction','toggleGateAction','toggleAskAction','setDrawersStartClosedAction','setFutureAction','setWidthModeAction','switchLayoutNow','switchLayoutAction','newBlankLayoutAction','saveAsLayoutAction','renameLayoutAction','deleteLayoutAction','setModeAction','resetCurrentAction','factoryResetAction','makeExportPackage','exportAction','importText','importFileChosen','renderAll','collectNative','duplicateLayoutAction','undoStep','redoStep','canUndo','canRedo','historyClear','historyOf','performDrop','arrangementOf','activeLayout','newArrangement','putEntryInDrawer','entryZone','zoneContainer','flexItemFor','dialogGuide','markGuideSeen','replayGuideAction','toggleEditFrom'];
  const transformed=bundle.replace('ctrl = createController(ctx.locale);','ctrl = globalThis.__dxCtl = createController(ctx.locale);').replace('\nreturn {\n  name: PLUGIN_ID,','\nglobalThis.__dx = {'+testFns.map(n=>n+': typeof '+n+" !== 'undefined' ? "+n+' : undefined').join(',')+'};\nreturn {\n  name: PLUGIN_ID,');
  w.eval(transformed);
  w.document.getElementById('app').innerHTML=opts.targetHost?targetSidebarFixture:nativeFixture;
  if(opts.settingsOpen!==false)w.document.getElementById('settings-root').innerHTML=opts.targetHost?targetSettingsFixture:settingsFixture;
  const desc=w.__ModuleLoader__.def.factory(w.require);
  desc.apply(ctx); await flush();
  const doc=w.document; const ctrl=w.__dxCtl;
  const $=(sel,base=doc)=>base.querySelector(sel); const $$=(sel,base=doc)=>Array.from(base.querySelectorAll(sel));
  const sidebar=opts.targetHost?$$('[class]',doc).find(n=>n.classList.contains('hHd-Xa_root')):$('.wtg9ga_root'); const panel=()=>$('[data-shortcut-modal="settings"]');
  function sidebarEntry(label){return $$('.hHd-Xa_panelEntry,.wtg9ga_panelEntry',sidebar).find(n=>n.querySelector('.hHd-Xa_panelRow,.wtg9ga_panelRow').getAttribute('aria-label')===label);}
  function settingsEntry(label){return $$('.VOzbGW_navCell,.AnXs9G_navCell',panel()).find(n=>n.querySelector('.VOzbGW_navLabel,.AnXs9G_navLabel').textContent===label);}
  function visible(n){return !!n && w.getComputedStyle(n).display!=='none' && !n.hidden;}
  function shown(list){return list.filter(visible).map(n=>n.getAttribute('data-dx-id')||n.getAttribute('data-dx-drawer')||n.querySelector('.dx-drawer-name')?.textContent||n.textContent);}
  let reactRoot=null, mountEl=null;
  async function mountSection(){const slot=slots.find(x=>x.def.name==='settings.section'); if(!slot)throw Error('no settings.section'); mountEl=w.__dxMount=doc.createElement('div'); $('.VOzbGW_options,.AnXs9G_options',panel()).appendChild(mountEl); reactRoot=ReactDOM.createRoot(mountEl); reactRoot.render(React.createElement(slot.component,{id:'ui-organize'})); await tick(); await tick(); await flush(); return slot;}
  async function unmountSection(){if(reactRoot){reactRoot.unmount();reactRoot=null;} if(mountEl)mountEl.remove();await flush();}
  async function click(el){if(!el)throw Error('click target missing'); el.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));await flush();}
  async function rightClick(el,x=30,y=30){el.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:x,clientY:y}));await flush();}
  async function react(fn){ReactDOM.flushSync?.(()=>{});await fn();await flush();}
  function dlgButton(text){const b=$$('.dx-mask button').find(n=>n.textContent.trim()===text);if(!b)throw Error('dialog button missing '+text+' in '+$$('.dx-mask button').map(x=>x.textContent));return b;}
  async function changeLocale(next){lang=next;for(const fn of localeListeners)fn();await flush();}
  async function dispose(){try{if(reactRoot){reactRoot.unmount();reactRoot=null;}}catch(e){} for(const d of disposers.reverse()){try{d();}catch(e){errors.push('dispose '+e.stack);}} await flush();}
  return {dom,w,doc,ctrl,ctx,slots,errors,rafs,flush,tick,$,$$,sidebar,panel,sidebarEntry,settingsEntry,visible,shown,mountSection,unmountSection,click,rightClick,dlgButton,changeLocale,dispose,ReactDOM,fns:w.__dx};
}
