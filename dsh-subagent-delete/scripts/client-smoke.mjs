// Smoke test for the browser half: loads client.js the way the page loader
// does, calls apply() against a fake client context, checks that the published
// session list is filtered and that the extra header cell renders.
//
//   node scripts/client-smoke.mjs
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))

/* ------------------------------------------------------------- fake React */

let preload = []
let cursor = 0
let effects = []

const react = {
  createElement(type, props, ...children) {
    const flat = children.flat()
    return { type, props: { ...(props ?? {}), children: flat.length <= 1 ? flat[0] : flat } }
  },
  useState(initial) {
    const index = cursor++
    const forced = preload[index]
    const value = forced === undefined ? initial : forced
    return [value, (next) => { effects.push(['setState', index, next]) }]
  },
  useEffect(fn) { effects.push(['effect', fn]); return undefined },
  useMemo(fn) { return fn() },
  useRef(initial) { return { current: initial } },
  useCallback(fn) { return fn },
}

const reactDom = {
  createPortal(node, container) { return { ...node, portal: container } },
}

/* ------------------------------------------------------- fake page globals */

const listeners = { document: {}, window: {} }
globalThis.window = {
  innerWidth: 1280,
  __ModuleLoader__: { load(definition) { globalThis.__loaded = definition } },
  addEventListener() {},
  removeEventListener() {},
}
globalThis.document = {
  baseURI: 'http://127.0.0.1:51790/',
  body: { nodeType: 1 },
  querySelector() { return null },
  addEventListener(type, fn) { (listeners.document[type] ??= []).push(fn) },
  removeEventListener(type, fn) {
    const pool = listeners.document[type]
    if (pool === undefined) return
    const index = pool.indexOf(fn)
    if (index >= 0) pool.splice(index, 1)
  },
}

const fetchCalls = []
globalThis.fetch = async (url, init) => {
  fetchCalls.push({ url, body: init?.body })
  const payload = url.endsWith('/state')
    ? {
        ok: true,
        tombstones: ['child-b', 'child-p'],
        trash: [
          { entryId: 'e1', parentId: 'parent', childIds: ['child-b'], label: 'Beta (deleted)', deletedAt: 1, restorable: true },
          { entryId: 'e2', parentId: 'batch-parent', childIds: ['old-a'], label: 'Old A', deletedAt: 2, restorable: true },
          { entryId: 'e3', parentId: 'lead-agent', scopeId: 'batch-parent', childIds: ['old-b', 'old-b1'], label: 'Old B', deletedAt: 3, restorable: true },
        ],
      }
    : { ok: true }
  return { ok: true, status: 200, async json() { return payload } }
}

/* --------------------------------------------------------- load the module */

await import(pathToFileURL(join(here, '..', 'client.js')).href)
const definition = globalThis.__loaded
assert.equal(definition.id, 'dsh-subagent-delete', 'module id')
const plugin = definition.factory((spec) => {
  if (spec === 'react') return react
  if (spec === 'react-dom') return reactDom
  throw new Error('unexpected require: ' + spec)
})
assert.equal(plugin.name, 'subagent-delete', 'plugin name')
assert.deepEqual(plugin.inject, ['slots', 'locale', 'sessions'], 'plugin inject')

/* ------------------------------------------------------ fake client context */

let registered
let injectedSeat
const dictionaries = {}
const published = []
const list = {
  getSnapshot() { return published[published.length - 1] },
  subscribe() { return () => {} },
  set(state) { published.push(state) },
}
const ctx = {
  effect(fn) { const dispose = fn(); return () => dispose?.() },
  locale: { register(ns, dicts) { dictionaries[ns] = dicts; return () => {} } },
  slots: {
    inject(key, callback) {
      injectedSeat = key
      callback()
      return () => {}
    },
    register(options, component) {
      registered = { options, component }
      return () => {}
    },
  },
  sessions: { list, refreshProjections() {} },
}

plugin.apply(ctx)
// The trash index arrives asynchronously; let that request settle first.
await new Promise((done) => setTimeout(done, 0))

assert.equal(injectedSeat, 'conversation.session.header.actions', 'seat key')
assert.equal(registered.options.id, 'subagent-delete', 'registers its own id, never the shipped cell')
assert.equal(registered.options.order, 11, 'sits after the shipped cell')
assert.equal(registered.options.priority, undefined, 'no priority override: nothing is shadowed')
assert.equal(registered.options.locale, 'subagent-delete', 'declares its own locale namespace')
assert.equal(registered.options.children, undefined, 'declares no children')
assert.equal(typeof registered.component, 'function', 'component is a function')
assert.ok(dictionaries['subagent-delete']?.zh !== undefined, 'zh dictionary registered')
assert.ok(dictionaries['subagent-delete']?.en !== undefined, 'en dictionary registered')

/* --------------------------------------------- published list is filtered */

const state = {
  ids: ['parent', 'child-a', 'child-b'],
  byId: { parent: { id: 'parent' }, 'child-a': { id: 'child-a' }, 'child-b': { id: 'child-b' } },
  phase: 'ready',
  projectionsBySession: {
    parent: { state: 'idle', error: null, values: { subagentCatalog: [
      { id: 'child-a', name: 'alpha', label: 'Alpha', mode: 'continuable' },
      { id: 'child-b', name: 'beta', label: 'Beta', mode: 'one-shot' },
      { id: 'child-p', name: 'purged', label: 'Purged', mode: 'one-shot' },
    ] } },
    'child-a': { state: 'idle', error: null, values: { subagentCatalog: [{ id: 'grand', mode: 'one-shot' }] } },
  },
}
list.set(state)
const shipped = published[published.length - 1]
assert.notEqual(shipped, state, 'a filtered snapshot is a new object')
assert.deepEqual(shipped.projectionsBySession.parent.values.subagentCatalog.map((entry) => entry.id), ['child-a'], 'the trashed child leaves the catalog the shipped cell counts')
assert.equal(shipped.projectionsBySession['child-a'], state.projectionsBySession['child-a'], 'untouched sessions keep object identity')
assert.deepEqual(shipped.ids, state.ids, 'ids untouched: the child session still opens')
assert.deepEqual(shipped.byId, state.byId, 'summaries untouched')

/* A republish with nothing to hide must keep the very same reference, which
   useSyncExternalStore requires to avoid an endless render loop. */
list.set(state)
const republished = published[published.length - 1]
assert.notEqual(republished, state, 'still filtered on republish')
list.set(shipped)
assert.equal(published[published.length - 1], shipped, 'a clean snapshot passes through by reference')

/* ------------------------------------------------------------- fake session */

const projections = state.projectionsBySession
const byId = {
  parent: { id: 'parent', origin: 'root', running: false },
  'child-a': { id: 'child-a', origin: 'subagent', running: true },
  'child-b': { id: 'child-b', origin: 'subagent', running: false },
}
const statuses = new Map([['child-a', { running: true }]])

projections['batch-parent'] = {
  state: 'idle',
  error: null,
  values: { subagentCatalog: [
    { id: 'bp-a', name: 'alpha', label: 'Alpha', mode: 'continuable' },
    { id: 'bp-b', name: 'beta', label: 'Beta', mode: 'one-shot' },
    { id: 'bp-c', name: 'gamma', label: 'Gamma', mode: 'continuable' },
  ] },
}
projections['bp-a'] = { state: 'idle', error: null, values: { subagentCatalog: [{ id: 'bp-a1', name: 'nested', label: 'Nested', mode: 'one-shot' }] } }
byId['batch-parent'] = { id: 'batch-parent', origin: 'root', running: false }
statuses.set('bp-b', { running: true })

function props(sessionId) {
  return {
    sessionId,
    t: undefined,
    useSessions: (selector) => selector({ projectionsBySession: projections, byId }),
    useSessionStatus: (selector) => selector(statuses),
    useSession: (selector) => selector({ subagent: null }),
  }
}

/** Render once with the given hook-state preloads. */
function render(statePreloads, sessionId = 'parent') {
  preload = statePreloads
  cursor = 0
  effects = []
  return registered.component(props(sessionId))
}

/**
 * Render, run the recorded effects, let their promises settle, and render
 * again — the smallest stand-in for React's mount + update cycle.
 */
async function renderSettled(statePreloads, sessionId = 'parent') {
  render(statePreloads, sessionId)
  for (const [kind, value] of effects) {
    if (kind === 'effect' && typeof value === 'function') value()
  }
  await new Promise((done) => setTimeout(done, 0))
  return render(statePreloads, sessionId)
}

/** Flatten an element tree into text for assertions. */
function textOf(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return textOf(node.props?.children)
}

/**
 * Walk an element tree, invoking function components the way React would.
 * The child and trash rows carry no hooks, so calling them directly is safe.
 */
function walk(node, visit) {
  if (node === null || node === undefined || typeof node !== 'object') return
  if (Array.isArray(node)) { node.forEach((child) => walk(child, visit)); return }
  visit(node)
  if (typeof node.type === 'function') {
    walk(node.type(node.props), visit)
    return
  }
  const children = node.props?.children
  if (children !== undefined) walk(children, visit)
}

/* ------------------------------------------------------ closed-state render */

const closed = await renderSettled([0, false])
const closedNodes = []
walk(closed, (node) => closedNodes.push(node))
const triggerNode = closedNodes.find((node) => node.props?.['data-dsh-subagent-delete-trigger'] === 'true')
assert.ok(triggerNode !== undefined, 'the extra cell has a trigger button')
assert.equal(triggerNode.props['aria-label'], '删除子代理', 'the trigger is labelled')
assert.equal(triggerNode.props['aria-haspopup'], 'menu', 'the trigger opens a menu')
assert.equal(textOf(closed), '1', 'the badge counts the trash and nothing else')

/* --------------------------------------------------------- open-state render */

const opened = await renderSettled([0, true, { left: 10, top: 40 }])
const flat = []
walk(opened, (node) => flat.push(node))
const labels = flat.map((node) => textOf(node)).join('\u0000')
assert.equal(labels.includes('Alpha'), true, 'open list shows the surviving child')
assert.equal(labels.includes('\u0000Beta\u0000'), false, 'deleted child is hidden from the child list')
assert.equal(labels.includes('Beta (deleted)'), true, 'deleted child still shows under the trash section')
assert.equal(labels.includes('已删除'), true, 'trash section is rendered')
assert.equal(labels.includes('恢复'), true, 'restore affordance is rendered')
assert.equal(flat.some((node) => node.props?.['data-dsh-subagent-delete-menu'] === 'true'), true, 'menu surface marked')
assert.equal(
  flat.some((node) => node.props?.['data-menu-material'] === 'translucent'),
  true,
  'menu opts into the official translucent material so theme tokens style it'
)

/* ----------------------------------------------------- child sessions opt out */

assert.equal(await renderSettled([0, false], 'child-a'), null, 'a child session renders no extra cell')

/* -------------------------------------------------------------- delete flow */

const deleteButtons = []
walk(opened, (node) => {
  if (node.type === 'button' && textOf(node) === '删除') deleteButtons.push(node)
})
assert.ok(deleteButtons.length >= 1, 'a delete button exists for the surviving child')
await deleteButtons[0].props.onClick()
const deleteCall = fetchCalls.find((call) => call.url.endsWith('/delete'))
assert.ok(deleteCall !== undefined, 'delete posts to the host half')
assert.deepEqual(JSON.parse(deleteCall.body), { childId: 'child-a' }, 'delete body addresses the child')

/* A row whose session files are already gone is refused by id alone; the
   client retries the same delete naming the parent, which tombstones the row. */
const ghostReplies = [{ ok: false, code: 'not-found', message: 'no such session' }]
const realFetch = globalThis.fetch
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/delete') && ghostReplies.length > 0) {
    const reply = ghostReplies.shift()
    fetchCalls.push({ url: String(url), body: init?.body })
    return { ok: true, status: 200, async json() { return reply } }
  }
  return realFetch(url, init)
}
const ghostButtons = []
walk(opened, (node) => {
  if (node.type === 'button' && textOf(node) === '删除') ghostButtons.push(node)
})
await ghostButtons[0].props.onClick()
await new Promise((done) => setTimeout(done, 0))
globalThis.fetch = realFetch
const ghostCalls = fetchCalls.filter((call) => call.url.endsWith('/delete'))
const ghostRetry = ghostCalls[ghostCalls.length - 1]
assert.deepEqual(
  JSON.parse(ghostRetry.body),
  { parentId: 'parent', childId: 'child-a' },
  'a not-found delete is retried with the parent that still holds the row',
)

const restoreButtons = []
walk(opened, (node) => {
  if (node.type === 'button' && textOf(node) === '恢复') restoreButtons.push(node)
})
await restoreButtons[0].props.onClick()
const restoreCall = fetchCalls.find((call) => call.url.endsWith('/restore'))
assert.ok(restoreCall !== undefined, 'restore posts to the host half')
assert.deepEqual(JSON.parse(restoreCall.body), { entryId: 'e1' }, 'restore body addresses the trash entry')

/* ------------------------------------------------- batch delete & trash UI */

function nodeWith(tree, predicate) {
  let found
  walk(tree, (node) => { if (found === undefined && predicate(node)) found = node })
  return found
}

function actionNode(tree, action) {
  const node = nodeWith(tree, (candidate) => candidate.props?.['data-dsh-subagent-delete-action'] === action)
  assert.ok(node !== undefined, `action ${action} is rendered`)
  return node
}

function attrNode(tree, attribute, value) {
  const node = nodeWith(tree, (candidate) => candidate.props?.[attribute] === value)
  assert.ok(node !== undefined, `${attribute}=${value} is rendered`)
  return node
}

const anchor = { left: 10, top: 40 }
const batchOpen = await renderSettled([0, true, anchor], 'batch-parent')
assert.deepEqual(
  ['bp-a', 'bp-b', 'bp-c'].map((id) => attrNode(batchOpen, 'data-dsh-subagent-delete-row', id).props['data-dsh-subagent-delete-row']),
  ['bp-a', 'bp-b', 'bp-c'],
  'batch fixture lists its three live children',
)
assert.equal(attrNode(batchOpen, 'data-dsh-subagent-delete-select', 'bp-b').props.disabled, true, 'a running row cannot be ticked')
assert.equal(attrNode(batchOpen, 'data-dsh-subagent-delete-select', 'bp-a').props.disabled, false, 'an inactive row can be ticked')
assert.equal(actionNode(batchOpen, 'delete-selected').props.disabled, true, 'delete-selected is disabled with nothing selected')
assert.equal(textOf(actionNode(batchOpen, 'delete-selected')).includes('（0）'), true, 'selection count starts at zero')
assert.equal(textOf(actionNode(batchOpen, 'delete-inactive')).includes('未运行'), true, 'inactive batch action is labelled')
assert.equal(textOf(actionNode(batchOpen, 'delete-all')).includes('全部删除'), true, 'delete-all action is labelled')

/* Ticking a row only stages it; nothing reaches the host before a button press. */
let before = fetchCalls.length
attrNode(batchOpen, 'data-dsh-subagent-delete-select', 'bp-a').props.onChange()
assert.equal(fetchCalls.length, before, 'ticking a row posts nothing')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 5 && entry[2] === undefined), true, 'ticking closes any row confirmation')
const toggle = effects.filter((entry) => entry[0] === 'setState' && entry[1] === 7).pop()
assert.ok(toggle !== undefined && typeof toggle[2] === 'function', 'ticking updates the selection')
assert.deepEqual(toggle[2]([]), ['bp-a'], 'ticking adds the row id')
assert.deepEqual(toggle[2](['bp-a']), [], 'ticking an already selected row removes it')

/* Requesting a batch delete only arms a confirmation; it never posts directly. */
before = fetchCalls.length
actionNode(batchOpen, 'delete-inactive').props.onClick()
assert.equal(fetchCalls.length, before, 'delete-inactive asks for confirmation first')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 9 && entry[2] === 'inactive'), true, 'delete-inactive arms its confirmation')
before = fetchCalls.length
actionNode(batchOpen, 'delete-all').props.onClick()
assert.equal(fetchCalls.length, before, 'delete-all asks for confirmation first')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 9 && entry[2] === 'all'), true, 'delete-all arms its confirmation')

/* Selected batch: the running row is dropped even if it was staged. */
const selectedView = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, ['bp-a', 'bp-b']], 'batch-parent')
const selectedButton = actionNode(selectedView, 'delete-selected')
assert.equal(selectedButton.props.disabled, false, 'delete-selected enables for an inactive selection')
assert.equal(textOf(selectedButton).includes('（1）'), true, 'selection count ignores the running row')
before = fetchCalls.length
selectedButton.props.onClick()
await new Promise((done) => setTimeout(done, 0))
const selectedCall = fetchCalls.slice(before).find((call) => call.url.endsWith('/delete-batch'))
assert.ok(selectedCall !== undefined, 'selected batch posts to /delete-batch')
assert.deepEqual(JSON.parse(selectedCall.body), { parentId: 'batch-parent', mode: 'selected', childIds: ['bp-a'] }, 'selected batch sends only deletable ids')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 7 && Array.isArray(entry[2]) && entry[2].length === 0), true, 'a completed batch clears the selection')

/* Confirmed inactive batch, with a skipped running member reported back. */
const scriptedFetch = globalThis.fetch
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/delete-batch')) {
    fetchCalls.push({ url: String(url), body: init?.body })
    return { ok: true, status: 200, async json() { return { ok: true, skipped: [{ id: 'bp-b', label: 'Beta', reason: 'running' }] } } }
  }
  return scriptedFetch(url, init)
}
const inactiveView = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, undefined, undefined, 'inactive'], 'batch-parent')
assert.equal(actionNode(inactiveView, 'confirm-delete-inactive').props.disabled, false, 'confirmation button is enabled')
before = fetchCalls.length
actionNode(inactiveView, 'confirm-delete-inactive').props.onClick()
await new Promise((done) => setTimeout(done, 0))
await new Promise((done) => setTimeout(done, 0))
globalThis.fetch = scriptedFetch
const inactiveCall = fetchCalls.slice(before).find((call) => call.url.endsWith('/delete-batch'))
assert.ok(inactiveCall !== undefined, 'confirmed inactive batch posts to /delete-batch')
assert.deepEqual(JSON.parse(inactiveCall.body), { parentId: 'batch-parent', mode: 'inactive' }, 'inactive batch names its mode')
const notice = effects.filter((entry) => entry[0] === 'setState' && entry[1] === 10).pop()
assert.ok(notice !== undefined && typeof notice[2] === 'string' && notice[2].includes('Beta'), 'skipped running members are named in a notice')
assert.equal(actionNode(inactiveView, 'cancel-batch').props.disabled, false, 'confirmation can be dismissed')

/* Confirmed delete-all interrupts running members by explicit flag. */
const allView = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, undefined, undefined, 'all'], 'batch-parent')
before = fetchCalls.length
actionNode(allView, 'confirm-delete-all').props.onClick()
await new Promise((done) => setTimeout(done, 0))
const allCall = fetchCalls.slice(before).find((call) => call.url.endsWith('/delete-batch'))
assert.ok(allCall !== undefined, 'confirmed delete-all posts to /delete-batch')
assert.deepEqual(JSON.parse(allCall.body), { parentId: 'batch-parent', mode: 'all', interruptRunning: true }, 'delete-all explicitly allows interrupting running members')

/* While a batch is in flight every control is disabled and the pressed action says so. */
const busyView = await renderSettled([0, true, anchor, { kind: 'batch-delete', id: 'selected' }], 'batch-parent')
for (const action of ['delete-selected', 'delete-inactive', 'delete-all']) {
  assert.equal(actionNode(busyView, action).props.disabled, true, `${action} is disabled while busy`)
}
assert.equal(textOf(actionNode(busyView, 'delete-selected')).includes('处理中'), true, 'busy action shows working text')
assert.equal(attrNode(busyView, 'data-dsh-subagent-delete-select', 'bp-a').props.disabled, true, 'row checkboxes are disabled while busy')
assert.equal(actionNode(busyView, 'delete').props.disabled, true, 'row delete buttons are disabled while busy')

/* Trash toolbar: only this parent's entries, staged selection, confirm, then POST. */
const batchTrash = await renderSettled([0, true, anchor], 'batch-parent')
assert.equal(attrNode(batchTrash, 'data-dsh-subagent-delete-entry', 'e2') !== undefined, true, 'first trash entry is listed')
assert.equal(attrNode(batchTrash, 'data-dsh-subagent-delete-entry', 'e3') !== undefined, true, 'second trash entry is listed')
assert.equal(nodeWith(batchTrash, (node) => node.props?.['data-dsh-subagent-delete-entry'] === 'e1') === undefined, true, 'another parent\'s trash is not listed')
before = fetchCalls.length
attrNode(batchTrash, 'data-dsh-subagent-delete-select-entry', 'e2').props.onChange()
assert.equal(fetchCalls.length, before, 'ticking a trash entry posts nothing')
const trashToggle = effects.filter((entry) => entry[0] === 'setState' && entry[1] === 8).pop()
assert.ok(trashToggle !== undefined && typeof trashToggle[2] === 'function', 'ticking a trash entry updates its selection')
assert.deepEqual(trashToggle[2]([]), ['e2'], 'ticking adds the trash entry id')
before = fetchCalls.length
actionNode(batchTrash, 'purge-selected').props.onClick()
assert.equal(fetchCalls.length, before, 'purge-selected asks for confirmation first')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 9 && entry[2] === 'purge-selected'), true, 'purge-selected arms its confirmation')
before = fetchCalls.length
actionNode(batchTrash, 'purge-all').props.onClick()
assert.equal(fetchCalls.length, before, 'purge-all asks for confirmation first')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 9 && entry[2] === 'purge-all'), true, 'purge-all arms its confirmation')

const trashSelectedView = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, undefined, ['e2', 'e3']], 'batch-parent')
assert.equal(textOf(actionNode(trashSelectedView, 'purge-selected')).includes('（2）'), true, 'trash selection count is shown')
const purgeSelectedView = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, undefined, ['e2', 'e3'], 'purge-selected'], 'batch-parent')
assert.equal(actionNode(purgeSelectedView, 'confirm-purge-selected').props.disabled, false, 'purge-selected confirm is enabled')
before = fetchCalls.length
actionNode(purgeSelectedView, 'confirm-purge-selected').props.onClick()
await new Promise((done) => setTimeout(done, 0))
const purgeSelectedCall = fetchCalls.slice(before).find((call) => call.url.endsWith('/purge-batch'))
assert.ok(purgeSelectedCall !== undefined, 'confirmed selected purge posts to /purge-batch')
assert.deepEqual(JSON.parse(purgeSelectedCall.body), { entryIds: ['e2', 'e3'] }, 'selected purge names its entries')
assert.equal(effects.some((entry) => entry[0] === 'setState' && entry[1] === 8 && Array.isArray(entry[2]) && entry[2].length === 0), true, 'a completed purge clears the trash selection')

const purgeEmptyConfirm = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, undefined, [], 'purge-selected'], 'batch-parent')
assert.equal(actionNode(purgeEmptyConfirm, 'confirm-purge-selected').props.disabled, true, 'purge-selected confirm stays disabled without a selection')

const purgeAllView = await renderSettled([0, true, anchor, undefined, undefined, undefined, undefined, undefined, undefined, 'purge-all'], 'batch-parent')
before = fetchCalls.length
actionNode(purgeAllView, 'confirm-purge-all').props.onClick()
await new Promise((done) => setTimeout(done, 0))
const purgeAllCall = fetchCalls.slice(before).find((call) => call.url.endsWith('/purge-all'))
assert.ok(purgeAllCall !== undefined, 'confirmed purge-all posts to /purge-all')
assert.deepEqual(JSON.parse(purgeAllCall.body), {}, 'purge-all sends an empty body')

console.log('client smoke: PASS (28 legacy checks + batch UI checks)')
