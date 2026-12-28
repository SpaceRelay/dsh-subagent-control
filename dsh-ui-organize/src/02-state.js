function drawerToken(id){ return 'dr:' + id; }
function newArrangement(){ return { known: [], entries: {}, order: [], drawers: [] }; }
function normalizeArrangement(raw){
  const a = newArrangement(); if (!raw || typeof raw !== 'object') return a;
  /* The plugin's own Settings row had a different component token before the rename. Map that
     single token in saved state and in older exported layouts so its order, pin and visibility survive. */
  const currentToken = id => id === LEGACY_SELF_PAGE_TOKEN ? SELF_PAGE_TOKEN : id;
  if (Array.isArray(raw.known)) for (const legacyId of raw.known) { const id = currentToken(legacyId); if (typeof id === 'string' && id && a.known.indexOf(id) < 0) a.known.push(id); }
  const rawEntries = Object.assign({}, raw.entries && typeof raw.entries === 'object' ? raw.entries : {});
  if (rawEntries[LEGACY_SELF_PAGE_TOKEN]) { if (!rawEntries[SELF_PAGE_TOKEN]) rawEntries[SELF_PAGE_TOKEN] = rawEntries[LEGACY_SELF_PAGE_TOKEN]; delete rawEntries[LEGACY_SELF_PAGE_TOKEN]; }
  for (const id of Object.keys(rawEntries)) if (a.known.indexOf(id) < 0) a.known.push(id);
  for (const id of a.known) { const m = rawEntries[id] || {}; a.entries[id] = { hidden: m.hidden === true, pinned: m.pinned === true, drawer: typeof m.drawer === 'string' ? m.drawer : null }; }
  const seenDrawers = {};
  if (Array.isArray(raw.drawers)) for (const d of raw.drawers) {
    if (!d || typeof d !== 'object') continue;
    let id = typeof d.id === 'string' && d.id ? d.id : uid('dr'); if (seenDrawers[id]) continue; seenDrawers[id] = true;
    const isEmoji = d.icon === 'emoji' && typeof d.emoji === 'string' && d.emoji.trim();
    const icon = isEmoji ? 'emoji' : (typeof d.icon === 'string' && ICONS[d.icon] ? d.icon : 'folder');
    a.drawers.push({ id: id, name: typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 80) : t('drawerDefaultName', {n:a.drawers.length + 1}), icon: icon, emoji: isEmoji ? d.emoji.trim().slice(0, 16) : '', color: safeColor(d.color), expanded: d.expanded === true, members: [] });
  }
  const orderRaw = Array.isArray(raw.order) ? raw.order : []; const seenTokens = {};
  for (const rawToken of orderRaw) { const token = typeof rawToken === 'string' ? currentToken(rawToken) : rawToken; if (typeof token !== 'string' || seenTokens[token]) continue; if (a.known.indexOf(token) >= 0) { seenTokens[token] = true; a.order.push(token); } else if (token.indexOf('dr:') === 0 && a.drawers.some(d => drawerToken(d.id) === token)) { seenTokens[token] = true; a.order.push(token); } }
  for (const id of a.known) if (!seenTokens[id]) a.order.push(id);
  for (const d of a.drawers) if (!seenTokens[drawerToken(d.id)]) a.order.push(drawerToken(d.id));
  const validDrawer = id => a.drawers.some(d => d.id === id);
  for (const id of a.known) { const m = a.entries[id]; if (m.pinned) { m.drawer = null; m.hidden = false; continue; } if (m.drawer && !validDrawer(m.drawer)) m.drawer = null; if (m.drawer) m.hidden = false; }
  const claimed = {};
  if (Array.isArray(raw.drawers)) for (const rd of raw.drawers) { if (!rd || !seenDrawers[rd.id] || !Array.isArray(rd.members)) continue; const d = a.drawers.find(x => x.id === rd.id); for (const rawId of rd.members) { const id = typeof rawId === 'string' ? currentToken(rawId) : rawId; const m = a.entries[id]; if (!m || m.pinned || m.drawer !== d.id || claimed[id]) continue; claimed[id] = true; d.members.push(id); } }
  for (const id of a.known) { const m = a.entries[id]; if (m.drawer && !claimed[id]) { const d = a.drawers.find(x => x.id === m.drawer); if (d) d.members.push(id); } }
  /* Pinned entries stay a front group even if a saved/imported file had a stray order. */
  const isPinnedTop = tok => { const m = a.entries[tok]; return !!(m && m.pinned); };
  a.order = a.order.filter(isPinnedTop).concat(a.order.filter(tok => !isPinnedTop(tok)));
  return a;
}
function defaultState(){
  const id = 'layout-original';
  return { version: 1, master: true, gates: { sidebar: true, settings: true, context: true, page: true }, needsReenable: false, mode: 'linked', askOnDiscard: true, drawersStartClosed: false, futureNewEntries: 'show', widthMode: 'layout', globalWidth: null, guideSeen: false, layouts: [{ id: id, name: t('defaultLayoutName'), width: null, sidebar: newArrangement(), settings: newArrangement() }], current: { sidebar: id, settings: id } };
}
function normalizeState(raw){
  if (!raw || typeof raw !== 'object') return defaultState();
  const s = { version: 1, master: raw.master !== false, gates: {}, needsReenable: raw.needsReenable === true, guideSeen: raw.guideSeen === true, mode: raw.mode === 'independent' ? 'independent' : 'linked', askOnDiscard: raw.askOnDiscard !== false, drawersStartClosed: raw.drawersStartClosed === true, futureNewEntries: raw.futureNewEntries === 'remember' ? 'remember' : 'show', widthMode: raw.widthMode === 'global' ? 'global' : 'layout', globalWidth: typeof raw.globalWidth === 'number' && isFinite(raw.globalWidth) ? Math.max(120, Math.round(raw.globalWidth)) : null, layouts: [], current: { sidebar: '', settings: '' } };
  const g = raw.gates && typeof raw.gates === 'object' ? raw.gates : {}; for (const k of ['sidebar','settings','context','page']) s.gates[k] = g[k] !== false;
  const ids = {};
  if (Array.isArray(raw.layouts)) for (const r of raw.layouts) { if (!r || typeof r !== 'object') continue; let id = typeof r.id === 'string' && r.id ? r.id : uid('layout'); if (ids[id]) id = uid('layout'); ids[id] = true; s.layouts.push({ id: id, name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : t('defaultLayoutName'), width: typeof r.width === 'number' && isFinite(r.width) && r.width > 0 ? Math.max(120, Math.round(r.width)) : null, sidebar: normalizeArrangement(r.sidebar), settings: normalizeArrangement(r.settings) }); }
  if (!s.layouts.length) { const d = defaultState(); s.layouts = d.layouts; }
  const rc = raw.current && typeof raw.current === 'object' ? raw.current : {}; const first = s.layouts[0].id;
  s.current.sidebar = ids[rc.sidebar] ? rc.sidebar : first; s.current.settings = ids[rc.settings] ? rc.settings : first;
  if (s.mode === 'linked') s.current.settings = s.current.sidebar;
  return s;
}
function loadState(){
  let s = null;
  try { const text = window.localStorage.getItem(STORAGE_KEY); if (text) s = normalizeState(JSON.parse(text)); } catch (_) { s = null; }
  /* One-time handover from the pre-rename install: copy its saved state into the new key,
     then remove the old key only after the new copy was written successfully. */
  if (!s) {
    try {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        const migrated = normalizeState(JSON.parse(legacy));
        s = migrated;
        if (saveState(migrated)) { try { window.localStorage.removeItem(LEGACY_STORAGE_KEY); } catch (_) {} }
      }
    } catch (_) { s = null; }
  }
  if (!s) s = defaultState();
  if (s.drawersStartClosed) collapseDrawers(s);
  /* Dormant on the next load only after a manual all-four-gates-off: that is the one state where master is off, every gate is off and the marker was set together. */
  if (s.needsReenable && !s.master && !anyGate(s)) { s.master = true; s.gates = { sidebar: false, settings: false, context: false, page: true }; s.needsReenable = false; saveState(s); }
  /* A lone marker with master or any gate still on was written by an older version's host-teardown hook. Re-enabling the plugin keeps the saved switches, so ignore and clear it. */
  else if (s.needsReenable) { s.needsReenable = false; saveState(s); }
  return s;
}
function saveState(state){ try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch (_) { return false; } }
function anyGate(state){ return !!(state.gates.sidebar || state.gates.settings || state.gates.context || state.gates.page); }
function collapseDrawers(state){ for (const l of state.layouts) for (const rg of REGIONS) for (const d of l[rg].drawers) d.expanded = false; }
function activeLayout(state, region){ return state.layouts.find(l => l.id === state.current[region]) || state.layouts[0]; }
function arrangementOf(state, region, layout){ return (layout || activeLayout(state, region))[region]; }
function uniqueName(existing, wanted, exceptId){
  const base = String(wanted || '').trim().slice(0, 80) || (isZh() ? '未命名' : 'Untitled'); const used = {}; for (const n of existing) used[String(n).toLowerCase()] = true;
  if (!used[base.toLowerCase()] || exceptId && existing.length === 0) return base; let i = 2; while (used[(base + ' ' + i).toLowerCase()]) i += 1; return base + ' ' + i;
}
function uniqueLayoutName(state, wanted, exceptId){ return uniqueName(state.layouts.filter(l => l.id !== exceptId).map(l => l.name), wanted); }
function uniqueDrawerName(arr, wanted, exceptId){ return uniqueName(arr.drawers.filter(d => d.id !== exceptId).map(d => d.name), wanted); }
function drawerById(arr, id){ return arr.drawers.find(d => d.id === id) || null; }
function entryInDrawer(arr, id){ for (const d of arr.drawers) if (d.members.indexOf(id) >= 0) return d; return null; }
/* Remove a drawer from the data model. Member tokens stayed in order, so entries reappear in their original slots. */
function dissolveDrawer(arr, drawerId){ const i = arr.drawers.findIndex(d => d.id === drawerId); if (i < 0) return; const d = arr.drawers[i]; for (const id of d.members) { const m = arr.entries[id]; if (m && m.drawer === drawerId) m.drawer = null; } arr.drawers.splice(i, 1); const token = drawerToken(drawerId); arr.order = arr.order.filter(x => x !== token); }
function createDrawerObject(arr, info){ return { id: uid('dr'), name: uniqueDrawerName(arr, info.name), icon: info.icon === 'emoji' ? 'emoji' : (ICONS[info.icon] ? info.icon : 'folder'), emoji: info.icon === 'emoji' ? String(info.emoji || '📁').slice(0, 16) : '', color: safeColor(info.color), expanded: info.expanded === true, members: [] }; }
function insertTopToken(arr, id, targetId, after){ arr.order = arr.order.filter(x => x !== id); let i = arr.order.indexOf(targetId); if (i < 0) { arr.order.push(id); return; } if (after) i += 1; arr.order.splice(i, 0, id); }
function pinEntry(arr, id){ const m = arr.entries[id]; if (!m) return; if (m.pinned) return; const old = m.drawer; if (old) { const d = drawerById(arr, old); if (d) d.members = d.members.filter(x => x !== id); } m.pinned = true; m.hidden = false; m.drawer = null; arr.order = arr.order.filter(x => x !== id); let i = 0; while (i < arr.order.length && arr.entries[arr.order[i]] && arr.entries[arr.order[i]].pinned) i += 1; arr.order.splice(i, 0, id); }
function unpinEntry(arr, id){ const m = arr.entries[id]; if (!m || !m.pinned) return; m.pinned = false; arr.order = arr.order.filter(x => x !== id); let i = 0; while (i < arr.order.length && arr.entries[arr.order[i]] && arr.entries[arr.order[i]].pinned) i += 1; arr.order.splice(i, 0, id); }
function removeEntryFromDrawer(arr, id){ const m = arr.entries[id]; if (!m || !m.drawer) return; const d = drawerById(arr, m.drawer); if (d) d.members = d.members.filter(x => x !== id); m.drawer = null; }
function putEntryInDrawer(arr, id, drawerId, index){ const m = arr.entries[id]; const d = drawerById(arr, drawerId); if (!m || !d || m.pinned) return; removeEntryFromDrawer(arr, id); m.drawer = drawerId; m.hidden = false; if (typeof index === 'number' && index >= 0 && index <= d.members.length) d.members.splice(index, 0, id); else d.members.push(id); }
function hideEntry(arr, id, hide){ const m = arr.entries[id]; if (!m || m.pinned) return; if (hide) { removeEntryFromDrawer(arr, id); m.hidden = true; } else m.hidden = false; }
