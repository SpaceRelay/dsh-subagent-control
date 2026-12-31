/* Boot: connect the plain-DOM controller to the Host's Cordis and settings-slot lifecycles. */
function disposeController(ctrl){
  if (!ctrl || ctrl.disposed) return;
  ctrl.disposed = true;
  /* Cordis teardown means the host is stopping the plugin. The saved switches stay exactly as the user left them, so enabling the plugin again brings back the same handles. Only a manual all-four-gates-off (recorded by toggleGateAction as needsReenable) stays dormant on the next load. An ordinary page refresh does not run this cleanup either. */
  if (ctrl.raf) { try { window.cancelAnimationFrame(ctrl.raf); } catch (_) {} ctrl.raf = 0; }
  if (ctrl.observer) { try { ctrl.observer.disconnect(); } catch (_) {} }
  if (ctrl.gridObserver) { try { ctrl.gridObserver.disconnect(); } catch (_) {} }
  if (ctrl.toastTimer) { clearTimeout(ctrl.toastTimer); ctrl.toastTimer = null; }
  for (const e of (ctrl.toasts || [])) { try { if (e.timer) clearTimeout(e.timer); } catch (_) {} } ctrl.toasts = []; ctrl.toastLast = null;
  for (const pair of (ctrl.listeners || [])) { try { pair[0].removeEventListener(pair[1], pair[2], pair[3]); } catch (_) {} }
  ctrl.listeners = [];
  try { ctrl.closeMenu(); } catch (_) {}
  try { if (ctrl.activeModal && typeof ctrl.activeModal.close === 'function') ctrl.activeModal.close(null); } catch (_) {}
  try { cancelDrag(ctrl); } catch (_) {}
  try { cancelWidthDrag(ctrl); } catch (_) {}
  if (ctrl.toolbar && ctrl.toolbar.parentNode) ctrl.toolbar.parentNode.removeChild(ctrl.toolbar);
  ctrl.toolbar = null;
  if (ctrl.toastEl && ctrl.toastEl.parentNode) ctrl.toastEl.parentNode.removeChild(ctrl.toastEl);
  ctrl.toastEl = null;
  if (ctrl.toastStack && ctrl.toastStack.parentNode) ctrl.toastStack.parentNode.removeChild(ctrl.toastStack);
  ctrl.toastStack = null;
  try { removeResizeHandle(ctrl); } catch (_) {}
  try { clearNativeProps(ctrl, true); } catch (_) {}
  try { clearHostGrid(ctrl); } catch (_) {}
  try { restoreNativeWidth(ctrl); } catch (_) {}
  for (const node of Array.from(document.querySelectorAll('[data-dx-own-page]'))) { try { node.removeAttribute('data-dx-own-page'); } catch (_) {} }
  for (const node of Array.from(document.querySelectorAll('.dx-host-collapsed'))) { try { node.classList.remove('dx-host-collapsed'); } catch (_) {} }
  document.body.classList.remove('dx-editing'); try { syncEditingClass(ctrl, true); } catch (_) {}
  document.body.classList.remove('dx-resizing');
  document.body.style.cursor = '';
  ctrl.configHost = null; ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; ctrl.importFileInput = null;
  const style = document.getElementById('dx-ui-organize-styles'); if (style && style.parentNode) style.parentNode.removeChild(style);
}
return {
  name: PLUGIN_ID,
  inject: ['slots', 'locale'],
  apply: function(ctx){
    let ctrl = null;
    let offLocale = null;
    function UiOrganizeSection(){
      const hostRef = React.useRef(null);
      React.useEffect(function(){
        const host = hostRef.current;
        if (!host || !ctrl || ctrl.disposed) return undefined;
        ctrl.configHost = host;
        renderAll(ctrl);
        return function(){ if (ctrl && ctrl.configHost === host) { ctrl.configHost = null; ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; ctrl.importFileInput = null; } };
      }, []);
      /* The host renders a settings.section component only for the active section (renderSlot with only: id) and hands it {close}, not an id, so this always renders its mount point. */
      return React.createElement('div', { ref: hostRef, className: 'dx-config-mount', 'data-dx-config-mount': 'true' });
    }
    ctx.effect(function(){
      ctrl = createController(ctx.locale);
      bindInteractions(ctrl);
      try {
        if (ctx.locale && typeof ctx.locale.subscribe === 'function') {
          const ret = ctx.locale.subscribe(function(){ if (ctrl && !ctrl.disposed) renderAll(ctrl); });
          if (typeof ret === 'function') offLocale = ret;
          else if (ret && typeof ret.dispose === 'function') offLocale = function(){ ret.dispose(); };
        }
      } catch (e) { dxWarn('locale subscribe', e); }
      renderAll(ctrl);
      return function(){ try { if (typeof offLocale === 'function') offLocale(); } catch (_) {} offLocale = null; disposeController(ctrl); ctrl = null; };
    }, 'dsh-ui-organize: interface presentation');
    ctx.effect(function(){
      return ctx.slots.inject('settings.section', function(){
        return ctx.slots.register({ name: 'settings.section', id: SECTION_ID, order: 9999, label: function(){ return t('nav'); } }, UiOrganizeSection);
      });
    }, 'dsh-ui-organize: settings section');
  },
};
