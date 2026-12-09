(() => {
  window.__ModuleLoader__.load({
    id: 'dsh-subagent-delete',
    factory: (require) => {
      var module = { exports: {} }
      var exports = module.exports
      var react = require('react')
      // react-dom is only used for the portal; a composition without it still
      // renders the panel inline instead of failing the whole package.
      var reactDom
      try {
        reactDom = require('react-dom')
      } catch (error) {
        reactDom = undefined
      }
      var el = react.createElement
      var useState = react.useState
      var useEffect = react.useEffect
      var useMemo = react.useMemo
      var useRef = react.useRef

      /** Route prefix of the host half. */
      var PREFIX = '/api/dsh-subagent-delete'
      /** Locale namespace owned by this plugin. */
      var NS = 'subagent-delete'
      /** Header action band of the session header. */
      var SLOT = 'conversation.session.header.actions'
      /** Id of this plugin's own entry; never the shipped one. */
      var CELL_ID = 'subagent-delete'
      /** Marks the patched snapshot store so a re-apply cannot stack patches. */
      var PATCH = Symbol.for('dsh-subagent-delete.filter')

      var zh = {
        'trigger.label': '删除子代理',
        'trigger.badge': '{count} 个已删除',
        'panel.title': '子代理',
        'panel.empty': '这个会话还没有子代理',
        'panel.hint': '删除后移入本机回收站，计数立即同步。',
        'panel.loading': '正在读取…',
        'row.running': '正在运行',
        'row.inactive': '未运行',
        'row.below': '{count} 个下级',
        'mode.one-shot': '一次性',
        'mode.continuable': '可继续',
        'mode.external': '外部任务',
        'mode.unknown': '模式未知',
        'action.delete': '删除',
        'action.deleting': '正在删除…',
        'action.cascade': '连同下级一起删除',
        'action.restore': '恢复',
        'action.restoring': '正在恢复…',
        'action.purge': '彻底删除',
        'action.purging': '正在彻底删除…',
        'action.cancel': '取消',
        'trash.title': '已删除',
        'trash.empty': '没有已删除的子代理',
        'error.prefix': '操作失败：',
      }

      var en = {
        'trigger.label': 'Delete subagent',
        'trigger.badge': '{count} deleted',
        'panel.title': 'Subagents',
        'panel.empty': 'This session has no subagents yet',
        'panel.hint': 'Deleting moves a subagent to the local trash; the count follows at once.',
        'panel.loading': 'Reading…',
        'row.running': 'Running',
        'row.inactive': 'Not running',
        'row.below': '{count} below',
        'mode.one-shot': 'One-shot',
        'mode.continuable': 'Continuable',
        'mode.external': 'External',
        'mode.unknown': 'Unknown mode',
        'action.delete': 'Delete',
        'action.deleting': 'Deleting…',
        'action.cascade': 'Delete with descendants',
        'action.restore': 'Restore',
        'action.restoring': 'Restoring…',
        'action.purge': 'Delete forever',
        'action.purging': 'Deleting forever…',
        'action.cancel': 'Cancel',
        'trash.title': 'Deleted',
        'trash.empty': 'Nothing deleted',
        'error.prefix': 'Failed: ',
      }

      function format(template, params) {
        if (params === undefined || params === null) return template
        return String(template).replace(/\{(\w+)\}/g, function (match, key) {
          return params[key] === undefined ? match : String(params[key])
        })
      }

      /**
       * Bind the slot locale face to this plugin's dictionary, falling back to
       * the built-in zh table when the face is missing or lacks a key.
       * @param face - translate function handed to the component.
       */
      function makeT(face) {
        return function t(key, params) {
          if (typeof face === 'function') {
            try {
              var text = face(key, params)
              if (typeof text === 'string' && text !== '' && text !== key) return text
            } catch (error) {
              /* fall through to the built-in table */
            }
          }
          var raw = zh[key] !== undefined ? zh[key] : key
          return format(raw, params)
        }
      }

      /** Route path under whatever mount point the page is served from. */
      function apiPath(suffix) {
        var base = typeof document === 'undefined' ? 'http://localhost/' : document.baseURI
        try {
          var url = new URL(PREFIX + suffix, base)
          return url.pathname + url.search
        } catch (error) {
          return PREFIX + suffix
        }
      }

      /** One POST to the host half; a refusal throws an Error carrying its code. */
      async function call(suffix, body) {
        var response = await fetch(apiPath(suffix), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body === undefined ? {} : body),
          credentials: 'same-origin',
          cache: 'no-store',
        })
        if (!response.ok) throw new Error('HTTP ' + String(response.status))
        var data = await response.json()
        if (data !== null && typeof data === 'object' && data.ok === false) {
          var error = new Error(typeof data.message === 'string' ? data.message : String(data.code))
          error.code = data.code
          throw error
        }
        return data
      }

      /* -------------------------------------------------- tombstone store */

      var store = { entries: [], loaded: false, error: undefined, headerMode: 'additive', version: 0 }
      var listeners = new Set()
      var inflight

      function notify() {
        store.version += 1
        listeners.forEach(function (listener) {
          try {
            listener()
          } catch (error) {
            console.error('[subagent-delete] listener failed:', error)
          }
        })
      }

      function subscribe(listener) {
        listeners.add(listener)
        return function () {
          listeners.delete(listener)
        }
      }

      /** Re-read the trash index; concurrent callers share one request. */
      function refresh() {
        if (inflight !== undefined) return inflight
        inflight = call('/state').then(function (data) {
          store.entries = Array.isArray(data.trash) ? data.trash : []
          store.headerMode = data.headerMode === 'shadow' ? 'shadow' : 'additive'
          store.error = undefined
          store.loaded = true
          inflight = undefined
          notify()
        }, function (failure) {
          store.error = String(failure && failure.message ? failure.message : failure)
          store.loaded = true
          inflight = undefined
          notify()
        })
        return inflight
      }

      /** Deleted child ids mapped to the trash entry that owns them. */
      function tombstonesOf(entries) {
        var map = new Map()
        for (var index = 0; index < entries.length; index += 1) {
          var entry = entries[index]
          var ids = Array.isArray(entry.childIds) ? entry.childIds : []
          for (var slot = 0; slot < ids.length; slot += 1) map.set(ids[slot], entry.entryId)
        }
        return map
      }

      /* ------------------------------------- snapshot filter (count sync) */

      /**
       * Drop tombstoned child ids from every session's subagentCatalog before
       * the list snapshot is published, so the shipped header cell counts and
       * lists only what still exists. Untouched snapshots keep their identity,
       * which useSyncExternalStore requires.
       * @param state - the next session list snapshot.
       */
      function filterState(state) {
        if (state === null || typeof state !== 'object') return state
        var bySession = state.projectionsBySession
        if (bySession === null || typeof bySession !== 'object') return state
        var skip = hiddenIds()
        if (skip.size === 0) return state
        var changed = false
        var next = {}
        for (var key in bySession) {
          if (!Object.prototype.hasOwnProperty.call(bySession, key)) continue
          var snapshot = bySession[key]
          var values = snapshot !== null && typeof snapshot === 'object' ? snapshot.values : undefined
          var catalog = values !== null && typeof values === 'object' ? values.subagentCatalog : undefined
          if (!Array.isArray(catalog)) {
            next[key] = snapshot
            continue
          }
          var kept = []
          var dropped = false
          for (var index = 0; index < catalog.length; index += 1) {
            var entry = catalog[index]
            if (entry !== null && typeof entry === 'object' && skip.has(entry.id)) {
              dropped = true
              continue
            }
            kept.push(entry)
          }
          if (!dropped) {
            next[key] = snapshot
            continue
          }
          changed = true
          next[key] = Object.assign({}, snapshot, {
            values: Object.assign({}, values, { subagentCatalog: kept }),
          })
        }
        if (!changed) return state
        return Object.assign({}, state, { projectionsBySession: next })
      }

      /** Child ids currently sitting in the trash. */
      var hidden = new Set()
      function hiddenIds() {
        hidden.clear()
        for (var index = 0; index < store.entries.length; index += 1) {
          var ids = store.entries[index].childIds
          if (!Array.isArray(ids)) continue
          for (var slot = 0; slot < ids.length; slot += 1) hidden.add(ids[slot])
        }
        return hidden
      }

      /**
       * Wrap the session list store so every publish goes through filterState.
       * The store exposes a plain writable set() property, so the wrapper is a
       * property override rather than a patch of the publishing code.
       * @param ctx - client root context.
       * @returns disposer restoring the original set().
       */
      function installFilter(ctx) {
        var sessions = ctx === undefined || ctx === null ? undefined : ctx.sessions
        if (sessions === undefined || sessions === null) return function () {}
        var target = sessions.list
        if (target === undefined || target === null || typeof target.set !== 'function') return function () {}
        if (target[PATCH] === true) return function () {}
        var original = target.set
        var patched = function (next) {
          return original.call(target, filterState(next))
        }
        try {
          target.set = patched
          target[PATCH] = true
        } catch (error) {
          return function () {}
        }
        return function () {
          try {
            if (target.set === patched) {
              target.set = original
              delete target[PATCH]
            }
          } catch (error) {
            /* a locked store simply keeps the patch */
          }
        }
      }

      /** Make the shipped header cell republish, so a filter change shows up. */
      function republish() {
        var sessions = pluginCtx === undefined || pluginCtx === null ? undefined : pluginCtx.sessions
        if (sessions === undefined || sessions === null) return
        try {
          var manager = sessions.manager
          var notifier = manager === undefined || manager === null ? undefined : manager.notifier
          if (notifier !== undefined && notifier !== null && typeof notifier.markDirty === 'function') {
            notifier.markDirty()
            if (typeof notifier.notifyNow === 'function') notifier.notifyNow()
            return
          }
        } catch (error) {
          /* fall back to a full refresh below */
        }
        try {
          if (typeof sessions.refresh === 'function') sessions.refresh()
        } catch (error) {
          /* nothing else to try */
        }
      }

      /* ------------------------------------------------------------ styles */

      var S = {
        root: { display: 'inline-flex', position: 'relative', minWidth: 0 },
        trigger: {
          display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 28, padding: '3px 2px',
          border: 0, borderRadius: 'var(--dsw-radius-sm, 8px)', background: 'transparent',
          color: 'var(--dsw-alias-label-tertiary, #8a8f98)', fontSize: 12, lineHeight: '18px', cursor: 'pointer',
        },
        triggerActive: { color: 'var(--dsw-alias-label-primary, #e6e8eb)' },
        badge: {
          minWidth: 14, height: 14, padding: '0 3px', borderRadius: 7, flex: 'none',
          background: 'var(--dsw-alias-interactive-bg-hover-danger, rgba(242,90,90,0.15))',
          color: 'var(--dsw-alias-state-error-primary, #f85149)', fontSize: 10, lineHeight: '14px', textAlign: 'center',
        },
        dot: { width: 6, height: 6, borderRadius: 3, background: 'var(--dsw-alias-state-success-primary, #3fb950)', flex: 'none' },
        menu: {
          position: 'fixed', zIndex: 100, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
          width: 'min(360px, calc(100vw - 32px))', maxWidth: 'calc(100vw - 32px)',
          maxHeight: 'min(560px, calc(100dvh - 140px))',
          padding: 6, overflow: 'auto', borderRadius: 'var(--dsw-radius-lg, 16px)',
          border: 0,
          background: 'var(--dsw-specific-menu, rgba(48, 49, 54, 0.94))',
          backdropFilter: 'var(--dsw-menu-backdrop-filter, none)',
          WebkitBackdropFilter: 'var(--dsw-menu-backdrop-filter, none)',
          boxShadow: 'var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, 0.4))',
          color: 'var(--dsw-alias-label-primary, #e6e8eb)', fontSize: 12,
          scrollbarGutter: 'stable',
        },
        sectionTitle: { padding: '4px 7px 8px', color: 'var(--dsw-alias-label-primary, #e6e8eb)', fontSize: 13, fontWeight: 500, lineHeight: '24px' },
        row: { display: 'flex', alignItems: 'center', gap: 7, padding: '4px 6px 4px 9px', borderRadius: 'var(--dsw-radius-md, 12px)', minWidth: 0, minHeight: 40 },
        rowMain: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: '1 1 auto' },
        rowName: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, lineHeight: '17px' },
        rowMeta: { color: 'var(--dsw-alias-label-tertiary, #8a8f98)', fontSize: 12, lineHeight: '17px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
        actions: { display: 'inline-flex', gap: 4, flex: 'none' },
        button: {
          flex: 'none', border: '1px solid var(--dsw-alias-border-l2, rgba(255,255,255,0.16))',
          background: 'transparent', color: 'inherit', borderRadius: 'var(--dsw-radius-sm, 8px)', padding: '3px 8px',
          fontSize: 11, lineHeight: '16px', cursor: 'pointer',
        },
        buttonDanger: { borderColor: 'var(--dsw-alias-state-error-secondary, rgba(248,81,73,0.6))', color: 'var(--dsw-alias-state-error-primary, #f85149)' },
        hint: { padding: '4px 7px 8px', color: 'var(--dsw-alias-label-tertiary, #8a8f98)', fontSize: 12, lineHeight: '17px' },
        error: { margin: '4px 7px 8px', padding: '6px 8px', borderRadius: 'var(--dsw-radius-sm, 8px)', color: 'var(--dsw-alias-state-error-primary, #f85149)', background: 'var(--dsw-alias-interactive-bg-hover-danger, rgba(242,90,90,0.12))', fontSize: 12, lineHeight: '17px', wordBreak: 'break-word' },
        divider: { height: 1, margin: '6px 4px', background: 'var(--dsw-alias-border-l2, rgba(255,255,255,0.08))' },
      }

      /* --------------------------------------------------------- components */

      /** Trash glyph drawn inline; the shipped icon set is not requirable. */
      function trashIcon() {
        return el('svg', {
          width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        },
          el('path', { key: 'lid', d: 'M2.5 4.5h11' }),
          el('path', { key: 'neck', d: 'M6.5 4.5V3a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v1.5' }),
          el('path', { key: 'body', d: 'M4 4.5l.7 8a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9l.7-8' }),
          el('path', { key: 'lines', d: 'M6.6 7.2v4M9.4 7.2v4' }),
        )
      }

      /** One live child: name, state, and its delete affordance. */
      function ChildRow(props) {
        var row = props.row
        var t = props.t
        var busy = props.busy
        var confirming = props.confirming
        var name = row.label !== undefined && row.label !== '' ? row.label : row.name !== undefined && row.name !== '' ? row.name : row.id
        var meta = [t('mode.' + (row.mode === undefined ? 'unknown' : row.mode))]
        meta.push(row.activity === 'running' ? t('row.running') : t('row.inactive'))
        if (row.childCount > 0) meta.push(t('row.below', { count: row.childCount }))
        var running = row.activity === 'running'
        return el('div', { style: S.row, 'data-dsh-subagent-delete-row': row.id },
          el('div', { style: S.rowMain },
            el('div', { style: S.rowName, title: row.id }, name),
            el('div', { style: S.rowMeta }, meta.join(' · ')),
          ),
          running ? el('span', { style: S.dot, title: t('row.running') }) : null,
          confirming
            ? el('span', { style: S.actions },
                el('button', {
                  type: 'button',
                  'data-dsh-subagent-delete-action': 'cascade',
                  style: Object.assign({}, S.button, S.buttonDanger),
                  disabled: busy,
                  onClick: props.onCascade,
                }, busy ? t('action.deleting') : t('action.cascade')),
                el('button', { type: 'button', 'data-dsh-subagent-delete-action': 'cancel', style: S.button, disabled: busy, onClick: props.onCancel }, t('action.cancel')),
              )
            : el('button', {
                type: 'button',
                'data-dsh-subagent-delete-action': 'delete',
                style: Object.assign({}, S.button, S.buttonDanger),
                disabled: busy || running,
                title: running ? t('row.running') : undefined,
                onClick: props.onDelete,
              }, busy ? t('action.deleting') : t('action.delete')),
        )
      }

      /** One trashed entry: restore it, or delete it for good. */
      function TrashRow(props) {
        var entry = props.entry
        var t = props.t
        var busy = props.busy
        var confirming = props.confirming
        var title = entry.label !== undefined && entry.label !== '' ? entry.label : entry.childIds.join(', ')
        var stamp = new Date(entry.deletedAt === undefined ? Date.now() : entry.deletedAt).toLocaleString()
        return el('div', { style: S.row, 'data-dsh-subagent-delete-entry': entry.entryId },
          el('div', { style: S.rowMain },
            el('div', { style: S.rowName, title: entry.entryId }, title),
            el('div', { style: S.rowMeta }, entry.childIds.length + ' · ' + stamp),
          ),
          confirming
            ? el('span', { style: S.actions },
                el('button', {
                  type: 'button', 'data-dsh-subagent-delete-action': 'purge', style: Object.assign({}, S.button, S.buttonDanger), disabled: busy,
                  onClick: props.onPurge,
                }, busy ? t('action.purging') : t('action.purge')),
                el('button', { type: 'button', 'data-dsh-subagent-delete-action': 'cancel', style: S.button, disabled: busy, onClick: props.onCancel }, t('action.cancel')),
              )
            : el('span', { style: S.actions },
                el('button', { type: 'button', 'data-dsh-subagent-delete-action': 'restore', style: S.button, disabled: busy, onClick: props.onRestore }, busy ? t('action.restoring') : t('action.restore')),
                el('button', { type: 'button', 'data-dsh-subagent-delete-action': 'ask-purge', style: S.button, disabled: busy, onClick: props.onAskPurge }, t('action.purge')),
              ),
        )
      }

      /** Client context captured by apply(); the panel refreshes through it. */
      var pluginCtx

      /**
       * An extra header cell beside the shipped subagent count. It never
       * replaces that cell: the shipped trigger, menu, icons and metrics stay
       * exactly as they are, and the count it shows already excludes deleted
       * subagents because the published snapshot is filtered.
       * @param props - session standard props plus the locale seat.
       */
      function SubagentDeleteAction(props) {
        var useSessions = props.useSessions
        var useSession = props.useSession
        var useSessionStatus = props.useSessionStatus
        var sessionId = props.sessionId
        var t = makeT(props.t)

        var addressedChild = typeof useSession === 'function'
          ? useSession(function (snapshot) {
              return snapshot !== undefined && snapshot !== null && snapshot.subagent !== undefined && snapshot.subagent !== null
            })
          : false
        var listedChild = useSessions(function (state) {
          var summary = state.byId[sessionId]
          return summary !== undefined && summary !== null && summary.origin === 'subagent'
        })
        var projections = useSessions(function (state) { return state.projectionsBySession })
        var summaries = useSessions(function (state) { return state.byId })
        var statuses = useSessionStatus(function (value) { return value })

        var versionPair = useState(0)
        var revision = versionPair[0]
        var bump = versionPair[1]
        var openPair = useState(false)
        var open = openPair[0]
        var setOpen = openPair[1]
        var anchorPair = useState(undefined)
        var anchor = anchorPair[0]
        var setAnchor = anchorPair[1]
        var busyPair = useState(undefined)
        var busy = busyPair[0]
        var setBusy = busyPair[1]
        var errorPair = useState(undefined)
        var error = errorPair[0]
        var setError = errorPair[1]
        var confirmPair = useState(undefined)
        var confirm = confirmPair[0]
        var setConfirm = confirmPair[1]
        var purgePair = useState(undefined)
        var purge = purgePair[0]
        var setPurge = purgePair[1]
        var triggerRef = useRef(null)

        useEffect(function () {
          return subscribe(function () { bump(function (value) { return value + 1 }) })
        }, [])

        useEffect(function () {
          refresh()
        }, [])

        var rows = useMemo(function () {
          var snapshot = projections[sessionId]
          var catalog = snapshot !== undefined && snapshot !== null && snapshot.values !== undefined
            ? snapshot.values.subagentCatalog
            : undefined
          var raw = Array.isArray(catalog) ? catalog : []
          // The published snapshot is already filtered; skipping here keeps the
          // panel right in the moment between a delete and the republish.
          var gone = hiddenIds()
          var result = []
          for (var index = 0; index < raw.length; index += 1) {
            var entry = raw[index]
            if (gone.has(entry.id)) continue
            var status = statuses !== undefined && statuses !== null && typeof statuses.get === 'function'
              ? statuses.get(entry.id)
              : undefined
            var summary = summaries[entry.id]
            var running = status !== undefined && status !== null && status.running === true
              ? true
              : summary !== undefined && summary !== null && summary.running === true
            var own = projections[entry.id]
            var ownCatalog = own !== undefined && own !== null && own.values !== undefined ? own.values.subagentCatalog : undefined
            result.push({
              id: entry.id,
              name: entry.name,
              label: entry.label,
              mode: entry.mode,
              activity: running ? 'running' : 'inactive',
              childCount: Array.isArray(ownCatalog) ? ownCatalog.length : 0,
            })
          }
          return result
        }, [projections, summaries, statuses, revision, sessionId])

        var trash = useMemo(function () {
          var result = []
          for (var index = 0; index < store.entries.length; index += 1) {
            var entry = store.entries[index]
            if (entry.parentId === sessionId) result.push(entry)
          }
          return result
        }, [revision, sessionId])

        var openMenu = function () {
          var node = triggerRef.current
          var rect = node !== undefined && node !== null && typeof node.getBoundingClientRect === 'function'
            ? node.getBoundingClientRect()
            : undefined
          var width = 360
          var viewWidth = typeof window === 'undefined' ? 1280 : window.innerWidth
          var left = rect === undefined ? 16 : rect.left
          if (left + width > viewWidth - 16) left = Math.max(16, viewWidth - width - 16)
          var top = rect === undefined ? 44 : rect.bottom + 5
          setAnchor({ left: left, top: top })
          setError(undefined)
          setOpen(true)
          refresh()
        }

        var closeMenu = function () {
          setOpen(false)
          setConfirm(undefined)
          setPurge(undefined)
        }

        useEffect(function () {
          if (!open) return undefined
          var onPointer = function (event) {
            var node = triggerRef.current
            if (node !== null && node !== undefined && typeof node.contains === 'function' && node.contains(event.target)) return
            var panel = typeof document === 'undefined' ? null : document.querySelector('[data-dsh-subagent-delete-menu]')
            if (panel !== null && panel !== undefined && typeof panel.contains === 'function' && panel.contains(event.target)) return
            closeMenu()
          }
          var onKey = function (event) {
            if (event.key === 'Escape') closeMenu()
          }
          document.addEventListener('mousedown', onPointer, true)
          document.addEventListener('keydown', onKey, true)
          return function () {
            document.removeEventListener('mousedown', onPointer, true)
            document.removeEventListener('keydown', onKey, true)
          }
        }, [open])

        var afterMutation = function () {
          refresh()
          republish()
          try {
            if (pluginCtx !== undefined && pluginCtx !== null && pluginCtx.sessions !== undefined
              && typeof pluginCtx.sessions.refreshProjections === 'function') {
              pluginCtx.sessions.refreshProjections(sessionId)
            }
          } catch (failure) {
            console.error('[subagent-delete] projection refresh failed:', failure)
          }
        }

        var removeChild = function (row, cascade) {
          setBusy({ kind: 'delete', id: row.id })
          setError(undefined)
          var body = cascade === true ? { childId: row.id, cascade: true } : { childId: row.id }
          call('/delete', body).then(function () {
            setBusy(undefined)
            setConfirm(undefined)
            afterMutation()
          }, function (failure) {
            if (failure !== undefined && failure !== null && failure.code === 'has-children' && cascade !== true) {
              setBusy(undefined)
              setConfirm({ id: row.id })
              return
            }
            if (failure !== undefined && failure !== null && failure.code === 'not-found') {
              // A catalog row whose session directory is already gone: the
              // parent id is what lets the host drop the row.
              return call('/delete', { childId: row.id, parentId: sessionId }).then(function () {
                setBusy(undefined)
                setConfirm(undefined)
                afterMutation()
              }, function (second) {
                setBusy(undefined)
                setError(t('error.prefix') + String(second && second.message ? second.message : second))
              })
            }
            setBusy(undefined)
            setError(t('error.prefix') + String(failure && failure.message ? failure.message : failure))
          })
        }

        var restoreEntry = function (entry) {
          setBusy({ kind: 'restore', id: entry.entryId })
          setError(undefined)
          call('/restore', { entryId: entry.entryId }).then(function () {
            setBusy(undefined)
            afterMutation()
          }, function (failure) {
            setBusy(undefined)
            setError(t('error.prefix') + String(failure && failure.message ? failure.message : failure))
          })
        }

        var purgeEntry = function (entry) {
          setBusy({ kind: 'purge', id: entry.entryId })
          setError(undefined)
          call('/purge', { entryId: entry.entryId }).then(function () {
            setBusy(undefined)
            setPurge(undefined)
            afterMutation()
          }, function (failure) {
            setBusy(undefined)
            setError(t('error.prefix') + String(failure && failure.message ? failure.message : failure))
          })
        }

        if (addressedChild || listedChild) return null

        var deletedCount = trash.length
        var label = t('trigger.label')
        var trigger = el('button', {
          type: 'button',
          'data-dsh-subagent-delete-trigger': 'true',
          ref: triggerRef,
          style: open ? Object.assign({}, S.trigger, S.triggerActive) : S.trigger,
          onClick: function () { open ? closeMenu() : openMenu() },
          'aria-haspopup': 'menu',
          'aria-expanded': open ? 'true' : 'false',
          'aria-label': label,
          title: label,
        },
          trashIcon(),
          deletedCount > 0 ? el('span', { style: S.badge, title: t('trigger.badge', { count: deletedCount }) }, String(deletedCount)) : null,
        )

        if (!open) return el('div', { style: S.root }, trigger)

        var body = [el('div', { key: 'title', style: S.sectionTitle }, t('panel.title'))]
        if (!store.loaded) {
          body.push(el('div', { key: 'loading', style: S.hint }, t('panel.loading')))
        } else if (rows.length === 0) {
          body.push(el('div', { key: 'empty', style: S.hint }, t('panel.empty')))
        } else {
          body.push(el('div', { key: 'hint', style: S.hint }, t('panel.hint')))
          rows.forEach(function (row) {
            body.push(el(ChildRow, {
              key: 'row:' + row.id,
              row: row,
              t: t,
              busy: busy !== undefined && busy.kind === 'delete' && busy.id === row.id,
              confirming: confirm !== undefined && confirm.id === row.id,
              onDelete: function () { removeChild(row, false) },
              onCascade: function () { removeChild(row, true) },
              onCancel: function () { setConfirm(undefined) },
            }))
          })
        }

        if (trash.length > 0) {
          body.push(el('div', { key: 'divider', style: S.divider }))
          body.push(el('div', { key: 'trashTitle', style: S.sectionTitle }, t('trash.title')))
          trash.forEach(function (entry) {
            body.push(el(TrashRow, {
              key: 'trash:' + entry.entryId,
              entry: entry,
              t: t,
              busy: busy !== undefined && (busy.kind === 'restore' || busy.kind === 'purge') && busy.id === entry.entryId,
              confirming: purge !== undefined && purge.id === entry.entryId,
              onRestore: function () { restoreEntry(entry) },
              onAskPurge: function () { setPurge({ id: entry.entryId }) },
              onPurge: function () { purgeEntry(entry) },
              onCancel: function () { setPurge(undefined) },
            }))
          })
        } else if (store.loaded) {
          body.push(el('div', { key: 'trashEmpty', style: S.hint }, t('trash.empty')))
        }

        if (error !== undefined) body.push(el('div', { key: 'error', style: S.error }, error))

        var menu = el('div', {
          style: anchor === undefined ? S.menu : Object.assign({}, S.menu, { left: anchor.left, top: anchor.top }),
          role: 'menu',
          // Matches the shipped menu surface so the theme hands us the same
          // translucent material and hairline stroke in both palettes.
          'data-menu-material': 'translucent',
          'data-dsh-subagent-delete-menu': 'true',
        }, body)

        var portal = reactDom !== undefined && reactDom !== null && typeof reactDom.createPortal === 'function'
          && typeof document !== 'undefined'
          ? reactDom.createPortal(menu, document.body)
          : menu

        return el('div', { style: S.root }, trigger, portal)
      }

      /* -------------------------------------------------------------- apply */

      exports.name = 'subagent-delete'
      exports.inject = ['slots', 'locale', 'sessions']

      /**
       * Client plugin body: filter deleted subagents out of the published
       * session list (so the shipped count cell follows the disk) and add a
       * separate header cell that manages deletion and restore.
       * @param ctx - client root context.
       */
      exports.apply = function apply(ctx) {
        pluginCtx = ctx
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'subagent-delete: dictionaries')
        ctx.effect(function () {
          return installFilter(ctx)
        }, 'subagent-delete: list filter')
        ctx.slots.inject(SLOT, function () {
          return ctx.slots.register({
            name: SLOT,
            id: CELL_ID,
            order: 11,
            locale: NS,
          }, SubagentDeleteAction)
        })
        // Pull the trash index once so the filter knows what to hide.
        refresh().then(republish, republish)
      }

      return module.exports
    },
  })
})()
