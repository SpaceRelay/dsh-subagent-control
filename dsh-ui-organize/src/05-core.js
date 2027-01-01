/* Core: discovery of native UI, state reconciliation, and rendering the owned rows. */
function dxWarn(scope, err){ try { console.warn('[dsh-ui-organize] ' + scope, err); } catch (_) {} }
/* Each region tidies on its own: the sidebar and the Settings list keep separate edit sessions, so starting one never puts the other into edit mode. */
function sessionOf(ctrl, region){ const s = ctrl.sessions || (ctrl.sessions = { sidebar: { on: false, draft: null, dirty: false }, settings: { on: false, draft: null, dirty: false } }); return s[region] || s.sidebar; }
function isEditing(ctrl, region){ return !!sessionOf(ctrl, region).on; }
function anyEditing(ctrl){ return isEditing(ctrl, 'sidebar') || isEditing(ctrl, 'settings'); }
function working(ctrl, region){ const ses = sessionOf(ctrl, region); return ses.on && ses.draft ? ses.draft : ctrl.state; }
/* The drag affordances are scoped to the region being tidied: the class sits on the sidebar root or on the Settings panel, never on the whole page. */
function syncEditingClass(ctrl, forceOff){
  try {
    const sb = ctrl.sidebar && ctrl.sidebar.root; if (sb) sb.classList.toggle('dx-editing', !forceOff && isEditing(ctrl, 'sidebar'));
    const st = ctrl.settings && ctrl.settings.ok && ctrl.settings.open ? ctrl.settings.panel : null; if (st) st.classList.toggle('dx-editing', !forceOff && isEditing(ctrl, 'settings'));
  } catch (_) {}
}
const SETTINGS_DIALOG_SELECTOR = '[role="dialog"][data-shortcut-modal="settings"]';
/* Watch the native controls this plugin reads or rearranges, not the whole application. These are the sidebar containers whose child lists or nested actions determine its entries. */
const SIDEBAR_WATCH_SUBTREE = ['logoRow', 'newSessionRow', 'panelList', 'footerActions', 'settingsArea'];
/* Register one node for the host observer. Containers this plugin manages are watched inside; only direct child changes are needed on their ancestors to notice replacement. */
function addHostWatchTarget(targets, node, scope, subtree){
  if (!node || node.nodeType !== 1 || !node.isConnected) return;
  const previous = targets.get(node);
  targets.set(node, { scope: previous && previous.scope === 'managed' || scope === 'managed' ? 'managed' : 'anchor', subtree: !!(subtree || (previous && previous.subtree)) });
}
function addHostWatchWithin(targets, node, subtree, boundary){
  addHostWatchTarget(targets, node, 'managed', subtree);
  for (let parent = node.parentElement; parent; parent = parent.parentElement) addHostWatchTarget(targets, parent, boundary && boundary.contains(parent) ? 'managed' : 'anchor', false);
}
function hostObservationTargets(ctrl){
  const targets = new Map(), body = document.body;
  if (!body) return targets;
  addHostWatchTarget(targets, body, 'anchor', false);
  addHostWatchTarget(targets, document.documentElement, 'anchor', false);
  const sidebar = ctrl.sidebar;
  if (sidebar && sidebar.root && sidebar.root.isConnected) {
    const root = sidebar.root;
    addHostWatchTarget(targets, root, 'managed', false);
    for (let parent = root.parentElement; parent; parent = parent.parentElement) addHostWatchTarget(targets, parent, 'anchor', false);
    for (const part of SIDEBAR_WATCH_SUBTREE) if (sidebar[part] && sidebar[part].isConnected) addHostWatchWithin(targets, sidebar[part], true, root);
    /* The workspace area is one entry. Watch its parent for the area being added, removed or replaced; its own session activity is deliberately outside the watch. */
    const area = sidebar.regionArea;
    if (area && area.parentElement && area.parentElement.isConnected) addHostWatchWithin(targets, area.parentElement, false, root);
  }
  const settings = ctrl.settings;
  if (settings && settings.open && settings.panel && settings.panel.isConnected) {
    const boundary = settings.overlay || settings.panel;
    if (settings.ok && settings.navList) {
      addHostWatchWithin(targets, settings.navList, true, boundary);
      /* The header and actions can be replaced independently. Watch their direct children so a newly rendered gear is reattached, not the page content below options. */
      for (const node of [settings.actions, settings.header, settings.nav, settings.panel]) if (node && node.isConnected) addHostWatchWithin(targets, node, false, boundary);
    } else {
      /* The dialog has mounted but its CSS-module prefix is not known yet. Use the subtree only while it is incomplete. */
      addHostWatchWithin(targets, settings.panel, true, boundary);
    }
  }
  /* The desktop host portals Settings straight into body as an empty layer followed by its overlay. Watch that layer only when it is created; the dialog itself is bound on the next render. */
  const fixtureMount = document.getElementById('settings-root'); if (fixtureMount) addHostWatchTarget(targets, fixtureMount, 'managed', false);
  /* Until the sidebar is first found, or while the host is rebuilding it, a bounded startup watch is required to discover it. It ends as soon as the root is bound. */
  if (!sidebar || !sidebar.root || !sidebar.root.isConnected) addHostWatchTarget(targets, body, 'anchor', true);
  return targets;
}
function hostAnchorRecordRelevant(rec, ctrl){
  const oldRoot = ctrl.sidebar && ctrl.sidebar.root, oldPanel = ctrl.settings && ctrl.settings.panel;
  const containsOld = function(node, old){ return !!old && !!node.contains && node.contains(old); };
  const hasSettings = function(node){ return (node.matches && node.matches(SETTINGS_DIALOG_SELECTOR)) || !!(node.querySelector && node.querySelector(SETTINGS_DIALOG_SELECTOR)); };
  for (const node of Array.from(rec.removedNodes || [])) if (node.nodeType === 1 && (containsOld(node, oldRoot) || containsOld(node, oldPanel))) return true;
  for (const node of Array.from(rec.addedNodes || [])) if (node.nodeType === 1 && (hasSettings(node) || containsOld(node, oldRoot))) return true;
  return false;
}
function createController(locale){
  localeApi = locale || null; injectStyles();
  const ctrl = { state: loadState(), sessions: { sidebar: { on: false, draft: null, dirty: false }, settings: { on: false, draft: null, dirty: false } }, activeModal: null, configHost: null, warnings: [], boundNative: new Set(), ownedNodes: [], hiddenOpen: {sidebar:false, settings:false}, menuEl: null, menuCleanup: null, toastEl: null, toastTimer: null, needsConfigRefresh: false, disposed: false, rendering: false };
  ctrl.closeMenu = function(){ if (ctrl.menuCleanup) { try { ctrl.menuCleanup(); } catch (_) {} ctrl.menuCleanup = null; } if (ctrl.menuSub && ctrl.menuSub.parentNode) ctrl.menuSub.parentNode.removeChild(ctrl.menuSub); ctrl.menuSub = null; ctrl.menuSubParent = null; if (ctrl.menuEl && ctrl.menuEl.parentNode) ctrl.menuEl.parentNode.removeChild(ctrl.menuEl); ctrl.menuEl = null; };
  ctrl.observer = new MutationObserver(function(records){
    /* Ignore our own DOM additions/removals; otherwise rebuilding the toolbar or config page would schedule itself forever. */
    const ownBox = function(n){ return !!(n && n.nodeType === 1 && n.matches && n.matches('.dx-owned,.dx-toolbar,.dx-toast,.dx-menu,.dx-mask,.dx-resize-handle,.dx-config,[data-dx-config],.dx-config-mount')); };
    for (const rec of records) {
      const target = rec.target && rec.target.nodeType === 1 ? rec.target : rec.target && rec.target.parentElement;
      if (target && target.closest && target.closest('.dx-owned,.dx-toolbar,.dx-toast,.dx-menu,.dx-mask,.dx-config,.dx-config-mount')) continue;
      const nodes = Array.from(rec.addedNodes || []).concat(Array.from(rec.removedNodes || []));
      if (nodes.length && nodes.every(ownBox)) continue;
      /* Portal layers are created empty and then receive their content. Bind only the new layer and its direct children; never the portal's contents as a whole. */
      const portalTarget = rec.target && rec.target.nodeType === 1 && rec.target.matches('[data-document-portal]');
      if (portalTarget || nodes.some(function(node){ return node.nodeType === 1 && node.matches('[data-document-portal]'); })) {
        const layers = portalTarget ? [rec.target] : nodes.filter(function(node){ return node.nodeType === 1 && node.matches('[data-document-portal]'); });
        for (const layer of layers) for (const node of [layer].concat(Array.from(layer.children || []))) {
          if (!node.isConnected || !ctrl.hostWatchTargets || ctrl.hostWatchTargets.has(node)) continue;
          try { ctrl.observer.observe(node, { childList: true }); ctrl.hostWatchTargets.set(node, { scope: 'anchor', subtree: false }); } catch (_) {}
        }
      }
      const watch = ctrl.hostWatchTargets && ctrl.hostWatchTargets.get(rec.target);
      if (watch && watch.scope === 'managed') { scheduleRender(ctrl); return; }
      const sidebar = ctrl.sidebar;
      /* Discovery is the only broad phase. Once the native root is bound, notifications from outside the managed controls are ignored. */
      if (!sidebar || !sidebar.root || !sidebar.root.isConnected) { scheduleRender(ctrl); return; }
      if (hostAnchorRecordRelevant(rec, ctrl)) { scheduleRender(ctrl); return; }
    }
  });
  return ctrl;
}
function observeHost(ctrl){
  if (ctrl.disposed || ctrl.rendering || !document.body) return;
  try {
    ctrl.observer.disconnect();
    ctrl.hostWatchTargets = hostObservationTargets(ctrl);
    for (const [target, meta] of ctrl.hostWatchTargets) ctrl.observer.observe(target, { childList: true, subtree: meta.subtree });
  } catch (e) { dxWarn('observe', e); }
}
function scheduleRender(ctrl){
  if (ctrl.disposed || ctrl.raf || ctrl.widthDragging) return;
  ctrl.raf = window.requestAnimationFrame(function(){ ctrl.raf = 0; renderAll(ctrl); });
}
function nodeLabel(node){
  if (!node) return '';
  const s = String(node.getAttribute('aria-label') || node.getAttribute('title') || node.textContent || '').replace(/\s+/g, ' ').trim();
  return s.slice(0, 100);
}
function labelKey(s){ return String(s || '').trim().toLowerCase().replace(/[\s/\\:]+/g, '_').slice(0, 70); }
/* Host rows do not expose their registration ids in the DOM. Prefer a record's own stable attributes or its icon geometry over its translated caption, so a language switch does not invent new entries. Rows without either still fall back to their caption. */
function shortHash(text){ let h = 2166136261; for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16)).slice(-8); }
function iconFingerprint(node){ if (!node) return ''; const svg = node.matches && node.matches('svg') ? node : (node.querySelector ? node.querySelector('svg') : null); if (svg) { const shapes = Array.from(svg.querySelectorAll('path,circle,ellipse,rect,line,polyline,polygon,use')).map(function(el){ const attrs = ['d','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','width','height','points','href','xlink:href']; return el.tagName.toLowerCase() + '(' + attrs.map(function(a){ return el.getAttribute(a) || ''; }).join(',') + ')'; }).join(';'); if (shapes) return 'svg:' + shortHash(shapes); } const img = node.matches && node.matches('img') ? node : (node.querySelector ? node.querySelector('img') : null); if (img) { const src = img.getAttribute('src') || ''; if (src) return 'img:' + shortHash(src); } return ''; }
function stableEntryId(out, prefix, label, node, iconNode){ let identity = ''; if (node && node.getAttribute) { for (const a of ['data-panel','data-section','data-entry-id','data-entry','data-command','data-shortcut','href','name']) { const v = node.getAttribute(a); if (v && !(a === 'href' && /^javascript:/i.test(v))) { identity = a + ':' + v; break; } } } if (!identity) identity = iconFingerprint(iconNode || node); const base = identity ? '@' + shortHash(identity) : (labelKey(label) || 'entry'); return uniqueId(out, prefix + base); }
function uniqueId(out, base){ let id = base, n = 2; while (out.seen[id]) { id = base + '~' + n; n += 1; } out.seen[id] = true; return id; }
function pushMeta(out, id, label, node, zone, extra){ const m = Object.assign({ id: id, label: label || t('unnamedEntry'), node: node, zone: zone || 'main' }, extra || {}); out.entries.push(m); out.map[id] = m; return m; }
function classNode(root, name, prefix){
  if (!root) return null;
  if (!prefix) return root.querySelector('[class~="' + name + '"]');
  const token = prefix + '_' + name;
  return root.querySelector('[class~="' + token + '"]');
}
function classAll(root, name, prefix){
  if (!root) return [];
  if (!prefix) return Array.from(root.querySelectorAll('[class~="' + name + '"]'));
  const token = prefix + '_' + name;
  return Array.from(root.querySelectorAll('[class~="' + token + '"]'));
}
/* Prefer the exact 0.3 markup first. On 0.4, require the expanded sidebar's recognizable parts so an unrelated root class cannot be mistaken for it. */
function findHostSidebarRoot(){
  const legacy = document.querySelector('[class~="wtg9ga_root"]:not([role="dialog"])') || document.querySelector('[class~="wtg9ga_root"]');
  if (legacy) return { root: legacy, prefix: 'wtg9ga' };
  let fallback = null;
  const needed = ['logoRow', 'scrollRegion', 'scrollArea', 'panelList', 'footArea', 'footerActions', 'settingsArea'];
  for (const el of Array.from(document.querySelectorAll('[class]'))) {
    for (let i = 0; i < el.classList.length; i++) {
      const token = el.classList[i]; if (!token.endsWith('_root') || token === '_root') continue;
      const prefix = token.slice(0, -5);
      if (!needed.every(function(name){ return classNode(el, name, prefix); })) continue;
      if (el.getAttribute('role') !== 'dialog') return { root: el, prefix: prefix };
      if (!fallback) fallback = { root: el, prefix: prefix };
      break;
    }
  }
  return fallback;
}
function settingsClassPrefix(panel){
  const candidates = [];
  const own = classPrefixFor(panel, 'panel'); if (own) candidates.push(own);
  for (const el of Array.from(panel.querySelectorAll('[class]'))) { const p = classPrefixFor(el, 'navList'); if (p && candidates.indexOf(p) < 0) candidates.push(p); }
  for (const prefix of candidates) if (['navList', 'nav', 'header', 'actions'].every(function(name){ return classNode(panel, name, prefix); })) return prefix;
  return '';
}
function actionableIn(boundary){
  if (!boundary) return [];
  const all = Array.from(boundary.querySelectorAll('button, a[href], [role="button"]'));
  const act = 'button, a[href], [role="button"]';
  return all.filter(function(el){
    if (el.closest('.dx-owned')) return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    let p = el.parentElement;
    while (p && p !== boundary) { if (p.matches && p.matches(act)) return false; p = p.parentElement; }
    return true;
  });
}
function collectNative(ctrl){
  const out = { sidebar: { ok:false, entries: [], map: {}, seen:{} }, settings: { ok:false, open:false, entries: [], map: {}, seen:{} } };
  const warnings = [];
  const foundRoot = findHostSidebarRoot();
  const root = foundRoot && foundRoot.root;
  out.sidebar.root = root || null;
  if (!root) warnings.push(t('regionSidebarRoot'));
  else {
    const s = out.sidebar; s.prefix = foundRoot.prefix; s.drawer = root.getAttribute('role') === 'dialog'; s.hostFrame = findHostGridFrame(root);
    s.logoRow = classNode(root, 'logoRow', s.prefix); s.scrollRegion = classNode(root, 'scrollRegion', s.prefix); s.scrollArea = classNode(root, 'scrollArea', s.prefix); s.panelList = classNode(root, 'panelList', s.prefix); s.footArea = classNode(root, 'footArea', s.prefix); s.footerActions = classNode(root, 'footerActions', s.prefix); s.settingsArea = classNode(root, 'settingsArea', s.prefix); s.regionArea = classNode(root, 'regionArea', s.prefix); s.newSessionRow = classNode(root, 'newSessionRow', s.prefix);
    s.collapsed = root.classList.contains(s.prefix + '_collapsed');
    /* Supplemental styles use our own marker, so a new host hash never requires a new stylesheet. */
    for (const marked of Array.from(document.querySelectorAll('.dx-host-collapsed'))) if (marked !== root || !s.collapsed) marked.classList.remove('dx-host-collapsed');
    root.classList.toggle('dx-host-collapsed', !!s.collapsed);
    const essential = [s.logoRow, s.scrollRegion, s.scrollArea, s.panelList, s.footArea, s.footerActions, s.settingsArea];
    if (essential.some(function(n){ return !n; })) warnings.push(t('regionSidebarParts'));
    else {
      s.ok = true;
      const brand = classNode(s.logoRow, 'brand', s.prefix);
      if (brand) { const m = pushMeta(s, 'top:brand', t('entryBrand'), brand, 'top'); m.kind = 'brand'; m.box = 'logo'; }
      let toggle = s.logoRow.querySelector('[data-sidebar-toggle]'); if (toggle && !toggle.matches('button,a,[role="button"]')) toggle = toggle.closest('button') || toggle;
      if (toggle && s.logoRow.contains(toggle)) { const m = pushMeta(s, 'top:toggle', nodeLabel(toggle) || '收起 / 展开侧栏', toggle, 'top'); m.kind = 'toggle'; m.box = 'logo'; }
      if (s.newSessionRow) { for (const el of actionableIn(s.newSessionRow)) { const lbl = nodeLabel(el); const id = stableEntryId(s, 'new:', lbl, el); const m = pushMeta(s, id, lbl, el, 'top'); m.kind = 'action'; m.box = 'new'; } }
      for (const pe of classAll(s.panelList, 'panelEntry', s.prefix)) {
        if (pe.closest('.dx-owned')) continue;
        const row = classNode(pe, 'panelRow', s.prefix) || pe.querySelector('button'); if (!row) continue;
        const lbl = nodeLabel(row); const id = stableEntryId(s, 'panel:', lbl, row, classNode(pe, 'panelGlyph', s.prefix)); const m = pushMeta(s, id, lbl, pe, 'main'); m.kind = 'panel'; m.row = row;
      }
      const moreBtn = s.panelList.querySelector('button[aria-haspopup="menu"]');
      if (moreBtn) { const anchor = moreBtn.closest('[class~="' + s.prefix + '_moreAnchor"]') || moreBtn; const m = pushMeta(s, 'panel:more', nodeLabel(moreBtn), anchor, 'main'); m.kind = 'more'; m.row = moreBtn; }
      if (s.regionArea) { const m = pushMeta(s, 'area:workspaces', t('entryWorkspaces'), s.regionArea, 'main'); m.kind = 'region'; }
      for (const el of actionableIn(s.footerActions)) { const lbl = nodeLabel(el); const id = stableEntryId(s, 'foot:', lbl, el); const m = pushMeta(s, id, lbl, el, 'footer'); m.kind = 'action'; m.box = 'foot'; }
      for (const el of actionableIn(s.settingsArea)) { const lbl = nodeLabel(el); const id = stableEntryId(s, 'set:', lbl, el); const m = pushMeta(s, id, lbl, el, 'settings'); m.kind = 'action'; m.box = 'foot'; }
    }
  }
  const panel = document.querySelector('[role="dialog"][data-shortcut-modal="settings"]');
  out.settings.panel = panel || null; out.settings.open = !!panel;
  if (panel) {
    const s = out.settings; s.prefix = settingsClassPrefix(panel);
    if (s.prefix) {
      s.navList = classNode(panel, 'navList', s.prefix); s.nav = classNode(panel, 'nav', s.prefix); s.header = classNode(panel, 'header', s.prefix); s.actions = classNode(panel, 'actions', s.prefix); s.overlay = classNode(panel, 'overlay', s.prefix);
      if (!s.overlay) { let outer = panel.parentElement; while (outer && outer !== document.body && outer !== document.documentElement) { if (outer.classList && outer.classList.contains(s.prefix + '_overlay')) { s.overlay = outer; break; } outer = outer.parentElement; } }
    }
    if (!s.navList || !s.nav || !s.header || !s.actions) warnings.push(t('regionSettingsPanel'));
    else {
      s.cells = classAll(s.navList, 'navCell', s.prefix);
      if (!s.cells.length) warnings.push(t('regionSettingsPanel')); else { s.ok = true; for (const cell of s.cells) { const lblNode = classNode(cell, 'navLabel', s.prefix); const lbl = (lblNode ? lblNode.textContent : nodeLabel(cell)).replace(/\s+/g, ' ').trim(); let own = cell.hasAttribute('data-dx-own-page'); /* The host renders this row from our settings.section registration; the row itself is not ours. Its live localized label identifies it. */ if (!own && lbl === t('nav')) { cell.setAttribute('data-dx-own-page', 'true'); own = true; } const id = own ? SELF_PAGE_TOKEN : stableEntryId(s, 'nav:', lbl, cell, classNode(cell, 'navIcon', s.prefix)); const m = pushMeta(s, id, lbl, cell, 'main'); m.kind = 'cell'; m.own = own; } }
    }
  }
  ctrl.warnings = warnings; ctrl.sidebar = out.sidebar; ctrl.settings = out.settings;
  return out;
}
function pinnedAt(arr, index){ const id = arr.order[index]; const m = id ? arr.entries[id] : null; return !!(m && m.pinned); }
/* A newly found entry goes next to the entry that sits before it on screen, so a plugin installed later shows up in its natural place instead of at the bottom. */
function insertTokenNatural(arr, id, before){
  let anchor = -1, next = -1; const mine = before.indexOf(id);
  for (let i = 0; i < before.length; i += 1) {
    if (i === mine) continue; const at = arr.order.indexOf(before[i]); if (at < 0) continue;
    if (i < mine) { if (anchor < 0 || at > anchor) anchor = at; } else if (next < 0 || at < next) next = at;
  }
  let at = arr.order.length;
  if (anchor >= 0) { at = anchor + 1; if (pinnedAt(arr, anchor)) while (pinnedAt(arr, at)) at += 1; }
  else if (next >= 0) at = next;
  arr.order.splice(at, 0, id);
}
function reconcileRegion(ctrl, region, found){
  if (!found.ok) return false; const arr = arrangementOf(working(ctrl, region), region); let changed = false;
  const before = found.entries.map(function(m){ return m.id; });
  for (const m of found.entries) { if (arr.known.indexOf(m.id) < 0) { arr.known.push(m.id); arr.entries[m.id] = { hidden:false, pinned:false, drawer:null }; insertTokenNatural(arr, m.id, before); changed = true; } }
  return changed;
}

/* width is handled in the interaction section; this only clears what we changed. */
function clearNativeProps(ctrl, force){
  for (const node of Array.from(ctrl.boundNative)) {
    if (!node || !node.style) continue;
    try {
      clearDropClasses(node); node.classList.remove('dx-in-drawer'); node.removeAttribute('data-dx-bound'); node.removeAttribute('data-dx-id'); node.removeAttribute('data-dx-drawer'); node.removeAttribute('data-dx-member'); node.removeAttribute('data-dx-zone'); node.classList.remove('dx-item'); node.classList.remove('dx-new-item'); node.classList.remove('dx-group-line'); if (node.getAttribute('draggable') === 'true' || node.getAttribute('draggable') === 'false') node.removeAttribute('draggable');
      node.style.removeProperty('display'); node.style.removeProperty('order'); node.style.removeProperty('margin-left'); node.style.removeProperty('--dx-group-color');
      if (!node.getAttribute('style')) node.removeAttribute('style');
    } catch (_) {}
  }
  ctrl.boundNative.clear();
  /* The finish bar stays put while tidying, so its buttons keep focus and hover state when the sidebar re-renders. */
  const keepBar = !force && isEditing(ctrl, 'sidebar') && ctrl.state && ctrl.state.master && ctrl.finishBar && ctrl.finishBar.parentNode ? ctrl.finishBar : null;
  const keepSettingsBar = !force && isEditing(ctrl, 'settings') && ctrl.state && ctrl.state.master && ctrl.settingsFinishBar && ctrl.settingsFinishBar.parentNode ? ctrl.settingsFinishBar : null;
  for (const kept of [keepBar, keepSettingsBar]) { if (!kept) continue; const at = ctrl.ownedNodes.indexOf(kept); if (at !== -1) ctrl.ownedNodes.splice(at, 1); }
  for (const n of ctrl.ownedNodes) if (n.parentNode) n.parentNode.removeChild(n); ctrl.ownedNodes = [];
  if (ctrl.sidebarTrigger && ctrl.sidebarTrigger.parentNode) ctrl.sidebarTrigger.parentNode.removeChild(ctrl.sidebarTrigger); ctrl.sidebarTrigger = null; ctrl.sidebarTools = null;
  if (!keepBar && ctrl.finishBar && ctrl.finishBar.parentNode) ctrl.finishBar.parentNode.removeChild(ctrl.finishBar); ctrl.finishBar = keepBar;
  if (!keepSettingsBar && ctrl.settingsFinishBar && ctrl.settingsFinishBar.parentNode) ctrl.settingsFinishBar.parentNode.removeChild(ctrl.settingsFinishBar); ctrl.settingsFinishBar = keepSettingsBar;
  if (ctrl.settingsTrigger && ctrl.settingsTrigger.parentNode) ctrl.settingsTrigger.parentNode.removeChild(ctrl.settingsTrigger); ctrl.settingsTrigger = null;
  for (const box of (ctrl.touchedBoxes || [])) { try { box.removeAttribute('data-dx-box'); box.classList.remove('dx-brand-host'); box.style.removeProperty('order'); box.style.removeProperty('display'); if (!box.getAttribute('style')) box.removeAttribute('style'); } catch (_) {} }
  ctrl.touchedBoxes = [];
  for (const wrap of (ctrl.touchedWrappers || [])) { try { wrap.style.removeProperty('order'); if (!wrap.getAttribute('style')) wrap.removeAttribute('style'); } catch (_) {} }
  ctrl.touchedWrappers = [];

  if (ctrl.sidebar && ctrl.sidebar.root) { ctrl.sidebar.root.removeAttribute('data-dx-flat'); ctrl.sidebar.root.removeAttribute('data-dx-custom'); }
  if (ctrl.settings && ctrl.settings.navList) ctrl.settings.navList.classList.remove('dx-settings-nav');
}
function setOrder(node, value){ const v = String(value); if (node.style.getPropertyValue('order') !== v || node.style.getPropertyPriority('order') !== 'important') node.style.setProperty('order', v, 'important'); }
function hideNode(node){ if (node.style.getPropertyValue('display') !== 'none' || node.style.getPropertyPriority('display') !== 'important') node.style.setProperty('display', 'none', 'important'); }
function showNode(node){ if (node.style.getPropertyValue('display') !== '') node.style.removeProperty('display'); }
function indentNode(node, px, color){
  if (px) {
    node.style.setProperty('margin-left', px + 'px', 'important'); node.classList.add('dx-in-drawer');
    /* Members of a group carry a 2px rail in the group colour at their left edge. */
    if (color) { node.style.setProperty('--dx-group-color', color); node.classList.add('dx-group-line'); }
    else { node.classList.remove('dx-group-line'); node.style.removeProperty('--dx-group-color'); }
  } else {
    node.style.removeProperty('margin-left'); node.classList.remove('dx-in-drawer'); node.classList.remove('dx-group-line'); node.style.removeProperty('--dx-group-color');
  }
}
function visualOrder(arr){
  const seq = [];
  for (const token of arr.order) {
    if (token.indexOf('dr:') === 0) { const d = drawerById(arr, token.slice(3)); if (!d) continue; seq.push({ type:'drawer', drawer:d }); if (d.expanded) for (const id of d.members) { const m = arr.entries[id]; if (m && !m.hidden && m.drawer === d.id) seq.push({ type:'entry', id:id, drawer:d, member:true }); } }
    else { const m = arr.entries[token]; if (m && !m.hidden && !m.drawer) seq.push({ type:'entry', id:token }); }
  }
  return seq;
}
function recordOwned(ctrl, el){ ctrl.ownedNodes.push(el); return el; }
function makeChevron(){ const s = makeEl('span', 'dx-drawer-chev'); s.innerHTML = svg(CHEVRON, 'dx-svg'); return s; }
function makeDrawerRow(ctrl, region, d){
  const collapsed = region === 'sidebar' && ctrl.sidebar && ctrl.sidebar.collapsed;
  const row = makeEl('div', 'dx-drawer-row dx-owned dx-owned-region' + (collapsed ? ' dx-rail' : '') + (d.members.length === 0 ? ' dx-empty' : ''));
  row.setAttribute('data-dx-drawer', d.id); row.setAttribute('data-dx-bound', 'drawer'); row.setAttribute('data-expanded', String(!!d.expanded)); row.style.setProperty('--dx-drawer-color', safeColor(d.color));
  row.removeAttribute('draggable');
  const head = makeEl('button', 'dx-drawer-head'); head.type = 'button'; head.setAttribute('aria-expanded', String(!!d.expanded)); head.title = d.name;
  const ic = makeEl('span', 'dx-drawer-icon'); setDrawerIcon(ic, d); head.appendChild(ic); const nameWrap = makeEl('span', 'dx-drawer-name-wrap'); nameWrap.appendChild(makeEl('span', 'dx-drawer-name', d.name)); if (d.members.length === 0) nameWrap.appendChild(makeEl('span', 'dx-drawer-empty-mark', t('drawerEmptyMark'))); head.appendChild(nameWrap); const count = makeEl('span', 'dx-drawer-count', t('drawerCount', {n: d.members.length})); count.title = t('drawerCountTitle', {n:d.members.length}); head.appendChild(count); head.appendChild(makeChevron());
  head.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); setDrawerExpanded(ctrl, region, d.id, !d.expanded); });
  head.addEventListener('contextmenu', function(e){ if (!isEditing(ctrl, region) && ctrl.state.master && ctrl.state.gates.context) { e.preventDefault(); e.stopPropagation(); openDrawerMenu(ctrl, region, d.id, e.clientX, e.clientY); } });
  row.appendChild(head);
  /* Normal mode: a quiet more button sits over the count badge and opens the group menu. */
  if (!isEditing(ctrl, region) && ctrl.state.master && ctrl.state.gates.context) {
    const more = makeEl('button', 'dx-drawer-more dx-icon-action'); more.type = 'button'; more.title = t('drawerMore'); more.setAttribute('aria-label', t('drawerMore')); more.innerHTML = svg(DOTS, 'dx-svg');
    more.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); const r = more.getBoundingClientRect(); openDrawerMenu(ctrl, region, d.id, Math.round(r.left), Math.round(r.bottom + 4)); });
    row.appendChild(more);
  }
  const actions = makeEl('span', 'dx-drawer-actions');
  const edit = makeEl('button', 'dx-icon-action'); edit.type = 'button'; edit.title = t('menuEditAppearance'); edit.setAttribute('aria-label', t('menuEditAppearance')); edit.innerHTML = svg(PENCIL, 'dx-svg'); edit.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); openDrawerDialog(ctrl, region, d.id); });
  const dis = makeEl('button', 'dx-icon-action'); dis.type = 'button'; dis.title = t('menuDissolve'); dis.setAttribute('aria-label', t('menuDissolve')); dis.innerHTML = svg(UNLINK, 'dx-svg'); dis.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dissolveDrawerAction(ctrl, region, d.id); });
  actions.appendChild(edit); actions.appendChild(dis); row.appendChild(actions);
  row.style.order = '0';
  return row;
}
function makeHiddenPile(ctrl, region, hidden){
  const pile = makeEl('div', 'dx-hidden-pile dx-owned dx-owned-region'); pile.setAttribute('data-dx-pile', region);
  const head = makeEl('button', 'dx-pile-head'); head.type = 'button'; const open = !!ctrl.hiddenOpen[region]; head.setAttribute('aria-expanded', String(open)); head.title = t('hiddenPileExpand'); head.appendChild(makeChevron()); head.appendChild(makeEl('span', 'dx-pile-title', t('hiddenPileTitle', {n: hidden.length})));
  head.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); ctrl.hiddenOpen[region] = !open; scheduleRender(ctrl); }); pile.appendChild(head);
  if (open) { const list = makeEl('div', 'dx-pile-list'); for (const id of hidden) { const m = ctrl[region].map[id]; if (!m) continue; const b = makeEl('button', 'dx-pile-item'); b.type = 'button'; b.title = m.label; const ic = makeEl('span'); ic.innerHTML = svg(ICONS.folder, 'dx-svg'); b.appendChild(ic); b.appendChild(makeEl('span', 'dx-pile-name', m.label)); b.appendChild(makeEl('span', 'dx-pile-show', t('menuShow'))); b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); setEntryHidden(ctrl, region, id, false); }); list.appendChild(b); } pile.appendChild(list); }
  return pile;
}
/* True while nothing has been arranged: no drawer, nothing hidden, and every entry still sits where the host put it. The sidebar is then left exactly as the host built it. */
function sidebarIsPristine(ctrl, arr, s){
  if (isEditing(ctrl, 'sidebar')) return false;
  if (arr.drawers && arr.drawers.length) return false;
  const present = {}; let count = 0;
  for (const m of s.entries) { const e = arr.entries[m.id]; if (!e) continue; if (e.hidden || e.drawer) return false; present[m.id] = true; count += 1; }
  const walk = [];
  for (const tok of arr.order) { if (tok.indexOf('dr:') === 0) return false; if (present[tok]) walk.push(tok); }
  if (walk.length !== count) return false;
  let k = 0;
  for (const m of s.entries) { if (!present[m.id]) continue; if (walk[k] !== m.id) return false; k += 1; }
  return true;
}
/* Every entry belongs to one of the host's own boxes: the brand row, the new-session row, the panel list, the workspace area, the footer actions row or the settings row. Entries are only sorted inside their own box, so no host box ever changes its place or its look. */
function entryZone(ctrl, region, id){
  if (region !== 'sidebar') return 'list';
  const info = ctrl.sidebar && ctrl.sidebar.map ? ctrl.sidebar.map[id] : null;
  if (!info) return 'list';
  if (info.kind === 'region') return 'area';
  if (info.box === 'logo') return 'logo';
  if (info.box === 'new') return 'new';
  if (info.zone === 'footer') return 'footActions';
  if (info.zone === 'settings') return 'settings';
  return 'list';
}
function zoneContainer(s, zone){
  if (!s) return null;
  if (zone === 'logo') return s.logoRow;
  if (zone === 'new') return s.newSessionRow;
  if (zone === 'list') return s.panelList;
  if (zone === 'area') return s.regionArea;
  if (zone === 'footActions') return s.footerActions;
  if (zone === 'settings') return s.settingsArea;
  return null;
}
function zonePeers(ctrl, region, id){
  const info = region === 'sidebar' ? ctrl.sidebar : ctrl.settings; if (!info || !info.entries) return 1;
  const zone = entryZone(ctrl, region, id); let n = 0;
  for (const m of info.entries) if (entryZone(ctrl, region, m.id) === zone) n += 1;
  return n;
}
/* Drawers live in the panel list only; a button from another box is hidden instead. */
function canJoinDrawer(ctrl, region, id){ return entryZone(ctrl, region, id) === 'list'; }
/* An entry may move next to another entry only when both sit in the same host box and that box holds more than one entry. */
function canMoveNextTo(ctrl, region, sourceId, targetId){
  if (!sourceId || !targetId || sourceId === targetId) return false;
  if (entryZone(ctrl, region, sourceId) !== entryZone(ctrl, region, targetId)) return false;
  return zonePeers(ctrl, region, sourceId) > 1;
}
/* An older arrangement could hold a brand-row, new-session, workspace or footer entry inside a drawer. Only the panel list takes drawers, so such an entry goes back to its own box. */
function normalizeZones(ctrl, region, found){
  if (region !== 'sidebar' || !found || !found.ok) return false;
  const arr = arrangementOf(working(ctrl, region), region); let changed = false;
  for (const m of found.entries) { const e = arr.entries[m.id]; if (!e || !e.drawer) continue; if (entryZone(ctrl, region, m.id) === 'list') continue; removeEntryFromDrawer(arr, m.id); changed = true; }
  return changed;
}
/* The element that really carries an entry inside its box: when the host wraps a button in slot layers, the order has to be written on the direct child of the box. */
function flexItemFor(container, node){
  if (!container || !node || node.parentNode === container) return node;
  let cur = node;
  while (cur && cur.parentNode && cur.parentNode !== container) { const p = cur.parentNode; if (!p || p.nodeType !== 1 || p === document.body || p === document.documentElement) return node; cur = p; }
  return cur && cur.parentNode === container ? cur : node;
}
/* Switching layouts from the tools row keeps the sidebar in tidying mode: unsaved changes are settled first, then the new layout opens as a fresh draft. */
async function switchLayoutFromTools(ctrl, id){
  try {
    await switchLayoutAction(ctrl, 'sidebar', id);
    if (ctrl.disposed) return;
    if (!isEditing(ctrl, 'sidebar')) startEdit(ctrl, 'sidebar'); else renderAll(ctrl);
  } catch (e) { dxWarn('switch layout', e); }
}
function mountSidebarTidy(ctrl, s, show){
  if (!show || s.collapsed || !s.panelList) return;
  const row = makeEl('div', 'dx-tidy-row dx-owned' + (isEditing(ctrl, 'sidebar') ? ' dx-tools' : '')); row.setAttribute('data-dx-tidy', isEditing(ctrl, 'sidebar') ? 'tools' : 'button');
  if (!isEditing(ctrl, 'sidebar')) {
    const b = makeEl('button', 'dx-tidy-btn'); b.type = 'button'; b.title = t('tidyHint'); b.setAttribute('aria-label', t('tidyLabel')); b.innerHTML = svg(PENCIL, 'dx-svg'); b.appendChild(makeEl('span', 'dx-tidy-text', t('tidyLabel')));
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleEditFrom(ctrl, 'sidebar'); });
    b.addEventListener('contextmenu', function(e){ e.stopPropagation(); });
    b.addEventListener('dragstart', function(e){ e.preventDefault(); e.stopPropagation(); });
    row.appendChild(b); recordOwned(ctrl, row); s.panelList.insertBefore(row, s.panelList.firstChild); ctrl.sidebarTrigger = b; return;
  }
  row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', t('toolsLabel'));
  const sel = makeEl('select', 'dx-tool-select'); sel.title = t('toolbarLayouts'); sel.setAttribute('aria-label', t('toolbarLayouts'));
  for (const l of ctrl.state.layouts) { const o = makeEl('option', '', l.name); o.value = l.id; if (l.id === ctrl.state.current.sidebar) o.selected = true; sel.appendChild(o); }
  sel.addEventListener('change', function(){ switchLayoutFromTools(ctrl, sel.value); });
  row.appendChild(sel);
  const add = makeEl('button', 'dx-tool-btn'); add.type = 'button'; add.title = t('toolbarNewDrawer'); add.setAttribute('aria-label', t('toolbarNewDrawer')); add.innerHTML = svg(ICONS.folder, 'dx-svg'); add.appendChild(makeEl('span', '', t('toolbarNewDrawer'))); add.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); openDrawerDialog(ctrl, 'sidebar'); });
  const historyBtn = function(kind, icon, labelKey, hintKey){ const b = makeEl('button', 'dx-tool-btn dx-tool-icon'); b.type = 'button'; b.title = t(hintKey); b.setAttribute('aria-label', t(labelKey)); b.setAttribute('data-dx-history', kind); b.innerHTML = svg(icon, 'dx-svg'); b.disabled = kind === 'undo' ? !canUndo(ctrl) : !canRedo(ctrl); b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (kind === 'undo') undoStep(ctrl); else redoStep(ctrl); }); return b; };
row.appendChild(add); row.appendChild(historyBtn('undo', UNDO, 'historyUndo', 'historyUndoHint')); row.appendChild(historyBtn('redo', REDO, 'historyRedo', 'historyRedoHint')); recordOwned(ctrl, row); s.panelList.insertBefore(row, s.panelList.firstChild); ctrl.sidebarTools = row;
}
function syncFinishStatus(ctrl, region, bar){
  if (!bar) return;
  const status = bar.querySelector('.dx-finish-status');
  if (!status) return;
  const dirty = !!sessionOf(ctrl, region).dirty;
  status.textContent = t(dirty ? 'unsavedMark' : 'editingMark');
  if (dirty) status.setAttribute('data-dirty', 'true'); else status.removeAttribute('data-dirty');
}
function makeFinishBar(ctrl, region, extra){
  const bar = makeEl('div', 'dx-finish-bar dx-owned' + (extra ? ' ' + extra : ''));
  bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', t('finishBarLabel'));
  bar.appendChild(makeEl('span', 'dx-finish-status'));
  const cancel = makeEl('button', 'dx-btn ghost', t('cancel')); cancel.type = 'button'; cancel.setAttribute('data-dx-finish', 'cancel');
  cancel.addEventListener('click', function(){ guardLeave(ctrl, region).catch(function(e){ dxWarn('cancel draft', e); }); });
  const done = makeEl('button', 'dx-btn primary', t('finish')); done.type = 'button'; done.setAttribute('data-dx-finish', 'save');
  done.addEventListener('click', function(){ saveDraft(ctrl, region); });
  bar.appendChild(cancel); bar.appendChild(done); syncFinishStatus(ctrl, region, bar);
  return recordOwned(ctrl, bar);
}
function mountFinishBar(ctrl, s){
  if (!isEditing(ctrl, 'sidebar') || !s || !s.root) return;
  const kept = ctrl.finishBar;
  if (kept && kept.parentNode === s.root) { syncFinishStatus(ctrl, 'sidebar', kept); return; }
  const bar = makeFinishBar(ctrl, 'sidebar', ''); s.root.appendChild(bar); ctrl.finishBar = bar;
}
/* Settings gets its own finish bar at the bottom of its left column, so tidying started from the gear can be finished without leaving Settings. */
function mountSettingsFinishBar(ctrl, s){
  if (!isEditing(ctrl, 'settings') || !s || !s.ok || !s.nav) return;
  const kept = ctrl.settingsFinishBar;
  if (kept && kept.parentNode === s.nav) { syncFinishStatus(ctrl, 'settings', kept); return; }
  const bar = makeFinishBar(ctrl, 'settings', 'dx-settings-finish'); s.nav.appendChild(bar); ctrl.settingsFinishBar = bar;
}
function applySidebarNative(ctrl){
  const s = ctrl.sidebar; if (!s || !s.root) return; const master = ctrl.state.master;
  if (!master || !s.ok) return;
  const root = s.root;
  const arr = arrangementOf(working(ctrl, 'sidebar'), 'sidebar'); const seq = visualOrder(arr);
  const pristine = sidebarIsPristine(ctrl, arr, s);
  /* An untouched arrangement leaves every host box exactly as it is. Once something is hidden, sorted or put in a drawer, entries are ordered inside their own boxes only: the brand row, the new-session row, the scrolling middle and the pinned footer keep their place and their look. */
  const custom = !pristine;
  if (custom) root.setAttribute('data-dx-custom', 'true');
  const pos = { list: 0, logo: 0, new: 0, area: 0, footActions: 0, settings: 0 }; const seen = {}; const wrappers = new Map();
  for (const item of seq) {
    if (item.type === 'entry') {
      const m = s.map[item.id]; if (!m) continue; const node = m.node; seen[item.id] = true;
      if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', item.id); }
      if (item.drawer) node.setAttribute('data-dx-member', item.drawer.id); else node.removeAttribute('data-dx-member');
      node.setAttribute('data-dx-zone', entryZone(ctrl, 'sidebar', item.id));
      showNode(node);
      if (custom) {
        const zone = entryZone(ctrl, 'sidebar', item.id);
        pos[zone] += 1;
        const itemNode = zone === 'area' ? node : flexItemFor(zoneContainer(s, zone), node);
        if (itemNode && itemNode !== node) {
          const rec = wrappers.get(itemNode) || { count: 0, order: 0 };
          rec.count += 1; if (!rec.order || pos[zone] * 10 < rec.order) rec.order = pos[zone] * 10;
          wrappers.set(itemNode, rec);
        } else if (zone !== 'area') setOrder(node, pos[zone] * 10);
        indentNode(node, item.member ? (s.collapsed ? 4 : 22) : 0, item.member && !s.collapsed ? safeColor(item.drawer.color) : '');
      }
      node.removeAttribute('draggable');
    }
    else if (item.type === 'drawer') {
      const row = recordOwned(ctrl, makeDrawerRow(ctrl, 'sidebar', item.drawer)); pos.list += 1; setOrder(row, pos.list * 10); s.panelList.appendChild(row);
      if (isEditing(ctrl, 'sidebar') && item.drawer.expanded && item.drawer.members.length === 0) { const empty = recordOwned(ctrl, makeEl('div', 'dx-drawer-empty dx-owned dx-owned-region', t(isEditing(ctrl, 'sidebar') ? 'drawerEmptyHint' : 'drawerEmptyNormal'))); setOrder(empty, pos.list * 10 + 1); s.panelList.appendChild(empty); }
    }
  }
  if (custom) {
    /* One wrapper holding several entries cannot be split, so it keeps its natural place. */
    wrappers.forEach(function(rec, node){ if (rec.count === 1) { setOrder(node, rec.order); (ctrl.touchedWrappers = ctrl.touchedWrappers || []).push(node); } });
    for (const m of s.entries) { if (seen[m.id]) continue; const node = m.node; if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', m.id); } hideNode(node); node.setAttribute('data-dx-zone', entryZone(ctrl, 'sidebar', m.id)); node.removeAttribute('draggable'); indentNode(node, 0); }
    const hidden = arr.order.filter(function(id){ const m = arr.entries[id]; return m && m.hidden; });
    if (isEditing(ctrl, 'sidebar')) { const pile = recordOwned(ctrl, makeHiddenPile(ctrl, 'sidebar', hidden)); setOrder(pile, 2000000); s.panelList.appendChild(pile); }
  }
  mountSidebarTidy(ctrl, s, ctrl.state.gates.sidebar); mountFinishBar(ctrl, s);
}
function applySettingsNative(ctrl){
  const s = ctrl.settings; if (!s || !s.ok || !s.open) return; const master = ctrl.state.master; if (!master) return;
  const panel = s.panel, navList = s.navList; navList.classList.add('dx-settings-nav');
  const arr = arrangementOf(working(ctrl, 'settings'), 'settings'); const seq = visualOrder(arr); let pos = 0; const seen = {};
  for (const item of seq) {
    pos += 1; if (item.type === 'entry') { const m = s.map[item.id]; if (!m) continue; const node = m.node; seen[item.id] = true; if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', item.id); } if (item.drawer) node.setAttribute('data-dx-member', item.drawer.id); else node.removeAttribute('data-dx-member'); node.setAttribute('data-dx-zone', 'list'); setOrder(node, pos * 10); indentNode(node, item.member ? 22 : 0, item.member ? safeColor(item.drawer.color) : ''); if (m.own && !ctrl.state.gates.page) hideNode(node); else showNode(node); node.removeAttribute('draggable'); }
    else if (item.type === 'drawer') { const row = recordOwned(ctrl, makeDrawerRow(ctrl, 'settings', item.drawer)); setOrder(row, pos * 10); navList.appendChild(row); if (isEditing(ctrl, 'settings') && item.drawer.expanded && item.drawer.members.length === 0) { const empty = recordOwned(ctrl, makeEl('div', 'dx-drawer-empty dx-owned dx-owned-region', t(isEditing(ctrl, 'settings') ? 'drawerEmptyHint' : 'drawerEmptyNormal'))); setOrder(empty, pos * 10 + 1); navList.appendChild(empty); } }
  }
  for (const m of s.entries) { if (seen[m.id]) continue; const node = m.node; if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', m.id); } setOrder(node, 1000000); hideNode(node); node.removeAttribute('draggable'); indentNode(node, 0); }
  const hidden = arr.order.filter(function(id){ const m = arr.entries[id]; return m && m.hidden; });
  if (isEditing(ctrl, 'settings')) { const pile = recordOwned(ctrl, makeHiddenPile(ctrl, 'settings', hidden)); setOrder(pile, 2000000); navList.appendChild(pile); }
  if (ctrl.state.gates.settings) { const gear = makeEl('button', 'dx-edit-trigger dx-gear-trigger'); gear.type = 'button'; gear.title = isEditing(ctrl, 'settings') ? t('editActiveTitle') : t('settingsGearTitle'); gear.setAttribute('aria-label', gear.title); gear.setAttribute('data-active', String(!!isEditing(ctrl, 'settings'))); gear.innerHTML = svg(PENCIL, 'dx-svg'); gear.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleEditFrom(ctrl, 'settings'); }); recordOwned(ctrl, gear); s.actions.appendChild(gear); ctrl.settingsTrigger = gear; }
}
function renderAll(ctrl){
  if (ctrl.drag || ctrl.press) { try { cancelDrag(ctrl); } catch (_) {} }
  if (ctrl.disposed || ctrl.rendering) return; ctrl.rendering = true; try {
    if (ctrl.observer) ctrl.observer.disconnect();
    const c = collectNative(ctrl);
    const changedSidebar = reconcileRegion(ctrl, 'sidebar', c.sidebar); const changedSettings = reconcileRegion(ctrl, 'settings', c.settings);
    const fixed = normalizeZones(ctrl, 'sidebar', c.sidebar);
    /* A newly found entry goes into the draft of a region that is being tidied, so only a region that is not being tidied is saved right away. */
    const settled = (changedSidebar && !isEditing(ctrl, 'sidebar')) || (changedSettings && !isEditing(ctrl, 'settings')) || (fixed && !isEditing(ctrl, 'sidebar'));
    if (settled) { saveState(ctrl.state); ctrl.needsConfigRefresh = true; }
    clearNativeProps(ctrl); captureHostWidth(ctrl); applySidebarNative(ctrl); applyWidth(ctrl); applySettingsNative(ctrl); syncEditingClass(ctrl);
    if (fixed) showToast(ctrl, t('zoneDrawerFixed'));
    mountFinishBar(ctrl, ctrl.sidebar); mountSettingsFinishBar(ctrl, ctrl.settings); updateConfigPage(ctrl);
  } catch (e) { dxWarn('render', e); } finally { ctrl.rendering = false; observeHost(ctrl); watchHostGrid(ctrl, ctrl.sidebar); }
}
