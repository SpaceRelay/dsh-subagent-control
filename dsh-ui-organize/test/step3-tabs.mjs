/* Offline check: the settings page is three tabs, every card sits in the tab the plan puts it in, and the active tab survives a rebuild. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,menu} from './helpers.mjs';
const plain=(x)=>JSON.parse(JSON.stringify(x));
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
/* Some actions finish on a promise chain; give them a couple of turns. */
async function settle(app){ await app.flush(); await app.flush(); await new Promise(function(r){ setTimeout(r,5); }); await app.flush(); }
const tabsOf=(app)=>app.$$('[data-dx-config] [role=tab]');
const panelOf=(app,id)=>app.$('[data-dx-config] [role=tabpanel][data-dx-tab='+id+']');
const cardTitles=(app,id)=>app.$$('.dx-card',panelOf(app,id)).map(c=>{const h=c.querySelector('h3');return h?h.textContent.trim():'';}).filter(Boolean);
const cardNamed=(app,title)=>app.$$('[data-dx-config] .dx-card').find(c=>{const h=c.querySelector('h3');return h&&h.textContent.trim()===title;});
function key(app,el,k){ const ev=new app.w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}); el.dispatchEvent(ev); return ev; }

// 1. Default tab, ARIA wiring, no separate page header.
await withApp({},async app=>{ const {ctrl}=app; await app.mountSection();
  const bar=app.$('[data-dx-config] [role=tablist]'); assert.ok(bar,'a tab bar is there');
  const tabs=tabsOf(app); assert.deepEqual(plain(tabs.map(x=>x.querySelector('.dx-tab-label').textContent.trim())),['常规','布局','备份']);
  assert.equal(tabs[0].getAttribute('aria-selected'),'true'); assert.equal(tabs[1].getAttribute('aria-selected'),'false');
  for(const tb of tabs){ const id=tb.getAttribute('data-dx-tab'); const p=panelOf(app,id); assert.ok(p,'panel for '+id); assert.equal(tb.getAttribute('aria-controls'),p.id); assert.equal(p.getAttribute('aria-labelledby'),tb.id); assert.equal(p.getAttribute('role'),'tabpanel'); }
  assert.equal(panelOf(app,'common').hidden,false); assert.equal(panelOf(app,'layouts').hidden,true); assert.equal(panelOf(app,'backup').hidden,true);
  assert.equal(ctrl.configTab,'common');
  assert.equal(app.$('[data-dx-config] .dx-config-head'),null,'no separate page header');
  assert.ok(app.$('[data-dx-config] .dx-config-footer').textContent.includes('v0.1.0'),'the version stays at the bottom');
  assert.ok(cardNamed(app,'界面整理').querySelector('.dx-switch.dx-switch-lg'),'the master switch is the big one');
});

// 2. Every card sits in its tab; the width presets set the width.
await withApp({},async app=>{ const {ctrl}=app; await app.mountSection();
  assert.deepEqual(plain(cardTitles(app,'common')),['界面整理','哪些地方可以整理','侧栏宽度','习惯','怎么用']);
  assert.deepEqual(plain(cardTitles(app,'layouts')),['当前布局','已保存的布局','宽度怎么记']);
  assert.deepEqual(plain(cardTitles(app,'backup')),['导出','导入','恢复出厂']);
  const wd=cardNamed(app,'侧栏宽度'); const wm=cardNamed(app,'宽度怎么记');
  assert.equal(wd.querySelector('input[type=radio]'),null,'the width card itself has no mode choice');
  assert.ok(wm.querySelector('input[type=radio][value=global]'),'the mode choice sits with the width memory card');
  const presets=app.$$('.dx-width-presets button',wd).map(b=>b.textContent.trim()); assert.deepEqual(plain(presets),['240','280','320','360']);
  await app.click(app.$$('.dx-width-presets button',wd)[2]); await settle(app);
  assert.equal(ctrl.effectiveWidth,320); assert.equal(stored(app).layouts[0].width,320);
});

// 3. Click and keyboard switch tabs; a rebuild keeps the active tab.
await withApp({},async app=>{ const {ctrl}=app; await app.mountSection();
  const tabs=tabsOf(app); await app.click(tabs[1]);
  assert.equal(ctrl.configTab,'layouts'); assert.equal(panelOf(app,'layouts').hidden,false); assert.equal(panelOf(app,'common').hidden,true);
  assert.equal(tabs[1].getAttribute('aria-selected'),'true'); assert.equal(tabs[1].tabIndex,0); assert.equal(tabs[0].tabIndex,-1);
  app.fns.toggleAskAction(ctrl,false); await settle(app);
  const again=tabsOf(app); assert.equal(again.length,3); assert.equal(again[1].getAttribute('aria-selected'),'true','the tab survives a rebuild'); assert.equal(panelOf(app,'layouts').hidden,false);
  assert.equal(key(app,again[1],'ArrowRight').defaultPrevented,true); assert.equal(ctrl.configTab,'backup');
  key(app,tabsOf(app)[2],'ArrowRight'); assert.equal(ctrl.configTab,'common','wraps around');
  key(app,tabsOf(app)[0],'End'); assert.equal(ctrl.configTab,'backup');
  key(app,tabsOf(app)[2],'Home'); assert.equal(ctrl.configTab,'common');
  key(app,tabsOf(app)[0],'ArrowLeft'); assert.equal(ctrl.configTab,'backup','left wraps too');
  assert.equal(app.doc.activeElement,tabsOf(app)[2],'the tab takes focus');
  assert.equal(key(app,tabsOf(app)[2],'a').defaultPrevented,false,'other keys are left alone');
});

// 4. Copying a layout: a new entry right after the source, not made current, one undo removes it.
await withApp({},async app=>{ const {ctrl}=app; const f=app.fns; await app.mountSection();
  const saved=cardNamed(app,'已保存的布局'); assert.ok(saved,'saved layouts card');
  const rows=app.$$('.dx-layout-item',saved); assert.equal(rows.length,1);
  assert.ok(rows[0].querySelector('.dx-layout-count').textContent.includes('个入口'),'each row shows how many entries it holds');
  const dup=app.$$('button',rows[0]).find(b=>b.textContent.trim()==='复制'); assert.ok(dup,'copy button');
  const firstId=ctrl.state.layouts[0].id;
  await app.click(dup); await settle(app);
  assert.equal(ctrl.state.layouts.length,2); const names=ctrl.state.layouts.map(l=>l.name);
  assert.equal(names[0],'默认布局'); assert.ok(names[1].startsWith('默认布局')&&names[1].includes('副本'),'copy name: '+names[1]);
  assert.equal(ctrl.state.current.sidebar,firstId,'the copy is not made current');
  assert.equal(ctrl.state.layouts[1].id!==firstId,true);
  assert.deepEqual(plain(ctrl.state.layouts[1].sidebar.order),plain(ctrl.state.layouts[0].sidebar.order));
  assert.equal(stored(app).layouts.length,2,'persisted');
  assert.equal(f.canUndo(ctrl),true); f.undoStep(ctrl); await settle(app); assert.equal(ctrl.state.layouts.length,1,'one undo removes the copy');
});

// 5. The hidden entries card joins the common tab; the status line belongs to the backup tab.
await withApp({},async app=>{ await app.mountSection();
  await app.rightClick(app.sidebarEntry('视觉创作')); await menu(app,'藏起来');
  assert.deepEqual(plain(cardTitles(app,'common')),['界面整理','哪些地方可以整理','藏起来的入口','侧栏宽度','习惯','怎么用']);
  const status=app.$('[data-dx-config] .dx-config-status'); assert.ok(status,'status line exists'); assert.equal(status.parentNode.getAttribute('data-dx-tab'),'backup','it belongs to the backup tab');
  assert.equal(app.$('[data-dx-config] .dx-import-file').closest('[data-dx-tab]').getAttribute('data-dx-tab'),'backup');
});
