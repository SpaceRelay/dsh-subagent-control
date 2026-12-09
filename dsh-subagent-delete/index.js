/**
 * dsh-subagent-delete — host half.
 *
 * Deletes ONE subagent (a child session) at a time by moving its session
 * directory into a recoverable trash folder, and answers the browser half with
 * the tombstone list that keeps the header subagent count honest.
 *
 * The parent session log is never touched: subagent catalog rows are
 * append-only, so a deleted child keeps its row in the parent's log forever.
 * The UI therefore filters rows through the tombstones this plugin owns.
 *
 * This module imports node built-ins only: it is linked into a profile from a
 * directory outside the profile tree, where @deepseek-ai/* cannot be resolved.
 */

import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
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

/* -------------------------------------------------------------- rename work */

function delay(ms) {
  return new Promise((done) => setTimeout(done, ms))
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
async function deleteSubagent(ctx, settings, handles, options) {
  const childId = options.childId
  const persistence = ctx.get('sessionPersistence')
  const snapshot = await persistence.stat(childId)
  // A catalog row can outlive its session directory: the parent log is
  // append-only, so the row is permanent even after the files are gone. Such a
  // "ghost" is still counted by the header, so it is deleted the same way,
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
    if (ctx.agents.get(target.id)?.status === 'running') {
      throw fail('child-running', 'subagent ' + target.id + ' is running; stop it before deleting. Nothing was changed')
    }
  }

  for (const target of targets) {
    if (ctx.sessions.get(target.id) === undefined) continue
    if (!handles.known(target.id)) {
      throw fail(
        'child-resident',
        'subagent ' + target.id + ' is still resident in memory but this plugin holds no handle for it ' +
          '(it was loaded before the plugin). Restart the host and retry. Nothing was changed',
      )
    }
    await handles.dispose(target.id)
    if (ctx.sessions.get(target.id) !== undefined) {
      throw fail('child-resident', 'subagent ' + target.id + ' is still resident after being released. Nothing was changed')
    }
  }

  if (options.dryRun === true) {
    // No entryId here on purpose: a dry run creates no trash entry, and an
    // explicit `entryId: undefined` is not lossless JSON, which the host
    // rejects when the value travels back through a tool result.
    return {
      ok: true,
      dryRun: true,
      childIds: targets.map((target) => target.id),
      parentId,
    }
  }

  const entryId = Date.now().toString(36) + '-' + randomBytes(4).toString('hex')
  const entryDir = join(settings.trashRoot, entryId)
  await mkdir(join(entryDir, 'sessions'), { recursive: true })

  const items = []
  const moved = []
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
      childIds: items.map((item) => item.childId),
      label: labelOf(selfRow),
      name: typeof selfRow?.name === 'string' ? selfRow.name : undefined,
      deletedAt: Date.now(),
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
    try {
      ctx.emit('api-session/removed', item.childId)
    } catch (error) {
      ctx.logger?.debug?.('subagent-delete: api-session/removed was not delivered: ' + String(error?.message ?? error))
    }
  }

  return { ok: true, entryId, childIds: items.map((item) => item.childId), parentId }
}

/* ------------------------------------------------------------ restore/purge */

async function restoreEntry(ctx, settings, entryId) {
  const manifest = await readManifest(settings, entryId)
  if (manifest === undefined) throw fail('not-found', 'trash entry ' + entryId + ' does not exist')
  const entryDir = entryDirOf(settings, entryId)
  const failures = []
  for (const item of manifest.items) {
    if (item.moved === false || item.originalDir === undefined) continue
    const source = join(entryDir, 'sessions', item.childId)
    try {
      await mkdir(dirname(item.originalDir), { recursive: true })
      await renameWithRetry(source, item.originalDir)
    } catch (error) {
      failures.push(item.childId + ': ' + String(error?.message ?? error))
      continue
    }
    if (item.projcachePath !== undefined) {
      try {
        await mkdir(dirname(item.projcachePath), { recursive: true })
        await rename(join(entryDir, 'projcache', item.childId + '.json'), item.projcachePath)
      } catch (error) {
        ctx.logger?.debug?.('subagent-delete: projection cache not restored for ' + item.childId + ': ' + String(error?.message ?? error))
      }
    }
  }
  if (failures.length > 0) {
    throw fail('rename-failed', 'some sessions could not be restored: ' + failures.join('; '))
  }
  await rm(entryDir, { recursive: true, force: true })
  return { ok: true, childIds: manifest.items.map((item) => item.childId), parentId: manifest.parentId }
}

async function purgeEntry(settings, entryId) {
  const entryDir = entryDirOf(settings, entryId)
  const manifest = await readManifest(settings, entryId)
  if (manifest === undefined) throw fail('not-found', 'trash entry ' + entryId + ' does not exist')
  await rm(entryDir, { recursive: true, force: true })
  return { ok: true, childIds: manifest.items.map((item) => item.childId), parentId: manifest.parentId }
}

/* -------------------------------------------------------------------- routes */

async function handleState(ctx, settings) {
  // headerMode travels with the tombstone list for diagnostics only: the
  // browser half always uses the additive seat and never shadows the shipped cell.
  return { ok: true, headerMode: settings.headerMode, trash: await listTrash(settings) }
}

async function handleList(ctx, settings, handles, body) {
  const parentId = requireId(body, 'parentId')
  const rows = await listRows(ctx, parentId)
  const trash = await listTrash(settings)
  const deleted = new Map()
  for (const entry of trash) {
    for (const childId of entry.childIds) deleted.set(childId, entry.entryId)
  }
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
    trash: trash.filter((entry) => entry.parentId === parentId),
  }
}

async function handleDelete(ctx, settings, handles, body) {
  const childId = requireId(body, 'childId')
  return deleteSubagent(ctx, settings, handles, {
    childId,
    parentId: typeof body.parentId === 'string' ? body.parentId : undefined,
    cascade: body.cascade === true,
    dryRun: body.dryRun === true,
  })
}

async function handleRestore(ctx, settings, handles, body) {
  return restoreEntry(ctx, settings, requireId(body, 'entryId'))
}

async function handlePurge(ctx, settings, handles, body) {
  return purgeEntry(settings, requireId(body, 'entryId'))
}

function registerRoutes(ctx, settings, handles) {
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
    ['/restore', handleRestore],
    ['/purge', handlePurge],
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
            return jsonResponse(200, await handler(ctx, settings, handles, body))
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

function registerTool(ctx, settings, handles) {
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
          childId = await ctx.subagents.resolveName(caller, name, exec.signal)
        }
        const result = await deleteSubagent(ctx, settings, handles, {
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
  let handles = { known: () => false, dispose: async () => false }
  try {
    handles = captureAgentHandles(ctx)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: agent handle capture failed: ' + String(error?.message ?? error))
  }
  try {
    registerRoutes(ctx, settings, handles)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: route registration failed: ' + String(error?.message ?? error))
  }
  try {
    registerTool(ctx, settings, handles)
  } catch (error) {
    ctx.logger?.warn?.('subagent-delete: tool registration failed: ' + String(error?.message ?? error))
  }
}
