/* Offline check: the settings page lists hidden entries and can put them back. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,menu,openEdit,toolbar} from './helpers.mjs';
const K='视觉创作', ID='panel:'+K, M='模型';
const plain=(x)=>JSON.parse(JSON.stringify(x));
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
function hiddenCard(app){ return app.$$('[data-dx-config] .dx-card').find(c=>{ const h=c.querySelector('h3'); return h && h.textContent.trim()==='藏起来的入口'; }); }
function rowsOf(app){ const card=hiddenCard(app); assert.ok(card,'hidden entries card present'); return app.$$('.dx-row',card).map(r=>({title:r.querySelector('.dx-row-title').textContent,desc:r.querySelector('.dx-row-desc').textContent,btn:button(app,r,'放回来')})); }
const sidebarLayout=(app)=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.sidebar);
const settingsLayout=(app)=>app.ctrl.state.layouts.find(l=>l.id===app.ctrl.state.current.settings);
const settingsId=(app,label)=>Object.keys(app.ctrl.settings.map).find(id=>app.ctrl.settings.map[id].label===label);

// 1. Nothing hidden: no card. Hide one sidebar entry and one settings entry: both are listed.
await withApp({},async app=>{
  const {ctrl}=app; await app.mountSection();
  assert.equal(hiddenCard(app),undefined,'no card when nothing is hidden');
  const orderBefore=plain(sidebarLayout(app).sidebar.order); const mid=settingsId(app,M); assert.ok(mid,'settings entry found');
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来');
  await app.rightClick(app.settingsEntry(M)); await menu(app,'藏起来');
  assert.equal(app.visible(app.sidebarEntry(K)),false); assert.equal(app.visible(app.settingsEntry(M)),false);
  assert.equal(sidebarLayout(app).sidebar.entries[ID].hidden,true); assert.equal(settingsLayout(app).settings.entries[mid].hidden,true);
  const snap=stored(app); assert.equal(snap.layouts.find(l=>l.id===snap.current.sidebar).sidebar.entries[ID].hidden,true,'hidden flag persisted');
  let rows=rowsOf(app);
  assert.deepEqual(rows.map(r=>r.title),[K,M]); assert.deepEqual(rows.map(r=>r.desc),['左侧栏','设置左列']);
  // Put one back from the card: it returns to its own place.
  await app.click(rows[0].btn);
  assert.equal(app.visible(app.sidebarEntry(K)),true); assert.equal(sidebarLayout(app).sidebar.entries[ID].hidden,false);
  assert.deepEqual(plain(sidebarLayout(app).sidebar.order),orderBefore,'order untouched by hide and restore');
  rows=rowsOf(app); assert.deepEqual(rows.map(r=>r.title),[M]);
  // Put the rest back in one go: the card goes away.
  await app.click(button(app,hiddenCard(app),'全部放回来'));
  assert.equal(hiddenCard(app),undefined,'card disappears when nothing is hidden'); assert.equal(app.visible(app.settingsEntry(M)),true);
  assert.equal(settingsLayout(app).settings.entries[mid].hidden,false);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS hidden-card: list, restore one, restore all');

// 2. The card follows the master switch: a dormant plugin shows nothing, waking brings it back.
await withApp({},async app=>{
  const {ctrl,fns}=app; await app.mountSection();
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来');
  assert.equal(rowsOf(app).length,1);
  fns.toggleMasterAction(ctrl,false); await app.flush();
  assert.equal(hiddenCard(app),undefined,'no card while dormant');
  fns.toggleMasterAction(ctrl,true); await app.flush();
  assert.equal(rowsOf(app).length,1,'card returns when master is on again');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS hidden-card: master switch');

// 3. While editing, the card previews the draft; cancelling the draft removes the row again.
await withApp({},async app=>{
  const {ctrl}=app; await app.mountSection();
  await openEdit(app);
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来');
  assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.sidebar.dirty,true);
  assert.deepEqual(rowsOf(app).map(r=>r.title),[K],'draft preview shows the hidden entry');
  await toolbar(app,'取消'); await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(app.visible(app.sidebarEntry(K)),true);
  assert.equal(hiddenCard(app),undefined,'discarded draft leaves no row');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS hidden-card: draft preview');