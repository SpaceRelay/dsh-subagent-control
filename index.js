/**
 * Subagent control tools.
 *
 * The Harness ships `list_agents` / `send_message` / `wait_agent`, and those are
 * the tools to prefer: `list_agents` reports the whole tree from the root with
 * path names, and `send_message` reaches any agent in the same tree. This plugin
 * keeps four tools of its own for the gaps those leave:
 *
 * - `list_subagents` filters instead of listing everything, so a caller can ask
 *   for just its direct children, and it shows the name a caller can address.
 * - `interrupt_subagent` fills the hole left by the shipped `interrupt_agent`,
 *   which is disabled by default in the base profile, and reports what it found
 *   instead of claiming success unconditionally.
 * - `redirect_subagent` stops a subagent's current turn and hands it the new
 *   instruction in one call, so the window between stop and re-task is closed.
 * - `send_subagent_message` reports whether the message was actually picked up,
 *   which the shipped `send_message` cannot say.
 *
 * As of DSH 0.2.2 the Agent Team plugin no longer registers tools with the shipped
 * names, and team membership is modelled as ordinary subagent ancestry, so there
 * is no team marker to resolve here any more.
 *
 * This module imports no bare specifier: the tool definitions below are plain
 * registry-ready objects with explicit JSON Schemas, and the only import is a
 * relative helper shared with the components, so the package has no runtime or
 * peer dependencies and installs the same way from npm or from a linked
 * checkout.
 */

import { requireAgent } from './components/shared.js'

export const name = 'subagent-control'

export const inject = ['tools', 'subagents', 'agents']

/** Detail rows returned by the subagent catalog. */
const CHILD_ITEM = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'id', 'label', 'status'],
  properties: {
    kind: { type: 'string', enum: ['child'] },
    id: { type: 'string' },
    name: { type: 'string' },
    label: { type: 'string' },
    status: { type: 'string', enum: ['running', 'inactive'] },
    route: { type: 'string' },
    parent: { type: 'string' },
    depth: { type: 'number' },
    path: { type: 'string' },
  },
}

const DIAGNOSTIC_ITEM = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'id', 'reason'],
  properties: {
    kind: { type: 'string', enum: ['diagnostic'] },
    id: { type: 'string' },
    reason: { type: 'string', enum: ['corrupt', 'unsupported', 'unavailable'] },
    parent: { type: 'string' },
    depth: { type: 'number' },
  },
}

/** How an interrupt would land, read before anything is cancelled. */
const TARGET_STATE = ['running', 'idle', 'not-loaded']

/** Report only whether the subagent is working, never whether it is loaded. */
function statusOf(agents, id) {
  return agents.get(id)?.status === 'running' ? 'running' : 'inactive'
}

/**
 * What an interrupt on this id can do: stop a live turn, reach a live but idle
 * agent (nothing to stop), or find nothing loaded at all.
 */
function targetState(agents, id) {
  const agent = agents.get(id)
  if (agent === undefined) return 'not-loaded'
  return agent.status === 'running' ? 'running' : 'idle'
}

/**
 * The provider and model a live subagent is on right now, as one string, or
 * undefined when it is not loaded. Reading this never changes anything.
 */
function routeOf(agents, id) {
  try {
    const current = agents.get(id)?.model?.current?.()
    if (current === null || typeof current !== 'object') return undefined
    const { provider, model } = current
    if (typeof provider !== 'string' || provider === '') return undefined
    if (typeof model !== 'string' || model === '') return undefined
    return `${provider}/${model}`
  } catch {
    return undefined
  }
}

/** One catalog row to one model-visible entry; one-shot children are omitted. */
function project(agents, entry, position, withRoute) {
  const at = position === undefined ? {} : { parent: position.parentId, depth: position.depth }
  if (entry.kind === 'diagnostic') {
    return { kind: 'diagnostic', id: entry.id, reason: entry.reason, ...at }
  }
  if (entry.mode !== 'continuable') return undefined
  const route = withRoute ? routeOf(agents, entry.id) : undefined
  const name = typeof entry.name === 'string' && entry.name !== '' ? entry.name : undefined
  // One address per row. A direct child is addressed by its own name; a deeper
  // member is addressed by its path from you, because its bare name may be
  // reused in another branch and the bare name alone would then be a guess.
  const address =
    entry.depth > 1 && typeof entry.path === 'string'
      ? { path: entry.path }
      : name === undefined
        ? {}
        : { name }
  return {
    kind: 'child',
    id: entry.id,
    label: entry.label,
    status: statusOf(agents, entry.id),
    ...address,
    ...(route === undefined ? {} : { route }),
    ...at,
  }
}

function renderEntry(entry) {
  if (entry.kind === 'diagnostic') {
    const at = entry.parent === undefined ? '' : `  parent=${entry.parent}`
    return `[${entry.reason}] ${entry.id}${at}`
  }
  const depth = entry.depth === undefined ? '' : `  depth=${entry.depth}`
  const route = entry.route === undefined ? '' : `  ${entry.route}`
  const name = entry.name === undefined ? '' : `  name=${entry.name}`
  const path = entry.path === undefined ? '' : `  path=${entry.path}`
  return `${entry.id}  ${entry.status}  ${JSON.stringify(entry.label)}${name}${path}${route}${depth}`
}

/** The shape the Harness accepts as one name segment; a Session id is longer. */
const NAME_SHAPE = /^[a-z][a-z0-9-]{0,31}$/u

/** Whether a reference could be a tree name at all, or must be a Session id. */
function looksLikeName(reference) {
  if (typeof reference !== 'string' || reference === '') return false
  return reference.split('/').every((segment) => NAME_SHAPE.test(segment))
}

/**
 * Resolve a name inside the caller's own subtree, the way `list_subagents`
 * showed it.
 *
 * `ctx.subagents.resolveName` anchors at the tree ROOT: a caller that is itself
 * a subagent hands it `verify-leaf-a`, the lookup starts at the root's direct
 * children, misses, and the text comes back unchanged to be used as a Session
 * id — so the name the caller was shown is not a name it can address. Walking
 * the caller's own catalog (which is what `list_subagents` reads) makes the
 * displayed name the addressable one. A name that genuinely matches more than
 * one member below the caller is reported instead of quietly picking a branch;
 * a direct child still wins, because that is what the default listing shows.
 *
 * @returns the matching Session id, or undefined when the text names nothing here.
 */
async function resolveInSubtree(ctx, caller, reference, signal) {
  if (typeof ctx.subagents.listDescendants !== 'function') return undefined
  const rows = await ctx.subagents.listDescendants(caller.id, signal)
  const matches = []
  for (const row of rows) {
    if (row.kind !== 'child') continue
    const name = typeof row.name === 'string' && row.name !== '' ? row.name : undefined
    if (name === undefined) continue
    if (name === reference || row.path === reference) matches.push(row)
  }
  if (matches.length === 0) return undefined
  if (matches.length === 1) return matches[0].id
  const direct = matches.filter((row) => row.depth === 1)
  if (direct.length === 1) return direct[0].id
  const listed = matches
    .map((row) => `${row.id}${row.path === undefined ? '' : ` (${row.path})`}`)
    .join(', ')
  throw new Error(
    `subagent_id ${JSON.stringify(reference)} matches ${matches.length} subagents below you; ` +
      `address one by id: ${listed}`,
  )
}

/**
 * Resolve a caller-supplied reference to a durable session id. A name resolves
 * in the caller's own subtree first, then through the host, which also covers
 * the root-relative path and `lead`; anything that is not name-shaped is used
 * as a Session id unchanged, so this stays a strict superset of id addressing.
 * Older hosts without `resolveName` simply take the text as an id.
 */
async function resolveTarget(ctx, caller, reference, signal) {
  if (!looksLikeName(reference)) return reference
  const local = await resolveInSubtree(ctx, caller, reference, signal)
  if (local !== undefined) return local
  if (typeof ctx.subagents.resolveName !== 'function') return reference
  return ctx.subagents.resolveName(caller, reference, signal)
}

/**
 * Reject a target that is neither loaded nor one of the caller's descendants.
 *
 * `interrupt` returns silently for an id it holds no activation for, and that
 * silence is indistinguishable from a cold descendant that simply has nothing
 * to stop: the first is a wrong target, the second is the truth. Only the
 * ambiguous case pays for a catalog walk, so the common paths stay as cheap as
 * they were.
 */
async function ensureKnown(ctx, caller, target, reference, tool, signal) {
  if (ctx.agents.get(target) !== undefined) return
  if (typeof ctx.subagents.listDescendants !== 'function') return
  const rows = await ctx.subagents.listDescendants(caller.id, signal)
  if (rows.some((row) => row.id === target)) return
  throw new Error(
    `${tool}: ${JSON.stringify(reference)} is not a subagent below you and nothing is loaded under that id; ` +
      'list_subagents shows what you can address',
  )
}

/** Whether one message is still waiting in an inbox, or undefined when unobservable. */
function pendingIn(agents, id, messageId) {
  let agent
  try {
    agent = agents.get(id)
  } catch {
    return undefined
  }
  const inbox = agent?.inbox
  if (inbox === undefined || inbox === null) return undefined
  const waiting = [...(inbox.nextTurn ?? []), ...(inbox.nextStep ?? [])]
  return waiting.some((message) => message?.id === messageId)
}

/**
 * Watch one delivered message until it leaves the inbox or the budget runs out.
 * A target that is not loaded keeps its message in durable storage, which this
 * cannot observe, so that case is reported as unobserved rather than claimed.
 */
async function watchDelivery(agents, id, messageId, waitMs) {
  const deadline = Date.now() + waitMs
  for (;;) {
    const pending = pendingIn(agents, id, messageId)
    if (pending === undefined) return 'unobserved'
    if (!pending) return 'claimed'
    if (Date.now() >= deadline) return 'pending'
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

/** Wait briefly for an interrupted agent to stop running, so a re-task lands on an idle one. */
async function settle(agents, id, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    let agent
    try {
      agent = agents.get(id)
    } catch {
      return
    }
    if (agent === undefined || agent.status !== 'running') return
    if (Date.now() >= deadline) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

/** Clamp a caller-supplied wait to a bounded whole number of milliseconds. */
function clampWait(value) {
  const asked = Number(value)
  if (!Number.isFinite(asked) || asked <= 0) return 0
  return Math.min(Math.trunc(asked), 30000)
}

export function apply(ctx) {
  /* ---------------------------------------------------------------- list */

  ctx.tools.register({
    name: 'list_subagents',
    description:
      'List subagents below you, with their ids, names, labels and status. ' +
      'running means it is working; inactive means it is not working right now, which does not mean it is gone. ' +
      'You are notified when a subagent finishes, so there is no need to poll. ' +
      'The name shown is the address the other tools accept: a direct child by its name, ' +
      'a deeper member by its path (the names from you down to it). ' +
      'Use that id, name or path with send_subagent_message, redirect_subagent or interrupt_subagent, ' +
      'or list_agents for the whole tree from the root with path names.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        scope: {
          type: 'string',
          enum: ['children', 'descendants'],
          description:
            'children (default) lists the subagents you started yourself, one level down. ' +
            'descendants lists the whole tree below you, with each entry parent and depth.',
        },
      },
    },
    output: {
      schema: { type: 'array', items: { oneOf: [CHILD_ITEM, DIAGNOSTIC_ITEM] } },
      render: (_args, entries) => [
        {
          type: 'text',
          text: entries.length === 0 ? '(no subagents)' : entries.map(renderEntry).join('\n'),
        },
      ],
    },
    async execute(args, exec) {
      const caller = requireAgent(exec, 'list_subagents')
      const rows = await ctx.subagents.listDescendants(caller.id, exec.signal)
      const scope = args.scope ?? 'children'
      // The route is only worth showing when the plugin that can change it is
      // installed; without it the extra column would be noise.
      const withRoute = ctx.get('llm') !== undefined
      const emit = (row) => project(ctx.agents, row, row, withRoute)
      return rows
        .filter((row) => scope === 'descendants' || row.depth === 1)
        .map(emit)
        .filter(Boolean)
    },
  })

  /* ---------------------------------------------------------------- send */

  ctx.tools.register({
    name: 'send_subagent_message',
    description:
      'Send a follow-up message to a subagent in your tree, by id or name. ' +
      'A running subagent receives it at its next step; a finished one is resumed with it. ' +
      'The result says whether the message was picked up: claimed means the target took it, ' +
      'pending means it is still waiting in the inbox, unobserved means the target was not loaded ' +
      'so pickup cannot be seen. ' +
      'Use list_subagents to find the id or name. ' +
      'The answer to the message arrives later as a new message, not in this result.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['subagent_id', 'message'],
      properties: {
        subagent_id: {
          type: 'string',
          description:
            'The id, name or path of a subagent in your tree, exactly as list_subagents showed it.',
        },
        message: { type: 'string', description: 'The message to deliver.' },
        wait_ms: {
          type: 'number',
          description:
            'How long to watch for pickup before returning, in milliseconds. Default 0 checks once and returns. ' +
            'Capped at 30000.',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['messageId', 'status'],
        properties: {
          messageId: { type: 'string' },
          status: { type: 'string', enum: ['claimed', 'pending', 'unobserved'] },
        },
      },
      render: (args, value) => [
        {
          type: 'text',
          text:
            value.status === 'claimed'
              ? `message delivered to subagent ${args.subagent_id} and already picked up`
              : value.status === 'pending'
                ? `message delivered to subagent ${args.subagent_id}; it is still waiting in the inbox`
                : `message delivered to subagent ${args.subagent_id}; the subagent is not loaded, so pickup cannot be observed`,
        },
      ],
    },
    async execute(args, exec) {
      const caller = requireAgent(exec, 'send_subagent_message')
      const target = await resolveTarget(ctx, caller, args.subagent_id, exec.signal)
      const content = [{ type: 'text', text: args.message }]
      const messageId = await ctx.subagents.sendMessage(caller, target, content, {
        signal: exec.signal,
      })
      const status = await watchDelivery(ctx.agents, target, messageId, clampWait(args.wait_ms))
      return { messageId, status }
    },
  })

  /* ----------------------------------------------------------- interrupt */

  ctx.tools.register({
    name: 'interrupt_subagent',
    description:
      'Ask a subagent under you to stop its current turn. Returns without waiting for it to stop. ' +
      'The result reports what was found: running means a live turn was cancelled, ' +
      'idle means the subagent is loaded but had nothing running, ' +
      'not-loaded means no live agent exists for it and nothing was stopped. ' +
      'A subagent that finished on its own is unaffected. ' +
      'Subagents it started keep running; interrupt those separately with their own ids. ' +
      'The shipped interrupt_agent does the same thing but is disabled by default.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['subagent_id'],
      properties: {
        subagent_id: {
          type: 'string',
          description:
            'The id, name or path of a subagent created under you: a direct child or any deeper descendant, as list_subagents showed it.',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['interrupted', 'state'],
        properties: {
          interrupted: { type: 'boolean' },
          state: { type: 'string', enum: TARGET_STATE },
        },
      },
      render: (args, value) => [
        {
          type: 'text',
          text:
            value.state === 'running'
              ? `interrupt requested for subagent ${args.subagent_id}`
              : value.state === 'idle'
                ? `subagent ${args.subagent_id} had no turn running, so nothing was stopped; it is loaded and can be messaged`
                : `subagent ${args.subagent_id} is not loaded, so nothing was running to stop; a message will resume it`,
        },
      ],
    },
    async execute(args, exec) {
      const caller = requireAgent(exec, 'interrupt_subagent')
      const target = await resolveTarget(ctx, caller, args.subagent_id, exec.signal)
      await ensureKnown(ctx, caller, target, args.subagent_id, 'interrupt_subagent', exec.signal)
      const state = targetState(ctx.agents, target)
      ctx.subagents.interrupt(target, { kind: 'ancestor', agent: caller })
      return { interrupted: state === 'running', state }
    },
  })

  /* ------------------------------------------------------------ redirect */

  ctx.tools.register({
    name: 'redirect_subagent',
    description:
      'Stop a subagent current turn and give it the new instruction in one call. ' +
      'Use this instead of interrupt_subagent followed by send_subagent_message when the ' +
      'subagent should switch tasks: the message is delivered only after the stopped turn ' +
      'settles, so it is read as a fresh instruction rather than as steering into the work ' +
      'being cancelled. ' +
      'The result reports what was stopped (running / idle / not-loaded) and the new message id. ' +
      'Use list_subagents to find the id or name.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['subagent_id', 'message'],
      properties: {
        subagent_id: {
          type: 'string',
          description:
            'The id, name or path of a subagent created under you, exactly as list_subagents showed it.',
        },
        message: { type: 'string', description: 'The new instruction to hand it after stopping.' },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['interrupted', 'state', 'messageId'],
        properties: {
          interrupted: { type: 'boolean' },
          state: { type: 'string', enum: TARGET_STATE },
          messageId: { type: 'string' },
        },
      },
      render: (args, value) => [
        {
          type: 'text',
          text:
            value.state === 'running'
              ? `stopped subagent ${args.subagent_id} and handed it the new instruction`
              : value.state === 'idle'
                ? `subagent ${args.subagent_id} had nothing running; handed it the new instruction`
                : `subagent ${args.subagent_id} was not loaded; handed it the new instruction to resume with`,
        },
      ],
    },
    async execute(args, exec) {
      const caller = requireAgent(exec, 'redirect_subagent')
      const target = await resolveTarget(ctx, caller, args.subagent_id, exec.signal)
      await ensureKnown(ctx, caller, target, args.subagent_id, 'redirect_subagent', exec.signal)
      const state = targetState(ctx.agents, target)
      if (state === 'running') {
        ctx.subagents.interrupt(target, { kind: 'ancestor', agent: caller })
        await settle(ctx.agents, target, 1500)
      }
      const content = [{ type: 'text', text: args.message }]
      const messageId = await ctx.subagents.sendMessage(caller, target, content, {
        signal: exec.signal,
      })
      return { interrupted: state === 'running', state, messageId }
    },
  })
}
