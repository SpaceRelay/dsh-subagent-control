/**
 * dsh-subagent-delete — self test.
 *
 * Drives the host half through a fake context: no DSH host, no Electron, no
 * network. Everything the plugin does to the disk happens inside a throwaway
 * directory under the system temp dir, so running this is safe on a live
 * machine.
 *
 *   node scripts/selftest.mjs
 */

import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const entry = pathToFileURL(join(here, '..', 'index.js')).href
const plugin = await import(entry)

let failures = 0
let checks = 0

function check(label, condition, detail) {
  checks += 1
  if (condition) {
    console.log('  ok   ' + label)
    return
  }
  failures += 1
  console.log('  FAIL ' + label + (detail === undefined ? '' : ' -> ' + detail))
}

function equal(label, actual, expected) {
  const a = JSON.stringify(actual)
  const b = JSON.stringify(expected)
  check(label, a === b, 'expected ' + b + ', got ' + a)
}

/* --------------------------------------------------------------- fake host */

function makeHost(options) {
  const sessions = new Map()
  const routes = new Map()
  const tools = new Map()
  const emitted = []
  const interrupts = []
  const dirs = options.dirs
  const catalogs = options.catalogs ?? {}

  const persistence = {
    async stat(id) {
      const dir = dirs.get(id)
      if (dir === undefined) return undefined
      const header = options.headers[id]
      if (header === undefined) return undefined
      return {
        header,
        revision: 'r1',
        eventCount: 3,
        sizeBytes: 100,
        location: { kind: 'jsonl', path: join(dir, 'session.v4.jsonl.zstd') },
      }
    },
    async list() {
      return [...dirs.keys()]
    },
  }

  const agents = {
    get(id) {
      const entry = sessions.get(id)
      if (entry === undefined) return undefined
      return { id, status: entry.running === true ? 'running' : 'idle' }
    },
    async resume() {
      throw new Error('not used')
    },
    async create() {
      throw new Error('not used')
    },
  }

  // The real listDescendants flattens the whole tree, depth first.
  const flatten = (parentId, depth, seen) => {
    if (seen.has(parentId)) return []
    seen.add(parentId)
    const rows = catalogs[parentId] ?? []
    const out = []
    for (const row of rows) {
      out.push({ ...row, parentId, depth })
      for (const nested of flatten(row.id, depth + 1, seen)) out.push(nested)
    }
    return out
  }

  const subagents = {
    async listDescendants(parentId) {
      return flatten(parentId, 1, new Set())
    },
    interrupt(id, authority) {
      interrupts.push({ id, authority })
      if (typeof options.onInterrupt === 'function') options.onInterrupt(id, authority, sessions)
    },
    // Mirrors the real runtime: names resolve from the tree root only, and an
    // unrecognised single token comes back unchanged as a possible Session id.
    namesOf(agent) {
      const rootId = Object.keys(catalogs)[0]
      if (agent?.id === rootId) return { self: 'lead' }
      const find = (parentId, prefix) => {
        for (const row of catalogs[parentId] ?? []) {
          const path = [...prefix, row.name ?? row.id]
          if (row.id === agent?.id) return path
          const nested = find(row.id, path)
          if (nested !== undefined) return nested
        }
        return undefined
      }
      const path = find(rootId, [])
      return { self: path === undefined ? String(agent?.id) : path.join('/') }
    },
    async resolveName(caller, name) {
      const rootId = Object.keys(catalogs)[0]
      if (name === 'lead') return rootId
      let current = rootId
      for (const segment of name.split('/')) {
        const child = (catalogs[current] ?? []).find((row) => row.name === segment)
        if (child === undefined) {
          if (name.includes('/')) {
            const error = new Error('agent name ' + JSON.stringify(name) + ' was not found in this subagent tree')
            error.code = 'AGENT_NAME_NOT_FOUND'
            throw error
          }
          return name
        }
        current = child.id
      }
      return current
    },
  }

  const ctx = {
    logger: { warn: () => undefined, debug: () => undefined, info: () => undefined },
    effect(fn) {
      const dispose = fn()
      return typeof dispose === 'function' ? dispose : () => undefined
    },
    inject() {
      return () => undefined
    },
    emit(event, payload) {
      emitted.push({ event, payload })
    },
    get(service) {
      if (service === 'connection') {
        return {
          fetch: {
            register(route) {
              if (routes.has(route.path)) throw new Error('duplicate route ' + route.path)
              routes.set(route.path, route)
              return async () => {
                routes.delete(route.path)
              }
            },
          },
        }
      }
      if (service === 'sessionPersistence') return persistence
      if (service === 'sessions') {
        return {
          get(id) {
            return sessions.get(id)
          },
        }
      }
      if (service === 'agents') return agents
      if (service === 'subagents') return subagents
      if (service === 'tools') {
        return {
          register(definition) {
            tools.set(definition.name, definition)
          },
        }
      }
      return undefined
    },
  }

  // Cordis exposes every service as a property as well as through get().
  const services = {
    connection: ctx.get('connection'),
    sessionPersistence: persistence,
    sessions: ctx.get('sessions'),
    agents,
    subagents,
    tools: ctx.get('tools'),
  }
  for (const key of Object.keys(services)) {
    Object.defineProperty(ctx, key, { get: () => services[key], configurable: true })
  }

  return { ctx, routes, tools, emitted, sessions, interrupts, catalogs }
}

async function post(host, suffix, body) {
  const route = host.routes.get('/api/dsh-subagent-delete' + suffix)
  if (route === undefined) throw new Error('no route for ' + suffix)
  const request = new Request('http://localhost' + route.path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
  const response = await route.fetch(request)
  return response.json()
}

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return false
    throw error
  }
}

/* -------------------------------------------------------------------- suite */

const root = await mkdtemp(join(tmpdir(), 'subagent-delete-'))
const sessionsRoot = join(root, 'sessions', '--proj--')
const trashRoot = join(root, 'session-trash')
const projcacheDir = join(root, 'storages', 'session_projcache', 'sessions')

const parentId = 'aaaa1111-0000-4000-8000-000000000001'
const childId = 'bbbb2222-0000-4000-8000-000000000002'
const grandId = 'cccc3333-0000-4000-8000-000000000003'
const siblingId = 'dddd4444-0000-4000-8000-000000000004'

const dirs = new Map([
  [parentId, join(sessionsRoot, parentId)],
  [childId, join(sessionsRoot, childId)],
  [grandId, join(sessionsRoot, grandId)],
  [siblingId, join(sessionsRoot, siblingId)],
])

const headers = {
  [parentId]: { id: parentId, createdAt: 1, origin: 'user' },
  [childId]: { id: childId, createdAt: 2, origin: 'subagent', parentSession: parentId },
  [grandId]: { id: grandId, createdAt: 3, origin: 'subagent', parentSession: childId },
  [siblingId]: { id: siblingId, createdAt: 4, origin: 'subagent', parentSession: parentId },
}

const catalogs = {
  [parentId]: [
    { kind: 'child', id: childId, name: 'worker', label: 'Worker', mode: 'continuable', depth: 1, activity: 'inactive', hasChildren: true },
    { kind: 'child', id: siblingId, name: 'helper', label: 'Helper', mode: 'one-shot', depth: 1, activity: 'inactive', hasChildren: false },
  ],
  [childId]: [
    { kind: 'child', id: grandId, name: 'sub', label: 'Sub', mode: 'continuable', depth: 2, activity: 'inactive', hasChildren: false },
  ],
}

for (const dir of dirs.values()) {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'session.v4.jsonl.zstd'), 'binary-ish', 'utf8')
}
await mkdir(projcacheDir, { recursive: true })
await writeFile(join(projcacheDir, childId + '.json'), '{"rows":{}}', 'utf8')

const host = makeHost({ dirs, headers, catalogs })
plugin.apply(host.ctx, { dshHome: root, headerMode: 'additive' })

console.log('registration')
check('routes registered', host.routes.size === 8, String(host.routes.size))
check('tool registered', host.tools.has('delete_subagent'))
equal('plugin name', plugin.name, 'subagent-delete')
check('inject is a string array', Array.isArray(plugin.inject) && plugin.inject.every((x) => typeof x === 'string'))

console.log('state')
const state0 = await post(host, '/state')
check('state ok', state0.ok === true)
equal('state starts empty', state0.trash, [])

console.log('list')
const list0 = await post(host, '/list', { parentId })
check('list ok', list0.ok === true, JSON.stringify(list0))
equal('two direct children', list0.children.map((row) => row.id), [childId, siblingId])
equal('nothing deleted yet', list0.children.map((row) => row.deleted), [false, false])
equal('child has descendants', list0.children[0].hasChildren, true)

console.log('refusals leave the disk alone')
const notSub = await post(host, '/delete', { childId: parentId })
equal('parent is refused', notSub.code, 'not-a-subagent')
const missing = await post(host, '/delete', { childId: 'zzzz' })
equal('unknown id is refused', missing.code, 'not-found')
const noCascade = await post(host, '/delete', { childId })
equal('children block a plain delete', noCascade.code, 'has-children')
check('still on disk after refusals', await exists(dirs.get(childId)))
check('trash still empty', (await post(host, '/state')).trash.length === 0)

console.log('dry run')
const dry = await post(host, '/delete', { childId, cascade: true, dryRun: true })
check('dry run ok', dry.ok === true && dry.dryRun === true, JSON.stringify(dry))
equal('dry run lists the subtree', dry.childIds, [childId, grandId])
check('dry run touched nothing', await exists(dirs.get(childId)))

console.log('delete with cascade')
const deleted = await post(host, '/delete', { childId, cascade: true })
check('delete ok', deleted.ok === true, JSON.stringify(deleted))
equal('both sessions moved', deleted.childIds, [childId, grandId])
check('child directory gone', !(await exists(dirs.get(childId))))
check('grandchild directory gone', !(await exists(dirs.get(grandId))))
check('sibling untouched', await exists(dirs.get(siblingId)))
check('projection cache moved', !(await exists(join(projcacheDir, childId + '.json'))))
check('api-session/removed emitted for both', host.emitted.filter((e) => e.event === 'api-session/removed').length === 2)

const manifestPath = join(trashRoot, deleted.entryId, 'entry.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
equal('manifest version', manifest.version, 1)
equal('manifest parent', manifest.parentId, parentId)
equal('manifest children', manifest.childIds, [childId, grandId])
check('manifest keeps the original dirs', manifest.items.every((item) => typeof item.originalDir === 'string'))
check('manifest label', manifest.label === 'Worker', String(manifest.label))

console.log('list after delete')
const list1 = await post(host, '/list', { parentId })
equal('deleted subtree is hidden from the live catalog', list1.children.map((row) => row.id), [siblingId])
equal('sibling still live', list1.children[0].deleted, false)
equal('one trash entry for this parent', list1.trash.length, 1)
const descendants1 = await host.ctx.subagents.listDescendants(parentId)
equal('service listing hides the deleted subtree too', descendants1.map((row) => row.id), [siblingId])
equal('state exposes the tombstones', (await post(host, '/state')).tombstones.sort(), [childId, grandId].sort())

console.log('restore')
const restored = await post(host, '/restore', { entryId: deleted.entryId })
check('restore ok', restored.ok === true, JSON.stringify(restored))
check('child directory back', await exists(dirs.get(childId)))
check('grandchild directory back', await exists(dirs.get(grandId)))
check('projection cache back', await exists(join(projcacheDir, childId + '.json')))
check('trash entry consumed', !(await exists(join(trashRoot, deleted.entryId))))
const list2 = await post(host, '/list', { parentId })
equal('child live again', list2.children.map((row) => row.id), [childId, siblingId])
equal('child no longer flagged', list2.children[0].deleted, false)

console.log('restore retry after a partial move')
const deletedRetry = await post(host, '/delete', { childId, cascade: true })
const retryDir = join(trashRoot, deletedRetry.entryId)
// Simulate a crash halfway through restore: the session directories are
// already back, the trash entry (and its manifest) still exists.
await rename(join(retryDir, 'sessions', childId), dirs.get(childId))
await rename(join(retryDir, 'sessions', grandId), dirs.get(grandId))
const retried = await post(host, '/restore', { entryId: deletedRetry.entryId })
check('retry finishes an interrupted restore', retried.ok === true, JSON.stringify(retried))
check('already-restored sessions are left in place', await exists(dirs.get(childId)) && await exists(dirs.get(grandId)))
check('projection cache is recovered too', await exists(join(projcacheDir, childId + '.json')))
check('retry consumes the trash entry', !(await exists(retryDir)))
check('retry clears the tombstones', (await post(host, '/state')).tombstones.length === 0)

console.log('purge')
const deleted2 = await post(host, '/delete', { childId, cascade: true })
const purged = await post(host, '/purge', { entryId: deleted2.entryId })
check('purge ok', purged.ok === true, JSON.stringify(purged))
check('trash entry removed', !(await exists(join(trashRoot, deleted2.entryId))))
check('sessions stay gone', !(await exists(dirs.get(childId))))
const list3 = await post(host, '/list', { parentId })
equal('permanently deleted subtree stays hidden', list3.children.map((row) => row.id), [siblingId])
equal('permanent tombstones survive purge', (await post(host, '/state')).tombstones.sort(), [childId, grandId].sort())
const ledgerPath = join(root, 'subagent-delete', 'tombstones.json')
const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'))
equal('ledger version', ledger.version, 1)
equal('ledger keeps permanent records without trash entries', [ledger.tombstones[childId]?.permanent, ledger.tombstones[grandId]?.permanent], [true, true])

console.log('bad input')
const empty = await post(host, '/delete', {})
equal('missing childId is a bad request', empty.code, 'bad-request')
const badEntry = await post(host, '/restore', { entryId: '../../etc' })
equal('path traversal is refused', badEntry.code, 'bad-request')
const badEntry2 = await post(host, '/restore', { entryId: 'nope' })
equal('unknown entry is not found', badEntry2.code, 'not-found')

console.log('running child is refused')
const sRun = scenario('running', { pRun: [row('run-child', 'runner')] }, { running: ['run-child'] })
const running = await post(sRun.host, '/delete', { childId: 'run-child', cascade: true })
equal('running child refused', running.code, 'child-running')
check('nothing moved', await exists(sRun.dirs.get('run-child')) && (await post(sRun.host, '/state')).trash.length === 0)

console.log('ghost row (catalog row whose session files are already gone)')
const ghostId = 'aaaaaaaa-0000-4000-8000-00000000000f'
const ghostCatalogs = { ...catalogs, [parentId]: [...catalogs[parentId], { id: ghostId, kind: 'child', name: 'ghost', mode: 'continuable', activity: 'inactive', hasChildren: false }] }
const host3 = makeHost({ dirs: new Map([[parentId, join(root, 'nowhere')]]), headers, catalogs: ghostCatalogs })
plugin.apply(host3.ctx, { dshHome: root })
const listed3 = await post(host3, '/list', { parentId })
const ghostRow = listed3.children.find((row) => row.id === ghostId)
check('ghost row is listed', ghostRow !== undefined, JSON.stringify(listed3.children))
equal('ghost row reports present=false', ghostRow.present, false)
const ghostNoParent = await post(host3, '/delete', { childId: ghostId })
equal('ghost without parentId is refused', ghostNoParent.code, 'not-found')
const ghostDry = await post(host3, '/delete', { childId: ghostId, parentId, dryRun: true })
check('ghost dry run ok', ghostDry.ok === true && ghostDry.dryRun === true, JSON.stringify(ghostDry))
const ghostDelete = await post(host3, '/delete', { childId: ghostId, parentId })
check('ghost delete ok', ghostDelete.ok === true, JSON.stringify(ghostDelete))
equal('ghost delete tombstones only the row', ghostDelete.childIds, [ghostId])
const ghostManifest = JSON.parse(await readFile(join(trashRoot, ghostDelete.entryId, 'entry.json'), 'utf8'))
equal('ghost manifest records no move', ghostManifest.items[0].moved, false)
equal('ghost entry has no data to restore', (await post(host3, '/state', {})).trash.find((entry) => entry.entryId === ghostDelete.entryId).hasData, false)
const listed4 = await post(host3, '/list', { parentId })
equal('ghost row is tombstoned and hidden', listed4.children.some((row) => row.id === ghostId), false)
const ghostRestore = await post(host3, '/restore', { entryId: ghostDelete.entryId })
check('ghost restore ok', ghostRestore.ok === true, JSON.stringify(ghostRestore))
equal('ghost row is visible again', (await post(host3, '/list', { parentId })).children.some((row) => row.id === ghostId), true)
check('restoring a ghost clears its tombstone', !(await post(host3, '/state')).tombstones.includes(ghostId))

/* ------------------------------------------- reload: tombstones are durable */

console.log('reload from disk')
const hostReload = makeHost({ dirs, headers, catalogs })
plugin.apply(hostReload.ctx, { dshHome: root })
const reloadedList = await post(hostReload, '/list', { parentId })
equal('permanently deleted rows stay hidden after reload', reloadedList.children.map((row) => row.id), [siblingId])
equal('reloaded service listing stays filtered', (await hostReload.ctx.subagents.listDescendants(parentId)).map((row) => row.id), [siblingId])

console.log('legacy trash without a ledger')
const legacyHome = join(root, 'legacy-home')
const legacyTrash = join(legacyHome, 'session-trash')
const legacyEntry = 'legacy-entry-1'
await mkdir(join(legacyTrash, legacyEntry, 'sessions', childId), { recursive: true })
await writeFile(join(legacyTrash, legacyEntry, 'entry.json'), JSON.stringify({
  version: 1,
  entryId: legacyEntry,
  parentId,
  childIds: [childId, grandId],
  label: 'Worker',
  deletedAt: 10,
  items: [{ childId, moved: true, originalDir: join(sessionsRoot, childId) }, { childId: grandId, moved: true, originalDir: join(sessionsRoot, grandId) }],
}), 'utf8')
const legacyDirs = new Map([[parentId, join(sessionsRoot, parentId)], [siblingId, join(sessionsRoot, siblingId)]])
const hostLegacy = makeHost({ dirs: legacyDirs, headers, catalogs })
plugin.apply(hostLegacy.ctx, { dshHome: legacyHome })
equal('existing trash entries seed the ledger', (await post(hostLegacy, '/state')).tombstones.sort(), [childId, grandId].sort())
equal('legacy deleted rows are hidden from the live list', (await post(hostLegacy, '/list', { parentId })).children.map((row) => row.id), [siblingId])
check('seeded ledger is written on first run', await exists(join(legacyHome, 'subagent-delete', 'tombstones.json')))

/* ------------------------------------------------------------- batch fixtures */

function row(id, name, label = name) {
  return { kind: 'child', id, name, label, mode: 'continuable', depth: 1, activity: 'inactive', hasChildren: false }
}

/** A throwaway home with its own session store, trash and ledger. */
function scenario(name, tree, options = {}) {
  const home = join(root, 'case-' + name)
  const sroot = join(home, 'sessions')
  const dirs = new Map()
  const headers = {}
  const catalogs = {}
  const rootId = Object.keys(tree)[0]
  headers[rootId] = { id: rootId, createdAt: 1, origin: 'user' }
  const addDirSync = (id) => {
    const dir = join(sroot, id)
    dirs.set(id, dir)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'session.v4.jsonl.zstd'), 'binary-ish', 'utf8')
  }
  addDirSync(rootId)
  for (const [pid, list] of Object.entries(tree)) {
    catalogs[pid] = list.map((entry) => ({ ...entry }))
    for (const entry of list) {
      headers[entry.id] = { id: entry.id, createdAt: 2, origin: 'subagent', parentSession: pid }
      if (!dirs.has(entry.id)) addDirSync(entry.id)
    }
  }
  const context = { dirs, headers, catalogs, addDirSync }
  const host = makeHost({
    dirs,
    headers,
    catalogs,
    onInterrupt: options.onInterrupt === undefined
      ? undefined
      : (id, authority, sessions) => options.onInterrupt(id, authority, sessions, context),
  })
  for (const id of options.running ?? []) host.sessions.set(id, { id, running: true })
  plugin.apply(host.ctx, { dshHome: home })
  return { host, home, dirs, headers, catalogs, rootId, trash: join(home, 'session-trash') }
}

/* -------------------------------------------------- tool: relative names */

console.log('tool name resolution')
const sT = scenario('tool-names', {
  'tr-root': [row('tr-alpha', 'alpha', 'Alpha'), row('tr-beta', 'beta', 'Beta')],
  'tr-alpha': [row('tr-sub', 'sub', 'Sub')],
})
const deleteTool = sT.host.tools.get('delete_subagent')
const rootCaller = { id: 'tr-root' }
const nestedCaller = { id: 'tr-alpha' }
const callDelete = (args, caller) => deleteTool.execute(args, { agent: caller })

const byShortFromRoot = await callDelete({ name: 'beta', dryRun: true }, rootCaller)
check('root caller resolves a direct child by short name', byShortFromRoot.ok === true && byShortFromRoot.dryRun === true, JSON.stringify(byShortFromRoot))
equal('short name resolves to the child id', byShortFromRoot.deleted, ['tr-beta'])
equal('short name reports the root as parent', byShortFromRoot.parentId, 'tr-root')

const byShortFromNested = await callDelete({ name: 'sub', dryRun: true }, nestedCaller)
check('nested caller resolves its own child by short name', byShortFromNested.ok === true && byShortFromNested.dryRun === true, JSON.stringify(byShortFromNested))
equal('relative name resolves below the caller', [byShortFromNested.deleted, byShortFromNested.parentId], [['tr-sub'], 'tr-alpha'])

const byFullPathFromNested = await callDelete({ name: 'alpha/sub', dryRun: true }, nestedCaller)
check('nested caller still accepts a root-relative full path', byFullPathFromNested.ok === true && byFullPathFromNested.dryRun === true, JSON.stringify(byFullPathFromNested))
equal('full path resolves to the grandchild', [byFullPathFromNested.deleted, byFullPathFromNested.parentId], [['tr-sub'], 'tr-alpha'])

const byId = await callDelete({ sessionId: 'tr-beta', dryRun: true }, nestedCaller)
check('sessionId still wins without name resolution', byId.ok === true && byId.dryRun === true, JSON.stringify(byId))
equal('sessionId targets that session', [byId.deleted, byId.parentId], [['tr-beta'], 'tr-root'])

const missingByName = await callDelete({ name: 'ghost', dryRun: true }, nestedCaller)
check('unknown short name is refused as not-found', missingByName.ok === false && missingByName.refused?.code === 'not-found', JSON.stringify(missingByName))
check('unknown short name is not reported as a missing stored session', String(missingByName.refused?.message).includes('below alpha') && !String(missingByName.refused?.message).includes('parentId'), JSON.stringify(missingByName))

const nestedDelete = await callDelete({ name: 'sub' }, nestedCaller)
check('nested caller can delete its child by short name', nestedDelete.ok === true && nestedDelete.dryRun === false && typeof nestedDelete.entryId === 'string', JSON.stringify(nestedDelete))
equal('actual delete reports the resolved child', [nestedDelete.deleted, nestedDelete.parentId], [['tr-sub'], 'tr-alpha'])
check('actual delete moved the resolved session directory', !(await exists(sT.dirs.get('tr-sub'))))
equal('siblings are untouched by the named delete', (await post(sT.host, '/list', { parentId: 'tr-root' })).children.map((entry) => entry.id), ['tr-alpha', 'tr-beta'])

/* ---------------------------------------------------------- batch: selected */

console.log('batch selected')
const sA = scenario('selected', {
  p1: [row('a', 'alpha', 'Alpha'), row('b', 'beta', 'Beta'), row('c', 'gamma', 'Gamma')],
  a: [row('a1', 'alpha-child', 'Alpha Child')],
  b: [row('b1', 'beta-child')],
})
equal('a descendant is not a direct selectable row', (await post(sA.host, '/delete-batch', { parentId: 'p1', mode: 'selected', childIds: ['a1'] })).code, 'not-found')
equal('empty selection is a bad request', (await post(sA.host, '/delete-batch', { parentId: 'p1', mode: 'selected', childIds: [] })).code, 'bad-request')
equal('unknown mode is a bad request', (await post(sA.host, '/delete-batch', { parentId: 'p1', mode: 'some' })).code, 'bad-request')
const drySelected = await post(sA.host, '/delete-batch', { parentId: 'p1', mode: 'selected', childIds: ['a', 'b'], dryRun: true })
check('selected dry run ok', drySelected.ok === true && drySelected.dryRun === true, JSON.stringify(drySelected))
equal('selected dry run flattens both subtrees in order', drySelected.childIds, ['a', 'a1', 'b', 'b1'])
check('selected dry run touched nothing', await exists(sA.dirs.get('a')) && await exists(sA.dirs.get('b')))
equal('selected dry run created no trash', (await post(sA.host, '/state')).trash.length, 0)
const deletedSelected = await post(sA.host, '/delete-batch', { parentId: 'p1', mode: 'selected', childIds: ['a', 'b', 'a'] })
check('selected delete ok', deletedSelected.ok === true, JSON.stringify(deletedSelected))
equal('selected delete moved both subtrees as one entry', deletedSelected.childIds, ['a', 'a1', 'b', 'b1'])
check('selected delete removed every chosen directory', !(await exists(sA.dirs.get('a'))) && !(await exists(sA.dirs.get('a1'))) && !(await exists(sA.dirs.get('b'))) && !(await exists(sA.dirs.get('b1'))))
check('unselected sibling untouched', await exists(sA.dirs.get('c')))
equal('one trash entry for the whole selection', (await post(sA.host, '/state')).trash.length, 1)
equal('batch label joins the selected roots', JSON.parse(await readFile(join(sA.trash, deletedSelected.entryId, 'entry.json'), 'utf8')).label, 'Alpha、Beta')
equal('only the unselected child remains listed', (await post(sA.host, '/list', { parentId: 'p1' })).children.map((entry) => entry.id), ['c'])
const restoredSelected = await post(sA.host, '/restore', { entryId: deletedSelected.entryId })
check('restoring the batch ok', restoredSelected.ok === true, JSON.stringify(restoredSelected))
equal('every selected subtree is visible again', (await post(sA.host, '/list', { parentId: 'p1' })).children.map((entry) => entry.id), ['a', 'b', 'c'])
check('every selected directory is back', await exists(sA.dirs.get('a')) && await exists(sA.dirs.get('a1')) && await exists(sA.dirs.get('b')) && await exists(sA.dirs.get('b1')))
const sA2 = makeHost({ dirs: sA.dirs, headers: sA.headers, catalogs: sA.catalogs })
plugin.apply(sA2.ctx, { dshHome: sA.home })
equal('restore removal survives reload', (await post(sA2, '/list', { parentId: 'p1' })).children.map((entry) => entry.id), ['a', 'b', 'c'])
equal('restored ids leave the durable ledger', (await post(sA2, '/state')).tombstones, [])

/* ----------------------------------------- batch: inactive and busy subtrees */

console.log('batch inactive')
const sB = scenario('inactive', {
  p2: [row('a', 'alpha', 'Alpha'), row('b', 'beta', 'Beta'), row('c', 'gamma', 'Gamma')],
  a: [row('a1', 'alpha-child')],
}, { running: ['a1'] })
const selectedBusy = await post(sB.host, '/delete-batch', { parentId: 'p2', mode: 'selected', childIds: ['a', 'b'] })
equal('selected refuses the whole batch when a subtree is busy', selectedBusy.code, 'child-running')
check('busy refusal moved nothing', await exists(sB.dirs.get('a')) && await exists(sB.dirs.get('b')))
equal('busy refusal created no trash', (await post(sB.host, '/state')).trash.length, 0)
const dryInactive = await post(sB.host, '/delete-batch', { parentId: 'p2', mode: 'inactive', dryRun: true })
check('inactive dry run ok', dryInactive.ok === true, JSON.stringify(dryInactive))
equal('inactive dry run picks only idle subtrees', dryInactive.childIds, ['b', 'c'])
equal('inactive dry run names the busy root and member', dryInactive.skipped, [{ id: 'a', label: 'Alpha', runningId: 'a1' }])
check('inactive dry run touched nothing', await exists(sB.dirs.get('b')))
const deletedInactive = await post(sB.host, '/delete-batch', { parentId: 'p2', mode: 'inactive' })
check('inactive delete ok', deletedInactive.ok === true, JSON.stringify(deletedInactive))
equal('inactive delete removed idle subtrees', deletedInactive.childIds, ['b', 'c'])
equal('inactive delete reports the skipped subtree', deletedInactive.skipped, [{ id: 'a', label: 'Alpha', runningId: 'a1' }])
check('busy subtree stays on disk', await exists(sB.dirs.get('a')) && await exists(sB.dirs.get('a1')))
check('idle subtrees are gone', !(await exists(sB.dirs.get('b'))) && !(await exists(sB.dirs.get('c'))))
equal('inactive never interrupts anyone', sB.host.interrupts.length, 0)
equal('only the busy root remains listed', (await post(sB.host, '/list', { parentId: 'p2' })).children.map((entry) => entry.id), ['a'])

/* --------------------------------------------------- batch: all + interrupts */

console.log('batch all (interrupt then delete)')
const sC = scenario('all', {
  p3: [row('a', 'alpha', 'Alpha'), row('b', 'beta', 'Beta')],
  a: [row('a1', 'alpha-child')],
}, {
  running: ['a', 'a1'],
  onInterrupt(id, authority, sessions, context) {
    sessions.delete(id)
    if (id === 'a1' && context.spawned !== true) {
      context.spawned = true
      context.catalogs.a.push(row('a2', 'alpha-late'))
      context.headers.a2 = { id: 'a2', createdAt: 3, origin: 'subagent', parentSession: 'a' }
      context.addDirSync('a2')
      sessions.set('a2', { id: 'a2', running: true })
    }
  },
})
const allNoFlag = await post(sC.host, '/delete-batch', { parentId: 'p3', mode: 'all' })
equal('all without permission to interrupt refuses', allNoFlag.code, 'child-running')
equal('refusal issued no interrupt', sC.host.interrupts.length, 0)
check('refusal moved nothing', await exists(sC.dirs.get('a')) && await exists(sC.dirs.get('b')))
const allDry = await post(sC.host, '/delete-batch', { parentId: 'p3', mode: 'all', interruptRunning: true, dryRun: true })
check('all dry run ok', allDry.ok === true && allDry.dryRun === true, JSON.stringify(allDry))
equal('all dry run lists everything and flags the running ids', [allDry.childIds, allDry.skipped], [['a', 'a1', 'b'], ['a', 'a1']])
equal('all dry run interrupts nobody', sC.host.interrupts.length, 0)
const deletedAll = await post(sC.host, '/delete-batch', { parentId: 'p3', mode: 'all', interruptRunning: true })
check('all delete ok', deletedAll.ok === true, JSON.stringify(deletedAll))
equal('interrupts go leaf-first and include a child spawned while winding down', sC.host.interrupts.map((entry) => entry.id), ['a1', 'a', 'a2'])
check('every interrupt uses user authority', sC.host.interrupts.every((entry) => JSON.stringify(entry.authority) === '{"kind":"user"}'))
equal('everything, including the late child, lands in one entry', deletedAll.childIds, ['a', 'a1', 'a2', 'b'])
check('every directory is gone', !(await exists(sC.dirs.get('a'))) && !(await exists(sC.dirs.get('a1'))) && !(await exists(sC.dirs.get('a2'))) && !(await exists(sC.dirs.get('b'))))
equal('live list is empty after delete all', (await post(sC.host, '/list', { parentId: 'p3' })).children, [])
equal('one trash entry holds the whole tree', (await post(sC.host, '/state')).trash.length, 1)

/* --------------------------------------------------------- batch: purge */

console.log('batch purge and permanent tombstones')
const sD = scenario('purge', { p4: [row('a', 'alpha', 'Alpha'), row('b', 'beta', 'Beta'), row('c', 'gamma', 'Gamma')] })
const delAB = await post(sD.host, '/delete-batch', { parentId: 'p4', mode: 'selected', childIds: ['a', 'b'] })
const delC = await post(sD.host, '/delete', { childId: 'c' })
equal('two trash entries before purge', (await post(sD.host, '/state')).trash.length, 2)
const badPurge = await post(sD.host, '/purge-batch', { entryIds: [delAB.entryId, 'no-such-entry'] })
equal('one unknown entry refuses the whole purge batch', badPurge.code, 'not-found')
check('refused purge batch removed nothing', await exists(join(sD.trash, delAB.entryId)) && await exists(join(sD.trash, delC.entryId)))
const badShape = await post(sD.host, '/purge-batch', { entryIds: 'nope' })
equal('non-array entryIds is a bad request', badShape.code, 'bad-request')
const purgedAB = await post(sD.host, '/purge-batch', { entryIds: [delAB.entryId] })
check('purge batch ok', purgedAB.ok === true && purgedAB.failed.length === 0, JSON.stringify(purgedAB))
equal('purge batch reports what it removed', [purgedAB.purged, purgedAB.childIds], [[delAB.entryId], ['a', 'b']])
check('purged entry is gone from disk', !(await exists(join(sD.trash, delAB.entryId))))
check('other trash entry is untouched', await exists(join(sD.trash, delC.entryId)))
const sD2 = makeHost({ dirs: sD.dirs, headers: sD.headers, catalogs: sD.catalogs })
plugin.apply(sD2.ctx, { dshHome: sD.home })
equal('permanent and temporary tombstones survive a reload', (await post(sD2, '/state')).tombstones.sort(), ['a', 'b', 'c'])
equal('reloaded list stays empty', (await post(sD2, '/list', { parentId: 'p4' })).children, [])
equal('reloaded service listing stays empty', await sD2.ctx.subagents.listDescendants('p4'), [])
const purgedAll = await post(sD2, '/purge-all', {})
check('purge all ok', purgedAll.ok === true && purgedAll.failed.length === 0, JSON.stringify(purgedAll))
equal('purge all emptied the remaining trash', [purgedAll.purged, purgedAll.childIds, await exists(join(sD.trash, delC.entryId))], [[delC.entryId], ['c'], false])
equal('permanent tombstones outlive every trash entry', (await post(sD2, '/state')).tombstones.sort(), ['a', 'b', 'c'])
equal('purge all on an empty trash is a no-op', await post(sD2, '/purge-all', {}), { ok: true, purged: [], childIds: [], failed: [] })
const ledgerD = JSON.parse(await readFile(join(sD.home, 'subagent-delete', 'tombstones.json'), 'utf8'))
equal('ledger marks every purged id permanent', ['a', 'b', 'c'].map((id) => ledgerD.tombstones[id]?.permanent), [true, true, true])
const sD3 = makeHost({ dirs: sD.dirs, headers: sD.headers, catalogs: sD.catalogs })
plugin.apply(sD3.ctx, { dshHome: sD.home })
equal('permanently purged rows stay hidden after another reload', (await post(sD3, '/list', { parentId: 'p4' })).children, [])

/* ------------------------------------------- trash ownership across layers */

console.log('trash ownership follows the browser conversation')
const uiRoot = 'session-cccc1111-0000-4000-8000-000000000001'
const leadId = 'cccc2222-0000-4000-8000-000000000002'
const sN = scenario('nested-scope', {
  [uiRoot]: [row(leadId, 'lead', 'Lead')],
  [leadId]: [row('ns-child', 'worker', 'Worker')],
  'ns-child': [row('ns-leaf', 'leaf', 'Leaf')],
})
const nestedToolResult = await sN.host.tools.get('delete_subagent').execute({ sessionId: 'ns-leaf' }, { agent: { id: leadId } })
check('tool deletes a leaf below a lead that is itself a subagent', nestedToolResult.ok === true && typeof nestedToolResult.entryId === 'string', JSON.stringify(nestedToolResult))
equal('tool result keeps reporting the direct catalog parent', nestedToolResult.parentId, 'ns-child')
const nestedManifest = JSON.parse(await readFile(join(sN.trash, nestedToolResult.entryId, 'entry.json'), 'utf8'))
equal('manifest separates direct parent from owning conversation', [nestedManifest.parentId, nestedManifest.scopeId], ['ns-child', uiRoot])
const nestedLedger = JSON.parse(await readFile(join(sN.home, 'subagent-delete', 'tombstones.json'), 'utf8'))
equal('ledger records the owning conversation', nestedLedger.tombstones['ns-leaf']?.scopeId, uiRoot)
const nestedState = await post(sN.host, '/state')
const nestedEntry = nestedState.trash.find((entry) => entry.entryId === nestedToolResult.entryId)
equal('state exposes the entry under the browser conversation', [nestedEntry?.scopeId, nestedEntry?.parentId], [uiRoot, 'ns-child'])
equal('/list scopes the trash to the browser conversation', (await post(sN.host, '/list', { parentId: uiRoot })).trash.map((entry) => entry.entryId), [nestedToolResult.entryId])
equal('/list does not claim the entry for the intermediate lead parent', (await post(sN.host, '/list', { parentId: 'ns-child' })).trash, [])

// State written before scopeId existed: only the immediate parent is on disk.
const nestedManifestPath = join(sN.trash, nestedToolResult.entryId, 'entry.json')
const withoutScope = JSON.parse(await readFile(nestedManifestPath, 'utf8'))
delete withoutScope.scopeId
await writeFile(nestedManifestPath, JSON.stringify(withoutScope, null, 2) + '\n', 'utf8')
const legacyScoped = (await post(sN.host, '/state')).trash.find((entry) => entry.entryId === nestedToolResult.entryId)
equal('old manifests gain scopeId when read through state', [legacyScoped?.scopeId, legacyScoped?.parentId], [uiRoot, 'ns-child'])
const nestedRestore = await post(sN.host, '/restore', { entryId: nestedToolResult.entryId })
check('scoped entry restores normally', nestedRestore.ok === true && await exists(sN.dirs.get('ns-leaf')), JSON.stringify(nestedRestore))
equal('restore drops the scoped tombstone', (await post(sN.host, '/state')).tombstones, [])

await rm(root, { recursive: true, force: true })

console.log('')
if (failures === 0) {
  console.log('PASS ' + String(checks) + ' checks')
} else {
  console.log('FAILED ' + String(failures) + ' of ' + String(checks) + ' checks')
  process.exitCode = 1
}
