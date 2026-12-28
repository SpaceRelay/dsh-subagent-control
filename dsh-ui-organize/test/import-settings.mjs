/* Offline checks for restoring preferences from a complete backup. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,submitDialog} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const json=v=>JSON.stringify(v);
function prefs(s){return json({master:s.master,gates:s.gates,needsReenable:s.needsReenable,mode:s.mode,askOnDiscard:s.askOnDiscard,drawersStartClosed:s.drawersStartClosed,futureNewEntries:s.futureNewEntries,widthMode:s.widthMode,globalWidth:s.globalWidth,current:s.current});}
function backup(settings,layouts){return {format:'dsh-ui-organize-export',version:1,scope:'all',layouts:layouts||[{name:'备份里的新布置',width:333,sidebar:{},settings:{}}],settings};}
function goodSettings(over={}){return Object.assign({version:1,master:true,gates:{sidebar:true,settings:true,context:true,page:true},mode:'linked',askOnDiscard:true,drawersStartClosed:false,futureNewEntries:'show',widthMode:'layout',globalWidth:null},over);}
const restored='开关和习惯也一起恢复了'; const kept='设置部分无法识别';

await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar; const visual=Object.values(c.sidebar.map).find(x=>x.label==='视觉创作').id;
  f.setCustomWidth(c,311); await app.flush(); assert.equal(c.effectiveWidth,311);
  let p=f.openDrawerDialog(c,'sidebar',null,{entryId:visual}); await submitDialog(app,{name:'原来的口袋'}); await p; await app.flush();
  assert.equal(c.state.layouts[0].sidebar.drawers[0].expanded,true); const oldWidth=c.state.layouts[0].width;
  const incoming=goodSettings({master:true,gates:{sidebar:true,settings:true,context:false,page:true},mode:'linked',askOnDiscard:false,drawersStartClosed:true,futureNewEntries:'remember',widthMode:'global',globalWidth:287.6});
  f.importText(c,json(backup(incoming))); await app.flush();
  assert.equal(app.$('.dx-mask'),null); assert.ok(c.configStatus.includes('备份里的新布置') && c.configStatus.includes('作为新布局导入') && c.configStatus.includes(restored),c.configStatus);
  assert.equal(c.state.master,true); assert.equal(json(c.state.gates),json({sidebar:true,settings:true,context:false,page:true})); assert.equal(c.state.needsReenable,false);
  assert.equal(c.state.mode,'linked'); assert.equal(c.state.askOnDiscard,false); assert.equal(c.state.drawersStartClosed,true); assert.equal(c.state.futureNewEntries,'remember'); assert.equal(c.state.widthMode,'global'); assert.equal(c.state.globalWidth,288,'finite fractional widths are rounded');
  assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,originalId); assert.equal(c.state.layouts.length,2); assert.equal(c.state.layouts[0].width,oldWidth); assert.equal(c.state.layouts[0].sidebar.drawers[0].expanded,false); assert.equal(c.state.layouts[0].sidebar.entries[visual].drawer,c.state.layouts[0].sidebar.drawers[0].id);
  assert.equal(c.effectiveWidth,288); assert.equal(app.sidebar.style.width,'288px'); const saved=stored(app); assert.equal(saved.globalWidth,288); assert.equal(saved.widthMode,'global'); assert.equal(saved.drawersStartClosed,true); assert.equal(saved.layouts[1].width,333); assert.equal(saved.layouts[1].name,'备份里的新布置');
});
console.log('PASS restore full backup: switches, dialog habit, remember-new assumption, global width, existing drawers collapse, per-layout stored widths and original current layout preserved');

await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar; f.setCustomWidth(c,301); await app.flush();
  let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'设置专用'}); await p; await app.flush(); const settingsOnly=c.state.current.settings; assert.notEqual(settingsOnly,originalId);
  await f.setModeAction(c,'independent'); f.switchLayoutNow(c,'sidebar',originalId); assert.equal(c.state.mode,'independent'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,settingsOnly);
  const incoming=goodSettings({mode:'linked',widthMode:'layout',globalWidth:260}); f.importText(c,json(backup(incoming))); await app.flush(); const imp=c.state.layouts.find(x=>x.name==='备份里的新布置'); assert.ok(imp);
  assert.equal(c.state.mode,'linked'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,originalId,'linked backup reconnects the settings side to the current sidebar layout');
  assert.equal(c.state.widthMode,'layout'); assert.equal(c.state.globalWidth,260,'stored as a preference even though layout width mode ignores it'); assert.equal(c.effectiveWidth,301); assert.equal(app.sidebar.style.width,'301px');
  f.switchLayoutNow(c,'sidebar',imp.id); assert.equal(c.state.current.settings,imp.id); assert.equal(c.effectiveWidth,333,'active layout width, not backup globalWidth'); assert.equal(app.sidebar.style.width,'333px');
});
console.log('PASS restore linked + per-layout width: settings side follows sidebar; ignored global preference is still stored; imported and existing layout widths apply');

await withApp({},async app=>{
  const c=app.ctrl,f=app.fns,originalId=c.state.current.sidebar; let p=f.saveAsLayoutAction(c); await app.flush(); await submitDialog(app,{name:'设置专用'}); await p; await app.flush(); const settingsOnly=c.state.current.settings;
  await f.setModeAction(c,'independent'); f.switchLayoutNow(c,'sidebar',originalId); assert.notEqual(c.state.current.sidebar,c.state.current.settings);
  const incoming=goodSettings({mode:'independent',widthMode:'global',globalWidth:334}); f.importText(c,json(backup(incoming))); await app.flush();
  assert.equal(c.state.mode,'independent'); assert.equal(c.state.current.sidebar,originalId); assert.equal(c.state.current.settings,settingsOnly,'independent backup keeps the two existing picks'); assert.equal(c.effectiveWidth,334); assert.equal(app.sidebar.style.width,'334px'); assert.equal(stored(app).current.settings,settingsOnly);
});
console.log('PASS restore independent + global width: two current sides stay separate and global width applies immediately');

await withApp({},async app=>{
  const c=app.ctrl,f=app.fns; const baseline=prefs(c.state); const invalid=[];
  invalid.push(['settings version missing',p=>{delete p.settings.version;}]); invalid.push(['settings version 2',p=>{p.settings.version=2;}]);
  invalid.push(['settings null',p=>{p.settings=null;}]); invalid.push(['settings array',p=>{p.settings=[];}]);
  invalid.push(['scope current',p=>{p.scope='current';}]); invalid.push(['scope merged',p=>{p.scope='merged';}]);
  invalid.push(['master string',p=>{p.settings.master='false';}]); invalid.push(['master missing',p=>{delete p.settings.master;}]);
  invalid.push(['gates null',p=>{p.settings.gates=null;}]); invalid.push(['gates array',p=>{p.settings.gates=[];}]); invalid.push(['gate missing',p=>{delete p.settings.gates.context;}]); invalid.push(['gate string',p=>{p.settings.gates.page='false';}]);
  invalid.push(['ask string',p=>{p.settings.askOnDiscard='false';}]); invalid.push(['ask missing',p=>{delete p.settings.askOnDiscard;}]); invalid.push(['start-fold string',p=>{p.settings.drawersStartClosed='true';}]);
  invalid.push(['mode unknown',p=>{p.settings.mode='merged';}]); invalid.push(['future unknown',p=>{p.settings.futureNewEntries='copy';}]); invalid.push(['width mode unknown',p=>{p.settings.widthMode='auto';}]);
  invalid.push(['global width string',p=>{p.settings.globalWidth='260';}]); invalid.push(['global width bool',p=>{p.settings.globalWidth=true;}]);
  const tempting=()=>({version:1,master:false,gates:{sidebar:false,settings:false,context:true,page:false},mode:'independent',askOnDiscard:false,drawersStartClosed:true,futureNewEntries:'remember',widthMode:'global',globalWidth:355});
  for (let i=0;i<invalid.length;i+=1){ const [label,mutate]=invalid[i]; const raw={format:'dsh-ui-organize-export',version:1,scope:'all',layouts:[{name:'仍然导入 '+i,width:250+i,sidebar:{},settings:{}}],settings:tempting()}; mutate(raw);
    f.importText(c,json(raw)); await app.flush(); assert.equal(app.$('.dx-mask'),null,label); assert.equal(prefs(c.state),baseline,label+' must not partially restore preferences'); assert.equal(c.state.layouts.length,i+2,label+' still adds its valid layout'); assert.ok(c.configStatus.includes('仍然导入 '+i),label+' status names added layout'); assert.ok(c.configStatus.includes(kept) && c.configStatus.includes('只导入了布局'),label+' status explains settings left alone'); const saved=stored(app); assert.equal(saved.mode,'linked',label+' stored prefs unchanged'); assert.equal(saved.master,true); assert.equal(saved.globalWidth,null);
  }
  const count=c.state.layouts.length; const allOff={format:'dsh-ui-organize-export',version:1,scope:'all',layouts:[],settings:tempting()}; f.importText(c,json(allOff)); await app.flush(); assert.ok(app.$('.dx-mask'),'settings alone cannot be restored without a layout'); assert.ok(app.$('.dx-mask').textContent.includes('没有可用的布局')); assert.equal(prefs(c.state),baseline); await app.click(app.dlgButton('知道了')); await app.flush(); assert.equal(c.state.layouts.length,count);
  const onlyInvalid=backup(tempting(),[null,{name:'缺两边'}]); f.importText(c,json(onlyInvalid)); await app.flush(); assert.ok(app.$('.dx-mask')); assert.equal(prefs(c.state),baseline,'rejected rows do not unlock the settings restore'); await app.click(app.dlgButton('知道了')); await app.flush();
  const currentOnly=json(f.makeExportPackage(c,'current')); assert.equal('settings' in JSON.parse(currentOnly),false); f.importText(c,currentOnly); await app.flush(); assert.equal(app.$('.dx-mask'),null); assert.equal(prefs(c.state),baseline,'a current-only layout file never changes preferences'); assert.equal(c.state.layouts.length,count+1); assert.equal(c.configStatus.includes(restored),false); assert.equal(c.configStatus.includes(kept),false);
  const after=stored(app); assert.equal(after.master,true); assert.equal(after.mode,'linked'); assert.equal(after.widthMode,'layout'); assert.equal(after.globalWidth,null); assert.equal(after.askOnDiscard,true); assert.equal(after.drawersStartClosed,false); assert.equal(after.futureNewEntries,'show'); assert.equal(json(after.gates),json({sidebar:true,settings:true,context:true,page:true}));
});
console.log('PASS invalid preference snapshots: malformed variants ignored as a whole while valid layouts still import, no settings-only restore, current-only file leaves all habits alone');

await withApp({},async app=>{
  const c=app.ctrl,f=app.fns; const incoming=goodSettings({master:true,gates:{sidebar:false,settings:false,context:false,page:false},mode:'linked',askOnDiscard:false,drawersStartClosed:true,futureNewEntries:'remember',widthMode:'global',globalWidth:289}); f.importText(c,json(backup(incoming))); await app.flush();
  assert.equal(c.state.master,false,'an active switch is required for master'); assert.equal(json(c.state.gates),json({sidebar:false,settings:false,context:false,page:false})); assert.equal(c.state.needsReenable,false,'restoring an off backup is not recorded as a host disable'); assert.equal(c.state.mode,'linked'); assert.equal(c.state.widthMode,'global'); assert.equal(c.state.globalWidth,289); assert.equal(stored(app).master,false); assert.equal(c.state.layouts.length,2); assert.ok(c.configStatus.includes(restored));
});
await withApp({},async app=>{
  const c=app.ctrl,f=app.fns; const incoming=goodSettings({master:false,gates:{sidebar:true,settings:false,context:true,page:true},widthMode:'global',globalWidth:222}); f.importText(c,json(backup(incoming))); await app.flush();
  assert.equal(c.state.master,false,'a backup saved while disabled stays disabled'); assert.equal(json(c.state.gates),json({sidebar:true,settings:false,context:true,page:true})); assert.equal(c.state.needsReenable,false); assert.equal(c.state.globalWidth,222); assert.equal(stored(app).master,false); assert.equal(stored(app).needsReenable,false);
});
console.log('PASS canonical master: backup with all switches off or saved while disabled restores disabled, keeps gate facts and never masquerades as a host disable');
