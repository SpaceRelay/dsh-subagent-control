/**
 * dsh-subagent-delete — host half.
 *
 * Deletes subagents (child sessions) one at a time or in batches by moving
 * their session directories into a recoverable trash folder, and answers the
 * browser half with the tombstone list that keeps the header subagent count
 * and the live subagent list honest.
 *
 * The parent session log is never touched: subagent catalog rows are
 * append-only, so a deleted child keeps its row in the parent's log forever.
 * The UI and the subagent list methods therefore filter rows through the
 * tombstones this plugin owns; purged ids keep a permanent tombstone.
 *
 * This module imports node built-ins only: it is linked into a profile from a
 * directory outside the profile tree, where @deepseek-ai/* cannot be resolved.
 */

import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

export const name = 'subagent-delete'

/** Every service this half touches. */
export const inject = ['connection', 'sessionPersistence', 'sessions', 'agents', 'subagents', 'tools']

/** Exact Fetch route prefix; the host validates the leading /api itself. */
const ROUTE_PREFIX = '/api/dsh-subagent-delete'
/** One manifest file per trash entry — no shared mutable index across hosts. */
const MANIFEST_NAME = 'entry.json'
const MANIFEST_VERSION = 1
/** Trash entry ids double as directory names, so the alphabet is narrow. */
const ENTRY_ID_RE = /^[a-z0-9][a-z0-9-]*$/
/** Symbols that let a second install of this plugin reuse the first capture. */
const HANDLES = Symbol.for('dsh-subagent-delete.handles')
const WRAPPERS = Symbol.for('dsh-subagent-delete.wrappers')
const VISIBILITY = Symbol.for('dsh-subagent-delete.visibility')
const LEDGER_VERSION = 1
const INTERRUPT_TIMEOUT_MS = 20000
const INTERRUPT_POLL_MS = 40
/** Windows keeps a directory busy for a moment after a handle closes. */
const RENAME_ATTEMPTS = 4
const RENAME_DELAY_MS = 60

/* ------------------------------------------------------------------ errors */

/** A refusal that the UI can render as-is; never an internal fault. */
class RouteError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'RouteError'
    this.code = code
  }
}

function fail(code, message) {
  return new RouteError(code, message)
}

/* ------------------------------------------------------------------ config */

/** Expand a leading ~ the way the host home resolver does. */
function expandHome(value) {
  if (value === '~') return homedir()
  if (value.startsWith('~/') || value.startsWith('~' + String.fromCharCode(92))) {
    return join(homedir(), value.slice(2))
  }
  return value
}

/**
 * Mirror of the host resolver: explicit config, then a non-blank $DSH_HOME,
 * then ~/.dsh. The explicit-configuration tier the host keeps private is not
 * reachable from a plugin, so a profile that sets it falls back to the other
 * two tiers and this plugin refuses loudly instead of guessing.
 */
function resolveDshHome(configured) {
  if (typeof configured === 'string' && configured.trim() !== '') {
    return resolve(expandHome(configured.trim()))
  }
  const env = process.env.DSH_HOME
  if (typeof env === 'string' && env.trim() !== '') {
    return resolve(expandHome(env.trim()))
  }
  return join(homedir(), '.dsh')
}

function textOf(value) {
  return typeof value === 'string' && value.trim() !== '' ? resolve(expandHome(value.trim())) : undefined
}

function normalizeConfig(config) {
  const raw = config === undefined || config === null ? {} : config
  const home = resolveDshHome(raw.dshHome)
  return {
    home,
    trashRoot: textOf(raw.trashRoot) ?? join(home, 'session-trash'),
    projcacheDir: textOf(raw.projcacheDir) ?? join(home, 'storages', 'session_projcache', 'sessions'),
    ledgerPath: join(home, 'subagent-delete', 'tombstones.json'),
    // 遮蔽模式（shadow）已废弃：客户端一律并排多一格，不碰官方计数格。
    headerMode: 'additive',
  }
}

/* ------------------------------------------------------------ agent handles */

/**
 * Wrap ctx.agents.resume / ctx.agents.create so the AgentHandle each call
 * returns is remembered by session id. Only agents created after this wrapper
 * is installed are reachable: a child that was already resident at boot has no
 * captured dispose, and the caller refuses those instead of moving files under
 * a live write lease.
 */
function captureAgentHandles(ctx) {
  let handles = new Map()
  let ownWrappers
  let installed = false
  let restored = false

  const restore = (service) => {
    if (restored) return
    restored = true
    const records = ownWrappers ?? service[WRAPPERS] ?? []
    try {
      for (const record of [...records].reverse()) {
        try {
          if (Object.getOwnPropertyDescriptor(service, record.name)?.value === record.wrapped) {
            service[record.name] = record.restoreTo
          }
        } catch {}
      }
    } finally {
      try {
        if (service[HANDLES] === handles) Reflect.deleteProperty(service, HANDLES)
        if (service[WRAPPERS] === records) Reflect.deleteProperty(service, WRAPPERS)
      } finally {
        handles.clear()
      }
    }
  }

  const install = (candidate) => {
    if (installed || restored) return
    const service = candidate
    if (service === undefined || service === null) return
    const existing = service[HANDLES]
    if (existing !== undefined) {
      handles = existing
      installed = true
      return
    }
    const wrappers = []
    let wrapped = 0
    for (const method of ['resume', 'create']) {
      try {
        const original = service[method]
        if (typeof original !== 'function') continue
        const own = Object.getOwnPropertyDescriptor(service, method)?.value
        const restoreTo = typeof own === 'function' ? own : original
        const wrapper = function (...args) {
          const result = Reflect.apply(original, this, args)
          result.then((value) => {
            if (restored) return
            const handle = value
            const id = handle?.agent?.id
            const dispose = handle?.dispose
            if (typeof id !== 'string' || id === '' || typeof dispose !== 'function') return
            handles.set(id, async () => {
              await dispose.call(handle)
            })
          }, () => undefined)
          return result
        }
        service[method] = wrapper
        if (Object.getOwnPropertyDescriptor(service, method)?.value !== wrapper) {
          throw new Error('agents.' + method + ' is not writable')
        }
        wrappers.push({ name: method, original, restoreTo, wrapped: wrapper })
        wrapped += 1
      } catch {}
    }
    if (wrapped === 0) return
    ownWrappers = wrappers
    try {
      service[HANDLES] = handles
      service[WRAPPERS] = wrappers
    } catch {}
    installed = true
    try {
      ctx.effect?.(() => () => restore(service), 'subagent-delete.agent-handles')
    } catch {}
  }

  const service = ctx.get('agents')
  if (service !== undefined && service !== null) install(service)
  if (!installed && typeof ctx.inject === 'function') {
    try {
      ctx.inject(['agents'], (child) => {
        install(child.get('agents'))
      })
    } catch {}
  }

  return {
    known(sessionId) {
      return handles.has(sessionId)
    },
    async dispose(sessionId) {
      const dispose = handles.get(sessionId)
      if (dispose === undefined) return false
      try {
        await dispose()
        return true
      } finally {
        if (handles.get(sessionId) === dispose) handles.delete(sessionId)
      }
    },
  }
}

/* --------------------------------------------------------------- trash disk */

function entryDirOf(settings, entryId) {
  if (!ENTRY_ID_RE.test(entryId)) throw fail('bad-request', 'invalid trash entry id: ' + entryId)
  return join(settings.trashRoot, entryId)
}

async function readManifest(settings, entryId) {
  let raw
  try {
    raw = await readFile(join(entryDirOf(settings, entryId), MANIFEST_NAME), 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    throw error
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }
  if (parsed === null || typeof parsed !== 'object') return undefined
  if (parsed.version !== MANIFEST_VERSION) return undefined
  if (!Array.isArray(parsed.items)) return undefined
  return {
    version: MANIFEST_VERSION,
    entryId: typeof parsed.entryId === 'string' ? parsed.entryId : entryId,
    parentId: typeof parsed.parentId === 'string' ? parsed.parentId : undefined,
    scopeId: typeof parsed.scopeId === 'string' ? parsed.scopeId : undefined,
    childIds: Array.isArray(parsed.childIds) ? parsed.childIds.filter((id) => typeof id === 'string') : [],
    label: typeof parsed.label === 'string' ? parsed.label : undefined,
    name: typeof parsed.name === 'string' ? parsed.name : undefined,
    deletedAt: typeof parsed.deletedAt === 'number' ? parsed.deletedAt : undefined,
    items: parsed.items
      .filter((item) => item !== null && typeof item === 'object' && typeof item.childId === 'string')
      .map((item) => ({
        childId: item.childId,
        originalDir: typeof item.originalDir === 'string' ? item.originalDir : undefined,
        projcachePath: typeof item.projcachePath === 'string' ? item.projcachePath : undefined,
        moved: item.moved !== false,
      })),
  }
}

/** Every readable trash entry, newest first; a corrupt entry is skipped. */
async function listTrash(settings) {
  let entries
  try {
    entries = await readdir(settings.trashRoot, { withFileTypes: true })
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
  const rows = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !ENTRY_ID_RE.test(entry.name)) continue
    let manifest
    try {
      manifest = await readManifest(settings, entry.name)
    } catch {
      continue
    }
    if (manifest === undefined) continue
    rows.push({
      entryId: manifest.entryId,
      parentId: manifest.parentId,
      scopeId: manifest.scopeId,
      childIds: manifest.childIds.length > 0 ? manifest.childIds : manifest.items.map((item) => item.childId),
      label: manifest.label,
      name: manifest.name,
      deletedAt: manifest.deletedAt ?? 0,
      // Undoing an entry always works; hasData says whether session files
      // come back with it. A tombstone-only entry (a catalog row whose
      // directory was already gone) restores nothing but the row.
      restorable: true,
      hasData: manifest.items.some((item) => item.moved !== false && item.originalDir !== undefined),
    })
  }
  rows.sort((left, right) => right.deletedAt - left.deletedAt)
  return rows
}

/**
 * The conversation whose panel owns a trash entry. A team lead can itself be
 * a subagent of the browser session; children it deletes then carry the lead's
 * id in header.parentSession, while the panel asks about the browser session.
 * Walk that chain up to the first non-subagent (or `session-` root). Older
 * manifests have no scopeId, so their stored parentId is resolved the same way.
 */
async function resolveScopeId(ctx, persistence, parentId) {
  let current = typeof parentId === 'string' ? parentId.trim() : ''
  if (current === '') return undefined
  const seen = new Set()
  for (let guard = 0; guard < 64 && !seen.has(current); guard += 1) {
    if (current.startsWith('session-')) return current
    seen.add(current)
    let snapshot
    try {
      snapshot = await persistence?.stat?.(current)
    } catch {
      return current
    }
    const header = snapshot?.header
    if (header === undefined || header === null || header.origin !== 'subagent') return current
    const next = typeof header.parentSession === 'string' ? header.parentSession.trim() : ''
    if (next === '') return current
    current = next
  }
  return current
}

/** Fill scopeId on every entry returned to the browser, including old manifests. */
async function withScopeIds(ctx, entries) {
  const persistence = ctx.get('sessionPersistence')
  const cache = new Map()
  const result = []
  for (const entry of entries) {
    if (typeof entry.scopeId === 'string' && entry.scopeId !== '') {
      result.push(entry)
      continue
    }
    let scopeId
    if (cache.has(entry.parentId)) {
      scopeId = cache.get(entry.parentId)
    } else {
      scopeId = await resolveScopeId(ctx, persistence, entry.parentId)
      cache.set(entry.parentId, scopeId)
    }
    result.push({ ...entry, scopeId })
  }
  return result
}

/* ------------------------------------------------------------ tombstone book */

/**
 * The durable tombstone book outlives the trash entry it came from. A catalog
 * row is append-only in its parent's log, so hiding it must not depend on the
 * session files still sitting in the trash: purge keeps the id, restore drops
 * it, and a fresh host reloads it from disk.
 */
async function readLedger(settings) {
  let raw
  try {
    raw = await readFile(settings.ledgerPath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    throw error
  }
  const parsed = JSON.parse(raw)
  if (parsed === null || typeof parsed !== 'object' || parsed.version !== LEDGER_VERSION) {
    throw new Error('unrecognised tombstone ledger version')
  }
  const tombstones = parsed.tombstones
  if (tombstones === null || typeof tombstones !== 'object' || Array.isArray(tombstones)) {
    throw new Error('tombstone ledger has no tombstones map')
  }
  return tombstones
}

async function writeLedger(settings, map) {
  await mkdir(dirname(settings.ledgerPath), { recursive: true })
  const tombstones = {}
  for (const id of [...map.keys()].sort()) {
    const record = map.get(id)
    const value = {}
    if (typeof record.entryId === 'string') value.entryId = record.entryId
    if (typeof record.parentId === 'string') value.parentId = record.parentId
    if (typeof record.scopeId === 'string') value.scopeId = record.scopeId
    if (typeof record.deletedAt === 'number') value.deletedAt = record.deletedAt
    value.permanent = record.permanent === true
    tombstones[id] = value
  }
  const temporary = settings.ledgerPath + '.' + process.pid + '.' + randomBytes(4).toString('hex') + '.tmp'
  try {
    await writeFile(temporary, JSON.stringify({ version: LEDGER_VERSION, tombstones }, null, 2) + String.fromCharCode(10), 'utf8')
    await renameWithRetry(temporary, settings.ledgerPath)
  } catch (error) {
    try {
      await rm(temporary, { force: true })
    } catch {}
    throw error
  }
}

function enqueueBook(book, task) {
  const run = book.queue.then(task, task)
  book.queue = run.then(() => undefined, () => undefined)
  return run
}

async function persistBook(book) {
  await writeLedger(book.settings, book.map)
}

/**
 * First run: seed from every readable trash manifest. Data-bearing entries win
 * over the legacy ghost duplicates, and an already-persisted record always
 * wins so a permanent tombstone is never downgraded by a stale manifest.
 */
async function hydrateBook(book) {
  const settings = book.settings
  let loaded
  try {
    loaded = await readLedger(settings)
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw new Error('subagent-delete: tombstone ledger is unreadable: ' + String(error?.message ?? error))
    }
  }
  if (loaded !== undefined) {
    for (const [id, record] of Object.entries(loaded)) {
      if (record === null || typeof record !== 'object') continue
      book.map.set(id, {
        entryId: typeof record.entryId === 'string' ? record.entryId : undefined,
        parentId: typeof record.parentId === 'string' ? record.parentId : undefined,
        scopeId: typeof record.scopeId === 'string' ? record.scopeId : undefined,
        deletedAt: typeof record.deletedAt === 'number' ? record.deletedAt : undefined,
        permanent: record.permanent === true,
      })
    }
  }
  const trash = await listTrash(settings)
  let changed = loaded === undefined
  const ordered = [...trash.filter((entry) => entry.hasData), ...trash.filter((entry) => !entry.hasData)]
  for (const entry of ordered) {
    for (const id of entry.childIds) {
      if (book.map.has(id)) continue
      book.map.set(id, {
        entryId: entry.entryId,
        parentId: entry.parentId,
        scopeId: entry.scopeId,
        deletedAt: entry.deletedAt,
        permanent: false,
      })
      changed = true
    }
  }
  if (changed) await persistBook(book)
}

function createBook(settings) {
  const book = { settings, map: new Map(), queue: Promise.resolve(), ready: undefined }
  book.ready = enqueueBook(book, () => hydrateBook(book))
  // A failed hydrate is surfaced to every handler through book.ready; keep the
  // queue alive so a later retry is possible instead of an unhandled rejection.
  book.ready.catch(() => undefined)
  return book
}

/**
 * Make the public listing methods tombstone-aware. Tools such as list_agents
 * call ctx.subagents.listDescendants directly; filtering at the service keeps
 * those consumers as clean as the browser snapshot. The original methods stay
 * reachable for teardown paths that do not go through this wrapper.
 */
function installVisibility(ctx, book) {
  const service = ctx.get?.('subagents') ?? ctx.subagents
  if (service === undefined || service === null) return
  const existing = service[VISIBILITY]
  if (existing !== undefined) {
    existing.book = book
    return
  }
  const holder = { book }
  const wrappers = []
  for (const method of ['listDescendants', 'listChildren']) {
    try {
      const original = service[method]
      if (typeof original !== 'function') continue
      const wrapper = async function (...args) {
        try {
          await holder.book.ready
        } catch {}
        const result = await Reflect.apply(original, this, args)
        if (!Array.isArray(result)) return result
        const hidden = holder.book.map
        return result.filter((entry) => entry === null || typeof entry !== 'object' || !hidden.has(entry.id))
      }
      service[method] = wrapper
      if (service[method] !== wrapper) throw new Error(method + ' is not writable')
      wrappers.push({ method, original, wrapper })
    } catch (error) {
      ctx.logger?.warn?.('subagent-delete: could not wrap subagents.' + method + ': ' + String(error?.message ?? error))
    }
  }
  try {
    service[VISIBILITY] = holder
  } catch {}
  if (wrappers.length === 0) return
  try {
    ctx.effect?.(() => () => {
      for (const record of [...wrappers].reverse()) {
        try {
          if (service[record.method] === record.wrapper) service[record.method] = record.original
        } catch {}
      }
      try {
        if (service[VISIBILITY] === holder) Reflect.deleteProperty(service, VISIBILITY)
      } catch {}
    }, 'subagent-delete.visibility')
  } catch {}
}

/* -------------------------------------------------------------- rename work */

function delay(ms) {
  return new Promise((done) => setTimeout(done, ms))
}

/** True when something exists at path; any other stat failure is real. */
async function pathExists(path) {
  try {
    await stat(path)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

/** rename with a short retry ladder: Windows releases a directory lazily. */
async function renameWithRetry(from, to) {
  let last
  for (let attempt = 0; attempt < RENAME_ATTEMPTS; attempt += 1) {
    try {
      await rename(from, to)
      return
    } catch (error) {
      last = error
      const code = error?.code
      if (code === 'EXDEV') throw fail('cross-device', 'cannot move ' + from + ' to ' + to + ': the trash and the session store are on different volumes')
      if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES' && code !== 'ENOTEMPTY') throw error
      await delay(RENAME_DELAY_MS * (attempt + 1))
    }
  }
  throw fail('rename-failed', 'could not move ' + from + ': ' + String(last?.message ?? last))
}

/* ---------------------------------------------------------------- discovery */

/**
 * Every session id the persistence layer can still see. Presence is a disk
 * fact, so the catalog rows it does not cover are exactly the rows a delete
 * must handle as tombstones.
 */
async function presentIds(ctx) {
  try {
    const snapshots = await ctx.get('sessionPersistence').list()
    const ids = new Set()
    for (const snapshot of snapshots) {
      const id = snapshot?.header?.id ?? snapshot?.id
      if (typeof id === 'string') ids.add(id)
    }
    return ids
  } catch (error) {
    ctx.logger?.debug?.('subagent-delete: could not list stored sessions: ' + String(error?.message ?? error))
    return undefined
  }
}

/** Descendant rows of one parent, or [] when its catalog cannot be read. */
async function listRows(ctx, parentId) {
  try {
    const rows = await ctx.subagents.listDescendants(parentId)
    return rows
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: could not read the catalog of ' + parentId + ': ' + String(error?.message ?? error))
    return []
  }
}

/** The target row plus every row below it, matched through parent links. */
function subtreeOf(rows, childId) {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const isBelow = (row) => {
    let current = row
    for (let guard = 0; guard < 256 && current !== undefined; guard += 1) {
      if (current.parentId === childId) return true
      current = byId.get(current.parentId)
    }
    return false
  }
  const result = []
  const self = byId.get(childId)
  if (self !== undefined) result.push(self)
  for (const row of rows) {
    if (row.id === childId) continue
    if (isBelow(row)) result.push(row)
  }
  return result
}

function labelOf(row) {
  if (row === undefined) return undefined
  if (typeof row.label === 'string' && row.label !== '') return row.label
  if (typeof row.name === 'string' && row.name !== '') return row.name
  return undefined
}

/* ------------------------------------------------------------------ reading */

async function readJson(request) {
  let text
  try {
    text = await request.text()
  } catch {
    return {}
  }
  if (typeof text !== 'string' || text.trim() === '') return {}
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw fail('bad-request', 'the request body is not valid JSON')
  }
  return value !== null && typeof value === 'object' ? value : {}
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
    },
  })
}

function failureOf(error) {
  if (error instanceof RouteError) return { ok: false, code: error.code, message: error.message }
  return { ok: false, code: 'internal', message: String(error?.message ?? error) }
}

function requireId(body, field) {
  const value = body[field]
  if (typeof value !== 'string' || value.trim() === '') {
    throw fail('bad-request', field + ' is required and must be a non-empty string')
  }
  return value.trim()
}

/* ------------------------------------------------------------------- delete */

/**
 * Validate, then move. Everything before step 6 is read-only, so a refusal
 * leaves both the session store and the trash byte-identical.
 */
function topRows(rows) {
  return rows.filter((row) => row.depth === 1 && (row.kind === 'child' || row.kind === 'diagnostic'))
}

function isRunning(ctx, id) {
  return ctx.agents.get(id)?.status === 'running'
}

function rootLabel(rows, id) {
  const row = rows.find((entry) => entry.id === id)
  return row === undefined ? id : labelOf(row)
}

/** Flatten the selected roots into every descendant that still has a row. */
async function targetsFromRows(ctx, rows, rootIds) {
  const persistence = ctx.get('sessionPersistence')
  const targets = []
  const seen = new Set()
  for (const rootId of rootIds) {
    for (const row of subtreeOf(rows, rootId)) {
      if (seen.has(row.id)) continue
      seen.add(row.id)
      targets.push({ id: row.id, row, snapshot: await persistence.stat(row.id) })
    }
  }
  return targets
}

function preflightHandles(ctx, handles, targets) {
  for (const target of targets) {
    if (ctx.sessions.get(target.id) === undefined) continue
    if (!handles.known(target.id)) {
      throw fail(
        'child-resident',
        'subagent ' + target.id + ' is still resident in memory but this plugin holds no handle for it ' +
          '(it was loaded before the plugin). Restart the host and retry. Nothing was moved',
      )
    }
  }
}

/**
 * The single commit path shared by the one-row tool and every batch mode.
 * Callers have already chosen the targets and quiesced anything they intend to
 * interrupt; this function only re-checks, releases handles and moves files.
 */
async function commitDeletion(ctx, settings, book, handles, parentId, targets, meta) {
  for (const target of targets) {
    if (isRunning(ctx, target.id)) {
      throw fail('child-running', 'subagent ' + target.id + ' is running; stop it before deleting. Nothing was changed')
    }
  }
  preflightHandles(ctx, handles, targets)
  for (const target of targets) {
    if (ctx.sessions.get(target.id) === undefined) continue
    await handles.dispose(target.id)
    if (ctx.sessions.get(target.id) !== undefined) {
      throw fail('child-resident', 'subagent ' + target.id + ' is still resident after being released. Nothing was changed')
    }
  }

  const entryId = Date.now().toString(36) + '-' + randomBytes(4).toString('hex')
  const entryDir = join(settings.trashRoot, entryId)
  await mkdir(join(entryDir, 'sessions'), { recursive: true })
  const scopeId = await resolveScopeId(ctx, ctx.get('sessionPersistence'), parentId)

  const items = []
  const moved = []
  const deletedAt = Date.now()
  try {
    for (const target of targets) {
      const location = target.snapshot?.location
      const logPath = location?.path
      if (typeof logPath !== 'string' || !isAbsolute(logPath)) {
        // No directory to move: either a ghost row (its files are already
        // gone) or a persistence backend that reports no location. Either way
        // the row is tombstoned, and restore only has to drop the tombstone.
        items.push({ childId: target.id, originalDir: undefined, projcachePath: undefined, moved: false })
        continue
      }
      const originalDir = dirname(logPath)
      const destination = join(entryDir, 'sessions', target.id)
      await renameWithRetry(originalDir, destination)
      moved.push({ from: originalDir, to: destination })
      items.push({ childId: target.id, originalDir, projcachePath: undefined, moved: true })
    }

    for (const item of items) {
      const source = join(settings.projcacheDir, item.childId + '.json')
      const destination = join(entryDir, 'projcache', item.childId + '.json')
      try {
        await mkdir(dirname(destination), { recursive: true })
        await renameWithRetry(source, destination)
        item.projcachePath = source
      } catch (error) {
        if (error instanceof RouteError && error.code === 'cross-device') throw error
        ctx.logger?.debug?.('subagent-delete: no projection cache moved for ' + item.childId + ': ' + String(error?.message ?? error))
      }
    }

    const manifest = {
      version: MANIFEST_VERSION,
      entryId,
      parentId,
      scopeId,
      childIds: items.map((item) => item.childId),
      label: meta.label,
      name: meta.name,
      deletedAt,
      items,
    }
    await writeFile(join(entryDir, MANIFEST_NAME), JSON.stringify(manifest, null, 2) + String.fromCharCode(10), 'utf8')
  } catch (error) {
    for (const step of [...moved].reverse()) {
      try {
        await mkdir(dirname(step.from), { recursive: true })
        await rename(step.to, step.from)
      } catch (rollbackError) {
        ctx.logger?.warn?.('subagent-delete: rollback failed for ' + step.from + ': ' + String(rollbackError?.message ?? rollbackError))
      }
    }
    try {
      await rm(entryDir, { recursive: true, force: true })
    } catch {}
    throw error
  }

  for (const item of items) {
    book.map.set(item.childId, { entryId, parentId, scopeId, deletedAt, permanent: false })
  }
  try {
    await persistBook(book)
  } catch (error) {
    // The manifest on disk is itself authoritative on the next hydrate, so a
    // failed ledger write never makes the deletion look undone in this run.
    ctx.logger?.warn?.('subagent-delete: tombstone ledger write failed: ' + String(error?.message ?? error))
  }

  for (const item of items) {
    try {
      ctx.emit('api-session/removed', item.childId)
    } catch (error) {
      ctx.logger?.debug?.('subagent-delete: api-session/removed was not delivered: ' + String(error?.message ?? error))
    }
  }

  return { ok: true, entryId, childIds: items.map((item) => item.childId), parentId, scopeId }
}

async function deleteSubagent(ctx, settings, book, handles, options) {
  return enqueueBook(book, async () => {
    await book.ready
    const childId = options.childId
    const persistence = ctx.get('sessionPersistence')
    const snapshot = await persistence.stat(childId)
    // A catalog row can outlive its session directory: the parent log is
    // append-only, so the row is permanent even after the files are gone. Such
    // a "ghost" is still counted by the header, so it is deleted the same way,
    // minus the file move — the caller supplies the parent, which is the only
    // place the row survives.
    let parentId
    if (snapshot === undefined) {
      const supplied = typeof options.parentId === 'string' ? options.parentId.trim() : ''
      if (supplied === '') {
        throw fail(
          'not-found',
          'session ' + childId + ' has no stored session directory; pass parentId to drop its catalog row instead',
        )
      }
      parentId = supplied
    } else {
      const header = snapshot.header ?? {}
      parentId = typeof header.parentSession === 'string' ? header.parentSession : undefined
      if (parentId === undefined || header.origin !== 'subagent') {
        throw fail('not-a-subagent', 'session ' + childId + ' is not a subagent; only child sessions can be deleted')
      }
    }

    const rows = await listRows(ctx, parentId)
    const subtree = subtreeOf(rows, childId)
    const selfRow = subtree.find((row) => row.id === childId)
    if (selfRow === undefined) {
      throw fail('not-found', 'subagent ' + childId + ' is not a child of session ' + parentId)
    }
    const descendants = subtree.filter((row) => row.id !== childId)
    if (descendants.length > 0 && options.cascade !== true) {
      throw fail(
        'has-children',
        'subagent ' + childId + ' still owns ' + String(descendants.length) + ' descendant(s) (' +
          descendants.map((row) => row.id).join(', ') + '); pass cascade to delete the whole subtree',
      )
    }

    const targets = []
    for (const row of [childId, ...descendants.map((entry) => entry.id)]) {
      // A descendant whose files are already gone is a ghost too: it still
      // needs a tombstone, so it joins the entry with moved: false.
      const targetSnapshot = row === childId ? snapshot : await persistence.stat(row)
      targets.push({ id: row, snapshot: targetSnapshot })
    }
    for (const target of targets) {
      if (isRunning(ctx, target.id)) {
        throw fail('child-running', 'subagent ' + target.id + ' is running; stop it before deleting. Nothing was changed')
      }
    }
    preflightHandles(ctx, handles, targets)
    if (options.dryRun === true) {
      // No entryId here on purpose: a dry run creates no trash entry, and an
      // explicit `entryId: undefined` is not lossless JSON, which the host
      // rejects when the value travels back through a tool result.
      return { ok: true, dryRun: true, childIds: targets.map((target) => target.id), parentId }
    }
    return commitDeletion(ctx, settings, book, handles, parentId, targets, {
      label: labelOf(selfRow),
      name: typeof selfRow?.name === 'string' ? selfRow.name : undefined,
    })
  })
}

/**
 * Batch deletion. selected = each chosen row plus its whole subtree as one
 * trash entry. inactive = every subtree with no running member; a subtree that
 * contains one is skipped whole. all = interrupt running members leaf-first,
 * wait until the tree is quiet, then delete everything that is left.
 */
async function deleteBatch(ctx, settings, book, handles, options) {
  return enqueueBook(book, async () => {
    await book.ready
    const parentId = options.parentId
    const mode = options.mode
    if (mode !== 'selected' && mode !== 'inactive' && mode !== 'all') {
      throw fail('bad-request', 'mode must be selected, inactive or all')
    }
    const dryRun = options.dryRun === true
    let rows = await listRows(ctx, parentId)
    let top = topRows(rows)

    if (mode === 'selected') {
      const requested = Array.isArray(options.childIds) ? options.childIds : []
      const roots = []
      for (const raw of requested) {
        if (typeof raw !== 'string' || raw.trim() === '') throw fail('bad-request', 'childIds must contain session ids')
        const id = raw.trim()
        if (!roots.includes(id)) roots.push(id)
      }
      if (roots.length === 0) throw fail('bad-request', 'childIds must not be empty')
      for (const id of roots) {
        if (!top.some((row) => row.id === id)) {
          throw fail('not-found', 'subagent ' + id + ' is not a direct child of session ' + parentId + '. Nothing was changed')
        }
      }
      const targets = await targetsFromRows(ctx, rows, roots)
      for (const target of targets) {
        if (isRunning(ctx, target.id)) {
          throw fail('child-running', 'subagent ' + target.id + ' is running; nothing was changed. Use "delete all" to stop running subagents first')
        }
      }
      preflightHandles(ctx, handles, targets)
      const labels = roots.map((id) => rootLabel(rows, id))
      if (dryRun) return { ok: true, dryRun: true, parentId, childIds: targets.map((target) => target.id), skipped: [] }
      if (targets.length === 0) return { ok: true, parentId, childIds: [], skipped: [] }
      return commitDeletion(ctx, settings, book, handles, parentId, targets, { label: labels.join('、') })
    }

    if (mode === 'inactive') {
      const roots = []
      const skipped = []
      for (const row of top) {
        const subtree = subtreeOf(rows, row.id)
        const busy = subtree.find((entry) => isRunning(ctx, entry.id))
        if (busy === undefined) roots.push(row.id)
        else skipped.push({ id: row.id, label: labelOf(row), runningId: busy.id })
      }
      const targets = await targetsFromRows(ctx, rows, roots)
      if (dryRun) {
        return { ok: true, dryRun: true, parentId, childIds: targets.map((target) => target.id), skipped }
      }
      if (targets.length === 0) return { ok: true, parentId, childIds: [], skipped }
      const result = await commitDeletion(ctx, settings, book, handles, parentId, targets, {
        label: roots.map((id) => rootLabel(rows, id)).join('、'),
      })
      return { ...result, skipped }
    }

    // mode === 'all'
    if (options.interruptRunning !== true) {
      const targets = await targetsFromRows(ctx, rows, top.map((row) => row.id))
      for (const target of targets) {
        if (isRunning(ctx, target.id)) {
          throw fail('child-running', 'subagent ' + target.id + ' is running; pass interruptRunning to stop it first. Nothing was changed')
        }
      }
      preflightHandles(ctx, handles, targets)
      if (dryRun) return { ok: true, dryRun: true, parentId, childIds: targets.map((target) => target.id), skipped: [] }
      if (targets.length === 0) return { ok: true, parentId, childIds: [], skipped: [] }
      return commitDeletion(ctx, settings, book, handles, parentId, targets, {
        label: top.map((row) => labelOf(row)).join('、'),
      })
    }

    if (dryRun) {
      const targets = await targetsFromRows(ctx, rows, top.map((row) => row.id))
      return {
        ok: true,
        dryRun: true,
        parentId,
        childIds: targets.map((target) => target.id),
        skipped: targets.filter((target) => isRunning(ctx, target.id)).map((target) => target.id),
      }
    }

    const deadline = Date.now() + INTERRUPT_TIMEOUT_MS
    const lastAttempt = new Map()
    let roots = []
    let targets = []
    for (;;) {
      rows = await listRows(ctx, parentId)
      top = topRows(rows)
      roots = top.map((row) => row.id)
      targets = await targetsFromRows(ctx, rows, roots)
      const running = targets.filter((target) => isRunning(ctx, target.id))
      if (running.length === 0) break
      if (Date.now() >= deadline) {
        throw fail(
          'interrupt-timeout',
          'subagents did not stop within ' + String(Math.round(INTERRUPT_TIMEOUT_MS / 1000)) + 's (' +
            running.map((target) => target.id).join(', ') + '). Nothing was moved',
        )
      }
      // Deepest first: a leaf stops without a chance to respawn; a parent
      // interrupted first would be free to leave fresh children behind.
      running.sort((left, right) => (right.row.depth ?? 0) - (left.row.depth ?? 0))
      for (const target of running) {
        const now = Date.now()
        const previous = lastAttempt.get(target.id)
        if (previous !== undefined && now - previous < 1000) continue
        lastAttempt.set(target.id, now)
        try {
          await ctx.subagents.interrupt(target.id, { kind: 'user' })
        } catch (error) {
          ctx.logger?.debug?.('subagent-delete: interrupt(' + target.id + ') failed: ' + String(error?.message ?? error))
        }
      }
      await delay(Math.max(1, Math.min(INTERRUPT_POLL_MS, deadline - Date.now())))
    }

    // Re-read once more after the last wait so descendants spawned while a
    // parent was winding down are part of the same trash entry.
    rows = await listRows(ctx, parentId)
    top = topRows(rows)
    roots = top.map((row) => row.id)
    targets = await targetsFromRows(ctx, rows, roots)
    for (const target of targets) {
      if (isRunning(ctx, target.id)) {
        throw fail('child-running', 'subagent ' + target.id + ' became active while the batch was being prepared. Nothing was moved')
      }
    }
    preflightHandles(ctx, handles, targets)
    if (targets.length === 0) return { ok: true, parentId, childIds: [], skipped: [] }
    return commitDeletion(ctx, settings, book, handles, parentId, targets, {
      label: top.map((row) => labelOf(row)).join('、'),
    })
  })
}

/* ------------------------------------------------------------ restore/purge */

async function restoreEntry(ctx, settings, book, entryId) {
  return enqueueBook(book, async () => {
    await book.ready
    const manifest = await readManifest(settings, entryId)
    if (manifest === undefined) throw fail('not-found', 'trash entry ' + entryId + ' does not exist')
    const entryDir = entryDirOf(settings, entryId)
    const failures = []
    for (const item of manifest.items) {
      if (item.moved === false || item.originalDir === undefined) continue
      const source = join(entryDir, 'sessions', item.childId)
      // A restore that failed halfway may already have moved this directory
      // back. Treat "source gone, destination present" as that earlier move
      // so retrying the entry finishes the rest instead of failing on ENOENT.
      if (await pathExists(source)) {
        try {
          await mkdir(dirname(item.originalDir), { recursive: true })
          await renameWithRetry(source, item.originalDir)
        } catch (error) {
          failures.push(item.childId + ': ' + String(error?.message ?? error))
          continue
        }
      } else if (!(await pathExists(item.originalDir))) {
        failures.push(item.childId + ': neither the trash copy nor the original session directory exists')
        continue
      }
      if (item.projcachePath !== undefined) {
        try {
          const cached = join(entryDir, 'projcache', item.childId + '.json')
          if (await pathExists(cached)) {
            await mkdir(dirname(item.projcachePath), { recursive: true })
            await rename(cached, item.projcachePath)
          }
        } catch (error) {
          ctx.logger?.debug?.('subagent-delete: projection cache not restored for ' + item.childId + ': ' + String(error?.message ?? error))
        }
      }
    }
    if (failures.length > 0) {
      throw fail('rename-failed', 'some sessions could not be restored: ' + failures.join('; '))
    }
    await rm(entryDir, { recursive: true, force: true })
    for (const item of manifest.items) {
      const record = book.map.get(item.childId)
      if (record !== undefined && record.entryId === entryId) book.map.delete(item.childId)
    }
    await persistBook(book)
    return { ok: true, childIds: manifest.items.map((item) => item.childId), parentId: manifest.parentId }
  })
}

/**
 * Purging removes the files but makes every id a permanent tombstone first.
 * The ledger write must land before the first rm: once the manifest is gone it
 * is the only record that keeps the append-only catalog rows hidden.
 */
async function purgeEntries(ctx, settings, book, entryIds) {
  return enqueueBook(book, async () => {
    await book.ready
    const unique = []
    for (const id of entryIds) {
      if (typeof id !== 'string' || !ENTRY_ID_RE.test(id)) throw fail('bad-request', 'invalid trash entry id: ' + String(id))
      if (!unique.includes(id)) unique.push(id)
    }
    if (unique.length === 0) throw fail('bad-request', 'entryIds must not be empty')
    const manifests = []
    for (const entryId of unique) {
      const manifest = await readManifest(settings, entryId)
      if (manifest === undefined) throw fail('not-found', 'trash entry ' + entryId + ' does not exist. Nothing was deleted')
      manifests.push(manifest)
    }
    let changed = false
    for (const manifest of manifests) {
      for (const childId of manifest.childIds) {
        const record = book.map.get(childId)
        if (record === undefined) {
          book.map.set(childId, {
            entryId: manifest.entryId,
            parentId: manifest.parentId,
            scopeId: manifest.scopeId,
            deletedAt: manifest.deletedAt,
            permanent: true,
          })
          changed = true
        } else if (record.permanent !== true) {
          record.permanent = true
          changed = true
        }
      }
    }
    if (changed) await persistBook(book)
    const purged = []
    const failed = []
    const childIds = []
    for (const manifest of manifests) {
      try {
        await rm(entryDirOf(settings, manifest.entryId), { recursive: true, force: true, maxRetries: 3, retryDelay: 80 })
        purged.push(manifest.entryId)
        childIds.push(...manifest.childIds)
      } catch (error) {
        failed.push({ entryId: manifest.entryId, message: String(error?.message ?? error) })
      }
    }
    return { ok: true, purged, childIds, failed }
  })
}

async function purgeEntry(ctx, settings, book, entryId) {
  const result = await purgeEntries(ctx, settings, book, [entryId])
  if (result.failed.length > 0) throw fail('purge-failed', 'could not purge ' + entryId + ': ' + result.failed[0].message)
  return { ok: true, childIds: result.childIds }
}

/* -------------------------------------------------------------------- routes */

async function handleState(ctx, settings, handles, book) {
  return enqueueBook(book, async () => {
    await book.ready
    // headerMode travels with the tombstone list for diagnostics only: the
    // browser half always uses the additive seat and never shadows the shipped cell.
    const trash = await withScopeIds(ctx, await listTrash(settings))
    return {
      ok: true,
      headerMode: settings.headerMode,
      trash,
      tombstones: [...book.map.keys()],
    }
  })
}

async function handleList(ctx, settings, handles, book, body) {
  const parentId = requireId(body, 'parentId')
  const rows = await listRows(ctx, parentId)
  const trash = await withScopeIds(ctx, await listTrash(settings))
  const deleted = new Map()
  for (const [childId, record] of book.map) deleted.set(childId, record.entryId)
  const present = await presentIds(ctx)
  const children = rows
    .filter((row) => row.depth === 1 && (row.kind === 'child' || row.kind === 'diagnostic'))
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      // A diagnostic row is a catalog row whose session could not be read;
      // it has no name, label or mode, and deleting it only tombstones.
      reason: row.kind === 'diagnostic' ? row.reason : undefined,
      name: typeof row.name === 'string' ? row.name : undefined,
      label: labelOf(row),
      mode: row.mode,
      activity: row.activity,
      hasChildren: row.hasChildren === true,
      deleted: deleted.has(row.id),
      // false = the catalog still names it but the session files are gone.
      // Deleting such a row only writes a tombstone; there is nothing to move.
      present: present === undefined ? undefined : present.has(row.id),
    }))
  return {
    ok: true,
    parentId,
    children,
    // The whole tree, not just the direct children: a caller that wants to
    // know whether anything sits below a row reads these two numbers.
    descendants: rows.filter((row) => row.kind === 'child').length,
    diagnostics: rows.filter((row) => row.kind === 'diagnostic').length,
    trash: trash.filter((entry) => (entry.scopeId ?? entry.parentId) === parentId),
  }
}

async function handleDelete(ctx, settings, handles, book, body) {
  const childId = requireId(body, 'childId')
  return deleteSubagent(ctx, settings, book, handles, {
    childId,
    parentId: typeof body.parentId === 'string' ? body.parentId : undefined,
    cascade: body.cascade === true,
    dryRun: body.dryRun === true,
  })
}

async function handleDeleteBatch(ctx, settings, handles, book, body) {
  const parentId = requireId(body, 'parentId')
  return deleteBatch(ctx, settings, book, handles, {
    parentId,
    mode: typeof body.mode === 'string' ? body.mode : 'selected',
    childIds: Array.isArray(body.childIds) ? body.childIds : undefined,
    interruptRunning: body.interruptRunning === true,
    dryRun: body.dryRun === true,
  })
}

async function handleRestore(ctx, settings, handles, book, body) {
  return restoreEntry(ctx, settings, book, requireId(body, 'entryId'))
}

async function handlePurge(ctx, settings, handles, book, body) {
  return purgeEntry(ctx, settings, book, requireId(body, 'entryId'))
}

async function handlePurgeBatch(ctx, settings, handles, book, body) {
  if (!Array.isArray(body.entryIds)) throw fail('bad-request', 'entryIds must be an array')
  return purgeEntries(ctx, settings, book, body.entryIds)
}

async function handlePurgeAll(ctx, settings, handles, book) {
  const entries = await listTrash(settings)
  if (entries.length === 0) return { ok: true, purged: [], childIds: [], failed: [] }
  return purgeEntries(ctx, settings, book, entries.map((entry) => entry.entryId))
}

function registerRoutes(ctx, settings, handles, book) {
  const connection = ctx.get('connection')
  const fetchService = connection?.fetch
  if (fetchService === undefined || typeof fetchService.register !== 'function') {
    ctx.logger?.warn?.('subagent-delete: connection.fetch.register is unavailable; the browser half has no data source')
    return
  }
  const table = [
    ['/state', handleState],
    ['/list', handleList],
    ['/delete', handleDelete],
    ['/delete-batch', handleDeleteBatch],
    ['/restore', handleRestore],
    ['/purge', handlePurge],
    ['/purge-batch', handlePurgeBatch],
    ['/purge-all', handlePurgeAll],
  ]
  for (const [suffix, handler] of table) {
    try {
      fetchService.register({
        path: ROUTE_PREFIX + suffix,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async (request) => {
          try {
            const body = await readJson(request)
            return jsonResponse(200, await handler(ctx, settings, handles, book, body))
          } catch (error) {
            return jsonResponse(200, failureOf(error))
          }
        },
      })
    } catch (error) {
      ctx.logger?.warn?.('subagent-delete: could not register ' + ROUTE_PREFIX + suffix + ': ' + String(error?.message ?? error))
    }
  }
}

/* ---------------------------------------------------------------------- tool */

const TOOL_RESULT = {
  type: 'object',
  additionalProperties: false,
  required: ['ok'],
  properties: {
    ok: { type: 'boolean' },
    dryRun: { type: 'boolean' },
    entryId: { type: 'string' },
    parentId: { type: 'string' },
    deleted: { type: 'array', items: { type: 'string' } },
    refused: {
      type: 'object',
      additionalProperties: false,
      required: ['code', 'message'],
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
      },
    },
  },
}

/**
 * Resolve the `name` argument the way the tool description promises: relative
 * to the calling agent. The host's resolveName() only accepts names from the
 * tree root (plus `lead` and raw Session ids), so a short name like `worker`
 * handed to it by a nested caller would come back unchanged and be looked up
 * as an id. Try the caller-relative address first, then the root-relative
 * form for callers that already passed a full path.
 */
async function resolveCallerRelativeName(ctx, caller, name, signal) {
  let self
  try {
    self = ctx.subagents.namesOf?.(caller)?.self
  } catch (error) {
    ctx.logger?.debug?.('subagent-delete: could not read the caller name: ' + String(error?.message ?? error))
  }
  const candidates = []
  if (typeof self === 'string' && self !== '' && self !== 'lead') candidates.push(self + '/' + name)
  candidates.push(name)
  for (const candidate of new Set(candidates)) {
    let resolved
    try {
      resolved = await ctx.subagents.resolveName(caller, candidate, signal)
    } catch (error) {
      if (error?.code === 'AGENT_NAME_NOT_FOUND') continue
      throw error
    }
    // resolveName returns a single unrecognised token unchanged: it treats it
    // as a possible Session id. Only a changed value is a name that resolved.
    if (typeof resolved === 'string' && resolved !== candidate) return resolved
  }
  const where = typeof self === 'string' && self !== '' ? ' below ' + self : ''
  throw fail('not-found', 'subagent "' + name + '" was not found' + where + '; use list_subagents to see the names')
}

function registerTool(ctx, settings, handles, book) {
  const tools = ctx.get('tools')
  if (tools === undefined || typeof tools.register !== 'function') {
    ctx.logger?.warn?.('subagent-delete: the tools service is unavailable; delete_subagent was not registered')
    return
  }
  tools.register({
    name: 'delete_subagent',
    description:
      'Delete ONE subagent (a child session) by moving its session directory into the recoverable trash, ' +
      'so the conversation header stops counting it. A running subagent, or one this host loaded before the ' +
      'plugin, is refused with nothing changed. Use sessionId or name; pass cascade to take the whole subtree. ' +
      'dryRun reports what would be deleted without touching the disk.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        sessionId: { type: 'string', description: 'Session id of the subagent to delete.' },
        name: { type: 'string', description: 'Agent name of the subagent, relative to the calling agent.' },
        parentId: {
          type: 'string',
          description:
            'Parent session id. Only needed for a catalog row whose session files are already gone, ' +
            'where the row itself is the whole record.',
        },
        cascade: {
          type: 'boolean',
          description: 'Also delete every descendant of the target. Without it a target that still owns children is refused.',
        },
        dryRun: { type: 'boolean', description: 'Only validate and report; never touch the disk.' },
      },
    },
    output: {
      schema: TOOL_RESULT,
      render: (args, value) => {
        if (value?.ok === false) {
          return [{ type: 'text', text: 'delete_subagent refused (' + value.refused.code + '): ' + value.refused.message }]
        }
        const ids = Array.isArray(value?.deleted) ? value.deleted : []
        if (value?.dryRun === true) {
          return [{ type: 'text', text: 'delete_subagent dry run: would delete ' + ids.join(', ') }]
        }
        return [{ type: 'text', text: 'deleted ' + ids.join(', ') + ' (trash entry ' + String(value?.entryId) + ')' }]
      },
    },
    async execute(args, exec) {
      try {
        let childId = typeof args.sessionId === 'string' ? args.sessionId.trim() : ''
        if (childId === '') {
          const name = typeof args.name === 'string' ? args.name.trim() : ''
          if (name === '') throw fail('bad-request', 'delete_subagent needs sessionId or name')
          const caller = exec?.agent
          if (caller === undefined) throw fail('bad-request', 'delete_subagent with name requires a calling agent')
          childId = await resolveCallerRelativeName(ctx, caller, name, exec.signal)
        }
        const result = await deleteSubagent(ctx, settings, book, handles, {
          childId,
          parentId: typeof args.parentId === 'string' ? args.parentId.trim() : undefined,
          cascade: args.cascade === true,
          dryRun: args.dryRun === true,
        })
        // Optional fields are attached only when they hold a real value: a key
        // present with an undefined value is not lossless JSON and the host
        // refuses the whole tool result for it.
        const value = {
          ok: true,
          dryRun: result.dryRun === true,
          deleted: result.childIds,
        }
        if (typeof result.entryId === 'string') value.entryId = result.entryId
        if (typeof result.parentId === 'string') value.parentId = result.parentId
        return value
      } catch (error) {
        // failureOf() speaks the route envelope, which carries its own `ok`.
        // The tool result already has one, and TOOL_RESULT.refused declares
        // only code and message, so the extra key is dropped here.
        const failure = failureOf(error)
        return { ok: false, refused: { code: failure.code, message: failure.message } }
      }
    },
  })
}

/* --------------------------------------------------------------------- apply */

export function apply(ctx, config) {
  const settings = normalizeConfig(config)
  const book = createBook(settings)
  try {
    installVisibility(ctx, book)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: visibility wrapper failed: ' + String(error?.message ?? error))
  }
  let handles = { known: () => false, dispose: async () => false }
  try {
    handles = captureAgentHandles(ctx)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: agent handle capture failed: ' + String(error?.message ?? error))
  }
  try {
    registerRoutes(ctx, settings, handles, book)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: route registration failed: ' + String(error?.message ?? error))
  }
  try {
    registerTool(ctx, settings, handles, book)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: tool registration failed: ' + String(error?.message ?? error))
  }
}
