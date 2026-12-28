/* Offline checks: the three-step guide shown the first time a tidy button is pressed, and its replay card on the first tab. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {stored,clean,button,toolbar} from './helpers.mjs';
const withApp=async(opts,fn)=>{const app=await makeApp(opts);let ok=false;try{await fn(app);ok=true;}finally{await app.dispose();}if(ok)clean(app);};
const guide=app=>app.$('.dx-guide-dialog');
const dot=app=>app.$$('.dx-guide-dot').findIndex(d=>d.classList.contains('on'))+1;
async function press(app,label){const dlg=guide(app);const b=button(app,dlg,label);assert.ok(b,'guide button '+label+' in '+app.$$('.dx-guide-dialog button').map(x=>x.textContent.trim()));await app.click(b);}
async function openTab(app,id){await app.mountSection();await app.click(app.$('.dx-tab[data-dx-tab="'+id+'"]'));const p=app.$('.dx-tabpanel[data-dx-tab="'+id+'"]');assert.ok(p&&!p.hasAttribute('hidden'),id+' tab shown');return p;}

await withApp({guide:true},async app=>{
  const c=app.ctrl; assert.equal(c.state.guideSeen,false,'a fresh install has not seen the guide'); assert.equal(app.$('.dx-mask'),null,'nothing pops up by itself');
  assert.ok(app.$('.dx-tidy-btn')); assert.ok(app.$('.dx-gear-trigger'));
  await app.click(app.$('.dx-tidy-btn'));
  const dlg=guide(app); assert.ok(dlg,'the guide opens on the first press');
  assert.equal(c.sessions.sidebar.on,false,'tidying waits until the guide is closed'); assert.equal(app.$('.dx-finish-bar'),null); assert.equal(app.$$('.dx-mask').length,1);
  assert.equal(dlg.querySelector('.dx-dialog-title').textContent,'拖动换位置');
  assert.equal(dlg.querySelector('.dx-guide-text').textContent,'按住每行左边的手柄，上下拖。');
  assert.ok(dlg.querySelector('.dx-guide-icon svg'),'step one has an icon');
  assert.equal(app.$$('.dx-guide-dot',dlg).length,3); assert.equal(dot(app),1);
  assert.ok(dlg.querySelector('.dx-guide-skip')); assert.ok(button(app,dlg,'下一步')); assert.equal(button(app,dlg,'开始整理'),undefined);
  await app.click(app.$('.dx-tidy-btn')); assert.equal(app.$$('.dx-mask').length,1,'a second press does not stack another guide'); assert.equal(c.sessions.sidebar.on,false);
  await press(app,'下一步'); assert.equal(dlg.querySelector('.dx-dialog-title').textContent,'叠在一起变分组'); assert.equal(dlg.querySelector('.dx-guide-text').textContent,'把一项拖到另一项中间松手，就归成一个分组。'); assert.equal(dot(app),2);
  await press(app,'下一步'); assert.equal(dlg.querySelector('.dx-dialog-title').textContent,'不想看的藏起来'); assert.equal(dot(app),3);
  const third=dlg.querySelector('.dx-guide-text').textContent; assert.ok(third.includes('藏起来')); assert.ok(third.includes('已藏起'),'it points at the hidden list that still exists'); assert.equal(third.includes('侧栏底部'),false,'the wording no longer mentions the removed bottom row');
  assert.equal(button(app,dlg,'下一步'),undefined); assert.ok(button(app,dlg,'开始整理'));
  await press(app,'开始整理');
  assert.equal(app.$('.dx-mask'),null); assert.equal(c.sessions.sidebar.on,true,'tidying starts after the guide'); assert.ok(app.$('.dx-finish-bar')); assert.equal(stored(app).guideSeen,true);
});
console.log('PASS guide: first press shows three steps, tidying starts only after the last one');

let saved=null;
await withApp({guide:true},async app=>{
  const c=app.ctrl; await app.click(app.$('.dx-tidy-btn')); assert.ok(guide(app));
  await press(app,'跳过');
  assert.equal(app.$('.dx-mask'),null); assert.equal(c.sessions.sidebar.on,true,'skipping still starts tidying'); assert.equal(stored(app).guideSeen,true);
  await toolbar(app,'取消'); assert.equal(c.sessions.sidebar.on,false,'left tidying without changes'); assert.equal(c.sessions.sidebar.dirty,false);
  await app.click(app.$('.dx-tidy-btn')); assert.equal(app.$('.dx-mask'),null,'no second guide in the same session'); assert.equal(c.sessions.sidebar.on,true);
  saved=stored(app);
});
await withApp({guide:true,storage:saved},async app=>{
  await app.click(app.$('.dx-tidy-btn')); assert.equal(app.$('.dx-mask'),null,'no guide after a reload'); assert.equal(app.ctrl.sessions.sidebar.on,true);
});
console.log('PASS guide: skipping starts tidying and marks it seen; it stays away in the same session and after a reload');

await withApp({guide:true},async app=>{
  const c=app.ctrl; await app.click(app.$('.dx-tidy-btn')); assert.ok(guide(app));
  app.doc.dispatchEvent(new app.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})); await app.flush();
  assert.equal(app.$('.dx-mask'),null); assert.equal(c.sessions.sidebar.on,true); assert.equal(stored(app).guideSeen,true);
});
console.log('PASS guide: Escape closes the guide like the skip button');

await withApp({guide:true},async app=>{
  const c=app.ctrl; const gear=app.$('.dx-gear-trigger'); assert.ok(gear,'the settings gear is there');
  await app.click(gear); assert.ok(guide(app),'the gear opens the guide too'); assert.equal(c.sessions.settings.on,false); assert.equal(c.sessions.sidebar.on,false);
  await press(app,'下一步'); await press(app,'下一步'); await press(app,'开始整理');
  assert.equal(app.$('.dx-mask'),null); assert.equal(c.sessions.settings.on,true); assert.ok(app.$('.dx-settings-finish')); assert.equal(c.sessions.sidebar.on,false); assert.equal(stored(app).guideSeen,true);
});
console.log('PASS guide: the settings gear goes through the same guide');

await withApp({guide:true,storage:{guideSeen:true}},async app=>{
  const c=app.ctrl; const backup=await openTab(app,'backup'); assert.equal(button(app,backup,'再看一次引导'),undefined,'the backup tab keeps only export, import and reset');
  const panel=await openTab(app,'common');
  const card=panel.lastElementChild; assert.equal(card.classList.contains('dx-card'),true,'the guide has its own card at the bottom of the tab'); assert.equal(card.querySelector('h3').textContent,'怎么用'); assert.ok(card.querySelector('.dx-card-desc').textContent.length>0,'the card explains what it is for');
  const replay=button(app,card,'再看一次引导'); assert.ok(replay,'replay button on the first tab'); assert.equal(replay.classList.contains('dx-btn'),true);
  await app.click(replay); const dlg=guide(app); assert.ok(dlg); assert.equal(c.sessions.sidebar.on,false); assert.equal(dlg.querySelector('.dx-dialog-title').textContent,'拖动换位置');
  await press(app,'下一步'); await press(app,'下一步'); assert.ok(button(app,dlg,'知道了')); assert.equal(button(app,dlg,'开始整理'),undefined);
  await press(app,'知道了');
  assert.equal(app.$('.dx-mask'),null); assert.equal(c.sessions.sidebar.on,false,'replaying does not start tidying'); assert.equal(c.sessions.settings.on,false); assert.equal(stored(app).guideSeen,true);
});
console.log('PASS guide: the first tab replays it with a plain close button and never starts tidying');

await withApp({guide:true},async app=>{
  const c=app.ctrl, f=app.fns;
  await app.click(app.$('.dx-tidy-btn')); await press(app,'跳过'); assert.equal(stored(app).guideSeen,true);
  await toolbar(app,'取消');
  const p=f.factoryResetAction(c); await app.flush(); assert.ok(app.$('.dx-mask')); await app.click(app.dlgButton('全部恢复出厂')); await p; await app.flush();
  assert.equal(c.state.layouts.length,1); assert.equal(c.state.guideSeen,true,'factory reset keeps the guide seen'); assert.equal(stored(app).guideSeen,true);
  await app.click(app.$('.dx-tidy-btn')); assert.equal(app.$('.dx-mask'),null,'still no guide after a factory reset'); assert.equal(c.sessions.sidebar.on,true);
  const panel=await openTab(app,'common'); await app.click(button(app,panel,'再看一次引导')); assert.ok(guide(app)); await press(app,'跳过'); assert.equal(c.sessions.sidebar.on,true,'replaying leaves the running tidy session alone');
  await toolbar(app,'完成'); assert.equal(stored(app).guideSeen,true,'saving a draft keeps the guide seen');
});
console.log('PASS guide: the seen flag survives a factory reset, a replay during tidying and a saved draft');
