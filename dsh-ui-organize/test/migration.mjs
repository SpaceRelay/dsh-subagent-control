/* Offline checks: handover from the pre-rename install and import of its backups. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean} from './helpers.mjs';
const OLD_KEY='dsh-ui-tidy:v1', NEW_KEY='dsh-ui-organize:v1', OLD_FORMAT='dsh-ui-tidy-export', OLD_OWN='t:page:ui-tidy', NEW_OWN='t:page:ui-organize';
const clone=x=>JSON.parse(JSON.stringify(x));
async function withApp(opts,fn){const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);}
let legacy;
await withApp({},async app=>{
  const s=clone(app.ctrl.state);
  s.guideSeen=true; s.master=true; s.gates={sidebar:true,settings:false,context:true,page:true}; s.mode='independent'; s.askOnDiscard=false; s.drawersStartClosed=true; s.futureNewEntries='remember'; s.widthMode='global'; s.globalWidth=333;
  s.layouts[0].name='迁移前布局'; s.layouts[0].width=311;
  // Build the handover fixture as the pre-rename version would have saved it: only the old own-row token exists there.
  const st=s.layouts[0].settings; st.known=st.known.filter(id=>id!==NEW_OWN); delete st.entries[NEW_OWN]; st.order=st.order.filter(id=>id!==NEW_OWN); st.known.push(OLD_OWN); st.entries[OLD_OWN]={hidden:true,pinned:false,drawer:null}; st.order.push(OLD_OWN);
  s.current.sidebar=s.layouts[0].id; s.current.settings=s.layouts[0].id; legacy=s;
});

// 1. Only the old key exists: state moves to the new key and the old copy is removed after the write.
await withApp({legacyStorage:legacy},async app=>{
  const {ctrl,w}=app; const s=stored(app);
  assert.equal(w.localStorage.getItem(OLD_KEY),null,'legacy copy removed after successful save');
  assert.equal(ctrl.state.master,true); assert.equal(ctrl.state.gates.settings,false); assert.equal(ctrl.state.mode,'independent'); assert.equal(ctrl.state.askOnDiscard,false); assert.equal(ctrl.state.futureNewEntries,'remember'); assert.equal(ctrl.state.widthMode,'global'); assert.equal(ctrl.state.globalWidth,333);
  assert.equal(s.layouts[0].name,'迁移前布局'); assert.equal(s.layouts[0].width,311); assert.equal(s.layouts[0].settings.entries[NEW_OWN].hidden,true); assert.equal(s.layouts[0].settings.entries[OLD_OWN],undefined); assert.equal(s.layouts[0].settings.known.includes(OLD_OWN),false); assert.equal(s.layouts[0].settings.order.includes(NEW_OWN),true);
  assert.equal(app.settingsEntry('界面整理').getAttribute('data-dx-id'),NEW_OWN,'the renamed row receives its old saved entry');
});
console.log('PASS migration: old saved preferences, layout width and own Settings row move to the new key; old key removed after save');

// 2. The new key is already in use: it always wins and the old key is left alone.
const newer=clone(legacy); newer.layouts[0].name='新版布局';
await withApp({storage:newer,legacyStorage:legacy,guide:true},async app=>{
  assert.equal(app.ctrl.state.layouts[0].name,'新版布局'); assert.ok(app.w.localStorage.getItem(OLD_KEY),'legacy copy is not touched when the new key already exists');
});
console.log('PASS migration: an existing new-key state takes priority');

// 3. If writing the new key fails, this session still uses the old state and the old key is kept for next time.
await withApp({legacyStorage:legacy,beforeBoot(w){const real=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(k,v){if(k===NEW_KEY)throw new w.DOMException('quota','QuotaExceededError');return real.call(this,k,v);};}},async app=>{
  assert.equal(app.w.localStorage.getItem(NEW_KEY),null); assert.equal(app.w.localStorage.getItem(OLD_KEY),JSON.stringify(legacy)); assert.equal(app.ctrl.state.layouts[0].name,'迁移前布局'); assert.equal(app.ctrl.state.globalWidth,333);
});
console.log('PASS migration: failed new-key write keeps the legacy copy and still loads it');

// 4. Backups exported by the old version still import additively, and the renamed own row keeps its state.
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns; const before=c.state.layouts.length;
  const pkg={format:OLD_FORMAT,version:1,exportedAt:'2026-12-28T00:00:00.000Z',scope:'current',layouts:[{name:'旧备份',width:321,sidebar:{known:['panel:插件市场','panel:视觉创作'],entries:{'panel:插件市场':{hidden:true,pinned:false,drawer:null}},order:['panel:视觉创作','panel:插件市场'],drawers:[]},settings:{known:[OLD_OWN,'nav:模型'],entries:{[OLD_OWN]:{hidden:true,pinned:false,drawer:null}},order:[OLD_OWN,'nav:模型'],drawers:[]}}]};
  f.importText(c,JSON.stringify(pkg)); await app.flush();
  assert.equal(app.$('.dx-mask'),null,'legacy backup is accepted'); assert.equal(c.state.layouts.length,before+1); const got=c.state.layouts.find(x=>x.name==='旧备份'); assert.ok(got); assert.equal(got.width,321); assert.equal(got.sidebar.entries['panel:插件市场'].hidden,true); assert.equal(got.settings.entries[NEW_OWN].hidden,true); assert.equal(got.settings.entries[OLD_OWN],undefined); assert.equal(got.settings.known.includes(OLD_OWN),false);
  const fresh=f.makeExportPackage(c,'current'); assert.equal(fresh.format,'dsh-ui-organize-export','new exports use the new format');
});
console.log('PASS migration: old-format backup imports, legacy own-row token is remapped, new exports use new format');
