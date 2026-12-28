/* Offline checks for the toast stack: order, the cap of four, close buttons, hover, one toast per action and teardown. */
import assert from 'node:assert/strict';
import {makeApp} from './harness.mjs';
import {clean,menu} from './helpers.mjs';
const K='视觉创作', K2='技能中心';
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const texts=(app)=>app.$$('.dx-toast').map(x=>x.querySelector('.dx-toast-text').textContent);

// 1. Newest on top, only four stay, close removes one, hovering holds the clock.
await withApp({},async app=>{ const {ctrl,fns}=app;
  fns.showToast(ctrl,'第一条'); fns.showToast(ctrl,'第二条'); fns.showToast(ctrl,'第三条'); await app.flush();
  assert.equal(app.$$('.dx-toast-stack').length,1,'one stack'); assert.deepEqual(JSON.parse(JSON.stringify(texts(app))),['第三条','第二条','第一条'],'the newest sits on top');
  for(let i=0;i<4;i++) fns.showToast(ctrl,'更多'+i); await app.flush();
  assert.equal(app.$$('.dx-toast').length,4,'only the newest four stay'); assert.equal(texts(app)[0],'更多3'); assert.equal(ctrl.toasts.length,4);
  const top=app.$('.dx-toast'); top.querySelector('.dx-toast-close').dispatchEvent(new app.w.MouseEvent('click',{bubbles:true,cancelable:true})); await app.flush();
  assert.equal(app.$$('.dx-toast').length,3,'the close button removes just its own toast'); assert.equal(texts(app)[0],'更多2');
  fns.showToast(ctrl,'悬停',{duration:40}); await app.flush(); const hov=app.$('.dx-toast');
  hov.dispatchEvent(new app.w.Event('pointerenter')); await sleep(120); assert.equal(hov.parentNode!==null,true,'hovering holds the clock');
  hov.dispatchEvent(new app.w.Event('pointerleave')); await sleep(120); assert.equal(app.$$('.dx-toast').some(x=>x.textContent.includes('悬停')),false,'it leaves once the pointer does');
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS toasts: order, cap of four, close, hover');

// 2. One action, one toast; a history notice never takes the next action's undo button.
await withApp({},async app=>{ const {ctrl}=app;
  await app.rightClick(app.sidebarEntry(K)); await menu(app,'藏起来'); await app.flush();
  assert.equal(app.$$('.dx-toast').length,1); assert.equal(app.$$('.dx-toast-action').length,1); assert.equal(app.$('.dx-toast-action').textContent.trim(),'撤销');
  await app.click(app.$('.dx-toast-action')); await app.flush();
  assert.ok(app.$('.dx-toast').textContent.includes('已撤销')); assert.equal(app.$$('.dx-toast-action').length,0,'the history notice has no undo button');
  await app.rightClick(app.sidebarEntry(K2)); await menu(app,'置顶'); await app.flush();
  assert.equal(app.$$('.dx-toast-action').length,1,'the next action gets its own'); assert.equal(app.$('.dx-toast').textContent.includes('已撤销'),false);
  assert.equal(app.errors.length,0,app.errors.join('\n'));
});
console.log('PASS toasts: one per action, notices stay clean');

// 3. A toast with an undo button lives longer, and the stack goes away with the plugin.
await withApp({},async app=>{ const {ctrl,fns}=app;
  fns.showToast(ctrl,'带撤销',{actionLabel:'撤销',onAction(){}}); const withAction=ctrl.toasts[ctrl.toasts.length-1]; assert.equal(withAction.left,8000);
  fns.showToast(ctrl,'普通'); const plain=ctrl.toasts[ctrl.toasts.length-1]; assert.equal(plain.left,5000);
  await app.dispose(); assert.equal(app.$('.dx-toast-stack'),null,'the stack goes away with the plugin'); assert.equal(ctrl.toasts.length,0);
});
console.log('PASS toasts: undo toasts live longer, teardown clears the stack');