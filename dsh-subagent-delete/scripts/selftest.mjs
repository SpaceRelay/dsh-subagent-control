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

import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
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
    async resolveName() {
      throw new Error('not used')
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

  return { ctx, routes, tools, emitted, sessions }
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
check('routes registered', host.routes.size === 5, String(host.routes.size))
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
equal('child flagged deleted', list1.children[0].deleted, true)
equal('sibling still live', list1.children[1].deleted, false)
equal('one trash entry for this parent', list1.trash.length, 1)

console.log('restore')
const restored = await post(host, '/restore', { entryId: deleted.entryId })
check('restore ok', restored.ok === true, JSON.stringify(restored))
check('child directory back', await exists(dirs.get(childId)))
check('grandchild directory back', await exists(dirs.get(grandId)))
check('projection cache back', await exists(join(projcacheDir, childId + '.json')))
check('trash entry consumed', !(await exists(join(trashRoot, deleted.entryId))))
const list2 = await post(host, '/list', { parentId })
equal('child live again', list2.children[0].deleted, false)

console.log('purge')
const deleted2 = await post(host, '/delete', { childId, cascade: true })
const purged = await post(host, '/purge', { entryId: deleted2.entryId })
check('purge ok', purged.ok === true, JSON.stringify(purged))
check('trash entry removed', !(await exists(join(trashRoot, deleted2.entryId))))
check('sessions stay gone', !(await exists(dirs.get(childId))))

console.log('bad input')
const empty = await post(host, '/delete', {})
equal('missing childId is a bad request', empty.code, 'bad-request')
const badEntry = await post(host, '/restore', { entryId: '../../etc' })
equal('path traversal is refused', badEntry.code, 'bad-request')
const badEntry2 = await post(host, '/restore', { entryId: 'nope' })
equal('unknown entry is not found', badEntry2.code, 'not-found')

console.log('running child is refused')
const host2 = makeHost({ dirs: new Map([[childId, dirs.get(childId)]]), headers, catalogs })
host2.sessions.set(childId, { id: childId, running: true })
plugin.apply(host2.ctx, { dshHome: root })
const running = await post(host2, '/delete', { childId, cascade: true })
equal('running child refused', running.code, 'child-running')
check('nothing moved', !(await exists(join(trashRoot, deleted2.entryId, 'sessions'))))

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
equal('ghost row is tombstoned', listed4.children.find((row) => row.id === ghostId).deleted, true)
const ghostRestore = await post(host3, '/restore', { entryId: ghostDelete.entryId })
check('ghost restore ok', ghostRestore.ok === true, JSON.stringify(ghostRestore))
equal('ghost row is live again', (await post(host3, '/list', { parentId })).children.find((row) => row.id === ghostId).deleted, false)

await rm(root, { recursive: true, force: true })

console.log('')
if (failures === 0) {
  console.log('PASS ' + String(checks) + ' checks')
} else {
  console.log('FAILED ' + String(failures) + ' of ' + String(checks) + ' checks')
  process.exitCode = 1
}
