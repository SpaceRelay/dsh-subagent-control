/* Named layouts, preferences, export/import. All async entry points catch their own errors. */
Object.assign(D, {
  habitTitle:["习惯","Behaviour"],
  drawersStartClosedTitle:["分组每次先收起来","Start groups collapsed"],
  drawersStartClosedDesc:["开着：每次打开界面或换一套布局，分组都先收起来，点一下才展开。关掉：记住每个分组上次是展开还是收起，下次原样恢复。","On: every time the interface opens or you switch layouts, groups start collapsed and open when you click them. Off: each group remembers whether it was expanded or collapsed and comes back the same way."],
  askTitle:["离开时先问我要不要保存","Ask me before leaving with unsaved changes"],
  askAgainDesc:["开着：改动还没保存就要离开时，会问一句「保存 / 不保存 / 继续整理」。关掉：不再询问，直接不保存。想改回来，把这个开关打开就行。","On: when you leave with unsaved changes, you are asked “Save / Don’t save / Keep tidying”. Off: no question is asked and the changes are discarded. Turn the switch on to ask again."],
  exportDone:["导出文件已生成，可在浏览器的下载列表中查看。","The export file was generated. You can find it in your browser’s downloads."],
  importFileLabel:["导入布局文件","Import layout file"],
  layoutsCurrentNote:["两边各换各的时候，两边可以用不同的布局。这里改哪一边，就只换哪一边。","When each side switches on its own, the two sides can use different layouts. Changing one selector here only switches that side."],
  widthCarryNote:["宽度会立即生效。整理时拖边界只改预览中的改动，保存后才写进布局。","The width applies right away. While tidying, dragging the edge only changes the preview; it is written to the layout when you save."],
  readFailedTitle:["文件读取失败","Could not read the file"]
});
function syncGlobalControls(ctrl){ for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (!ses.on || !ses.draft) continue; for (const k of ['master','gates','needsReenable','askOnDiscard','drawersStartClosed','futureNewEntries','widthMode']) ses.draft[k] = clone(ctrl.state[k]); } }
async function toggleMasterAction(ctrl, next){
  if (!next && anyEditing(ctrl)) { const ok = await settleAll(ctrl); if (!ok || ctrl.disposed) return; }
  ctrl.state.master = !!next; if (next) { ctrl.state.needsReenable = false; if (!anyGate(ctrl.state)) ctrl.state.gates.page = true; } syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl);
}
async function toggleGateAction(ctrl, key, next){
  if (!Object.prototype.hasOwnProperty.call(ctrl.state.gates, key)) return; const gates = clone(ctrl.state.gates); gates[key] = !!next; const any = gates.sidebar || gates.settings || gates.context || gates.page;
  if (!any && anyEditing(ctrl)) { const ok = await settleAll(ctrl); if (!ok || ctrl.disposed) return; }
  ctrl.state.gates = gates; let allOff = false;
  if (!any) { ctrl.state.master = false; ctrl.state.needsReenable = true; allOff = true; } else if (next && ctrl.state.needsReenable) { ctrl.state.master = true; ctrl.state.needsReenable = false; }
  syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); if (allOff) dialogNotice(ctrl, t('allOffTitle'), t('allOffBody'));
}
function toggleAskAction(ctrl,next){ ctrl.state.askOnDiscard = !!next; syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); }
function setDrawersStartClosedAction(ctrl,next){ ctrl.state.drawersStartClosed = !!next; if (next) { collapseDrawers(ctrl.state); for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (ses.draft) collapseDrawers(ses.draft); } } syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); }
function setFutureAction(ctrl,value){ ctrl.state.futureNewEntries = value === 'remember' ? 'remember' : 'show'; syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); }
function setWidthModeAction(ctrl,value){ ctrl.state.widthMode = value === 'global' ? 'global' : 'layout'; syncGlobalControls(ctrl); saveState(ctrl.state); applyWidth(ctrl); renderAll(ctrl); }
function newBlankLayoutObject(state, name, arrangementSide, arrangementSet){ return { id:uid('layout'), name:uniqueLayoutName(state, name), width:null, sidebar: clone(arrangementSide || newArrangement()), settings: clone(arrangementSet || newArrangement()) }; }
function snapshotCurrentLayout(ctrl, wantedName){ const s = ctrl.state; const sb = activeLayout(s, 'sidebar'), st = activeLayout(s, 'settings'); const w = sb && typeof sb.width === 'number' ? sb.width : null; return { id:uid('layout'), name:uniqueLayoutName(s, wantedName || t('defaultLayoutName')), width:w, sidebar:clone(sb.sidebar), settings:clone(st.settings) }; }
function mergeOrderedNewTokens(srcOrder, dstOrder, isNew){
  const original = Object.create(null); for (const tok of dstOrder) original[tok] = true;
  /* Existing target tokens are anchors. New tokens inherit their source order relative to those anchors. */
  const source = srcOrder.filter(function(tok){ return isNew(tok) || original[tok]; });
  const result = dstOrder.slice(); let i = 0;
  while (i < source.length) {
    if (!isNew(source[i])) { i += 1; continue; }
    const start = i; const run = [];
    while (i < source.length && isNew(source[i])) { run.push(source[i]); i += 1; }
    let nextAnchor = null, prevAnchor = null;
    for (let j = i; j < source.length; j += 1) { if (original[source[j]]) { nextAnchor = source[j]; break; } }
    for (let j = start - 1; j >= 0; j -= 1) { if (original[source[j]]) { prevAnchor = source[j]; break; } }
    if (nextAnchor !== null) { const at = result.indexOf(nextAnchor); if (at >= 0) { result.splice(at, 0, ...run); continue; } }
    if (prevAnchor !== null) { const at = result.indexOf(prevAnchor); if (at >= 0) { result.splice(at + 1, 0, ...run); continue; } }
    result.push(...run);
  }
  return result;
}
function mergeRemembered(srcRaw, dstRaw){
  const src = normalizeArrangement(srcRaw); const raw = clone(normalizeArrangement(dstRaw));
  const fresh = Object.create(null); let touched = false;
  for (const id of src.known) { if (raw.known.indexOf(id) >= 0) continue; touched = true; fresh[id] = true; raw.known.push(id); raw.entries[id] = clone(src.entries[id]); }
  if (!touched) return normalizeArrangement(dstRaw);
  const createdDrawers = Object.create(null);
  for (const sd of src.drawers) {
    const isThisFreshMember = function(id){ return !!fresh[id] && !!raw.entries[id] && raw.entries[id].drawer === sd.id; };
    const freshMembers = sd.members.filter(isThisFreshMember); if (!freshMembers.length) continue;
    let dd = raw.drawers.find(function(x){ return x.id === sd.id; });
    if (!dd) { dd = clone(sd); dd.members = []; raw.drawers.push(dd); createdDrawers[drawerToken(dd.id)] = true; dd.members = freshMembers.slice(); }
    else dd.members = mergeOrderedNewTokens(sd.members, dd.members, isThisFreshMember);
  }
  const isNewTop = function(tok){ return !!fresh[tok] || !!createdDrawers[tok]; };
  raw.order = mergeOrderedNewTokens(src.order, raw.order, isNewTop);
  return normalizeArrangement(raw);
}
function switchLayoutNow(ctrl, region, id){ const s = ctrl.state; const target = s.layouts.find(function(l){ return l.id === id; }); if (!target) return; const regions = s.mode === 'linked' ? ['sidebar','settings'] : [region]; for (const rg of regions) { const prevL = activeLayout(s, rg); if (prevL.id === target.id) continue; if (s.futureNewEntries === 'remember') target[rg] = mergeRemembered(prevL[rg], target[rg]); if (s.drawersStartClosed) for (const d of target[rg].drawers) d.expanded = false; s.current[rg] = target.id; } if (s.mode === 'linked') s.current.settings = target.id; saveState(s); renderAll(ctrl); }
async function switchLayoutAction(ctrl, region, id){ if (!anyEditing(ctrl) || await settleAll(ctrl)) { if (ctrl.disposed) return; switchLayoutNow(ctrl, region, id); } }
async function newBlankLayoutAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const name = await dialogPrompt(ctrl, {title:t('layoutNamePrompt'), label:t('layoutNamePrompt'), value:'', placeholder:t('layoutNamePlaceholder'), okLabel:t('confirm'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; const s = ctrl.state; const l = newBlankLayoutObject(s, name); s.layouts.push(l); s.current.sidebar = l.id; s.current.settings = l.id; saveState(s); renderAll(ctrl); }
async function saveAsLayoutAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const name = await dialogPrompt(ctrl, {title:t('layoutNamePrompt'), label:t('layoutNamePrompt'), value:'', placeholder:t('layoutNamePlaceholder'), okLabel:t('saveAsShort'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; const s = ctrl.state; const l = snapshotCurrentLayout(ctrl, name); s.layouts.push(l); s.current.sidebar = l.id; s.current.settings = l.id; saveState(s); renderAll(ctrl); }
async function renameLayoutAction(ctrl, id){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) { if (!ctrl.disposed) renderAll(ctrl); return; } if (ctrl.disposed) return; const l = ctrl.state.layouts.find(function(x){ return x.id === id; }); if (!l) return; const name = await dialogPrompt(ctrl, {title:t('layoutRenamePrompt'), label:t('layoutRenamePrompt'), value:l.name, okLabel:t('confirm'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; const current = ctrl.state.layouts.find(function(x){ return x.id === id; }); if (!current) return; current.name = uniqueLayoutName(ctrl.state, name, id); saveState(ctrl.state); renderAll(ctrl); }
async function deleteLayoutAction(ctrl, id){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const s = ctrl.state; const l = s.layouts.find(function(x){ return x.id === id; }); if (!l) return; if (s.layouts.length <= 1) { dialogNotice(ctrl, t('layoutsTitle'), t('layoutLastError')); return; } const ok = await dialogConfirm(ctrl, {title:t('layoutDeleteConfirm', {name:l.name}), message:t('layoutDeleteDetail'), okLabel:t('deleteLayout'), danger:true}); if (!ok || ctrl.disposed) return; s.layouts = s.layouts.filter(function(x){ return x.id !== id; }); for (const rg of REGIONS) if (s.current[rg] === id) s.current[rg] = s.layouts[0].id; if (s.mode === 'linked') s.current.settings = s.current.sidebar; saveState(s); renderAll(ctrl); showToast(ctrl, t('layoutDeletionDone', {name:l.name}), {duration:3500}); }
async function setModeAction(ctrl, mode){ if (mode !== 'independent' && mode !== 'linked') return; if (mode === ctrl.state.mode) { renderAll(ctrl); return; } if (anyEditing(ctrl) && !(await settleAll(ctrl))) { if (!ctrl.disposed) renderAll(ctrl); return; } if (ctrl.disposed) return; const s = ctrl.state;
  if (mode === 'independent') { s.mode = 'independent'; saveState(s); renderAll(ctrl); return; }
  if (s.current.sidebar === s.current.settings) { s.mode = 'linked'; saveState(s); renderAll(ctrl); return; }
  const sb = activeLayout(s, 'sidebar'), st = activeLayout(s, 'settings'); const choice = await dialogChoice(ctrl, {title:t('mergeTitle'), message:t('mergeMessage'), cancelLabel:t('cancel'), buttons:[{label:t('mergeSidebar', {name:sb.name}), value:'sidebar'}, {label:t('mergeSettings', {name:st.name}), value:'settings'}, {label:t('mergeBoth'), value:'both', primary:true}]}); if (!choice || ctrl.disposed) { /* The native radio has already toggled; rebuild it from persisted state. */ if (!ctrl.disposed) renderAll(ctrl); return; }
  if (choice === 'sidebar') { s.current.settings = s.current.sidebar; s.mode = 'linked'; } else if (choice === 'settings') { s.current.sidebar = s.current.settings; s.mode = 'linked'; } else { const name = await dialogPrompt(ctrl, {title:t('mergeSideName'), label:t('layoutNamePrompt'), value:t('mergedDefaultName'), okLabel:t('confirm'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) { if (!ctrl.disposed) renderAll(ctrl); return; } const l = snapshotCurrentLayout(ctrl, name); s.layouts.push(l); s.current.sidebar = l.id; s.current.settings = l.id; s.mode = 'linked'; } saveState(s); renderAll(ctrl);
}
async function resetCurrentAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const s = ctrl.state; const ids = []; for (const rg of REGIONS) { const l = activeLayout(s, rg); if (ids.indexOf(l.id) < 0) ids.push(l.id); } const names = ids.map(function(id){ return s.layouts.find(function(l){ return l.id === id; }).name; }).join(' / '); const widthNote = s.widthMode === 'layout' ? t('resetWidthAlso') : t('resetWidthKeep'); const ok = await dialogConfirm(ctrl, {title:t('resetCurrentConfirm'), message:t('resetCurrentDetail', {name:names}) + (s.mode === 'independent' && ids.length > 1 ? '\n' + t('resetIndependentNote') : ''), okLabel:t('resetCurrent'), danger:true}); if (!ok || ctrl.disposed) return; for (const id of ids) { const l = s.layouts.find(function(x){ return x.id === id; }); l.sidebar = newArrangement(); l.settings = newArrangement(); if (s.widthMode === 'layout') l.width = null; } saveState(s); renderAll(ctrl); showToast(ctrl, t('resetDone', {name:names}), {duration:4000}); }
async function factoryResetAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const ok = await dialogConfirm(ctrl, {title:t('factoryConfirm'), message:t('factoryDetail'), okLabel:t('factoryButton'), danger:true}); if (!ok || ctrl.disposed) return; ctrl.closeMenu(); cancelDrag(ctrl); const guideSeen = ctrl.state.guideSeen === true; ctrl.state = defaultState(); ctrl.state.guideSeen = guideSeen; for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); ses.on = false; ses.draft = null; ses.dirty = false; } ctrl.hiddenOpen = {sidebar:false, settings:false}; ctrl.configStatus = t('factoryDone'); saveState(ctrl.state); renderAll(ctrl); showToast(ctrl, t('factoryDone'), {duration:4000}); }
/* Export and import. */
/* Preferences snapshot. Layout imports stay additive; only an all-layouts-and-settings backup also restores these preferences. */
function exportSettingsSnapshot(state){ return { version:1, master:!!state.master, gates:{sidebar:!!state.gates.sidebar, settings:!!state.gates.settings, context:!!state.gates.context, page:!!state.gates.page}, mode:state.mode === 'independent' ? 'independent' : 'linked', askOnDiscard:!!state.askOnDiscard, drawersStartClosed:!!state.drawersStartClosed, futureNewEntries:state.futureNewEntries === 'remember' ? 'remember' : 'show', widthMode:state.widthMode === 'global' ? 'global' : 'layout', globalWidth:typeof state.globalWidth === 'number' ? state.globalWidth : null }; }
function makeExportPackage(ctrl, scope, mergedName){
  const s = ctrl.state; let layouts = [];
  if (scope === 'all') layouts = clone(s.layouts);
  else if (scope === 'merged') { const l = snapshotCurrentLayout(ctrl, mergedName); layouts = [l]; }
  else { const sb = activeLayout(s, 'sidebar'); let l = clone(sb); if (s.current.settings !== s.current.sidebar) { const st = activeLayout(s, 'settings'); l.settings = clone(st.settings); } layouts = [l]; }
  const out = { format:'dsh-ui-organize-export', version:1, exportedAt:new Date().toISOString(), scope:scope, layouts:layouts }; if (scope === 'all') out.settings = exportSettingsSnapshot(s); return out;
}
function downloadExport(ctrl, pkg){ const text = JSON.stringify(pkg, null, 2); const blob = new Blob([text], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = makeEl('a'); a.href = url; a.download = 'dsh-ui-organize-' + pkg.scope + '-' + new Date().toISOString().slice(0,10) + '.json'; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(function(){ if (a.parentNode) a.parentNode.removeChild(a); try { URL.revokeObjectURL(url); } catch (_) {} }, 1500); }
async function exportAction(ctrl, scope){ try { if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; let pkg; if (scope === 'merged') { const name = await dialogPrompt(ctrl, {title:t('exportMergedPrompt'), label:t('layoutNamePrompt'), value:t('exportMergedName'), okLabel:t('exportLabel'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; pkg = makeExportPackage(ctrl, 'merged', name); } else pkg = makeExportPackage(ctrl, scope); downloadExport(ctrl, pkg); ctrl.configStatus = t('exportDone'); renderAll(ctrl); showToast(ctrl, t('exportDone'), {duration:3500}); } catch (e) { dxWarn('export', e); ctrl.configStatus = t('exportFailed', {detail:String(e && e.message || e)}); renderAll(ctrl); } }
/* Recognize only the complete preference snapshot written by an all-layouts export. Anything doubtful is left alone. */
function parseImportedSettings(raw){
  if (!raw || raw.scope !== 'all' || !raw.settings || typeof raw.settings !== 'object' || Array.isArray(raw.settings)) return null;
  const p = raw.settings; if (p.version !== 1) return null;
  if (typeof p.master !== 'boolean' || typeof p.askOnDiscard !== 'boolean' || typeof p.drawersStartClosed !== 'boolean') return null;
  if (!p.gates || typeof p.gates !== 'object' || Array.isArray(p.gates)) return null;
  for (const k of ['sidebar', 'settings', 'context', 'page']) if (typeof p.gates[k] !== 'boolean') return null;
  if (p.mode !== 'linked' && p.mode !== 'independent') return null;
  if (p.futureNewEntries !== 'show' && p.futureNewEntries !== 'remember') return null;
  if (p.widthMode !== 'layout' && p.widthMode !== 'global') return null;
  if (p.globalWidth !== null && (typeof p.globalWidth !== 'number' || !Number.isFinite(p.globalWidth))) return null;
  return p;
}
function restoreImportedSettings(state, p){
  const gates = { sidebar:p.gates.sidebar, settings:p.gates.settings, context:p.gates.context, page:p.gates.page };
  state.gates = gates; state.master = p.master && (gates.sidebar || gates.settings || gates.context || gates.page); state.needsReenable = false;
  state.mode = p.mode; state.askOnDiscard = p.askOnDiscard; state.drawersStartClosed = p.drawersStartClosed; state.futureNewEntries = p.futureNewEntries; state.widthMode = p.widthMode;
  state.globalWidth = p.globalWidth === null ? null : Math.max(120, Math.round(p.globalWidth));
  if (state.mode === 'linked') state.current.settings = state.current.sidebar;
  if (state.drawersStartClosed) collapseDrawers(state);
}
function importText(ctrl, text){
  let raw; try { raw = JSON.parse(text); } catch (_) { raw = null; }
  /* Files exported before the rename stay importable; everything else is still rejected. */
  const formatOk = raw && (raw.format === EXPORT_FORMAT || raw.format === LEGACY_EXPORT_FORMAT);
  if (!formatOk || raw.version !== 1 || !Array.isArray(raw.layouts)) { dialogNotice(ctrl, t('dataTitle'), t('importBadFile')); return; }
  const s = ctrl.state; const valid = []; let skipped = 0;
  for (const r of raw.layouts) {
    if (!r || typeof r !== 'object' || !r.sidebar || typeof r.sidebar !== 'object' || !r.settings || typeof r.settings !== 'object') { skipped += 1; continue; }
    try {
      const tmp = normalizeState({ layouts:[r], current:{ sidebar:r.id || 'x', settings:r.id || 'x' } }); const src = tmp.layouts[0];
      const requested = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : t('importLabel');
      /* Include accepted rows so duplicate names in one file also get suffixes. */
      const name = uniqueLayoutName({ layouts:s.layouts.concat(valid) }, requested);
      valid.push({ id:uid('layout'), name:name, width:src.width, sidebar:src.sidebar, settings:src.settings });
    } catch (_) { skipped += 1; }
  }
  if (!valid.length) { dialogNotice(ctrl, t('dataTitle'), t('importNothing')); return; }
  for (const l of valid) s.layouts.push(l);
  let settingsNote = ''; const prefs = parseImportedSettings(raw);
  if (prefs) { restoreImportedSettings(s, prefs); settingsNote = t('importSettingsRestored'); }
  else if (Object.prototype.hasOwnProperty.call(raw, 'settings')) settingsNote = t('importSettingsKept');
  saveState(s); ctrl.configStatus = valid.length === 1 ? t('importedOne', {name:valid[0].name}) : t('importedMany', {n:valid.length});
  if (skipped) ctrl.configStatus += ' ' + t('importSkipped', {n:skipped}); if (settingsNote) ctrl.configStatus += ' ' + settingsNote;
  renderAll(ctrl); showToast(ctrl, ctrl.configStatus, {duration:5000});
}
async function importFileChosen(ctrl, file){ if (!file) return; if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; try { const text = await file.text(); if (ctrl.disposed) return; importText(ctrl, text); } catch (e) { ctrl.configStatus = t('importRead', {detail:String(e && e.message || e)}); renderAll(ctrl); dialogNotice(ctrl, t('readFailedTitle'), ctrl.configStatus); } }
function refreshWidthUI(ctrl){ const w = ctrl.effectiveWidth || effectiveWidthSetting(ctrl) || ctrl.hostDefaultWidth; const maxW = maxSidebarWidth(ctrl); if (ctrl.widthNumber && ctrl.widthNumber.isConnected) { ctrl.widthNumber.max = String(maxW); ctrl.widthNumber.value = String(clamp(w || 120, 120, maxW)); } if (ctrl.widthRange && ctrl.widthRange.isConnected) { ctrl.widthRange.max = String(maxW); ctrl.widthRange.value = String(clamp(w || 120, 120, maxW)); } const set = effectiveWidthSetting(ctrl); if (ctrl.widthReset && ctrl.widthReset.isConnected) ctrl.widthReset.disabled = set === null; }

/* Whole-state steps. Each layout-level action is recorded once, at the outermost call, so nested calls (an import that also adds layouts) stay a single undo step. Resets start a fresh history. */
function stateStep(ctrl, labelOf, inner, args){
  const h = historyOf(ctrl); const before = clone(ctrl.state); h.depth += 1;
  let p; try { p = Promise.resolve(inner.apply(null, args)); } catch (e) { h.depth -= 1; throw e; }
  return p.then(function(v){ h.depth -= 1; if (!ctrl.disposed && h.depth === 0) noteStep(ctrl, recordStateStep(ctrl, labelOf(), before), anyEditing(ctrl)); return v; }, function(err){ h.depth -= 1; throw err; });
}
function wrapStateAction(inner, labelOf){ return function(ctrl){ const args = Array.prototype.slice.call(arguments); return stateStep(ctrl, function(){ return labelOf(ctrl, args); }, inner, args); }; }
switchLayoutAction = wrapStateAction(switchLayoutAction, function(ctrl, args){ const l = activeLayout(ctrl.state, args[1]); return t('histSwitchLayout', { name: l ? l.name : '' }); });
newBlankLayoutAction = wrapStateAction(newBlankLayoutAction, function(){ return t('histNewLayout'); });
saveAsLayoutAction = wrapStateAction(saveAsLayoutAction, function(){ return t('histSaveAs'); });
renameLayoutAction = wrapStateAction(renameLayoutAction, function(){ return t('histRenameLayout'); });
deleteLayoutAction = wrapStateAction(deleteLayoutAction, function(){ return t('histDeleteLayout'); });
setModeAction = wrapStateAction(setModeAction, function(){ return t('histMode'); });
setWidthModeAction = wrapStateAction(setWidthModeAction, function(){ return t('histWidthMode'); });
importText = wrapStateAction(importText, function(){ return t('histImport'); });
importFileChosen = wrapStateAction(importFileChosen, function(){ return t('histImport'); });
const resetCurrentInner = resetCurrentAction; resetCurrentAction = async function(ctrl){ const r = await resetCurrentInner(ctrl); historyClear(ctrl); return r; };
const factoryResetInner = factoryResetAction; factoryResetAction = async function(ctrl){ const r = await factoryResetInner(ctrl); historyClear(ctrl); return r; };
async function duplicateLayoutAction(ctrl, id){
  if (anyEditing(ctrl) && !(await settleAll(ctrl))) { if (!ctrl.disposed) renderAll(ctrl); return; }
  if (ctrl.disposed) return;
  const s = ctrl.state; const src = s.layouts.find(function(x){ return x.id === id; }); if (!src) return;
  const copy = { id: uid('layout'), name: uniqueLayoutName(s, t('layoutCopyName', { name: src.name })), width: src.width === undefined ? null : src.width, sidebar: clone(src.sidebar), settings: clone(src.settings) };
  const at = s.layouts.indexOf(src); s.layouts.splice(at + 1, 0, copy);
  saveState(s); renderAll(ctrl); showToast(ctrl, t('layoutDuplicated', { name: copy.name }));
}
duplicateLayoutAction = wrapStateAction(duplicateLayoutAction, function(){ return t('histDuplicateLayout'); });
