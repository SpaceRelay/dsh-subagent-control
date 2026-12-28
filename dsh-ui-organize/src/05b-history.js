/* Undo / redo. A region step carries one arrangement (sidebar or settings) plus the widths; a state step carries the whole saved state (layouts, imports). Every step remembers what it was called, so the toast can say what was undone. */
const HISTORY_LIMIT = 50;
function historyOf(ctrl){ if (!ctrl.history) ctrl.history = { undo: [], redo: [], depth: 0 }; return ctrl.history; }
function snapshotOf(state, region){ const l = activeLayout(state, region) || {}; return { arr: clone(l[region] || { order: [], entries: {}, drawers: [] }), lw: l.width === undefined ? null : l.width, gw: state.globalWidth === undefined ? null : state.globalWidth }; }
function regionSnapshot(ctrl, region){ return snapshotOf(working(ctrl, region), region); }
function snapshotSame(a, b){ try { return JSON.stringify(a) === JSON.stringify(b); } catch (_) { return false; } }
function historyClear(ctrl){ const h = historyOf(ctrl); h.undo = []; h.redo = []; }
function historyPush(ctrl, entry){ const h = historyOf(ctrl); h.undo.push(entry); while (h.undo.length > HISTORY_LIMIT) h.undo.shift(); h.redo = []; return entry; }
function recordRegionStep(ctrl, region, label, before){
  if (!before) return null; const after = regionSnapshot(ctrl, region); if (snapshotSame(before, after)) return null;
  return historyPush(ctrl, { kind: 'region', region: region, label: label, before: before, after: after, serial: sessionOf(ctrl, region).serial || 0 });
}
function recordStateStep(ctrl, label, before){
  if (!before) return null; const after = clone(ctrl.state); if (snapshotSame(before, after)) return null;
  return historyPush(ctrl, { kind: 'state', label: label, before: before, after: after });
}
function canUndo(ctrl){ return historyOf(ctrl).undo.length > 0; }
function canRedo(ctrl){ return historyOf(ctrl).redo.length > 0; }
/* Steps taken inside a draft belong to that draft. Once the draft is thrown away they would undo a change nobody made, so they go with it. */
function historyDropSession(ctrl, region, serial){
  if (!serial) return; const h = historyOf(ctrl);
  const keep = function(e){ return !(e.kind === 'region' && e.region === region && e.serial === serial); };
  h.undo = h.undo.filter(keep); h.redo = h.redo.filter(keep);
}
function applyRegionSnap(ctrl, region, snap){
  const ses = sessionOf(ctrl, region); const ws = working(ctrl, region); const l = activeLayout(ws, region); if (!l) return;
  l[region] = clone(snap.arr); l.width = snap.lw; ws.globalWidth = snap.gw;
  if (ses.on && ses.draft) { ses.dirty = !snapshotSame(regionSnapshot(ctrl, region), snapshotOf(ctrl.state, region)); syncDirtyMark(ctrl, region); } else saveState(ctrl.state);
}
function applyStateSnap(ctrl, snap){
  ctrl.state = normalizeState(clone(snap));
  for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (ses.on && ses.draft) { ses.draft = clone(ctrl.state); ses.dirty = false; } }
  saveState(ctrl.state);
}
function undoStep(ctrl){
  if (ctrl.disposed) return false; const h = historyOf(ctrl); const e = h.undo.pop(); if (!e) return false;
  try { if (e.kind === 'region') applyRegionSnap(ctrl, e.region, e.before); else applyStateSnap(ctrl, e.before); h.redo.push(e); renderAll(ctrl); showToast(ctrl, t('histUndone', { what: e.label }), { notice: true }); return true; }
  catch (err) { h.undo.push(e); try { dxWarn('undo', err); } catch (_) {} return false; }
}
function redoStep(ctrl){
  if (ctrl.disposed) return false; const h = historyOf(ctrl); const e = h.redo.pop(); if (!e) return false;
  try { if (e.kind === 'region') applyRegionSnap(ctrl, e.region, e.after); else applyStateSnap(ctrl, e.after); h.undo.push(e); renderAll(ctrl); showToast(ctrl, t('histRedone', { what: e.label }), { notice: true }); return true; }
  catch (err) { h.redo.push(e); try { dxWarn('redo', err); } catch (_) {} return false; }
}
