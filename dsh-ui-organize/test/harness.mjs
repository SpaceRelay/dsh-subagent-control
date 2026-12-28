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
  w.document.getElementById('app').innerHTML=nativeFixture;
  if(opts.settingsOpen!==false)w.document.getElementById('settings-root').innerHTML=settingsFixture;
  const desc=w.__ModuleLoader__.def.factory(w.require);
  desc.apply(ctx); await flush();
  const doc=w.document; const ctrl=w.__dxCtl;
  const $=(sel,base=doc)=>base.querySelector(sel); const $$=(sel,base=doc)=>Array.from(base.querySelectorAll(sel));
  const sidebar=$('.wtg9ga_root'); const panel=()=>$('[data-shortcut-modal="settings"]');
  function sidebarEntry(label){return $$('.wtg9ga_panelEntry',sidebar).find(n=>n.querySelector('.wtg9ga_panelRow').getAttribute('aria-label')===label);}
  function settingsEntry(label){return $$('.AnXs9G_navCell',panel()).find(n=>n.querySelector('.AnXs9G_navLabel').textContent===label);}
  function visible(n){return !!n && w.getComputedStyle(n).display!=='none' && !n.hidden;}
  function shown(list){return list.filter(visible).map(n=>n.getAttribute('data-dx-id')||n.getAttribute('data-dx-drawer')||n.querySelector('.dx-drawer-name')?.textContent||n.textContent);}
  let reactRoot=null, mountEl=null;
  async function mountSection(){const slot=slots.find(x=>x.def.name==='settings.section'); if(!slot)throw Error('no settings.section'); mountEl=w.__dxMount=doc.createElement('div'); $('.AnXs9G_options',panel()).appendChild(mountEl); reactRoot=ReactDOM.createRoot(mountEl); reactRoot.render(React.createElement(slot.component,{id:'ui-organize'})); await tick(); await tick(); await flush(); return slot;}
  async function unmountSection(){if(reactRoot){reactRoot.unmount();reactRoot=null;} if(mountEl)mountEl.remove();await flush();}
  async function click(el){if(!el)throw Error('click target missing'); el.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));await flush();}
  async function rightClick(el,x=30,y=30){el.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:x,clientY:y}));await flush();}
  async function react(fn){ReactDOM.flushSync?.(()=>{});await fn();await flush();}
  function dlgButton(text){const b=$$('.dx-mask button').find(n=>n.textContent.trim()===text);if(!b)throw Error('dialog button missing '+text+' in '+$$('.dx-mask button').map(x=>x.textContent));return b;}
  async function changeLocale(next){lang=next;for(const fn of localeListeners)fn();await flush();}
  async function dispose(){try{if(reactRoot){reactRoot.unmount();reactRoot=null;}}catch(e){} for(const d of disposers.reverse()){try{d();}catch(e){errors.push('dispose '+e.stack);}} await flush();}
  return {dom,w,doc,ctrl,ctx,slots,errors,rafs,flush,tick,$,$$,sidebar,panel,sidebarEntry,settingsEntry,visible,shown,mountSection,unmountSection,click,rightClick,dlgButton,changeLocale,dispose,ReactDOM,fns:w.__dx};
}
