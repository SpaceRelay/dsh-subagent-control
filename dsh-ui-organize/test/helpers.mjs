/* Development-only helpers for offline behavior checks. */
import assert from 'node:assert/strict';
export function stored(app){ return JSON.parse(app.w.localStorage.getItem('dsh-ui-organize:v1')); }
export function clean(app){ assert.deepEqual(app.errors, [], 'browser console errors: '+app.errors.join('\n')); }
export function button(app,scope,text){ return app.$$('button',scope).find(b=>b.textContent.trim()===text); }
export async function submitDialog(app,{name,emoji,color,icon}={}){
  await app.flush(); const mask=app.$('.dx-mask'); assert.ok(mask,'dialog should be open');
  const form=mask.querySelector('form'); assert.ok(form,'dialog has a form');
  const nameInput=Array.from(form.querySelectorAll('input[type=text]')).find(x=>!x.classList.contains('dx-emoji-input'));
  if(name!==undefined){ nameInput.value=name; nameInput.dispatchEvent(new app.w.Event('input',{bubbles:true})); }
  if(emoji){ const em=form.querySelector('.dx-emoji-input'); em.value=emoji; em.dispatchEvent(new app.w.Event('input',{bubbles:true})); }
  if(icon){ await app.click(form.querySelector(`.dx-icon-choice[data-icon="${icon}"]`)); }
  if(color){ const co=form.querySelector('.dx-color-native'); co.value=color; co.dispatchEvent(new app.w.Event('input',{bubbles:true})); }
  await app.flush(); form.dispatchEvent(new app.w.Event('submit',{bubbles:true,cancelable:true})); await app.flush();
}
const menuText=(x)=>x.textContent.trim();
const findMenuItem=(app,label)=>app.$$('.dx-menu-item').find(x=>menuText(x)===label || menuText(x).startsWith(label));
export async function menu(app,label){
  let item=findMenuItem(app,label);
  if(!item){ const parent=app.$$('.dx-menu-item').find(x=>x.getAttribute('aria-haspopup')==='menu'); if(parent){ parent.dispatchEvent(new app.w.Event('pointerenter')); item=findMenuItem(app,label); } }
  assert.ok(item,'menu entry '+label+' in '+app.$$('.dx-menu-item').map(menuText));
  item.dispatchEvent(new app.w.MouseEvent('click',{bubbles:true,cancelable:true})); await app.flush();
}
export function drawerRow(app,id){ return app.$(`.dx-drawer-row[data-dx-drawer="${id}"]`); }
export async function openEdit(app){ await app.click(app.$('.dx-tidy-btn')); assert.equal(app.ctrl.sessions.sidebar.on,true); }
export async function toolbar(app,label){ const bars=[app.$('.dx-finish-bar'),app.$('.dx-tools')].filter(Boolean); assert.ok(bars.length,'toolbar present'); let b=null; for(const bar of bars){ b=button(app,bar,label); if(b) break; } assert.ok(b,'toolbar button '+label); await app.click(b); }
export function entry(app,region,key){ return region==='sidebar' ? app.sidebarEntry(key) : app.settingsEntry(key); }
export function dragEvent(app,type,node,{y=0,id=null}={}){
  const ev=new app.w.Event(type,{bubbles:true,cancelable:true}); ev.clientY=y; ev.dataTransfer={effectAllowed:'',dropEffect:'',setData(){},getData(){return '';}};
  Object.defineProperty(ev,'target',{value:node}); node.dispatchEvent(ev); return ev;
}
/* A real pointer drag: press the source, move a few pixels to start it, hover the target, release there. */
export function pointer(app,node,type,x,y){ const ev=new app.w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y}); node.dispatchEvent(ev); return ev; }
export async function drag(app,source,target,pos='after'){
  // jsdom has no layout and no hit testing. A small fake rect plus a stubbed elementFromPoint let the real pointer arithmetic run.
  const rect={top:100,bottom:140,left:0,right:200,width:200,height:40};
  const oldS=source.getBoundingClientRect, oldT=target.getBoundingClientRect; source.getBoundingClientRect=()=>rect; target.getBoundingClientRect=()=>rect;
  const doc=app.w.document, had=typeof doc.elementFromPoint==='function', oldFrom=doc.elementFromPoint; doc.elementFromPoint=()=>target;
  const y=pos==='into'||pos==='left'||pos==='right'?120:pos==='before'?105:135; const x=pos==='before'||pos==='left'?20:pos==='after'||pos==='right'?180:100;
  try {
    pointer(app,source,'pointerdown',100,90); assert.ok(app.ctrl.press,'the press is recorded on the source');
    pointer(app,source,'pointermove',100,96); assert.ok(app.ctrl.drag,'moving a few pixels starts the drag');
    pointer(app,target,'pointermove',x,y); await app.flush();
    const landed=!!app.ctrl.drop; const over={defaultPrevented:landed,clientX:x,clientY:y,target};
    pointer(app,target,'pointerup',x,y); await app.flush();
    assert.equal(app.ctrl.drag,null,'the drag is over'); assert.equal(app.ctrl.press,null,'the press is released');
    return over;
  } finally { source.getBoundingClientRect=oldS; target.getBoundingClientRect=oldT; if(had) doc.elementFromPoint=oldFrom; else delete doc.elementFromPoint; }
}
export const orderOf=n=>Number(n.style.getPropertyValue('order'));
/* Entries of the panel list that are on screen, in the order the plugin gave them. */
export function listOrder(app){ const c=app.ctrl; return c.sidebar.entries.filter(e=>app.fns.entryZone(c,'sidebar',e.id)==='list'&&app.visible(e.node)).sort((a,b)=>orderOf(a.node)-orderOf(b.node)); }
export async function closeModal(app,value){ if(app.fns && app.dlgButton){ const body=app.$('.dx-mask'); if(!body)return; const btn=button(app,body,value); if(btn) await app.click(btn); } }