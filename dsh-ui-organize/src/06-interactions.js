/* Interaction layer: toasts, menus, draft lifecycle, drawers, drag/drop and width. */
function toastStackOf(ctrl){
  if (ctrl.toastStack && ctrl.toastStack.parentNode) return ctrl.toastStack;
  const stack = makeEl('div', 'dx-toast-stack dx-owned');
  /* Windows draws its own title bar over the top of the window, so the stack starts right below it. */
  const bar = document.querySelector('[data-windows-titlebar]');
  if (bar) { let h = 0; try { h = parseFloat(window.getComputedStyle(bar).getPropertyValue('--dsh-windows-titlebar-height')) || 0; } catch (_) {} if (h > 0) stack.style.top = (h + 14) + 'px'; }
  document.body.appendChild(stack); ctrl.toastStack = stack; ctrl.toasts = ctrl.toasts || []; return stack;
}
function showToast(ctrl, message, options){
  options = options || {}; const stack = toastStackOf(ctrl); const list = ctrl.toasts || (ctrl.toasts = []);
  const el = makeEl('div', 'dx-toast'); el.setAttribute('role', 'status');
  const ic = makeEl('span', 'dx-toast-icon'); ic.innerHTML = svg(options.icon || INFO, 'dx-svg'); el.appendChild(ic);
  el.appendChild(makeEl('span', 'dx-toast-text', message));
  const close = makeEl('button', 'dx-toast-close'); close.type = 'button'; close.title = t('toastClose'); close.setAttribute('aria-label', t('toastClose')); close.innerHTML = svg(CLOSE, 'dx-svg'); el.appendChild(close);
  /* Every toast keeps its own clock: hovering pauses it, leaving resumes it, and only the newest four stay. */
  const entry = { el: el, left: options.duration || (options.actionLabel ? 8000 : 5000), timer: null, started: 0, hasAction: false, born: Date.now(), notice: !!options.notice, dismiss: null, addAction: null };
  function dismiss(){ if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; } if (el.parentNode) el.parentNode.removeChild(el); const i = list.indexOf(entry); if (i >= 0) list.splice(i, 1); if (ctrl.toastEl === el) ctrl.toastEl = null; if (ctrl.toastLast === entry) ctrl.toastLast = null; }
  function arm(){ if (entry.timer) clearTimeout(entry.timer); if (entry.left <= 0) { dismiss(); return; } entry.started = Date.now(); entry.timer = setTimeout(function(){ entry.left -= Date.now() - entry.started; if (entry.left <= 0) dismiss(); else arm(); }, entry.left); }
  function pause(){ if (!entry.timer) return; clearTimeout(entry.timer); entry.timer = null; entry.left -= Date.now() - entry.started; }
  function addAction(label, fn){ if (entry.hasAction) return; entry.hasAction = true; const b = makeEl('button', 'dx-toast-action', label); b.type = 'button'; b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dismiss(); fn(); }); el.insertBefore(b, close); }
  entry.dismiss = dismiss; entry.addAction = addAction;
  close.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dismiss(); });
  el.addEventListener('pointerenter', pause); el.addEventListener('pointerleave', arm);
  if (options.actionLabel && typeof options.onAction === 'function') addAction(options.actionLabel, options.onAction);
  while (list.length >= 4) list[0].dismiss();
  stack.insertBefore(el, stack.firstChild); list.push(entry); ctrl.toastEl = el; ctrl.toastLast = entry; arm();
  return el;
}
/* A recorded step gets its undo button on the toast the action just showed, so one action never produces two toasts. */
function noteStep(ctrl, entry, quiet){
  if (!entry) return; const last = ctrl.toastLast;
  if (last && !last.hasAction && !last.notice && last.el && last.el.parentNode && (Date.now() - last.born) < 400) { last.addAction(t('undo'), function(){ undoStep(ctrl); }); return; }
  if (quiet) return; showToast(ctrl, entry.label, { actionLabel: t('undo'), onAction: function(){ undoStep(ctrl); } });
}
function regionStep(ctrl, region, label, run){
  const before = regionSnapshot(ctrl, region); const r = run();
  const done = function(){ noteStep(ctrl, recordRegionStep(ctrl, region, label, before), isEditing(ctrl, region)); return r; };
  if (r && typeof r.then === 'function') return r.then(done); return done();
}
function syncDirtyMark(ctrl, region){ syncFinishStatus(ctrl, region, region === 'settings' ? ctrl.settingsFinishBar : ctrl.finishBar); }
function markDirty(ctrl, region){ const ses = sessionOf(ctrl, region); if (ses.on) { ses.dirty = true; syncDirtyMark(ctrl, region); } }
function persistWorking(ctrl, region){ if (!isEditing(ctrl, region)) saveState(ctrl.state); }
function applyWorkingChange(ctrl, region, dirty){ if (dirty) markDirty(ctrl, region); persistWorking(ctrl, region); renderAll(ctrl); }
function undoSnapshot(ctrl, snapshot){ if (ctrl.disposed) return; ctrl.state = normalizeState(clone(snapshot)); saveState(ctrl.state); renderAll(ctrl); }
function setEntryHidden(ctrl, region, id, hide){
  if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; if (!m || m.pinned) return; if (!!m.hidden === !!hide) return;
  const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry');
  regionStep(ctrl, region, t(hide ? 'histHide' : 'histShow', { name: label }), function(){ hideEntry(arr, id, hide); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t(hide ? 'toastHidden' : 'toastShown', { name: label })); });
}
function setDrawerExpanded(ctrl, region, drawerId, expanded){ if (!ctrl.state.master) return; const d = drawerById(arrangementOf(working(ctrl, region), region), drawerId); if (!d) return; if (d.expanded === !!expanded) return; d.expanded = !!expanded; applyWorkingChange(ctrl, region, isEditing(ctrl, region)); }
function dissolveDrawerAction(ctrl, region, drawerId){ if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const d = drawerById(arr, drawerId); if (!d) return; const name = d.name; regionStep(ctrl, region, t('histDissolve', { name: name }), function(){ dissolveDrawer(arr, drawerId); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastDrawerDissolved', { name: name })); }); }
async function openDrawerDialogInner(ctrl, region, drawerId, opts){
  opts = opts || {}; if (!ctrl.state.master) return; if (opts.entryId && !canJoinDrawer(ctrl, region, opts.entryId)) { showToast(ctrl, t('zoneNoDrawer')); return; } const ws = working(ctrl, region); const arr = arrangementOf(ws, region); const existing = drawerId ? drawerById(arr, drawerId) : null; if (drawerId && !existing) return;
  const result = await dialogDrawer(ctrl, { title: t(existing ? 'drawerEditTitle' : 'drawerNewTitle'), initial: existing || {name:'', icon:'folder', color:PALETTE[0]}, allowDissolve:!!existing, okLabel:t(existing ? 'drawerSave' : 'drawerCreate') });
  if (!result || ctrl.disposed) return; if (!ctrl.state.master) return; const w = working(ctrl, region); const a = arrangementOf(w, region);
  if (result.dissolve) { if (existing) { dissolveDrawer(a, drawerId); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastDrawerDissolved', {name:existing.name})); } return; }
  if (existing) { existing.name = uniqueDrawerName(a, result.name, existing.id); existing.icon = result.icon; existing.emoji = result.emoji || ''; existing.color = safeColor(result.color); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastDrawerUpdated', {name:existing.name})); return; }
  const d = createDrawerObject(a, {name:result.name, icon:result.icon, emoji:result.emoji, color:result.color, expanded:!ctrl.state.drawersStartClosed}); a.drawers.push(d); if (opts.entryId && a.entries[opts.entryId]) { const at = a.order.indexOf(opts.entryId); if (at >= 0) a.order.splice(at, 0, drawerToken(d.id)); else a.order.push(drawerToken(d.id)); putEntryInDrawer(a, opts.entryId, d.id); } else a.order.push(drawerToken(d.id)); applyWorkingChange(ctrl, region, true);
  if (!isEditing(ctrl, region) && opts.entryId) { const label = (ctrl[region].map[opts.entryId] || {}).label || t('unnamedEntry'); showToast(ctrl, t('toastPutDrawer', {name:label, drawer:d.name})); }
}
async function openDrawerDialog(ctrl, region, drawerId, opts){
  opts = opts || {}; if (!ctrl.state.master) return;
  const before = regionSnapshot(ctrl, region); const ex = drawerId ? drawerById(arrangementOf(working(ctrl, region), region), drawerId) : null; const name0 = ex ? ex.name : ''; const entryLabel = opts.entryId ? ((ctrl[region].map[opts.entryId] || {}).label || t('unnamedEntry')) : '';
  await openDrawerDialogInner(ctrl, region, drawerId, opts);
  if (ctrl.disposed) return;
  const label = drawerId ? t('histDrawerLook', { name: name0 }) : (opts.entryId ? t('histIntoDrawer', { name: entryLabel }) : t('histNewDrawer'));
  noteStep(ctrl, recordRegionStep(ctrl, region, label, before), true);
}
function putEntryInDrawerAction(ctrl, region, id, drawerId){ if (!ctrl.state.master) return; if (!canJoinDrawer(ctrl, region, id)) { showToast(ctrl, t('zoneNoDrawer')); return; } const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; const d = drawerById(arr, drawerId); if (!m || !d || m.pinned) return; const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry'); const dname = d.name; regionStep(ctrl, region, t('histIntoDrawer', { name: label }), function(){ putEntryInDrawer(arr, id, drawerId); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastPutDrawer', { name: label, drawer: dname })); }); }
function takeOutDrawerAction(ctrl, region, id){ if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; if (!m || !m.drawer) return; const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry'); regionStep(ctrl, region, t('histTakeOut', { name: label }), function(){ removeEntryFromDrawer(arr, id); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastTakeOut', { name: label })); }); }
function togglePinAction(ctrl, region, id, pin){ if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; if (!m) return; const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry'); regionStep(ctrl, region, t(pin ? 'histPin' : 'histUnpin', { name: label }), function(){ if (pin) pinEntry(arr, id); else unpinEntry(arr, id); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t(pin ? 'toastPinned' : 'toastUnpinned', { name: label }), { duration: 3500 }); }); }
function menuItemsOf(menu){ return Array.prototype.slice.call(menu.children).filter(function(c){ return c.classList.contains('dx-menu-item'); }); }
function setActiveItem(menu, item){ for (const it of menuItemsOf(menu)) it.classList.toggle('dx-active', it === item); }
function makeMenuItem(menu, label, glyphHtml, onClick, opts){
  opts = opts || {};
  const b = makeEl('button', 'dx-menu-item' + (opts.danger ? ' danger' : ''));
  b.type = 'button'; b.setAttribute('role', 'menuitem');
  if (opts.disabled) b.setAttribute('aria-disabled', 'true');
  if (opts.title) b.title = opts.title;
  const g = makeEl('span', 'dx-menu-glyph'); if (glyphHtml) g.innerHTML = glyphHtml; b.appendChild(g);
  b.appendChild(makeEl('span', 'dx-menu-label', label));
  if (opts.key) b.appendChild(makeEl('span', 'dx-menu-key', opts.key));
  if (opts.submenu) { b.classList.add('dx-menu-has-sub'); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); const a = makeEl('span', 'dx-menu-arrow'); a.innerHTML = svg(CHEVRON); b.appendChild(a); b.__dxSub = opts.submenu; }
  b.addEventListener('pointerenter', function(){ hoverMenuItem(b); });
  if (!opts.disabled) b.addEventListener('click', function(e){ e.preventDefault(); if (b.__dxSub) { openSubmenu(b); return; } ctrlCloseMenuFor(b); if (onClick) onClick(e); });
  menu.appendChild(b); return b;
}
function ctrlCloseMenuFor(node){ const menu = node.closest('.dx-menu'); const ctrl = menu && menu.__dxCtrl; if (ctrl) ctrl.closeMenu(); }
function closeSubmenu(ctrl, keepParent){
  const sub = ctrl.menuSub; if (!sub) return;
  if (sub.parentNode) sub.parentNode.removeChild(sub); ctrl.menuSub = null;
  const parent = ctrl.menuSubParent; ctrl.menuSubParent = null;
  if (parent) { parent.setAttribute('aria-expanded', 'false'); parent.classList.remove('dx-open'); }
  if (keepParent && parent && ctrl.menuEl) setActiveItem(ctrl.menuEl, parent);
}
function openSubmenu(item){
  const menu = item.closest('.dx-menu'); const ctrl = menu && menu.__dxCtrl; if (!ctrl || typeof item.__dxSub !== 'function') return;
  if (ctrl.menuSubParent === item) return;
  closeSubmenu(ctrl, false);
  const sub = makeEl('div', 'dx-menu dx-submenu'); sub.setAttribute('role', 'menu'); sub.__dxCtrl = ctrl;
  item.__dxSub(sub);
  const items = menuItemsOf(sub); if (!items.length) return;
  document.body.appendChild(sub);
  const r = item.getBoundingClientRect(); const m = menu.getBoundingClientRect(); const sr = sub.getBoundingClientRect();
  let left = m.right + 4; if (left + sr.width > window.innerWidth - 8) left = Math.max(8, m.left - sr.width - 4);
  const top = Math.max(8, Math.min(r.top, window.innerHeight - sr.height - 8));
  sub.style.left = left + 'px'; sub.style.top = top + 'px';
  ctrl.menuSub = sub; ctrl.menuSubParent = item; item.setAttribute('aria-expanded', 'true'); item.classList.add('dx-open');
  setActiveItem(sub, items[0]);
}
function hoverMenuItem(b){
  const menu = b.closest('.dx-menu'); const ctrl = menu && menu.__dxCtrl; if (!ctrl || (menu !== ctrl.menuEl && menu !== ctrl.menuSub)) return;
  setActiveItem(menu, b);
  if (b.__dxSub) openSubmenu(b); else if (menu === ctrl.menuEl && ctrl.menuSub) closeSubmenu(ctrl, false);
}
function menuKeydown(ctrl, e){
  const k = e.key; const root = ctrl.menuEl; if (!root) return;
  if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (ctrl.menuSub) closeSubmenu(ctrl, true); else ctrl.closeMenu(); return; }
  if (k === 'Tab') { ctrl.closeMenu(); return; }
  if (k !== 'ArrowDown' && k !== 'ArrowUp' && k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'Enter' && k !== ' ' && k !== 'Home' && k !== 'End') return;
  const active = ctrl.menuSub || root; const items = menuItemsOf(active); if (!items.length) return;
  const cur = items.findIndex(function(it){ return it.classList.contains('dx-active'); });
  if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') {
    e.preventDefault(); e.stopPropagation();
    let next = cur;
    if (k === 'Home') next = 0; else if (k === 'End') next = items.length - 1;
    else if (cur < 0) next = k === 'ArrowDown' ? 0 : items.length - 1;
    else next = (cur + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    setActiveItem(active, items[next]); return;
  }
  if (cur < 0) return;
  const it = items[cur];
  if (k === 'ArrowRight') { if (it.__dxSub) { e.preventDefault(); e.stopPropagation(); openSubmenu(it); } return; }
  if (k === 'ArrowLeft') { if (ctrl.menuSub) { e.preventDefault(); e.stopPropagation(); closeSubmenu(ctrl, true); } return; }
  e.preventDefault(); e.stopPropagation();
  if (it.getAttribute('aria-disabled') === 'true') return;
  if (it.__dxSub) { openSubmenu(it); return; }
  it.click();
}
function placeMenu(ctrl, menu, x, y){
  menu.__dxCtrl = ctrl; ctrl.closeMenu(); ctrl.menuEl = menu; document.body.appendChild(menu);
  const r = menu.getBoundingClientRect(); let left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)); let top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8));
  menu.style.left = left + 'px'; menu.style.top = top + 'px';
  const first = menuItemsOf(menu)[0]; if (first) setActiveItem(menu, first);
  const outside = function(t){ return !menu.contains(t) && !(ctrl.menuSub && ctrl.menuSub.contains(t)); };
  const onDown = function(e){ if (outside(e.target)) ctrl.closeMenu(); };
  const onKey = function(e){ menuKeydown(ctrl, e); };
  const onBlur = function(){ ctrl.closeMenu(); };
  const onScroll = function(e){ if (outside(e.target)) ctrl.closeMenu(); };
  document.addEventListener('pointerdown', onDown, true); document.addEventListener('keydown', onKey, true); window.addEventListener('blur', onBlur); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', onBlur);
  ctrl.menuCleanup = function(){ document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey, true); window.removeEventListener('blur', onBlur); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onBlur); };
}
function appendUndoItem(ctrl, menu){
  if (!canUndo(ctrl)) return;
  menu.appendChild(makeEl('div', 'dx-menu-sep'));
  makeMenuItem(menu, t('menuUndoLast'), svg(UNDO), function(){ undoStep(ctrl); }, { key: 'Ctrl+Z' });
}
function openEntryMenu(ctrl, region, id, x, y){
  const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; const info = ctrl[region].map[id]; if (!m || !info) return;
  const menu = makeEl('div', 'dx-menu dx-root'); menu.setAttribute('role', 'menu'); menu.appendChild(makeEl('div', 'dx-menu-title', info.label));
  /* 位置 */
  if (m.pinned) makeMenuItem(menu, t('menuUnpin'), svg(UNLINK), function(){ togglePinAction(ctrl, region, id, false); });
  else makeMenuItem(menu, t('menuPin'), svg(ICONS.flag), function(){ togglePinAction(ctrl, region, id, true); });
  menu.appendChild(makeEl('div', 'dx-menu-sep'));
  /* 显示 */
  if (m.hidden) makeMenuItem(menu, t('menuShow'), svg(ICONS.spark), function(){ setEntryHidden(ctrl, region, id, false); });
  else if (m.pinned) { makeMenuItem(menu, t('menuHide'), svg(ICONS.box), null, { disabled: true, title: t('menuPinCannotHide') }); menu.appendChild(makeEl('div', 'dx-menu-hint', t('menuPinHint'))); }
  else makeMenuItem(menu, t('menuHide'), svg(ICONS.box), function(){ setEntryHidden(ctrl, region, id, true); });
  /* 分组 */
  if (m.drawer) { menu.appendChild(makeEl('div', 'dx-menu-sep')); makeMenuItem(menu, t('menuTakeOut'), svg(UNLINK), function(){ takeOutDrawerAction(ctrl, region, id); }); }
  else if (!m.pinned && canJoinDrawer(ctrl, region, id)) {
    menu.appendChild(makeEl('div', 'dx-menu-sep'));
    makeMenuItem(menu, t('menuIntoDrawer'), svg(ICONS.folder), null, { submenu: function(sub){
      for (const d of arr.drawers) { const sw = '<span class="dx-menu-swatch" style="--sw:' + safeColor(d.color) + '"></span>'; makeMenuItem(sub, d.name, sw, function(){ putEntryInDrawerAction(ctrl, region, id, d.id); }); }
      if (arr.drawers.length) sub.appendChild(makeEl('div', 'dx-menu-sep'));
      makeMenuItem(sub, t('menuNewDrawer'), svg(PLUS), function(){ openDrawerDialog(ctrl, region, null, { entryId: id }); });
    } });
  }
  appendUndoItem(ctrl, menu);
  placeMenu(ctrl, menu, x, y);
}
function openDrawerMenu(ctrl, region, drawerId, x, y){ const d = drawerById(arrangementOf(working(ctrl, region), region), drawerId); if (!d) return; const menu = makeEl('div', 'dx-menu dx-root'); menu.setAttribute('role', 'menu'); menu.appendChild(makeEl('div', 'dx-menu-title', d.name)); makeMenuItem(menu, t('menuEditAppearance'), svg(PENCIL), function(){ openDrawerDialog(ctrl, region, drawerId); }); makeMenuItem(menu, t('menuDissolve'), svg(UNLINK), function(){ dissolveDrawerAction(ctrl, region, drawerId); }, { danger: true }); appendUndoItem(ctrl, menu); placeMenu(ctrl, menu, x, y); }
function startEdit(ctrl, region){ const ses = sessionOf(ctrl, region); ses.on = true; ses.draft = clone(ctrl.state); ses.dirty = false; ses.serial = (ctrl.historySeq = (ctrl.historySeq || 0) + 1); ctrl.hiddenOpen[region] = false; renderAll(ctrl); }
function cancelDrag(ctrl){ endDrag(ctrl, false); }
/* Pointer-driven drag. Native drag-and-drop leaned on the system drag loop, which felt frozen in the real window; every pointer event now does one hit test per frame and nothing else. */
function dragLabel(ctrl, d){
  try {
    if (d.type === 'drawer') { const dr = drawerById(arrangementOf(working(ctrl, d.region), d.region), d.id); return (dr && dr.name) || d.id; }
    const m = ctrl[d.region] && ctrl[d.region].map[d.id]; return (m && m.label) || d.id;
  } catch (_) { return d.id; }
}
function makeDragGhost(ctrl, d){
  const g = makeEl('div', 'dx-drag-ghost dx-owned'); g.setAttribute('aria-hidden', 'true'); g.textContent = dragLabel(ctrl, d);
  (document.body || document.documentElement).appendChild(g); return g;
}
function dragContainer(ctrl, region){ return region === 'sidebar' ? (ctrl.sidebar && ctrl.sidebar.root) : (ctrl.settings && ctrl.settings.navList); }
function resolveDrop(ctrl, d, raw, x, y){
  const el = raw && raw.closest ? raw.closest('[data-dx-bound]') : null; if (!el) return null;
  const container = dragContainer(ctrl, d.region); if (!container || !container.contains(el)) return null;
  const bound = el.getAttribute('data-dx-bound'); if (bound !== 'entry' && bound !== 'drawer') return null;
  if (el === d.node) return null;
  const tid = bound === 'entry' ? el.getAttribute('data-dx-id') : el.getAttribute('data-dx-drawer'); if (!tid || (d.type === 'entry' && bound === 'entry' && tid === d.id)) return null;
  const rect = el.getBoundingClientRect();
  /* Rows that run sideways (brand row, new-session row, footer actions, settings row) drop to the left or right; only the panel list can take an entry into something. */
  const zone = bound === 'entry' ? entryZone(ctrl, d.region, tid) : 'list'; const sideways = zone !== 'list' && zone !== 'area';
  const firstHalf = sideways ? x < rect.left + rect.width * 0.5 : y < rect.top + rect.height * 0.5;
  let pos = 'into';
  if (bound === 'drawer') pos = d.type === 'drawer' ? (firstHalf ? 'before' : 'after') : 'into';
  else if (d.type === 'drawer' || sideways) pos = firstHalf ? 'before' : 'after';
  else if (y < rect.top + rect.height * 0.33) pos = 'before'; else if (y > rect.bottom - rect.height * 0.33) pos = 'after';
  const arrNow = arrangementOf(working(ctrl, d.region), d.region), sourceNow = d.type === 'entry' ? arrNow.entries[d.id] : null, pinnedSource = !!(sourceNow && sourceNow.pinned);
  if (pinnedSource && bound !== 'entry') return null;
  if (bound === 'entry') { const targetNow = arrNow.entries[tid]; if (!targetNow) return null; if (pinnedSource) { if (!targetNow.pinned) return null; pos = firstHalf ? 'before' : 'after'; } else if (targetNow.pinned) return null; }
  let label = null;
  if (pos === 'into') { let dd = null; if (bound === 'drawer') dd = drawerById(arrNow, tid); else { const te = arrNow.entries[tid]; dd = te && te.drawer ? drawerById(arrNow, te.drawer) : null; } label = dd ? t('drawerDropHere', {name: dd.name}) : t('dropNewGroup'); }
  return { targetType: bound, targetId: tid, pos: pos, region: d.region, node: el, sideways: sideways, label: label };
}
function paintDrop(ctrl, drop){
  const prev = ctrl.drop;
  if (prev && prev.node && (!drop || prev.node !== drop.node)) clearDropClasses(prev.node);
  if (!drop) { ctrl.drop = null; return; }
  if (prev && prev.node === drop.node && prev.pos === drop.pos) { ctrl.drop = drop; return; }
  if (prev && prev.node === drop.node) clearDropClasses(prev.node);
  drop.node.classList.add(drop.pos === 'into' ? 'dx-drop-into' : drop.pos === 'before' ? (drop.sideways ? 'dx-drop-left' : 'dx-drop-before') : (drop.sideways ? 'dx-drop-right' : 'dx-drop-after'));
  if (drop.pos === 'into' && drop.label) drop.node.setAttribute('data-dx-drop-label', drop.label);
  ctrl.drop = drop;
}
function autoScroll(ctrl, d, pt){
  const box = d.region === 'sidebar' ? (ctrl.sidebar && (ctrl.sidebar.scrollArea || ctrl.sidebar.root)) : (ctrl.settings && ctrl.settings.navList); if (!box) return;
  const r = box.getBoundingClientRect(); if (!r || !r.height) return;
  const edge = 36; let step = 0;
  if (pt.y < r.top + edge) step = -Math.ceil((r.top + edge - pt.y) / edge * 14); else if (pt.y > r.bottom - edge) step = Math.ceil((pt.y - (r.bottom - edge)) / edge * 14);
  if (!step) return;
  try { const before = box.scrollTop; box.scrollTop = before + step; if (box.scrollTop === before && d.region === 'sidebar' && ctrl.sidebar && ctrl.sidebar.scrollArea && box !== ctrl.sidebar.scrollArea) ctrl.sidebar.scrollArea.scrollTop = before + step; } catch (_) {}
}
function dragFrame(ctrl){
  const d = ctrl.drag; if (!d) return;
  const pt = ctrl.dragPoint || { x: 0, y: 0 };
  if (ctrl.dragGhost) ctrl.dragGhost.style.transform = 'translate(' + (pt.x + 12) + 'px,' + (pt.y + 10) + 'px)';
  let raw = null; try { if (typeof document.elementFromPoint === 'function') raw = document.elementFromPoint(pt.x, pt.y); } catch (_) {}
  if (!raw) raw = ctrl.dragTarget || null;
  paintDrop(ctrl, resolveDrop(ctrl, d, raw, pt.x, pt.y));
  autoScroll(ctrl, d, pt);
}
function endDrag(ctrl, commit){
  const d = ctrl.drag;
  if (ctrl.dragRaf) { try { if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(ctrl.dragRaf); } catch (_) {} ctrl.dragRaf = 0; }
  ctrl.press = null; ctrl.dragTarget = null;
  if (!d) { ctrl.dragPoint = null; return; }
  if (commit) dragFrame(ctrl);
  const drop = ctrl.drop;
  paintDrop(ctrl, null); ctrl.drag = null; ctrl.dragPoint = null;
  if (d.node) { try { d.node.classList.remove('dx-dragging'); } catch (_) {} }
  if (ctrl.dragGhost && ctrl.dragGhost.parentNode) ctrl.dragGhost.parentNode.removeChild(ctrl.dragGhost); ctrl.dragGhost = null;
  try { document.body.classList.remove('dx-drag-active'); } catch (_) {}
  if (!commit) return;
  ctrl.swallowClick = true; try { window.setTimeout(function(){ ctrl.swallowClick = false; }, 400); } catch (_) {}
  if (drop && drop.region === d.region) performDrop(ctrl, d, drop);
}
function onPress(ctrl, e){
  if (!ctrl.state.master || e.button !== 0) return;
  const raw = e.target && e.target.closest ? e.target : null; if (!raw) return;
  if (raw.closest('.dx-finish-bar, .dx-tools, .dx-menu, .dx-mask, .dx-tidy-row, .dx-drag-ghost')) return;
  const el = raw.closest('[data-dx-bound]'); if (!el) return;
  const s = ctrl.sidebar; let region = null;
  if (s && s.root && s.root.contains(el)) region = 'sidebar'; else if (ctrl.settings && ctrl.settings.navList && ctrl.settings.navList.contains(el)) region = 'settings';
  if (!region || !isEditing(ctrl, region)) return;
  const bound = el.getAttribute('data-dx-bound'); const arr = arrangementOf(working(ctrl, region), region);
  if (bound === 'entry') { const id = el.getAttribute('data-dx-id'); if (!arr.entries[id]) return; if (entryZone(ctrl, region, id) === 'area') return; ctrl.press = { type: 'entry', id: id, region: region, node: el, x: e.clientX, y: e.clientY }; }
  else if (bound === 'drawer') { const id = el.getAttribute('data-dx-drawer'); if (!drawerById(arr, id)) return; ctrl.press = { type: 'drawer', id: id, region: region, node: el, x: e.clientX, y: e.clientY }; }
  else return;
  ctrl.swallowClick = false;
}
function onPointerMove(ctrl, e){
  const p = ctrl.press; if (!p) return;
  if (!ctrl.drag) {
    const dx = e.clientX - p.x, dy = e.clientY - p.y; if (dx * dx + dy * dy < 25) return;
    if (!p.node || !p.node.isConnected) { ctrl.press = null; return; }
    ctrl.drag = { type: p.type, id: p.id, region: p.region, node: p.node };
    p.node.classList.add('dx-dragging'); if (typeof ctrl.closeMenu === 'function') ctrl.closeMenu();
    ctrl.dragGhost = makeDragGhost(ctrl, ctrl.drag);
    try { document.body.classList.add('dx-drag-active'); } catch (_) {}
  }
  ctrl.dragPoint = { x: e.clientX, y: e.clientY }; ctrl.dragTarget = e.target || null;
  if (ctrl.dragRaf) return;
  try { ctrl.dragRaf = window.requestAnimationFrame(function(){ ctrl.dragRaf = 0; dragFrame(ctrl); }); } catch (_) { dragFrame(ctrl); }
}
function onPointerUp(ctrl, e){
  if (!ctrl.press) return;
  if (!ctrl.drag) { ctrl.press = null; return; }
  if (e && typeof e.clientX === 'number') { ctrl.dragPoint = { x: e.clientX, y: e.clientY }; ctrl.dragTarget = e.target || ctrl.dragTarget; }
  endDrag(ctrl, true);
}
function discardDraft(ctrl, region, silent){ const ses = sessionOf(ctrl, region); if (!ses.on) return; ctrl.closeMenu(); cancelDrag(ctrl); historyDropSession(ctrl, region, ses.serial); ses.on = false; ses.draft = null; ses.dirty = false; renderAll(ctrl); if (!silent) showToast(ctrl, t('toastDiscard'), {duration:4500}); }
function saveDraft(ctrl, region){
  const ses = sessionOf(ctrl, region); if (!ses.on || !ses.draft) return;
  ctrl.closeMenu(); cancelDrag(ctrl);
  /* Only this region's arrangement is written back, so the other side keeps whatever it has saved or is still drafting. */
  const s = clone(ctrl.state); const dl = activeLayout(ses.draft, region); const sl = activeLayout(s, region);
  if (dl && sl) {
    sl[region] = clone(normalizeArrangement(dl[region]));
    if (region === 'sidebar') { if (s.widthMode === 'global') s.globalWidth = clone(ses.draft.globalWidth); else sl.width = clone(dl.width); }
  }
  ctrl.state = normalizeState(s);
  ses.on = false; ses.draft = null; ses.dirty = false; saveState(ctrl.state); renderAll(ctrl);
  showToast(ctrl, t('toolbarSaved', {name: activeLayout(ctrl.state, region).name}), {duration:3800});
}
async function guardLeave(ctrl, region){
  const ses = sessionOf(ctrl, region); if (!ses.on) return true; if (!ses.dirty) { discardDraft(ctrl, region, true); return true; } if (!ctrl.state.askOnDiscard) { discardDraft(ctrl, region, true); return true; } ctrl.closeMenu();
  const name = activeLayout(ses.draft, region).name; const result = await dialogGuard(ctrl, name); if (!result || result.choice === 'stay') return false; if (result.noAsk) { ctrl.state.askOnDiscard = false; saveState(ctrl.state); } if (result.choice === 'save') saveDraft(ctrl, region); else discardDraft(ctrl, region, true); return true;
}
/* Layout-level changes (switching, renaming, importing, resets) touch both sides, so every open session is settled first. */
async function settleAll(ctrl){ for (const rg of REGIONS) { if (!isEditing(ctrl, rg)) continue; let ok = false; try { ok = await guardLeave(ctrl, rg); } catch (e) { dxWarn('settle', e); } if (!ok || ctrl.disposed) return false; } return true; }
function markGuideSeen(ctrl){ if (!ctrl || ctrl.disposed) return; ctrl.state.guideSeen = true; for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (ses && ses.draft) ses.draft.guideSeen = true; } saveState(ctrl.state); }
/* Seen once: the first press of a tidy button opens the three-step guide, and tidying starts when the guide closes. */
function toggleEditFrom(ctrl, origin){
  if (!ctrl.state.master) { dialogNotice(ctrl, t('nav'), t('masterOffEdit')); return; }
  if (isEditing(ctrl, origin)) return;
  if (ctrl.state.guideSeen === true) { startEdit(ctrl, origin); return; }
  if (ctrl.activeModal) return;
  dialogGuide(ctrl, { fromEdit: true }).then(function(){ if (ctrl.disposed) return; markGuideSeen(ctrl); if (ctrl.state.master && !isEditing(ctrl, origin) && !ctrl.activeModal) startEdit(ctrl, origin); }).catch(function(e){ dxWarn('guide', e); });
}
/* Settings page, backup tab: read the guide again without leaving the page. */
function replayGuideAction(ctrl){ if (!ctrl || ctrl.disposed || ctrl.activeModal) return; dialogGuide(ctrl, { fromEdit: false }).then(function(){ markGuideSeen(ctrl); }).catch(function(e){ dxWarn('guide', e); }); }
/* Width control. */
const HOST_GRID_STYLE_ID = 'dx-ui-organize-host-grid';
const HOST_FRAME_ATTR = 'data-dx-host-frame';
const HOST_FRAME_VALUE = 'dx-organize-custom';
const HOST_WIDTH_ATTR = 'data-dx-host-width';
function clearHostGrid(ctrl){
  /* Most users keep the host width. After the initial cleanup there is nothing to remove until a custom width is active. */
  if (ctrl.hostGridActive === false && !ctrl.gridStyle) return;
  ctrl.hostGridActive = false; ctrl.hostGridFrame = null;
  for (const node of Array.from(document.querySelectorAll('[' + HOST_FRAME_ATTR + '="' + HOST_FRAME_VALUE + '"]'))) { try { node.removeAttribute(HOST_FRAME_ATTR); } catch (_) {} }
  for (const node of Array.from(document.querySelectorAll('[' + HOST_WIDTH_ATTR + ']'))) { try { node.removeAttribute(HOST_WIDTH_ATTR); } catch (_) {} }
  const existing = document.getElementById(HOST_GRID_STYLE_ID); if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  ctrl.gridStyle = null;
}
/* The native frame template uses the sidebar track first. Copy its remaining tracks verbatim so the main and right columns retain the host's own responsive minimums. */
function applyHostSidebarTrack(ctrl, width, s){
  const frame = s && s.hostFrame;
  if (!frame || !frame.isConnected || frame.hasAttribute('data-sidebar-drawer')) { clearHostGrid(ctrl); return false; }
  const cols = splitHostColumns(frame.style.getPropertyValue('grid-template-columns') || frame.style.gridTemplateColumns);
  if (!cols) { clearHostGrid(ctrl); return false; }
  let sheet = ctrl.gridStyle;
  if (!sheet || !sheet.isConnected) { sheet = document.createElement('style'); sheet.id = HOST_GRID_STYLE_ID; (document.head || document.documentElement).appendChild(sheet); ctrl.gridStyle = sheet; }
  const w = Math.round(width), frameRule = '[' + HOST_FRAME_ATTR + '="' + HOST_FRAME_VALUE + '"]';
  const rule = frameRule + '{grid-template-columns:' + w + 'px ' + cols.rest + '!important;transition:none!important}'
    + frameRule + '>[data-side="sidebar"]{display:none!important}'
    + frameRule + ' [' + HOST_WIDTH_ATTR + ']{width:' + w + 'px!important}';
  if (sheet.textContent !== rule) sheet.textContent = rule;
  if (frame.getAttribute(HOST_FRAME_ATTR) !== HOST_FRAME_VALUE) frame.setAttribute(HOST_FRAME_ATTR, HOST_FRAME_VALUE);
  s.root.setAttribute(HOST_WIDTH_ATTR, 'active');
  ctrl.hostGridFrame = frame; ctrl.hostGridActive = true;
  return true;
}
/* Watch only native frame attributes. Our grid lives in a stylesheet, so writing it cannot feed this observer. */
function watchHostGrid(ctrl, s){
  const frame = s && s.root ? s.hostFrame : null, root = s && s.root ? s.root : null, legacy = s && s.prefix === 'wtg9ga';
  if (ctrl.hostGridObserved === frame && ctrl.hostGridRootObserved === root) return;
  if (ctrl.gridObserver) { try { ctrl.gridObserver.disconnect(); } catch (_) {} }
  ctrl.hostGridObserved = frame || null; ctrl.hostGridRootObserved = root || null;
  if ((!frame && (!root || legacy)) || typeof MutationObserver === 'undefined') return;
  if (!ctrl.gridObserver) ctrl.gridObserver = new MutationObserver(function(){ if (!ctrl.disposed) scheduleRender(ctrl); });
  try {
    /* A native rightbar/window change rewrites the frame tracks; React may also replace the docked root or rewrite its inline width and collapsed class. Only observe the attributes this plugin does not author, and ignore our own pending render to avoid feedback. */
    if (frame) ctrl.gridObserver.observe(frame, { attributes: true, attributeFilter: ['style', 'data-sidebar-drawer'] });
    if (root && !legacy && root !== frame) ctrl.gridObserver.observe(root, { attributes: true, attributeFilter: ['style', 'class', 'role'] });
  } catch (_) {}
}
/* On a narrow window the host presents the sidebar as an overlay. Release our inline override so its own column width governs the drawer; the saved preference stays ready for the docked sidebar. */
function releaseDrawerWidth(ctrl, root){
  if (!root) return;
  if (ctrl.positionChanged) { root.style.removeProperty('position'); ctrl.positionChanged = false; }
  if (root.style.getPropertyPriority('width') === 'important') {
    const raw = root.parentElement && root.parentElement.style.getPropertyValue('width');
    if (raw) root.style.setProperty('width', raw, ''); else root.style.removeProperty('width');
  }
  if (!root.getAttribute('style')) root.removeAttribute('style');
  ctrl.effectiveWidth = ctrl.hostDefaultWidth || null;
}
function captureHostWidth(ctrl){
  if (ctrl.hostCaptured || !ctrl.sidebar || !ctrl.sidebar.root || !ctrl.sidebar.ok || ctrl.sidebar.collapsed) return;
  const root = ctrl.sidebar.root; const raw = root.style.getPropertyValue('width'); const rect = root.getBoundingClientRect();
  let n = parseFloat(raw); if (!isFinite(n) || n <= 0) n = Math.round(rect.width); if (!isFinite(n) || n <= 0) return;
  ctrl.hostRawWidth = raw || ''; ctrl.hostDefaultWidth = Math.round(n); ctrl.hostCaptured = true;
}
function effectiveWidthSetting(ctrl){ const ws = working(ctrl, 'sidebar'); if (ws.widthMode === 'global') return typeof ws.globalWidth === 'number' ? ws.globalWidth : null; const l = activeLayout(ws, 'sidebar'); return l && typeof l.width === 'number' ? l.width : null; }
function restoreNativeWidth(ctrl){
  clearHostGrid(ctrl);
  const s = ctrl.sidebar; if (!s || !s.root) return; const root = s.root;
  if (s.drawer) { releaseDrawerWidth(ctrl, root); return; }
  root.style.removeProperty('width'); if (ctrl.hostRawWidth) root.style.setProperty('width', ctrl.hostRawWidth, '');
  if (ctrl.positionChanged) { root.style.removeProperty('position'); ctrl.positionChanged = false; }
  if (!root.getAttribute('style')) root.removeAttribute('style');
  ctrl.effectiveWidth = ctrl.hostDefaultWidth || null;
}
function ensureResizeHandle(ctrl){
  const s = ctrl.sidebar, root = s.root;
  if (!ctrl.resizeHandle || ctrl.handleRoot !== root) {
    if (ctrl.resizeHandle && ctrl.resizeHandle.parentNode) ctrl.resizeHandle.parentNode.removeChild(ctrl.resizeHandle);
    const h = makeEl('div', 'dx-resize-handle'); h.title = t('dragTitle'); h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', 'vertical'); h.setAttribute('aria-label', t('dragTitle')); h.addEventListener('pointerdown', function(e){ beginWidthDrag(ctrl, e); });
    h.addEventListener('dblclick', function(e){ e.preventDefault(); e.stopPropagation(); resetWidthToHost(ctrl); }); h.addEventListener('contextmenu', function(e){ e.stopPropagation(); });
    const bub = makeEl('span', 'dx-resize-bubble'); bub.setAttribute('aria-hidden', 'true'); h.appendChild(bub); ctrl.resizeBubble = bub; ctrl.resizeHandle = h; ctrl.handleRoot = root;
  }
  if (ctrl.resizeHandle.parentNode !== root) root.appendChild(ctrl.resizeHandle);
  ctrl.resizeHandle.classList.toggle('dx-collapsed-handle', !!s.collapsed);
  /* The target sidebar column clips overflow; keep the hit strip and its visible cue inside the root's right edge. */
  ctrl.resizeHandle.classList.toggle('dx-inside-handle', !!s.hostFrame);
  try { if (window.getComputedStyle(root).position === 'static') { root.style.setProperty('position', 'relative'); ctrl.positionChanged = true; } } catch (_) {}
}
function removeResizeHandle(ctrl){ if (ctrl.resizeHandle && ctrl.resizeHandle.parentNode) ctrl.resizeHandle.parentNode.removeChild(ctrl.resizeHandle); ctrl.resizeHandle = null; ctrl.handleRoot = null; ctrl.resizeBubble = null; }
function applyWidth(ctrl){
  const s = ctrl.sidebar; if (!s || !s.root) return; const root = s.root;
  if (s.drawer) { removeResizeHandle(ctrl); clearHostGrid(ctrl); releaseDrawerWidth(ctrl, root); return; }
  if (!ctrl.state.master || !s.ok) { removeResizeHandle(ctrl); restoreNativeWidth(ctrl); return; }
  ensureResizeHandle(ctrl);
  if (s.collapsed) { clearHostGrid(ctrl); root.style.removeProperty('width'); ctrl.effectiveWidth = ctrl.hostDefaultWidth || null; return; }
  const value = effectiveWidthSetting(ctrl);
  if (typeof value === 'number') {
    const w = clamp(Math.round(value), 120, maxSidebarWidth(ctrl)); const v = w + 'px';
    applyHostSidebarTrack(ctrl, w, s);
    if (root.style.getPropertyValue('width') !== v || root.style.getPropertyPriority('width') !== 'important') root.style.setProperty('width', v, 'important');
    ctrl.effectiveWidth = w;
  } else {
    clearHostGrid(ctrl);
    if (ctrl.hostRawWidth) { if (root.style.getPropertyValue('width') !== ctrl.hostRawWidth || root.style.getPropertyPriority('width') !== '') root.style.setProperty('width', ctrl.hostRawWidth, ''); }
    else { root.style.removeProperty('width'); if (!root.getAttribute('style') && !ctrl.positionChanged) root.removeAttribute('style'); }
    ctrl.effectiveWidth = ctrl.hostDefaultWidth || null;
  }
}
function setCustomWidth(ctrl, value, fromDrag, beforeSnap){
  if (!ctrl.state.master) return;
  const v = clamp(Math.round(Number(value) || 120), 120, maxSidebarWidth(ctrl));
  const before = beforeSnap || (fromDrag ? null : regionSnapshot(ctrl, 'sidebar'));
  const ws = working(ctrl, 'sidebar');
  if (ws.widthMode === 'global') ws.globalWidth = v; else { const l = activeLayout(ws, 'sidebar'); if (l) l.width = v; }
  if (fromDrag) {
    /* Live preview: inline preview plus our own track rule, one write per frame. No storage write, no forced layout, no config rebuild; commit on pointerup. */
    ctrl.effectiveWidth = v; const root = ctrl.sidebar && ctrl.sidebar.root;
    if (root) { root.style.setProperty('width', v + 'px', 'important'); applyHostSidebarTrack(ctrl, v, ctrl.sidebar); }
    if (isEditing(ctrl, 'sidebar')) markDirty(ctrl, 'sidebar');
    return;
  }
  if (isEditing(ctrl, 'sidebar')) markDirty(ctrl, 'sidebar'); else saveState(ctrl.state);
  applyWidth(ctrl); refreshWidthUI(ctrl);
  noteStep(ctrl, recordRegionStep(ctrl, 'sidebar', t('histWidth'), before), isEditing(ctrl, 'sidebar'));
}
function resetWidthToHost(ctrl){ if (!ctrl.state.master) return; const before = regionSnapshot(ctrl, 'sidebar'); const ws = working(ctrl, 'sidebar'); if (ws.widthMode === 'global') ws.globalWidth = null; else { const l = activeLayout(ws, 'sidebar'); if (l) l.width = null; } applyWorkingChange(ctrl, 'sidebar', true); if (!isEditing(ctrl, 'sidebar')) showToast(ctrl, t('toastWidthRestored'), {duration:3500}); noteStep(ctrl, recordRegionStep(ctrl, 'sidebar', t('histWidthReset'), before), true); }
function cancelWidthDrag(ctrl){ if (typeof ctrl.widthDragCleanup === 'function') ctrl.widthDragCleanup(false); }
function beginWidthDrag(ctrl, e){
  if (!ctrl.state.master || !ctrl.sidebar || !ctrl.sidebar.root || ctrl.sidebar.collapsed || e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  const root = ctrl.sidebar.root, startX = e.clientX, startW = Math.round(root.getBoundingClientRect().width);
  const ws = working(ctrl, 'sidebar'), beforeLayout = activeLayout(ws, 'sidebar'), before = { global: ws.globalWidth, layout: beforeLayout ? beforeLayout.width : null }, snapBefore = regionSnapshot(ctrl, 'sidebar');
  if (ctrl.widthDragCleanup) ctrl.widthDragCleanup(false);
  if (ctrl.resizeHandle) ctrl.resizeHandle.classList.add('dx-resizing');
  document.body.style.cursor = 'col-resize';
  const bubble = ctrl.resizeBubble || (ctrl.resizeHandle && ctrl.resizeHandle.querySelector('.dx-resize-bubble'));
  const place = function(ev){ if (!bubble || !ev) return; bubble.style.left = (ev.clientX + 12) + 'px'; bubble.style.top = ev.clientY + 'px'; };
  if (bubble) { bubble.textContent = String(startW); place(e); }
  let pending = null, raf = 0, done = false;
  const paint = function(){ raf = 0; if (pending == null || done) return; setCustomWidth(ctrl, pending, true); if (bubble) bubble.textContent = String(Math.round(ctrl.effectiveWidth)); };
  const move = function(ev){ place(ev); pending = clamp(Math.round(startW + ev.clientX - startX), 120, maxSidebarWidth(ctrl)); if (!raf) { try { raf = window.requestAnimationFrame(paint); } catch (_) { paint(); } } };
  const cleanup = function(commit, reschedule){
    if (done) return; done = true;
    window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', cancel, true);
    if (raf) { try { if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(raf); } catch (_) {} raf = 0; }
    if (ctrl.resizeHandle) ctrl.resizeHandle.classList.remove('dx-resizing');
    document.body.style.cursor = ''; ctrl.widthDragging = false; ctrl.widthDragCleanup = null;
    if (commit) { if (pending != null) setCustomWidth(ctrl, pending, false, snapBefore); pending = null; }
    else { const w2 = working(ctrl, 'sidebar'); if (w2.widthMode === 'global') w2.globalWidth = before.global; else { const l2 = activeLayout(w2, 'sidebar'); if (l2) l2.width = before.layout; } try { applyWidth(ctrl); } catch (_) {} }
    if (reschedule && !ctrl.disposed) scheduleRender(ctrl);
  };
  const up = function(){ cleanup(true, true); };
  const cancel = function(){ cleanup(false, true); };
  ctrl.widthDragging = true; ctrl.widthDragCleanup = function(reschedule){ cleanup(false, !!reschedule); };
  window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', cancel, true);
}
/* Drag/drop is draft-only. Edge = reorder, middle of an entry = fold into a drawer. */
function bindInteractions(ctrl){
  ctrl.listeners = []; const add = function(target, type, fn, cap){ target.addEventListener(type, fn, cap); ctrl.listeners.push([target, type, fn, cap]); };
  add(document, 'pointerdown', function(e){ onPress(ctrl, e); }, true);
  add(window, 'pointermove', function(e){ onPointerMove(ctrl, e); }, true);
  add(window, 'pointerup', function(e){ onPointerUp(ctrl, e); }, true);
  add(window, 'pointercancel', function(){ endDrag(ctrl, false); }, true);
  add(window, 'blur', function(){ endDrag(ctrl, false); });
  add(document, 'dragstart', function(e){ if (ctrl.press || ctrl.drag) e.preventDefault(); }, true);
  add(document, 'selectstart', function(e){ if (ctrl.drag) e.preventDefault(); }, true);
  add(document, 'click', function(e){ if (!ctrl.swallowClick || !e.isTrusted) return; ctrl.swallowClick = false; e.preventDefault(); e.stopPropagation(); }, true);
  add(document, 'keydown', function(e){ if (e.key !== 'Escape' || (!ctrl.drag && !ctrl.press)) return; e.preventDefault(); e.stopImmediatePropagation(); endDrag(ctrl, false); }, true);
  add(document, 'contextmenu', function(e){ if (!ctrl.state.master) return; const el = e.target && e.target.closest ? e.target.closest('[data-dx-bound="entry"]') : null; if (!el) return; const s = ctrl.sidebar; let region = null; if (s && s.root && s.root.contains(el)) region = 'sidebar'; else if (ctrl.settings && ctrl.settings.navList && ctrl.settings.navList.contains(el)) region = 'settings'; if (!region) return; if (!isEditing(ctrl, region) && !ctrl.state.gates.context) return; const id = el.getAttribute('data-dx-id'); if (!id || !ctrl[region].map[id]) return; e.preventDefault(); e.stopPropagation(); openEntryMenu(ctrl, region, id, e.clientX, e.clientY); }, false);
  /* Cancel a dirty edit before the host's mask or close button can dismiss Settings. Both the pointer press and the following click must be blocked; otherwise React's onClick runs while our Save/Discard dialog is open. */
  const hostChrome = function(el, suffix){ const prefix = ctrl.settings && ctrl.settings.prefix; if (!prefix || !el || !el.closest) return null; const token = prefix + '_' + suffix; for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (n.classList && n.classList.contains(token)) return n; return null; };
  const interceptSettingsClose = function(e){ if (!isEditing(ctrl, 'settings') || !ctrl.state.master) return; const s = ctrl.settings; if (!s || !s.open || !s.panel) return; const el = e.target && e.target.closest ? e.target : null; if (!el) return; const overlay = hostChrome(el, 'overlay'); const closeBtn = hostChrome(el, 'close'); const outside = !!overlay && !s.panel.contains(el); const onCloseButton = !!closeBtn && s.panel.contains(closeBtn); if (!outside && !onCloseButton) return; e.preventDefault(); e.stopImmediatePropagation(); if (ctrl.activeModal || ctrl.leaveInterceptPending) return; ctrl.leaveInterceptPending = true; guardLeave(ctrl, 'settings').then(function(ok){ ctrl.leaveInterceptPending = false; if (!ok || ctrl.disposed) return; ctrl.requestSettingsClose = true; const now = ctrl.settings || {}; const p = now.panel; const btn = p && classNode(p, 'close', ctrl.settings && ctrl.settings.prefix); if (btn) btn.click(); else if (now.overlay) now.overlay.click(); }); };
  add(document, 'pointerdown', interceptSettingsClose, true); add(document, 'click', interceptSettingsClose, true);
  add(document, 'keydown', function(e){ if (e.key !== 'Escape' || ctrl.activeModal || ctrl.menuEl || !isEditing(ctrl, 'settings') || !ctrl.state.master) return; const s = ctrl.settings; if (!s || !s.open || !s.panel) return; e.preventDefault(); e.stopImmediatePropagation(); guardLeave(ctrl, 'settings').then(function(ok){ if (!ok || ctrl.disposed) return; ctrl.requestSettingsClose = true; const p = ctrl.settings && ctrl.settings.panel; const btn = p && classNode(p, 'close', ctrl.settings && ctrl.settings.prefix); if (btn) btn.click(); else if (s.overlay) s.overlay.click(); }); }, true);
  /* Ctrl/Cmd+Z undoes the last step, Ctrl+Y or Ctrl+Shift+Z brings it back. Typing inside a field keeps its own text undo, and an empty stack is left to the host. */
  add(document, 'keydown', function(e){ if (e.altKey || !(e.ctrlKey || e.metaKey) || ctrl.disposed || ctrl.activeModal || ctrl.menuEl) return; const k = String(e.key || '').toLowerCase(); const wantUndo = k === 'z' && !e.shiftKey; const wantRedo = k === 'y' || (k === 'z' && e.shiftKey); if (!wantUndo && !wantRedo) return; const el = e.target; if (el && el.closest && el.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return; if (wantUndo ? !canUndo(ctrl) : !canRedo(ctrl)) return; e.preventDefault(); e.stopPropagation(); if (wantUndo) undoStep(ctrl); else redoStep(ctrl); }, true);
  add(window, 'resize', function(){ scheduleRender(ctrl); });
}
function performDropInner(ctrl, drag, drop){
  const region = drag.region; const arr = arrangementOf(working(ctrl, region), region); const source = drag.type === 'entry' ? arr.entries[drag.id] : null; if (drag.type === 'entry' && !source) return;
  /* Entries stay inside their own host box: the panel list, the brand row, the new-session row, the footer actions or the settings row. Only the panel list takes drawers. */
  if (drag.type === 'entry') {
    if (drop.targetType === 'drawer') { if (!canJoinDrawer(ctrl, region, drag.id)) { showToast(ctrl, t('zoneNoDrawer')); return; } }
    else if (drop.targetId === drag.id) return;
    else if (!canMoveNextTo(ctrl, region, drag.id, drop.targetId) || (drop.pos === 'into' && entryZone(ctrl, region, drag.id) !== 'list')) { showToast(ctrl, t('zoneNoMove')); return; }
  }
  else if (drop.targetType === 'entry' && entryZone(ctrl, region, drop.targetId) !== 'list') { showToast(ctrl, t('zoneNoMove')); return; }
/* Pinned entries may change places only with another pinned entry. They stay a front group; ordinary entries and drawers cannot land inside or ahead of it. */
  if (drag.type === 'entry' && source.pinned) { if (drop.targetType !== 'entry' || drop.pos === 'into') return; const pinTarget = arr.entries[drop.targetId]; if (!pinTarget || !pinTarget.pinned || drop.targetId === drag.id) return; insertTopToken(arr, drag.id, drop.targetId, drop.pos === 'after'); applyWorkingChange(ctrl, region, true); return; }
  if (drag.type === 'drawer') { const token = drawerToken(drag.id); let targetToken = null; if (drop.targetType === 'drawer') { if (drop.targetId === drag.id) return; targetToken = drawerToken(drop.targetId); } else targetToken = drop.targetId; insertTopToken(arr, token, targetToken, drop.pos === 'after'); applyWorkingChange(ctrl, region, true); return; }
  if (source.pinned) return;
  if (drop.targetType === 'drawer') { const d = drawerById(arr, drop.targetId); if (!d) return; if (drop.pos === 'into') putEntryInDrawer(arr, drag.id, d.id); else { removeEntryFromDrawer(arr, drag.id); insertTopToken(arr, drag.id, drawerToken(d.id), drop.pos === 'after'); } applyWorkingChange(ctrl, region, true); return; }
  const target = arr.entries[drop.targetId]; if (!target || drop.targetId === drag.id) return; if (target.pinned) return; const tDrawerId = target.drawer;
  if (drop.pos === 'into') { if (target.pinned) return; if (tDrawerId) { const td = drawerById(arr, tDrawerId); if (!td) return; if (source.drawer === tDrawerId) { return; } putEntryInDrawer(arr, drag.id, tDrawerId); } else { const p = dialogDrawer(ctrl, {title:t('dragNewDrawerTitle'), initial:{name:'', icon:'folder', color:PALETTE[0]}, okLabel:t('drawerCreate')}).then(function(res){ if (!res || ctrl.disposed || !isEditing(ctrl, region) || !ctrl.state.master) return; const a = arrangementOf(working(ctrl, region), region); const s = a.entries[drag.id], tg = a.entries[drop.targetId]; if (!s || !tg || s.pinned || tg.pinned || tg.drawer) return; const d = createDrawerObject(a, {name:res.name, icon:res.icon, emoji:res.emoji, color:res.color, expanded:!ctrl.state.drawersStartClosed}); a.drawers.push(d); const at = a.order.indexOf(drop.targetId); if (at >= 0) a.order.splice(at, 0, drawerToken(d.id)); else a.order.push(drawerToken(d.id)); putEntryInDrawer(a, drop.targetId, d.id); putEntryInDrawer(a, drag.id, d.id); applyWorkingChange(ctrl, region, true); }); return p; } applyWorkingChange(ctrl, region, true); return; }
  if (tDrawerId) { const td = drawerById(arr, tDrawerId); if (!td) return; if (source.drawer === tDrawerId) { td.members = td.members.filter(function(x){ return x !== drag.id; }); let idx = td.members.indexOf(drop.targetId); if (idx < 0) idx = td.members.length; if (drop.pos === 'after') idx += 1; td.members.splice(idx, 0, drag.id); applyWorkingChange(ctrl, region, true); return; } let idx = td.members.indexOf(drop.targetId); if (idx < 0) idx = td.members.length; if (drop.pos === 'after') idx += 1; putEntryInDrawer(arr, drag.id, tDrawerId, idx); applyWorkingChange(ctrl, region, true); return; }
  /* Reorder beside a regular visible entry. Taking a drawer member out also returns it to the top level. */ removeEntryFromDrawer(arr, drag.id); insertTopToken(arr, drag.id, drop.targetId, drop.pos === 'after'); applyWorkingChange(ctrl, region, true);
}

/* One drop is one step, whatever it turned into: a move, a group, or a new group after its dialog closed. */
function performDrop(ctrl, drag, drop){
  const region = drag.region; const before = regionSnapshot(ctrl, region);
  const done = function(v){ if (!ctrl.disposed) noteStep(ctrl, recordRegionStep(ctrl, region, t('histMove'), before), true); return v; };
  const r = performDropInner(ctrl, drag, drop);
  if (r && typeof r.then === 'function') return r.then(done);
  return done(r);
}
