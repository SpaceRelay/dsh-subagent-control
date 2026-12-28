/* Offline checks: Settings has its own finish bar while tidying, the master card is one plain switch row, and the two sides keep separate sessions. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button} from './helpers.mjs';
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
const SID='nav:模型';

/* 1. The master card is a single switch row, and the gear opens a finish bar at the bottom of the Settings left column — only there. */
await withApp({},async app=>{ const {ctrl}=app; await app.mountSection();
  const cfg=app.$('[data-dx-config]'); assert.ok(cfg,'the settings page is mounted');
  assert.equal(app.$('.dx-master-status'),null,'no status chip on the master card'); assert.equal(app.$('.dx-master-line'),null,'no duplicated line on the master card');
  assert.ok(cfg.textContent.includes('总开关')); assert.ok(app.$$('.dx-switch',cfg).length>=1,'the master switch is there');
  assert.equal(app.$('.dx-finish-bar'),null,'no finish bar before tidying');
  const gear=app.$('.dx-gear-trigger'); assert.ok(gear,'the settings gear is there'); await app.click(gear);
  assert.equal(ctrl.sessions.settings.on,true); assert.equal(ctrl.sessions.sidebar.on,false,'the sidebar is not dragged into it');
  const bars=app.$$('.dx-finish-bar'); assert.equal(bars.length,1,'only Settings has a bar'); assert.equal(app.$('.dx-tools'),null,'no tools row in the sidebar');
  const bar=app.$('.dx-finish-bar.dx-settings-finish'); assert.ok(bar,'the settings bar carries its own class'); assert.equal(bar.parentNode,app.$('.AnXs9G_nav'),'it sits at the bottom of the settings left column');
  assert.equal(bar.querySelector('.dx-finish-status').textContent,'整理中');
  // A settings change marks the settings bar, in place.
  app.fns.setEntryHidden(ctrl,'settings',SID,true); await app.flush();
  const st=bar.querySelector('.dx-finish-status'); assert.equal(st.textContent,'还没保存'); assert.equal(st.getAttribute('data-dirty'),'true');
  assert.equal(app.$$('.dx-finish-bar').length,1); assert.equal(app.$('.dx-finish-bar'),bar,'patched in place, not rebuilt');
  await app.click(button(app,bar,'完成')); await app.flush();
  assert.equal(ctrl.sessions.settings.on,false); assert.equal(app.$('.dx-finish-bar'),null); assert.equal(stored(app).layouts[0].settings.entries[SID].hidden,true);
});
console.log('PASS settings finish bar: the gear opens one in Settings only, Done there saves the settings side');

/* 2. The two sides are independent: each opens its own bar, a change on one side marks only that side, and cancelling one leaves the other as it was. */
await withApp({},async app=>{ const {ctrl}=app; await app.mountSection();
  await app.click(app.$('.dx-tidy-btn')); assert.equal(ctrl.sessions.sidebar.on,true); assert.equal(ctrl.sessions.settings.on,false);
  let bars=app.$$('.dx-finish-bar'); assert.equal(bars.length,1,'the sidebar bar only'); assert.equal(bars[0].parentNode,app.sidebar);
  app.fns.setCustomWidth(ctrl,320); await app.flush();
  let sb=app.$('.dx-finish-bar'); assert.equal(sb.parentNode,app.sidebar); assert.equal(sb.querySelector('.dx-finish-status').textContent,'还没保存');
  // Open Settings as well: it gets its own clean bar.
  await app.click(app.$('.dx-gear-trigger')); assert.equal(ctrl.sessions.settings.on,true);
  bars=app.$$('.dx-finish-bar'); assert.equal(bars.length,2); const setBar=app.$('.dx-finish-bar.dx-settings-finish');
  assert.equal(setBar.querySelector('.dx-finish-status').textContent,'整理中','the settings draft is clean'); assert.equal(setBar.querySelector('.dx-finish-status').getAttribute('data-dirty'),null);
  assert.equal(app.$('.dx-finish-bar').querySelector('.dx-finish-status').textContent,'还没保存','the sidebar draft is still marked');
  app.fns.setEntryHidden(ctrl,'settings',SID,true); await app.flush();
  assert.equal(app.$('.dx-finish-bar.dx-settings-finish .dx-finish-status').textContent,'还没保存');
  // Cancel in Settings asks, then discards only the settings draft; the sidebar draft stays as it was.
  await app.click(button(app,app.$('.dx-finish-bar.dx-settings-finish'),'取消')); await app.flush();
  assert.ok(app.$('.dx-mask'),'cancelling a dirty draft asks first');
  await app.click(app.dlgButton('不保存')); await app.flush();
  assert.equal(ctrl.sessions.settings.on,false); assert.equal(ctrl.sessions.sidebar.on,true,'the sidebar keeps tidying');
  assert.equal(app.$$('.dx-finish-bar').length,1); assert.equal(app.$('.dx-finish-bar').parentNode,app.sidebar);
  assert.equal(stored(app).layouts[0].settings.entries[SID].hidden,false); assert.equal(stored(app).layouts[0].width,null); assert.equal(ctrl.effectiveWidth,320,'the sidebar draft preview is still applied');
  // Done in the sidebar saves the sidebar draft, width included.
  await app.click(button(app,app.$('.dx-finish-bar'),'完成')); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(app.$('.dx-finish-bar'),null); assert.equal(stored(app).layouts[0].width,320);
});
console.log('PASS independent sessions: each side has its own bar, marks its own changes and saves on its own');

/* 3. With Settings closed the plugin still works and only the sidebar bar appears. */
await withApp({settingsOpen:false},async app=>{ const {ctrl}=app;
  await app.click(app.$('.dx-tidy-btn')); assert.equal(ctrl.sessions.sidebar.on,true);
  assert.equal(app.$$('.dx-finish-bar').length,1); assert.equal(app.$('.dx-settings-finish'),null);
  await app.fns.saveDraft(ctrl,'sidebar'); await app.flush(); assert.equal(ctrl.sessions.sidebar.on,false); assert.equal(app.$('.dx-finish-bar'),null);
});
console.log('PASS settings closed: only the sidebar bar, nothing breaks');
