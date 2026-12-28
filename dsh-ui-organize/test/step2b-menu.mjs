/* Offline checks for the right-click menu: purpose groups, the "put in group" submenu and the keyboard. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {clean,menu,submitDialog,drawerRow} from './helpers.mjs';

const K='视觉创作';
const withApp=async(opts,fn)=>{ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); };
const section=(app)=>app.fns.activeLayout(app.ctrl.state,'sidebar');
const idOf=(app,label)=>Object.keys(app.ctrl.sidebar.map).find(k=>app.ctrl.sidebar.map[k].label===label);
const rootMenu=(app)=>app.$('.dx-menu.dx-root');
const rootItems=(app)=>Array.from(rootMenu(app).children).filter(c=>c.classList.contains('dx-menu-item'));
const labelsOf=(app)=>rootItems(app).map(x=>x.querySelector('.dx-menu-label').textContent);
const kindOf=(app)=>Array.from(rootMenu(app).children).map(c=>c.className.split(' ')[0]);
const key=(app,k)=>{ const ev=new app.w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}); app.doc.dispatchEvent(ev); return ev; };
const activeLabel=(app)=>{ const m=app.ctrl.menuSub||app.ctrl.menuEl; if(!m) return null; const a=Array.from(m.children).find(c=>c.classList.contains('dx-active')); return a?a.querySelector('.dx-menu-label').textContent:null; };

// 1. Items are grouped by purpose, a pinned entry says why it cannot be hidden, undo only shows when there is a step.
await withApp({},async app=>{ const {ctrl,fns}=app; const ID=idOf(app,K);
  await app.rightClick(app.sidebarEntry(K));
  assert.deepEqual(JSON.parse(JSON.stringify(kindOf(app))),['dx-menu-title','dx-menu-item','dx-menu-sep','dx-menu-item','dx-menu-sep','dx-menu-item'],'title, position, show, group');
  assert.deepEqual(JSON.parse(JSON.stringify(labelsOf(app))),['置顶','藏起来','收进分组']);
  const sub=app.$('.dx-menu-has-sub'); assert.ok(sub,'the group entry opens a submenu'); assert.equal(sub.getAttribute('aria-haspopup'),'menu'); assert.equal(sub.getAttribute('aria-expanded'),'false'); assert.ok(app.$('.dx-menu-arrow'),'it carries an arrow');
  assert.equal(activeLabel(app),'置顶','the first item is highlighted on open');
  key(app,'Escape'); assert.equal(app.$('.dx-menu'),null,'Esc closes it');
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'置顶'); assert.equal(fns.canUndo(ctrl),true);
  await app.rightClick(app.sidebarEntry(K));
  assert.deepEqual(JSON.parse(JSON.stringify(labelsOf(app))),['取消置顶','藏起来','撤销上一步'],'a pinned entry has no group entry');
  const hide=rootItems(app)[1]; assert.equal(hide.getAttribute('aria-disabled'),'true'); assert.equal(hide.title,'置顶的不能藏'); assert.ok(app.$('.dx-menu-hint'),'the reason is spelled out under it');
  const undo=rootItems(app)[2]; assert.equal(undo.querySelector('.dx-menu-key').textContent,'Ctrl+Z');
  key(app,'End'); assert.equal(activeLabel(app),'撤销上一步'); key(app,'Enter'); await app.flush();
  assert.equal(section(app).sidebar.entries[ID].pinned,false,'Enter on 撤销上一步 unpins'); assert.equal(app.$('.dx-menu'),null,'and the menu closes');
  assert.ok(app.$('.dx-toast').textContent.includes('已撤销'));
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS menu: purpose groups, disabled reason, undo entry');

// 2. The submenu lists the groups plus "new group"; Esc peels it off before the menu.
await withApp({},async app=>{ const ID=idOf(app,K);
  await app.rightClick(app.sidebarEntry('插件市场')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'工具箱',icon:'folder',color:'#4C9A8A'});
  await app.rightClick(app.sidebarEntry('技能中心')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'资料',icon:'book',color:'#4176e6'});
  await app.rightClick(app.sidebarEntry(K));
  assert.equal(app.$('.dx-menu.dx-submenu'),null,'the submenu starts closed');
  const parent=app.$('.dx-menu-has-sub');
  key(app,'ArrowDown'); key(app,'ArrowDown'); assert.equal(activeLabel(app),'收进分组');
  key(app,'ArrowRight'); assert.ok(app.$('.dx-menu.dx-submenu'),'Right opens the submenu'); assert.equal(parent.getAttribute('aria-expanded'),'true');
  const subLabels=Array.from(app.$('.dx-menu.dx-submenu').querySelectorAll('.dx-menu-item')).map(x=>x.querySelector('.dx-menu-label').textContent);
  assert.deepEqual(JSON.parse(JSON.stringify(subLabels)),['工具箱','资料','收进新分组…']);
  assert.equal(activeLabel(app),'工具箱','its first item is highlighted');
  key(app,'ArrowDown'); assert.equal(activeLabel(app),'资料'); key(app,'ArrowUp'); key(app,'ArrowUp'); assert.equal(activeLabel(app),'收进新分组…','Up wraps inside the submenu');
  key(app,'Escape'); assert.equal(app.$('.dx-menu.dx-submenu'),null,'Esc closes the submenu first'); assert.ok(rootMenu(app),'the menu stays'); assert.equal(activeLabel(app),'收进分组');
  key(app,'ArrowRight'); key(app,'Enter'); await app.flush();
  assert.equal(section(app).sidebar.entries[ID].drawer,section(app).sidebar.drawers[0].id,'Enter puts the entry in the highlighted group'); assert.equal(app.$('.dx-menu'),null); assert.equal(app.$('.dx-menu.dx-submenu'),null);
  await app.rightClick(app.sidebarEntry('自动化任务')); app.$('.dx-menu-has-sub').dispatchEvent(new app.w.Event('pointerenter')); assert.ok(app.$('.dx-menu.dx-submenu'),'hover opens it');
  rootItems(app)[0].dispatchEvent(new app.w.Event('pointerenter')); assert.equal(app.$('.dx-menu.dx-submenu'),null,'hovering another item closes it');
  app.$('.dx-menu-has-sub').dispatchEvent(new app.w.Event('pointerenter')); const subEl=app.$('.dx-menu.dx-submenu'); subEl.dispatchEvent(new app.w.MouseEvent('pointerdown',{bubbles:true,cancelable:true})); assert.ok(rootMenu(app),'a press inside the submenu keeps the menu');
  key(app,'Escape'); key(app,'Escape'); assert.equal(app.$('.dx-menu'),null);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS menu: submenu by keyboard and hover, Esc peels it off');

// 3. The keyboard wraps, leaves disabled items alone and Tab closes; a group row menu dissolves on Enter.
await withApp({},async app=>{ const ID=idOf(app,K);
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'置顶');
  await app.rightClick(app.sidebarEntry(K));
  assert.equal(activeLabel(app),'取消置顶');
  key(app,'ArrowUp'); assert.equal(activeLabel(app),'撤销上一步','Up from the first item wraps to the last');
  key(app,'ArrowDown'); assert.equal(activeLabel(app),'取消置顶');
  key(app,'ArrowDown'); assert.equal(activeLabel(app),'藏起来'); key(app,'Enter'); await app.flush();
  assert.equal(section(app).sidebar.entries[ID].hidden,false,'a disabled item does nothing'); assert.ok(rootMenu(app),'and keeps the menu open');
  key(app,'ArrowRight'); assert.equal(app.$('.dx-menu.dx-submenu'),null,'Right does nothing on a plain item');
  key(app,'Home'); assert.equal(activeLabel(app),'取消置顶');
  key(app,'ArrowLeft'); assert.ok(rootMenu(app),'Left does nothing without a submenu');
  key(app,'Tab'); assert.equal(app.$('.dx-menu'),null,'Tab closes the menu');
  await app.rightClick(app.sidebarEntry('插件市场')); await menu(app,'收进新分组…'); await submitDialog(app,{name:'工具箱'});
  const row=drawerRow(app,section(app).sidebar.drawers[0].id); assert.ok(row,'the group row is rendered'); await app.rightClick(row.querySelector('.dx-drawer-head'));
  assert.deepEqual(JSON.parse(JSON.stringify(labelsOf(app))),['改名 / 换图标颜色','解散分组','撤销上一步']);
  assert.equal(rootItems(app)[1].classList.contains('danger'),true);
  key(app,'ArrowDown'); key(app,'Enter'); await app.flush();
  assert.equal(section(app).sidebar.drawers.length,0,'Enter on 解散分组 dissolves it'); assert.equal(app.$('.dx-menu'),null);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS menu: keyboard navigation, disabled items, group row menu');
