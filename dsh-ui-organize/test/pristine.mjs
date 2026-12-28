/* Offline checks for the sidebar frame: the host keeps its own layout (brand row, new-session row, scrolling middle, footer at the bottom) and we only order entries inside their own box. */
import assert from "node:assert/strict";
import {makeApp} from "./harness.mjs";
import {stored,clean,menu,openEdit,toolbar,drag,submitDialog,orderOf} from "./helpers.mjs";
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
const custom=app=>app.sidebar.hasAttribute("data-dx-custom");
const HIDDEN="panel:视觉创作";
const BOXES=["logoRow","newSessionRow","scrollRegion","scrollArea","panelList","regionArea","footArea","footerActions","settingsArea"];
const HOST_KIDS=["wtg9ga_logoRow","wtg9ga_newSessionRow","wtg9ga_scrollRegion","wtg9ga_footArea"];
const ZONES=[["logo","logoRow"],["new","newSessionRow"],["list","panelList"],["footActions","footerActions"],["settings","settingsArea"]];
const arrOf=app=>{ const c=app.ctrl; return app.fns.arrangementOf(c.sessions.sidebar.on&&c.sessions.sidebar.draft?c.sessions.sidebar.draft:c.state,"sidebar"); };
const byLabel=(app,label)=>app.ctrl.sidebar.entries.find(m=>m.label===label);
const carrier=(app,m,boxName)=>app.fns.flexItemFor(app.ctrl.sidebar[boxName],m.node);
/* The order each visible item should carry inside its own box, counted from the saved or drafted arrangement. */
function expectedOrders(app){
  const arr=arrOf(app); const pos={logo:0,new:0,list:0,footActions:0,settings:0}; const out={};
  for(const token of arr.order){
    if(token.indexOf("dr:")===0){ const d=arr.drawers.find(x=>"dr:"+x.id===token); if(!d) continue; pos.list+=1; if(d.expanded) for(const id of d.members){ const e=arr.entries[id]; if(e&&!e.hidden&&e.drawer===d.id){ pos.list+=1; out[id]=pos.list*10; } } continue; }
    const e=arr.entries[token]; if(!e||e.hidden||e.drawer) continue; const zone=app.fns.entryZone(app.ctrl,"sidebar",token); if(zone==="area") continue;
    pos[zone]+=1; out[token]=pos[zone]*10;
  }
  return out;
}
function hostBoxesUntouched(app,where){
  const s=app.ctrl.sidebar;
  for(const name of BOXES){ const box=s[name]; assert.ok(box,where+": "+name+" exists"); assert.equal(box.hasAttribute("data-dx-box"),false,where+": "+name+" carries no box flag"); assert.equal(box.getAttribute("style"),null,where+": "+name+" has no inline style"); }
  const kids=Array.from(s.root.children).filter(c=>!Array.from(c.classList).some(x=>x.indexOf("dx-")===0)).map(c=>Array.from(c.classList).filter(x=>x.indexOf("dx-")!==0).join(" "));
  assert.deepEqual(kids,HOST_KIDS,where+": the sidebar root still holds the four host boxes in their own order");
  assert.equal(s.newSessionRow.parentNode,s.root,where+": the new-session row stays above the scrolling middle");
  assert.equal(s.footArea.parentNode,s.root,where+": the footer stays the last box");
  assert.equal(app.$$("[data-dx-flat]").length,0,where+": nothing is flattened");
}
function ordersInsideOwnBox(app,where){
  const s=app.ctrl.sidebar; const want=expectedOrders(app); let checked=0;
  for(const [zone,boxName] of ZONES){
    for(const id of Object.keys(want)){
      if(app.fns.entryZone(app.ctrl,"sidebar",id)!==zone) continue;
      const m=s.map[id]; assert.ok(m,zone+" entry "+id+" is known");
      const host=carrier(app,m,boxName);
      assert.equal(orderOf(host),want[id],where+": "+zone+" entry "+id+" order");
      assert.equal(host.parentNode,s[boxName],where+": "+zone+" entry "+id+" stays in its own box");
      assert.equal(m.node.style.display,"",where+": "+zone+" entry "+id+" is shown");
      assert.equal(m.node.classList.contains("dx-item"),false);
      checked+=1;
    }
  }
  assert.ok(checked>=10,where+": the whole sidebar was checked, got "+checked);
  const area=s.map["area:workspaces"]; assert.equal(orderOf(area.node),0,where+": the workspace area is never reordered"); assert.equal(area.node.style.display,"");
}

// 1. A fresh install leaves the host layout alone; the tidy row sits on top of the panel list.
await withApp({},async app=>{
  const s=app.ctrl.sidebar;
  assert.equal(custom(app),false,"fresh install must not rearrange");
  hostBoxesUntouched(app,"fresh");
  for(const m of s.entries){ assert.equal(m.node.style.order,""); assert.equal(m.node.style.display,""); assert.equal(m.node.getAttribute("data-dx-bound"),"entry"); }
  assert.equal(app.$$(".dx-drawer-row").length,0);
  const trig=app.$(".dx-tidy-btn"); assert.ok(trig); const tidyRow=trig.parentNode; assert.equal(tidyRow.classList.contains("dx-tidy-row"),true); assert.equal(tidyRow.parentNode,s.panelList); assert.equal(s.panelList.firstElementChild,tidyRow,"the tidy row is the first row of the panel list"); assert.equal(s.logoRow.classList.contains("dx-brand-host"),false);
  await app.rightClick(app.sidebarEntry("视觉创作")); await menu(app,"藏起来");
  assert.equal(app.visible(app.sidebarEntry("视觉创作")),false); assert.equal(custom(app),true,"hiding one entry switches to the arranged layout");
  hostBoxesUntouched(app,"after hiding");
});
console.log("PASS untouched: a fresh install leaves the host sidebar exactly as it is, the tidy row sits on top of the panel list");

// 2. The arranged layout keeps the host frame: every entry is ordered inside its own box and no box is moved, hidden or restyled.
await withApp({},async app=>{
  await app.rightClick(app.sidebarEntry("视觉创作")); await menu(app,"藏起来");
  assert.equal(custom(app),true);
  hostBoxesUntouched(app,"arranged");
  ordersInsideOwnBox(app,"arranged");
  const hid=app.ctrl.sidebar.map[HIDDEN]; assert.equal(hid.node.style.display,"none"); assert.equal(orderOf(hid.node),0,"a hidden entry is simply not shown");
  assert.equal(app.$(".dx-tidy-btn").parentNode.parentNode,app.ctrl.sidebar.panelList);
  const saved=stored(app); assert.equal(saved.layouts.find(l=>l.id===saved.current.sidebar).sidebar.entries[HIDDEN].hidden,true);
});
console.log("PASS arranged: entries are sorted inside their own host boxes, the frame is untouched");

// 3. Edit mode: entries move inside their own box only, drawer rows live in the panel list, refused drops change nothing, and cancelling restores the saved arrangement.
await withApp({},async app=>{
  const ctrl=app.ctrl;
  await app.rightClick(app.sidebarEntry("技能中心")); await menu(app,"收进新分组…"); await submitDialog(app,{name:"工具箱"});
  const before=JSON.stringify(arrOf(app));
  const more=ctrl.sidebar.map["panel:more"].node;
  let row=app.$(".dx-drawer-row"); assert.ok(row,"drawer row rendered"); assert.equal(row.parentNode,ctrl.sidebar.panelList,"a drawer row lives in the panel list");
  const member=app.sidebarEntry("技能中心"); assert.equal(member.parentNode,ctrl.sidebar.panelList);
  if(row.getAttribute("data-expanded")==="true") assert.equal(member.getAttribute("data-dx-member"),row.getAttribute("data-dx-drawer")); else assert.equal(app.visible(member),false);
  assert.ok(orderOf(row)>orderOf(app.sidebarEntry("ZCode 账号池")) && orderOf(row)<orderOf(more),"the drawer takes the place of the entry it swallowed");
  hostBoxesUntouched(app,"with a drawer");
  await openEdit(app);
  assert.equal(custom(app),true);
  const brand=ctrl.sidebar.map["top:brand"].node, toggle=ctrl.sidebar.map["top:toggle"].node, newBtn=byLabel(app,"新会话").node, help=byLabel(app,"帮助").node, acct=byLabel(app,"账户"), setBtn=byLabel(app,"设置").node;
  await drag(app,app.sidebarEntry("视觉创作"),app.sidebarEntry("插件"),"after");
  assert.equal(arrOf(app).order.indexOf("panel:视觉创作"),arrOf(app).order.indexOf("panel:插件")+1,"a panel moves next to another panel");
  await drag(app,brand,toggle,"after");
  assert.equal(arrOf(app).order.indexOf("top:toggle")+1,arrOf(app).order.indexOf("top:brand"),"the brand row sorts inside itself"); assert.equal(orderOf(brand),20); assert.equal(orderOf(toggle),10);
  await drag(app,help,acct.node,"after");
  assert.equal(arrOf(app).order.indexOf(acct.id)+1,arrOf(app).order.indexOf(byLabel(app,"帮助").id),"the footer actions sort inside themselves"); assert.equal(orderOf(carrier(app,acct,"footerActions")),10); assert.equal(orderOf(help),20);
  const snap=()=>JSON.stringify(ZONES.map(z=>arrOf(app).order.filter(id=>{ const e=arrOf(app).entries[id]; return e&&!e.hidden&&!e.drawer&&app.fns.entryZone(ctrl,"sidebar",id)===z[0]; })));
  const snapBefore=snap();
  await drag(app,brand,app.sidebarEntry("插件"),"after");
  await drag(app,app.sidebarEntry("插件"),setBtn,"after");
  await drag(app,app.sidebarEntry("插件"),newBtn,"after");
  await drag(app,help,setBtn,"after");
  await drag(app,newBtn,app.$(".dx-drawer-row"),"into");
  await drag(app,app.$(".dx-drawer-row"),setBtn,"after");
  assert.equal(snap(),snapBefore,"a drop across host boxes changes nothing");
  await drag(app,app.$(".dx-drawer-row"),app.sidebarEntry("插件"),"before");
  assert.equal(orderOf(app.$(".dx-drawer-row")),10,"a drawer row moves inside the panel list");
  ordersInsideOwnBox(app,"edited"); hostBoxesUntouched(app,"edited");
  await toolbar(app,"取消");
  assert.ok(app.$(".dx-mask"),"cancelling a dirty draft asks first");
  await app.click(app.dlgButton("不保存")); await app.flush();
  assert.equal(ctrl.sessions.sidebar.on,false);
  assert.equal(JSON.stringify(arrOf(app)),before,"the saved arrangement is intact");
  row=app.$(".dx-drawer-row"); assert.ok(row); assert.equal(row.parentNode,ctrl.sidebar.panelList); assert.equal(orderOf(row),60);
  ordersInsideOwnBox(app,"after cancel"); hostBoxesUntouched(app,"after cancel");
});
console.log("PASS edit: moves stay inside their own box, cross-box drops are refused, cancel restores the saved arrangement");

// 4. An entry that shows up later lands in its natural place instead of at the bottom.
await withApp({},async app=>{
  const ctrl=app.ctrl;
  const list=app.$(".wtg9ga_panelList"); const pe=app.doc.createElement("div"); pe.className="wtg9ga_panelEntry";
  const btn=app.doc.createElement("button"); btn.className="wtg9ga_panelRow"; btn.setAttribute("aria-label","新来的插件"); const sp=app.doc.createElement("span"); sp.textContent="新来的插件"; btn.appendChild(sp); pe.appendChild(btn);
  list.insertBefore(pe,app.sidebarEntry("视觉创作"));
  app.fns.renderAll(ctrl); await app.flush();
  const cur=ctrl.sidebar; const order=arrOf(app).order;
  const found=cur.entries.find(m=>m.label==="新来的插件")||null;
  assert.ok(found,"new entry discovered");
  const at=order.indexOf(found.id); const setId=cur.entries.find(m=>m.zone==="settings").id;
  assert.equal(order[at-1],"panel:自动化任务","new entry sits right after the row above it");
  assert.ok(at<order.indexOf(setId),"not pushed below the footer");
  assert.equal(custom(app),false,"still untouched");
  hostBoxesUntouched(app,"later entry");
});
console.log("PASS later entry: a newly installed plugin entry appears in its natural place");

// 5. Hiding every entry of a box leaves the box itself to the host; the tidy row stays on the panel list; the hidden pile in edit mode sits at the end of the panel list.
await withApp({},async app=>{
  const ctrl=app.ctrl; const s=ctrl.sidebar;
  const foot=s.entries.filter(m=>m.box==="foot");
  for(const m of foot) app.fns.setEntryHidden(ctrl,"sidebar",m.id,true);
  await app.flush();
  assert.equal(custom(app),true);
  for(const m of foot) assert.equal(app.visible(m.node),false);
  assert.equal(s.footArea.getAttribute("style"),null,"the footer box itself is left to the host");
  const logo=s.entries.filter(m=>m.box==="logo");
  for(const m of logo) app.fns.setEntryHidden(ctrl,"sidebar",m.id,true);
  await app.flush();
  assert.equal(s.logoRow.getAttribute("style"),null); assert.ok(app.$(".dx-tidy-btn")); assert.equal(app.$(".dx-tidy-btn").parentNode.parentNode,s.panelList);
  await app.rightClick(app.sidebarEntry("插件")); await menu(app,"藏起来");
  await openEdit(app);
  const pile=app.$(".dx-hidden-pile"); assert.ok(pile); assert.equal(pile.parentNode,ctrl.sidebar.panelList,"the hidden pile sits at the end of the panel list"); assert.equal(orderOf(pile),2000000);
  await toolbar(app,"取消"); assert.equal(ctrl.sessions.sidebar.on,false);
  app.fns.setEntryHidden(ctrl,"sidebar",foot[0].id,false); await app.flush();
  assert.equal(app.visible(foot[0].node),true,"a footer button comes back");
  hostBoxesUntouched(app,"empty boxes");
});
console.log("PASS empty boxes: host boxes are left alone when their entries are hidden, the tidy row and the hidden pile stay put");

// 6. A button outside the panel list offers hiding and pinning but no drawer.
await withApp({},async app=>{
  const ctrl=app.ctrl; const setBtn=byLabel(app,"设置").node;
  await app.rightClick(setBtn);
  let labels=app.$$(".dx-menu-item").map(x=>x.textContent.trim());
  assert.ok(labels.includes("藏起来")); assert.equal(labels.includes("收进分组"),false,"a footer button cannot be put in a drawer"); assert.equal(app.$('.dx-menu-has-sub'),null);
  if(ctrl.closeMenu) ctrl.closeMenu();
  await app.rightClick(app.sidebarEntry("插件"));
  labels=app.$$(".dx-menu-item").map(x=>x.textContent.trim());
  assert.ok(labels.includes("收进分组"),"a panel can be put in a drawer");
  const subParent=app.$('.dx-menu-has-sub'); assert.ok(subParent,"the group entry opens a submenu"); subParent.dispatchEvent(new app.w.Event('pointerenter'));
  labels=app.$$('.dx-menu-item').map(x=>x.textContent.trim());
  assert.ok(labels.includes("收进新分组…"),"the submenu carries the group actions");
  if(ctrl.closeMenu) ctrl.closeMenu();
  assert.equal(custom(app),false);
});
console.log("PASS menus: only panel-list entries can be put in a drawer");
