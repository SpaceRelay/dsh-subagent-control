function hasClassSuffix(node, suffix){
  if (!node || !node.classList) return false;
  const target = '_' + suffix;
  for (let i = 0; i < node.classList.length; i++) if (node.classList[i] === target || node.classList[i].endsWith(target)) return true;
  return false;
}
/* CSS Modules append a build-local hash prefix to each local class name. Discover that prefix from the live host instead of pinning a release hash. */
function classPrefixFor(node, suffix){
  if (!node || !node.classList) return '';
  const end = '_' + suffix;
  for (let i = 0; i < node.classList.length; i++) { const token = node.classList[i]; if (token.length > end.length && token.endsWith(end)) return token.slice(0, -end.length); }
  return '';
}
/* The 0.4 frame is a three-track grid. Leave its native inline template untouched and override only the expanded sidebar track in our own stylesheet. */
function splitHostColumns(raw){
  const text = String(raw || '').trim(); let depth = 0, i = 0;
  for (; i < text.length; i++) { const ch = text[i]; if (ch === '(') depth += 1; else if (ch === ')') depth -= 1; else if (/\s/.test(ch) && depth === 0) break; }
  const first = text.slice(0, i).trim(), rest = text.slice(i).trim();
  if (!/^\d+(?:\.\d+)?px$/.test(first)) return null;
  /* The host renders the right column as a minmax floor/ceiling pair. Its ceiling is also the width passed to the right-side panel, so the panel does not shrink with a squeezed track. */
  const tracks = rest.match(/^minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*1fr\s*\)\s+minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*(\d+(?:\.\d+)?)px\s*\)$/);
  if (!tracks) return null;
  return { first: first, rest: rest, centerMin: Number(tracks[1]), rightMax: Number(tracks[3]) };
}
/* The closest ancestor that actually owns a three-track inline template is the 0.4 frame. A drawer is an overlay, not a grid column. */
function findHostGridFrame(root){
  if (!root || root.getAttribute('role') === 'dialog') return null;
  let el = root.parentElement, steps = 0;
  while (el && el !== document.body && steps < 4) { if (el.style && splitHostColumns(el.style.getPropertyValue('grid-template-columns'))) return el; el = el.parentElement; steps += 1; }
  return null;
}
function makeEl(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function iconEl(path, cls){ const span = document.createElement('span'); span.style.display = 'inline-flex'; span.innerHTML = svg(path, cls || 'dx-svg'); return span.firstChild; }
function setDrawerIcon(container, d){
  container.textContent = '';
  if (d.icon === 'emoji') { const s = makeEl('span', 'dx-emoji', d.emoji || '📁'); container.appendChild(s); }
  else container.innerHTML = svg(d.icon && d.icon !== 'folder' && ICONS[d.icon] ? ICONS[d.icon] : FOLDER_SOLID, 'dx-svg');
}
function injectStyles(){
  let style = document.getElementById('dx-ui-organize-styles');
  if (!style) { style = document.createElement('style'); style.id = 'dx-ui-organize-styles'; (document.head || document.documentElement).appendChild(style); }
  const full = CSS_TEXT + '\n' + (typeof EX_CSS_TEXT === 'string' ? EX_CSS_TEXT : '') + (typeof GUIDE_CSS_TEXT === 'string' ? '\n' + GUIDE_CSS_TEXT : '') + (typeof CARD_CSS_TEXT === 'string' ? '\n' + CARD_CSS_TEXT : '') + (typeof FUNC_CSS_TEXT === 'string' ? '\n' + FUNC_CSS_TEXT : '');
  if (style.textContent !== full) style.textContent = full;
}
/* Keep the native right-side panel's full resolved width and the centre's protected minimum. A squeezed right grid track would otherwise desync the absolutely positioned panel, whose own width comes from the host's unmodified column calculation. */
function hostSidebarLimit(s){
  const frame = s && s.hostFrame;
  if (!frame || !frame.isConnected || s.drawer || frame.hasAttribute('data-sidebar-drawer')) return null;
  const raw = frame.style.getPropertyValue('grid-template-columns') || frame.style.gridTemplateColumns;
  const cols = splitHostColumns(raw);
  if (!cols || !(cols.rightMax > 0)) return null;
  const rect = typeof frame.getBoundingClientRect === 'function' ? frame.getBoundingClientRect() : null;
  const width = (rect && rect.width > 0) ? rect.width : (frame.clientWidth > 0 ? frame.clientWidth : (window.innerWidth || 1280));
  return Math.floor(width - cols.centerMin - cols.rightMax);
}
function maxSidebarWidth(ctrl){
  const globalMax = Math.max(120, (window.innerWidth || 1280) - 360);
  const hostMax = hostSidebarLimit(ctrl && ctrl.sidebar);
  return hostMax === null ? globalMax : Math.max(120, Math.min(globalMax, hostMax));
}
function clearDropClasses(node){ if (!node || !node.classList) return; node.classList.remove('dx-dragging', 'dx-drop-before', 'dx-drop-after', 'dx-drop-into', 'dx-drop-left', 'dx-drop-right', 'dx-drop-end'); node.removeAttribute('data-dx-drop-label'); }

/* One modal at a time. All keyboard handling is capture-phase so Escape closes this dialog before the Host settings dialog. */
function openModal(ctrl, options){
  return new Promise(function(resolve){
    const prevFocus = document.activeElement;
    const titleId = uid('dx_title');
    const mask = makeEl('div', 'dx-mask');
    const dialog = makeEl('div', 'dx-dialog' + (options.wide ? ' wide' : ''));
    dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', titleId); dialog.tabIndex = -1;
    const title = makeEl('h3', 'dx-dialog-title', options.title || ''); title.id = titleId; dialog.appendChild(title);
    if (options.message) dialog.appendChild(makeEl('p', 'dx-dialog-message', options.message));
    let settled = false;
    function close(value){
      if (settled) return; settled = true;
      document.removeEventListener('keydown', onKey, true);
      if (mask.parentNode) mask.parentNode.removeChild(mask);
      if (ctrl.activeModal && ctrl.activeModal.owner === mask) ctrl.activeModal = null;
      if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') { try { prevFocus.focus({preventScroll:true}); } catch (_) {} }
      resolve(value);
    }
    function focusable(){ return Array.from(dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(n => n.offsetParent !== null); }
    function onKey(e){
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(options.dismissValue === undefined ? null : options.dismissValue); return; }
      if (e.key === 'Tab') { const list = focusable(); if (!list.length) { e.preventDefault(); dialog.focus(); return; } const first = list[0], last = list[list.length - 1]; if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { e.preventDefault(); first.focus(); } }
    }
    mask.appendChild(dialog);
    const api = { mask: mask, dialog: dialog, close: close, ctrl: ctrl };
    if (typeof options.render === 'function') options.render(api);
    else {
      const actions = makeEl('div', 'dx-dialog-actions');
      for (const b of (options.buttons || [{label:t('ok'),value:'ok',primary:true}])) {
        const btn = makeEl('button', 'dx-btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), b.label); btn.type = 'button';
        btn.addEventListener('click', function(){ close(b.value); }); actions.appendChild(btn);
      }
      dialog.appendChild(actions);
    }
    document.addEventListener('keydown', onKey, true);
    ctrl.activeModal = { owner: mask, close: close };
    if (ctrl.closeMenu) ctrl.closeMenu();
    document.body.appendChild(mask);
    const target = dialog.querySelector('[data-autofocus]') || dialog;
    setTimeout(function(){ try { if (mask.isConnected) target.focus({preventScroll:true}); } catch (_) {} }, 0);
  });
}
function dialogChoice(ctrl, opts){
  return openModal(ctrl, { title: opts.title, message: opts.message || '', wide: !!opts.wide, dismissValue: opts.dismissValue === undefined ? null : opts.dismissValue, render: function(api){
    const actions = makeEl('div', 'dx-dialog-actions');
    if (opts.cancelLabel) { const c = makeEl('button', 'dx-btn ghost', opts.cancelLabel); c.type = 'button'; c.addEventListener('click', function(){ api.close(null); }); actions.appendChild(c); }
    for (const b of (opts.buttons || [])) { const btn = makeEl('button', 'dx-btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), b.label); btn.type = 'button'; btn.addEventListener('click', function(){ api.close(b.value); }); actions.appendChild(btn); }
    api.dialog.appendChild(actions);
  }});
}
function dialogNotice(ctrl, title, message, okLabel){ return dialogChoice(ctrl, { title: title, message: message, buttons: [{label: okLabel || t('iKnow'), value: 'ok', primary: true}] }).then(function(){ return true; }); }
function dialogConfirm(ctrl, opts){
  return dialogChoice(ctrl, { title: opts.title, message: opts.message || '', buttons: [{label: t('cancel'), value: 'cancel'}, {label: opts.okLabel || t('confirm'), value: 'ok', primary: !opts.danger, danger: !!opts.danger}], cancelLabel: null }).then(function(v){ return v === 'ok'; });
}
function dialogPrompt(ctrl, opts){
  return openModal(ctrl, { title: opts.title, message: opts.message || '', render: function(api){
    const form = makeEl('form'); form.noValidate = true;
    const field = makeEl('div', 'dx-field'); const label = makeEl('label', 'dx-field-label', opts.label || ''); const input = makeEl('input', 'dx-input'); input.type = 'text'; input.value = opts.value || ''; input.placeholder = opts.placeholder || ''; input.maxLength = 80; input.setAttribute('data-autofocus', ''); input.setAttribute('aria-label', opts.label || opts.title || ''); field.appendChild(label); field.appendChild(input); form.appendChild(field);
    const error = makeEl('p', 'dx-error'); error.setAttribute('role', 'alert'); form.appendChild(error);
    const actions = makeEl('div', 'dx-dialog-actions'); const cancel = makeEl('button', 'dx-btn ghost', t('cancel')); cancel.type = 'button'; cancel.addEventListener('click', function(){ api.close(null); }); const ok = makeEl('button', 'dx-btn primary', opts.okLabel || t('confirm')); ok.type = 'submit'; actions.appendChild(cancel); actions.appendChild(ok); form.appendChild(actions);
    form.addEventListener('submit', function(e){ e.preventDefault(); const v = input.value.trim(); if (!v) { error.textContent = opts.requiredMessage || t('layoutNameRequired'); input.focus(); return; } api.close(v); });
    input.addEventListener('input', function(){ error.textContent = ''; });
    api.dialog.appendChild(form);
  }});
}
/* Save / discard / keep editing, with the persistent "do not ask again" checkbox. */
function dialogGuard(ctrl, layoutName){
  return openModal(ctrl, { title: t('guardTitle'), message: t('guardMessage', {name: layoutName}), render: function(api){
    const checkLabel = makeEl('label', 'dx-check-line'); const check = makeEl('input'); check.type = 'checkbox'; checkLabel.appendChild(check); checkLabel.appendChild(makeEl('span', '', t('guardNoAsk'))); api.dialog.appendChild(checkLabel);
    const actions = makeEl('div', 'dx-dialog-actions'); const discard = makeEl('button', 'dx-btn danger', t('guardDiscard')); discard.type = 'button'; discard.addEventListener('click', function(){ api.close({choice:'discard', noAsk:check.checked}); }); const stay = makeEl('button', 'dx-btn ghost', t('guardStay')); stay.type = 'button'; stay.addEventListener('click', function(){ api.close({choice:'stay', noAsk:false}); }); const save = makeEl('button', 'dx-btn primary', t('save')); save.type = 'button'; save.addEventListener('click', function(){ api.close({choice:'save', noAsk:check.checked}); }); actions.appendChild(discard); actions.appendChild(stay); actions.appendChild(save); api.dialog.appendChild(actions);
  }});
}
/* Drawer name, built-in icon or emoji, colour picker, and dissolve. */
function dialogDrawer(ctrl, opts){
  return openModal(ctrl, { title: opts.title, wide: true, render: function(api){
    const init = opts.initial || {}; const state = { icon: init.icon === 'emoji' ? 'folder' : (ICONS[init.icon] ? init.icon : 'folder'), color: safeColor(init.color) };
    const form = makeEl('form'); form.noValidate = true;
    const nameField = makeEl('div', 'dx-field'); nameField.style.marginTop = '4px'; const nameLabel = makeEl('label', 'dx-field-label', t('drawerName')); const nameInput = makeEl('input', 'dx-input'); nameInput.type = 'text'; nameInput.maxLength = 80; nameInput.value = init.name || ''; nameInput.placeholder = t('drawerNamePlaceholder'); nameInput.setAttribute('data-autofocus', ''); nameInput.id = uid('dx_drawer_name'); nameLabel.htmlFor = nameInput.id; nameField.appendChild(nameLabel); nameField.appendChild(nameInput); form.appendChild(nameField);
    const iconField = makeEl('div', 'dx-field'); iconField.appendChild(makeEl('span', 'dx-field-label', t('drawerIcon'))); const iconGrid = makeEl('div', 'dx-icon-grid'); iconGrid.setAttribute('role', 'group'); iconGrid.setAttribute('aria-label', t('drawerIcon'));
    const choices = [];
    for (const key of ICON_KEYS) { const b = makeEl('button', 'dx-icon-choice'); b.type = 'button'; b.title = key; b.setAttribute('aria-label', key); b.dataset.icon = key; b.innerHTML = svg(ICONS[key], 'dx-svg'); b.addEventListener('click', function(){ state.icon = key; emojiInput.value = ''; refresh(); }); choices.push(b); iconGrid.appendChild(b); }
    iconField.appendChild(iconGrid); const emojiRow = makeEl('div', 'dx-emoji-row'); const emojiInput = makeEl('input', 'dx-input dx-emoji-input'); emojiInput.type = 'text'; emojiInput.maxLength = 16; emojiInput.placeholder = t('drawerEmojiPlaceholder'); emojiInput.value = init.icon === 'emoji' ? (init.emoji || '') : ''; emojiInput.setAttribute('aria-label', t('drawerEmoji')); emojiRow.appendChild(emojiInput);
    for (const e of EMOJI_SUGGESTIONS) { const b = makeEl('button', 'dx-emoji-quick', e); b.type = 'button'; b.title = t('drawerEmoji'); b.addEventListener('click', function(){ emojiInput.value = e; refresh(); }); emojiRow.appendChild(b); }
    iconField.appendChild(emojiRow); form.appendChild(iconField);
    const colorField = makeEl('div', 'dx-field'); colorField.appendChild(makeEl('span', 'dx-field-label', t('drawerColor'))); const colorGrid = makeEl('div', 'dx-color-grid'); colorGrid.setAttribute('role', 'group'); colorGrid.setAttribute('aria-label', t('drawerColor'));
    const dots = [];
    for (const c of PALETTE) { const b = makeEl('button', 'dx-color-dot'); b.type = 'button'; b.style.setProperty('--sw', c); b.title = c; b.setAttribute('aria-label', c); b.dataset.color = c; b.addEventListener('click', function(){ state.color = c; refresh(); }); dots.push(b); colorGrid.appendChild(b); }
    const customWrap = makeEl('label', 'dx-color-custom'); const native = makeEl('input', 'dx-color-native'); native.type = 'color'; native.setAttribute('aria-label', t('drawerCustomColor')); native.value = state.color; native.addEventListener('input', function(){ state.color = native.value.toLowerCase(); refresh(); }); customWrap.appendChild(native); customWrap.appendChild(makeEl('span', '', t('drawerCustomColor'))); colorGrid.appendChild(customWrap); colorField.appendChild(colorGrid); form.appendChild(colorField);
    const preview = makeEl('div', 'dx-drawer-preview'); preview.appendChild(makeEl('span', 'dx-preview-caption', t('drawerPreview'))); const pIcon = makeEl('span', 'dx-preview-icon'); preview.appendChild(pIcon); const pName = makeEl('span', 'dx-preview-name'); preview.appendChild(pName); form.appendChild(preview);
    function refresh(){
      const emoji = emojiInput.value.trim(); const shown = { icon: emoji ? 'emoji' : state.icon, emoji: emoji, color: state.color };
      pIcon.style.setProperty('--preview-color', state.color); setDrawerIcon(pIcon, shown); pName.textContent = nameInput.value.trim() || '…';
      for (const b of choices) b.setAttribute('aria-pressed', String(!emoji && b.dataset.icon === state.icon));
      for (const b of dots) b.setAttribute('aria-pressed', String(b.dataset.color.toLowerCase() === state.color));
      native.value = state.color;
    }
    nameInput.addEventListener('input', refresh); emojiInput.addEventListener('input', refresh); refresh();
    const error = makeEl('p', 'dx-error'); error.setAttribute('role', 'alert'); form.appendChild(error);
    const actions = makeEl('div', 'dx-dialog-actions');
    if (opts.allowDissolve) { const dis = makeEl('button', 'dx-btn danger ghost', t('drawerDissolve')); dis.type = 'button'; dis.addEventListener('click', function(){ api.close({dissolve:true}); }); actions.appendChild(dis); const spacer = makeEl('span', 'dx-spacer'); actions.appendChild(spacer); }
    const cancel = makeEl('button', 'dx-btn ghost', t('cancel')); cancel.type = 'button'; cancel.addEventListener('click', function(){ api.close(null); }); const ok = makeEl('button', 'dx-btn primary', opts.okLabel || t('save')); ok.type = 'submit'; actions.appendChild(cancel); actions.appendChild(ok); form.appendChild(actions);
    if (opts.allowDissolve) form.appendChild(makeEl('p', 'dx-dialog-note', t('drawerDissolveHint')));
    form.addEventListener('submit', function(e){ e.preventDefault(); const name = nameInput.value.trim(); if (!name) { error.textContent = t('drawerNameRequired'); nameInput.focus(); return; } const emoji = emojiInput.value.trim(); api.close({name:name, icon: emoji ? 'emoji' : state.icon, emoji: emoji, color: state.color}); });
    nameInput.addEventListener('input', function(){ error.textContent = ''; });
    api.dialog.appendChild(form);
  }});
}
/* First-run guide: three steps, one icon and one sentence each. Resolves 'start' after the last step, or 'skip' from the corner button and Escape. */
function dialogGuide(ctrl, opts){
  const fromEdit = !!(opts && opts.fromEdit);
  const steps = [{ icon: GUIDE_DRAG, title: t('guide1Title'), text: t('guide1Text') }, { icon: GUIDE_STACK, title: t('guide2Title'), text: t('guide2Text') }, { icon: GUIDE_HIDE, title: t('guide3Title'), text: t('guide3Text') }];
  return openModal(ctrl, { title: steps[0].title, dismissValue: 'skip', render: function(api){
    const dialog = api.dialog; dialog.classList.add('dx-guide-dialog'); dialog.setAttribute('data-dx-guide-step', '1');
    const titleEl = dialog.querySelector('.dx-dialog-title');
    const skip = makeEl('button', 'dx-guide-skip', t('guideSkip')); skip.type = 'button'; skip.addEventListener('click', function(){ api.close('skip'); });
    const body = makeEl('div', 'dx-guide-body'); body.setAttribute('aria-live', 'polite');
    const iconBox = makeEl('span', 'dx-guide-icon'); iconBox.setAttribute('aria-hidden', 'true');
    const text = makeEl('p', 'dx-guide-text');
    body.appendChild(iconBox); body.appendChild(titleEl); body.appendChild(text);
    const actions = makeEl('div', 'dx-dialog-actions');
    const dots = makeEl('div', 'dx-guide-dots'); dots.setAttribute('aria-hidden', 'true');
    const dotList = steps.map(function(){ const d = makeEl('span', 'dx-guide-dot'); dots.appendChild(d); return d; });
    const next = makeEl('button', 'dx-btn primary', t('guideNext')); next.type = 'button'; next.setAttribute('data-autofocus', '');
    actions.appendChild(dots); actions.appendChild(makeEl('span', 'dx-spacer')); actions.appendChild(next);
    let i = 0;
    function paint(){
      const s = steps[i]; iconBox.innerHTML = svg(s.icon, 'dx-svg'); titleEl.textContent = s.title; text.textContent = s.text;
      dotList.forEach(function(d, k){ d.classList.toggle('on', k === i); });
      next.textContent = i < steps.length - 1 ? t('guideNext') : (fromEdit ? t('guideStart') : t('guideGotIt'));
      dialog.setAttribute('data-dx-guide-step', String(i + 1));
    }
    next.addEventListener('click', function(){ if (i < steps.length - 1) { i += 1; paint(); } else api.close('start'); });
    dialog.insertBefore(skip, dialog.firstChild); dialog.appendChild(body); dialog.appendChild(actions); paint();
  }});
}
