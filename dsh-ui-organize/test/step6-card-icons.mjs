/* Offline check: the settings page wears the functional-minimal skin — square cards with a corner bracket, one chamfered code tag per card, an icon without a chip, state tags that carry real numbers, and tabs with index codes. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {makeApp} from './harness.mjs';
import {clean,menu} from './helpers.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const plain=(x)=>JSON.parse(JSON.stringify(x));
async function withApp(opts,fn){ const app=await makeApp(opts); let ok=false; try{ await fn(app); ok=true; } finally { await app.dispose(); } if(ok) clean(app); }
async function settle(app){ await app.flush(); await app.flush(); await new Promise(function(r){ setTimeout(r,5); }); await app.flush(); }
const panelOf=(app,id)=>app.$('[data-dx-config] [role=tabpanel][data-dx-tab='+id+']');
const cardsOf=(app,id)=>app.$$('.dx-card',panelOf(app,id));
const titleOf=(c)=>{const h=c.querySelector('h3');return h?h.textContent.trim():'';};
const codeOf=(c)=>{const e=c.querySelector('.dx-card-code');return e?e.textContent.trim():'';};
const metaOf=(c)=>{const e=c.querySelector('.dx-card-meta');return e?e.textContent.trim():'';};

await withApp({},async app=>{ await app.mountSection();
  const tabs=app.$$('[data-dx-config] [role=tab]');
  assert.deepEqual(plain(tabs.map(x=>x.querySelector('.dx-tab-label').textContent.trim())),['常规','布局','备份'],'tab labels');
  assert.deepEqual(plain(tabs.map(x=>x.querySelector('.dx-tab-code').textContent.trim())),['01','02','03'],'tab index codes');
  assert.equal(tabs[0].querySelector('.dx-tab-code').getAttribute('aria-hidden'),'true','the tab code is hidden from readers');
  const expected={common:['界面整理','哪些地方可以整理','侧栏宽度','习惯','怎么用'],layouts:['当前布局','已保存的布局','宽度怎么记'],backup:['导出','导入','恢复出厂']};
  const codes={common:['A1','A2','A3','A4','A5'],layouts:['B1','B2','B3'],backup:['C1','C2','C3']};
  for(const id of Object.keys(expected)){
    const cards=cardsOf(app,id);
    assert.deepEqual(plain(cards.map(titleOf)),expected[id],'card titles in '+id);
    assert.deepEqual(plain(cards.map(codeOf)),codes[id],'card codes in '+id);
    for(const c of cards){
      const ico=c.querySelector('h3 .dx-card-ico');
      assert.ok(ico,'icon in '+titleOf(c));
      assert.equal(ico.getAttribute('aria-hidden'),'true');
      assert.ok(ico.querySelector('svg.dx-svg'),'the icon draws an svg: '+titleOf(c));
      assert.ok(ico.querySelector('path,circle,rect'),'the icon svg has a shape: '+titleOf(c));
      assert.equal(c.querySelectorAll('.dx-card-ico').length,1,'one icon per card: '+titleOf(c));
      assert.equal(ico.textContent,'','the icon adds no text: '+titleOf(c));
      const code=c.querySelector('.dx-card-code');
      assert.equal(code.getAttribute('aria-hidden'),'true','the code tag is hidden from readers: '+titleOf(c));
      assert.equal(c.querySelector('.dx-card-head'),null,'no header strip: '+titleOf(c));
      assert.equal(c.querySelector('.dx-card-idx'),null,'no index label: '+titleOf(c));
      assert.equal(c.firstElementChild,c.querySelector('h3'),'the title is the first thing in the card: '+titleOf(c));
    }
  }
  console.log('PASS 1: every card has one icon, a code tag and an unchanged title; tabs carry 01/02/03');
});

await withApp({},async app=>{ const ctrl=app.ctrl; await app.mountSection();
  await app.rightClick(app.sidebarEntry('视觉创作')); await menu(app,'藏起来');
  const common=cardsOf(app,'common');
  assert.deepEqual(plain(common.map(titleOf)),['界面整理','哪些地方可以整理','藏起来的入口','侧栏宽度','习惯','怎么用']);
  assert.deepEqual(plain(common.map(codeOf)),['A1','A2','A3','A4','A5','A6'],'the hidden card takes the next code');
  const hid=common.find(c=>titleOf(c)==='藏起来的入口');
  assert.ok(hid.querySelector('h3 .dx-card-ico'),'the hidden-entries card has an icon too');
  assert.equal(metaOf(common.find(c=>titleOf(c)==='哪些地方可以整理')),'已开 4/4','the gates tag counts the open gates');
  assert.equal(metaOf(hid),'1 项','the hidden tag counts the hidden entries');
  assert.equal(metaOf(cardsOf(app,'layouts').find(c=>titleOf(c)==='已保存的布局')),'1 套','the layouts tag counts the saved layouts');
  assert.equal(metaOf(common.find(c=>titleOf(c)==='界面整理')),'','no state tag on the master card');
  const marked=(c)=>c.classList.contains('dx-card-accent')||c.classList.contains('dx-card-danger');
  const guide=common.find(c=>titleOf(c)==='怎么用');
  assert.equal(guide.classList.contains('dx-card-accent'),true,'the guide card is marked');
  assert.equal(cardsOf(app,'backup').find(c=>titleOf(c)==='恢复出厂').classList.contains('dx-card-danger'),true,'the reset card is marked red');
  assert.equal(app.$$('[data-dx-config] .dx-card').filter(marked).length,2,'exactly two cards are marked');
  const btn=guide.querySelector('.dx-btn.primary'); assert.ok(btn&&btn.textContent.trim()==='再看一次引导','the guide button is the filled one');
  app.fns.toggleGateAction(ctrl,'page',false); await settle(app);
  const again=cardsOf(app,'common').find(c=>titleOf(c)==='哪些地方可以整理');
  assert.equal(metaOf(again),'已开 3/4','the gates tag follows the state');
  console.log('PASS 2: state tags carry real numbers, follow the state, and only two cards are marked');
});

const css=fs.readFileSync(path.join(root,'src','03e-func-styles.js'),'utf8');
for(const frag of ['.dx-config .dx-card{position:relative','.dx-config .dx-card-code{','clip-path:polygon(','backdrop-filter:blur(','inset 0 -2px 0','inset 2px 0 0 var(--dsw-alias-state-business-primary','inset 2px 0 0 var(--dsw-alias-state-error-primary']) assert.equal(css.includes(frag),true,'style present: '+frag);
const old=fs.readFileSync(path.join(root,'src','03d-card-styles.js'),'utf8');
assert.equal(old.includes('dx-card-idx'),false,'the index labels are gone');
assert.equal(old.includes('dx-card-head'),false,'the header strips are gone');
const dom=fs.readFileSync(path.join(root,'src','04-dom.js'),'utf8');
assert.equal(dom.includes('CARD_CSS_TEXT'),true,'the chip styles are injected with the rest');
assert.equal(dom.includes('FUNC_CSS_TEXT'),true,'the functional skin is injected last');
assert.equal(dom.includes('MIN_CSS_TEXT'),false,'the minimal skin is gone');
assert.equal(fs.existsSync(path.join(root,'src','03e-minimal-styles.js')),false,'the minimal skin file is gone');
const src=fs.readFileSync(path.join(root,'src','09-config-ui.js'),'utf8');
assert.equal(src.includes('dx-card-code'),true,'cards carry a code tag');
assert.equal(src.includes('dx-tab-code'),true,'tabs carry an index code');
console.log('PASS 3: the functional skin ships after the older card styles');
console.log('PASS step6-card-icons');
