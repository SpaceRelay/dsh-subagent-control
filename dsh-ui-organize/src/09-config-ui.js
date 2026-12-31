/* Plain-DOM settings page. The React section only provides the mounting host and the nav row. */
let cfgGeneration = 0;
function cfgSafe(ctrl, fn){ return Promise.resolve().then(fn).catch(function(e){ dxWarn('config', e); }); }
function cfgButton(label, cls, handler, title){ const b = makeEl('button', 'dx-btn ' + (cls || ''), label); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', function(ev){ cfgSafe(ctrlFor(b), function(){ return handler(ev); }); }); return b; }
function ctrlFor(node){ return node && node.__dxCtrl ? node.__dxCtrl : null; }
function cfgCardCode(parent){ const id = parent && parent.getAttribute ? parent.getAttribute('data-dx-tab') : ''; const letter = id === 'layouts' ? 'B' : id === 'backup' ? 'C' : 'A'; let n = 0; const kids = parent && parent.children ? parent.children : []; for (let i = 0; i < kids.length; i += 1) if (kids[i].classList && kids[i].classList.contains('dx-card')) n += 1; return letter + (n + 1); }
function cfgCard(parent, title, desc, tag, iconKey, tone, meta){ const card = makeEl(tag || 'section', 'dx-card' + (tone ? ' dx-card-' + tone : '')); if (title) { const h = makeEl('h3'); const iconPath = iconKey && CARD_ICONS[iconKey]; if (iconPath) { const ico = makeEl('span', 'dx-card-ico'); ico.setAttribute('aria-hidden', 'true'); ico.innerHTML = svg(iconPath, 'dx-svg'); h.appendChild(ico); } h.appendChild(makeEl('span', 'dx-card-title', title)); card.appendChild(h); } if (desc) card.appendChild(makeEl('p', 'dx-card-desc', desc)); const codeEl = makeEl('span', 'dx-card-code', cfgCardCode(parent)); codeEl.setAttribute('aria-hidden', 'true'); card.appendChild(codeEl); if (meta) card.appendChild(makeEl('span', 'dx-card-meta', meta)); parent.appendChild(card); return card; }
function cfgSwitchRow(ctrl, parent, title, desc, checked, handler, disabled){ const row = makeEl('div', 'dx-row'); const tx = makeEl('div', 'dx-row-text'); tx.appendChild(makeEl('span', 'dx-row-title', title)); if (desc) tx.appendChild(makeEl('span', 'dx-row-desc', desc)); const sw = makeEl('button', 'dx-switch'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', checked ? 'true' : 'false'); sw.setAttribute('aria-label', title); sw.disabled = !!disabled; sw.addEventListener('click', function(){ cfgSafe(ctrl, function(){ return handler(sw.getAttribute('aria-checked') !== 'true'); }); }); row.appendChild(tx); row.appendChild(sw); parent.appendChild(row); return sw; }
function cfgRadio(ctrl, parent, name, value, checked, onPick, title, desc){ const lab = makeEl('label', 'dx-choice' + (desc ? ' dx-choice-block' : '')); const input = makeEl('input'); input.type = 'radio'; input.name = name; input.value = value; input.checked = !!checked; input.addEventListener('change', function(){ if (input.checked) cfgSafe(ctrl, function(){ return onPick(value); }); }); lab.appendChild(input); if (desc) { const copy = makeEl('span', 'dx-choice-copy'); copy.appendChild(makeEl('span', '', title)); copy.appendChild(makeEl('small', '', desc)); lab.appendChild(copy); } else lab.appendChild(makeEl('span', '', title)); parent.appendChild(lab); return input; }
function cfgSelectRow(ctrl, parent, label, value, options, onChange){ const row = makeEl('div', 'dx-select-row'); row.appendChild(makeEl('span', 'dx-select-label', label)); const sel = makeEl('select', 'dx-select'); sel.setAttribute('aria-label', label); for (const o of options) { const opt = makeEl('option', '', o.name); opt.value = o.id; if (o.id === value) opt.selected = true; sel.appendChild(opt); } sel.addEventListener('change', function(){ const wanted = sel.value; sel.value = value; cfgSafe(ctrl, function(){ return onChange(wanted); }); }); row.appendChild(sel); parent.appendChild(row); return sel; }
const CONFIG_TABS = [['common', 'tabCommon'], ['layouts', 'tabLayouts'], ['backup', 'tabBackup']];
function configTabId(ctrl){ const want = ctrl && ctrl.configTab; for (const tab of CONFIG_TABS) if (tab[0] === want) return want; return 'common'; }
function cfgPanel(root, id, gen, panels){ const p = makeEl('div', 'dx-tabpanel'); p.setAttribute('role', 'tabpanel'); p.setAttribute('data-dx-tab', id); p.id = 'dx-panel-' + gen + '-' + id; p.setAttribute('aria-labelledby', 'dx-tab-' + gen + '-' + id); p.tabIndex = 0; root.appendChild(p); panels.push(p); return p; }
function cfgTabBar(ctrl, bar, panels, gen){
  const buttons = []; const order = CONFIG_TABS.map(function(x){ return x[0]; });
  function show(id, focus){
    ctrl.configTab = id;
    for (const b of buttons) { const on = b.getAttribute('data-dx-tab') === id; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }
    for (const p of panels) { if (p.getAttribute('data-dx-tab') === id) p.removeAttribute('hidden'); else p.setAttribute('hidden', ''); }
    if (focus) { for (const b of buttons) if (b.getAttribute('data-dx-tab') === id) { try { b.focus(); } catch (_) {} } }
  }
  for (const tab of CONFIG_TABS) {
    const b = makeEl('button', 'dx-tab'); b.type = 'button'; const tabCode = makeEl('span', 'dx-tab-code', '0' + (order.indexOf(tab[0]) + 1)); tabCode.setAttribute('aria-hidden', 'true'); b.appendChild(tabCode); b.appendChild(makeEl('span', 'dx-tab-label', t(tab[1]))); b.id = 'dx-tab-' + gen + '-' + tab[0]; b.setAttribute('role', 'tab'); b.setAttribute('data-dx-tab', tab[0]); b.setAttribute('aria-controls', 'dx-panel-' + gen + '-' + tab[0]);
    b.addEventListener('click', function(){ show(tab[0], false); });
    b.addEventListener('keydown', function(ev){ const at = order.indexOf(tab[0]); let next = -1; if (ev.key === 'ArrowRight') next = (at + 1) % order.length; else if (ev.key === 'ArrowLeft') next = (at + order.length - 1) % order.length; else if (ev.key === 'Home') next = 0; else if (ev.key === 'End') next = order.length - 1; if (next < 0) return; ev.preventDefault(); ev.stopPropagation(); show(order[next], true); });
    buttons.push(b); bar.appendChild(b);
  }
  show(configTabId(ctrl), false);
}
function layoutEntryCount(l){
  let n = 0;
  for (const rg of REGIONS) {
    const arr = l && l[rg]; if (!arr) continue;
    const order = Array.isArray(arr.order) ? arr.order : [];
    for (const tok of order) if (String(tok).indexOf('dr:') !== 0) n += 1;
    const drawers = Array.isArray(arr.drawers) ? arr.drawers : [];
    for (const d of drawers) n += Array.isArray(d.members) ? d.members.length : 0;
  }
  return n;
}
function buildConfigPage(ctrl){
  cfgGeneration += 1; const gen = cfgGeneration; const state = ctrl.state; const ws = working(ctrl); ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; ctrl.importFileInput = null;
  const root = makeEl('div', 'dx-config'); root.__dxCtrl = ctrl; root.setAttribute('data-dx-config', 'true');
  const warnings = Array.isArray(ctrl.warnings) ? ctrl.warnings : []; if (warnings.length) { const box = makeEl('div', 'dx-config-warning'); box.appendChild(makeEl('strong', '', t('unrecognizedTitle'))); box.appendChild(makeEl('div', '', t('unrecognizedHelp'))); for (const w of warnings) box.appendChild(makeEl('div', '', '· ' + w)); root.appendChild(box); }
  if (state.master && !(ctrl.settings && ctrl.settings.open)) root.appendChild(makeEl('p', 'dx-note', t('settingsClosed')));
  const bar = makeEl('div', 'dx-tabs'); bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', t('tabListLabel')); root.appendChild(bar);
  const panels = []; const tabCommon = cfgPanel(root, 'common', gen, panels); const tabLayouts = cfgPanel(root, 'layouts', gen, panels); const tabBackup = cfgPanel(root, 'backup', gen, panels);

  /* Master switch. */
  const masterCard = cfgCard(tabCommon, t('nav'), t('pageIntro'), null, 'master'); const masterRow = makeEl('div'); const masterSwitch = cfgSwitchRow(ctrl, masterRow, t('master'), t('masterDesc'), state.master, function(next){ return toggleMasterAction(ctrl, next); }); masterSwitch.classList.add('dx-switch-lg'); masterCard.appendChild(masterRow);

  /* Four entry points. */
  const gatesOn = ['sidebar', 'settings', 'context', 'page'].filter(function(k){ return !!state.gates[k]; }).length; const gatesCard = cfgCard(tabCommon, t('gatesTitle'), t('gatesDesc'), null, 'gates', '', t('metaGates', { n: gatesOn, m: 4 })); const gatesRows = makeEl('div', 'dx-rows'); gatesCard.appendChild(gatesRows); const gateDefs = [['sidebar','gateSidebar','gateSidebarDesc'],['settings','gateSettings','gateSettingsDesc'],['context','gateContext','gateContextDesc'],['page','gatePage','gatePageDesc']]; for (const g of gateDefs) { cfgSwitchRow(ctrl, gatesRows, t(g[1]), t(g[2]), !!state.gates[g[0]], function(next){ return toggleGateAction(ctrl, g[0], next); }); }

  /* Hidden entries. */
  if (state.master) {
    const hiddenRows = [];
    for (const region of ['sidebar', 'settings']) {
      const arr = arrangementOf(ws, region); const live = ctrl[region] && ctrl[region].map ? ctrl[region].map : {};
      for (const id of arr.order) { const m = arr.entries[id]; if (m && m.hidden && !m.pinned) hiddenRows.push({ region: region, id: id, label: (live[id] && live[id].label) || id }); }
    }
    if (hiddenRows.length) {
      const hidCard = cfgCard(tabCommon, t('hiddenCardTitle'), t('hiddenCardDesc'), null, 'hidden', '', t('metaHidden', { n: hiddenRows.length })); const rows = makeEl('div', 'dx-rows'); hidCard.appendChild(rows);
      for (const h of hiddenRows) { const row = makeEl('div', 'dx-row'); const tx = makeEl('div', 'dx-row-text'); tx.appendChild(makeEl('span', 'dx-row-title', h.label)); tx.appendChild(makeEl('span', 'dx-row-desc', t(h.region === 'sidebar' ? 'hiddenRegionSidebar' : 'hiddenRegionSettings'))); row.appendChild(tx); row.appendChild(cfgButton(t('hiddenRestore'), 'sm', function(){ return setEntryHidden(ctrl, h.region, h.id, false); }, t('hiddenRestore') + ' · ' + h.label)); rows.appendChild(row); }
      const allRow = makeEl('div', 'dx-button-row'); allRow.appendChild(cfgButton(t('hiddenRestoreAll'), '', function(){ for (const h of hiddenRows) setEntryHidden(ctrl, h.region, h.id, false); })); hidCard.appendChild(allRow);
    }
  }

  /* Sidebar width: presets, number, slider, reset. */
  const widthCard = cfgCard(tabCommon, t('widthTitle'), t('widthDesc'), null, 'width');
  const sidebarKnown = !!(ctrl.sidebar && ctrl.sidebar.ok); const collapsed = !!(ctrl.sidebar && ctrl.sidebar.collapsed); const maxW = maxSidebarWidth(ctrl); const explicit = effectiveWidthSetting(ctrl); const shownW = explicit !== null ? clamp(Math.round(explicit), 120, maxW) : clamp(ctrl.hostDefaultWidth || 120, 120, maxW);
  if (sidebarKnown) {
    const presets = makeEl('div', 'dx-width-presets');
    for (const n of [240, 280, 320, 360]) { const pb = cfgButton(String(n), 'sm', function(){ setCustomWidth(ctrl, clamp(n, 120, maxW)); refreshWidthUI(ctrl); }, t('widthPreset', { n: n })); pb.setAttribute('aria-label', t('widthPreset', { n: n })); pb.disabled = collapsed; presets.appendChild(pb); }
    widthCard.appendChild(presets);
    const line = makeEl('div', 'dx-width-line'); const num = makeEl('input', 'dx-input dx-width-number'); num.type = 'number'; num.min = '120'; num.max = String(maxW); num.step = '1'; num.value = String(shownW); num.setAttribute('aria-label', t('widthInput')); num.disabled = collapsed; num.addEventListener('change', function(){ const v = parseInt(num.value, 10); if (!isFinite(v) || String(num.value).trim() === '') { refreshWidthUI(ctrl); return; } setCustomWidth(ctrl, v); refreshWidthUI(ctrl); }); ctrl.widthNumber = num; line.appendChild(num); line.appendChild(makeEl('span', 'dx-width-unit', 'px')); const range = makeEl('input', 'dx-range'); range.type = 'range'; range.min = '120'; range.max = String(maxW); range.step = '1'; range.value = String(shownW); range.disabled = collapsed; range.setAttribute('aria-label', t('widthInput')); range.addEventListener('input', function(){ const v = parseInt(range.value, 10); if (!isFinite(v)) return; if (!ctrl.sliderBefore) ctrl.sliderBefore = regionSnapshot(ctrl, 'sidebar'); setCustomWidth(ctrl, v, true); num.value = String(v); }); range.addEventListener('change', function(){ const v = parseInt(range.value, 10); if (!isFinite(v)) return; const before = ctrl.sliderBefore; ctrl.sliderBefore = null; setCustomWidth(ctrl, v, false, before || undefined); }); ctrl.widthRange = range; line.appendChild(range); const reset = cfgButton(t('widthReset'), 'sm ghost', function(){ return resetWidthToHost(ctrl); }); reset.disabled = explicit === null; ctrl.widthReset = reset; line.appendChild(reset); widthCard.appendChild(line);
    const notes = []; if (ctrl.hostDefaultWidth) notes.push(t('widthDefaultNote', {n:ctrl.hostDefaultWidth})); notes.push(t('widthRange', {min:120, max:maxW})); widthCard.appendChild(makeEl('p', 'dx-note', notes.join(' '))); if (collapsed) widthCard.appendChild(makeEl('p', 'dx-note warn', t('widthNotWide'))); widthCard.appendChild(makeEl('p', 'dx-note', t('widthCarryNote')));
  } else widthCard.appendChild(makeEl('p', 'dx-note warn', t('widthUnsupported')));

  /* Habits. */
  const habitCard = cfgCard(tabCommon, t('habitTitle'), '', null, 'habit'); const habits = makeEl('div', 'dx-rows'); habitCard.appendChild(habits); cfgSwitchRow(ctrl, habits, t('askTitle'), t('askAgainDesc'), state.askOnDiscard, function(next){ toggleAskAction(ctrl, next); }); cfgSwitchRow(ctrl, habits, t('drawersStartClosedTitle'), t('drawersStartClosedDesc'), state.drawersStartClosed, function(next){ setDrawersStartClosedAction(ctrl, next); }); const futWrap = makeEl('div'); futWrap.style.marginTop = '10px'; futWrap.appendChild(makeEl('div', 'dx-subhead', t('futureTitle'))); futWrap.style.paddingTop = '9px'; futWrap.style.borderTop = '1px solid color-mix(in srgb,var(--dsw-alias-border-l3,#0000001f) 65%,transparent)'; const futRow = makeEl('div', 'dx-choice-row'); cfgRadio(ctrl, futRow, 'dx-future-' + gen, 'show', state.futureNewEntries === 'show', function(v){ setFutureAction(ctrl, v); }, t('futureShow'), t('futureShowDesc')); cfgRadio(ctrl, futRow, 'dx-future-' + gen, 'remember', state.futureNewEntries === 'remember', function(v){ setFutureAction(ctrl, v); }, t('futureRemember'), t('futureRememberDesc')); futWrap.appendChild(futRow); habits.appendChild(futWrap);

  /* Current layout. */
  const layCard = cfgCard(tabLayouts, t('currentLayoutTitle'), t('layoutsDesc'), null, 'current'); const modes = makeEl('div'); modes.appendChild(makeEl('div', 'dx-subhead', t('modeLabel'))); const modeRow = makeEl('div', 'dx-choice-row'); modes.appendChild(modeRow); cfgRadio(ctrl, modeRow, 'dx-mode-' + gen, 'linked', state.mode === 'linked', function(v){ return setModeAction(ctrl, v); }, t('modeLinked'), t('modeLinkedDesc')); cfgRadio(ctrl, modeRow, 'dx-mode-' + gen, 'independent', state.mode === 'independent', function(v){ return setModeAction(ctrl, v); }, t('modeIndependent'), t('modeIndependentDesc')); layCard.appendChild(modes);
  const controls = makeEl('div', 'dx-layout-controls'); layCard.appendChild(controls); const opts = state.layouts.map(function(l){ return {id:l.id, name:l.name}; });
  if (state.mode === 'linked') cfgSelectRow(ctrl, controls, t('currentLayout'), state.current.sidebar, opts, function(id){ return switchLayoutAction(ctrl, 'sidebar', id); }); else { cfgSelectRow(ctrl, controls, t('currentSidebar'), state.current.sidebar, opts, function(id){ return switchLayoutAction(ctrl, 'sidebar', id); }); cfgSelectRow(ctrl, controls, t('currentSettings'), state.current.settings, opts, function(id){ return switchLayoutAction(ctrl, 'settings', id); }); controls.appendChild(makeEl('p', 'dx-note', t('layoutsCurrentNote'))); }
  const newRow = makeEl('div', 'dx-button-row'); newRow.appendChild(cfgButton(t('newBlank'), '', function(){ return newBlankLayoutAction(ctrl); })); newRow.appendChild(cfgButton(t('saveAs'), '', function(){ return saveAsLayoutAction(ctrl); })); layCard.appendChild(newRow);

  /* Saved layouts. */
  const savedCard = cfgCard(tabLayouts, t('savedLayoutsTitle'), '', null, 'saved', '', t('metaLayouts', { n: state.layouts.length })); const list = makeEl('div', 'dx-layout-list dx-layout-list-first'); for (const l of state.layouts) { const item = makeEl('div', 'dx-layout-item'); const used = state.current.sidebar === l.id || state.current.settings === l.id; if (used) item.appendChild(makeEl('span', 'dx-layout-mark')); else { const sp = makeEl('span'); sp.style.width = '17px'; sp.style.flex = 'none'; item.appendChild(sp); } const nm = makeEl('span', 'dx-layout-name', l.name); if (used) nm.appendChild(makeEl('span', 'dx-badge', t('layoutCurrentBadge'))); item.appendChild(nm); item.appendChild(makeEl('span', 'dx-layout-count', t('layoutEntryCount', { n: layoutEntryCount(l) }))); item.appendChild(cfgButton(t('renameLayout'), 'sm ghost', function(){ return renameLayoutAction(ctrl, l.id); }, t('renameLayout') + ' · ' + l.name)); item.appendChild(cfgButton(t('duplicateLayout'), 'sm ghost', function(){ return duplicateLayoutAction(ctrl, l.id); }, t('duplicateLayout') + ' · ' + l.name)); item.appendChild(cfgButton(t('deleteLayout'), 'sm ghost danger', function(){ return deleteLayoutAction(ctrl, l.id); }, t('deleteLayout') + ' · ' + l.name)); list.appendChild(item); } savedCard.appendChild(list);

  /* How the width is remembered. */
  const widthModeCard = cfgCard(tabLayouts, t('widthModeTitle'), '', null, 'widthMode'); const widthChoices = makeEl('div', 'dx-choice-row'); cfgRadio(ctrl, widthChoices, 'dx-width-mode-' + gen, 'layout', ws.widthMode === 'layout', function(v){ return setWidthModeAction(ctrl, v); }, t('widthFollowLayout')); cfgRadio(ctrl, widthChoices, 'dx-width-mode-' + gen, 'global', ws.widthMode === 'global', function(v){ return setWidthModeAction(ctrl, v); }, t('widthGlobal')); widthModeCard.appendChild(widthChoices);

  /* Export. */
  const exportCard = cfgCard(tabBackup, t('exportTitle'), t('dataDesc'), null, 'export'); const dataRow = makeEl('div', 'dx-button-row'); const sameName = state.current.sidebar === state.current.settings; const oneSide = state.mode === 'linked' || sameName; dataRow.appendChild(cfgButton(oneSide ? t('exportCurrent') : t('exportCurrentMerged'), '', function(){ return exportAction(ctrl, oneSide ? 'current' : 'merged'); })); dataRow.appendChild(cfgButton(t('exportAll'), '', function(){ return exportAction(ctrl, 'all'); })); exportCard.appendChild(dataRow);

  /* Import. */
  const importCard = cfgCard(tabBackup, t('importTitle'), '', null, 'import'); const file = makeEl('input', 'dx-import-file'); file.type = 'file'; file.accept = '.json,application/json'; file.setAttribute('aria-label', t('importFileLabel')); file.addEventListener('change', function(){ const f = file.files && file.files[0]; cfgSafe(ctrl, function(){ return importFileChosen(ctrl, f); }); }); ctrl.importFileInput = file; const importRow = makeEl('div', 'dx-button-row'); importRow.appendChild(file); importRow.appendChild(cfgButton(t('importButton'), '', async function(){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) { renderAll(ctrl); return; } if (ctrl.disposed || !ctrl.importFileInput) return; ctrl.importFileInput.value = ''; ctrl.importFileInput.click(); })); importCard.appendChild(importRow); importCard.appendChild(makeEl('p', 'dx-note', t('importDesc')));

  /* Resets. */
  const resetCard = cfgCard(tabBackup, t('resetsTitle'), t('factoryDesc'), null, 'reset', 'danger'); const danger = makeEl('div', 'dx-danger-zone'); const r1 = makeEl('div', 'dx-danger-item'); const c1 = makeEl('div', 'dx-danger-copy'); c1.appendChild(makeEl('span', 'dx-row-title', t('resetCurrent'))); c1.appendChild(makeEl('span', 'dx-row-desc', t('resetCurrentDesc', {widthNote: state.widthMode === 'layout' ? t('resetWidthAlso') : t('resetWidthKeep')}))); r1.appendChild(c1); r1.appendChild(cfgButton(t('resetCurrent'), 'danger', function(){ return resetCurrentAction(ctrl); })); danger.appendChild(r1); const r2 = makeEl('div', 'dx-button-row'); r2.appendChild(cfgButton(t('factoryButton'), 'danger-solid', function(){ return factoryResetAction(ctrl); })); danger.appendChild(r2); resetCard.appendChild(danger);

  /* The guide can be read again at any time from the bottom of the first tab. */
  const guideCard = cfgCard(tabCommon, t('guideCardTitle'), t('guideCardDesc'), null, 'guide', 'accent'); const guideRow = makeEl('div', 'dx-button-row'); guideRow.appendChild(cfgButton(t('guideReplay'), 'primary', function(){ replayGuideAction(ctrl); })); guideCard.appendChild(guideRow);

  /* One status line for export and import results, shared by the whole tab. */
  const statusBox = makeEl('div', 'dx-config-status', ctrl.configStatus || ''); if (!ctrl.configStatus) statusBox.style.display = 'none'; tabBackup.insertBefore(statusBox, tabBackup.firstChild);

  cfgTabBar(ctrl, bar, panels, gen);
  root.appendChild(makeEl('div', 'dx-config-footer', t('sourceCode')));
  return root;
}
function updateConfigPage(ctrl){ const host = ctrl.configHost; if (!host || !host.isConnected) { ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; return; } try { host.replaceChildren(buildConfigPage(ctrl)); } catch (e) { dxWarn('config build', e); } }
