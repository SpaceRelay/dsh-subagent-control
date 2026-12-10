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
  return {
    kind: 'child',
    id: entry.id,
    label: entry.label,
    status: statusOf(agents, entry.id),
    ...(name === undefined ? {} : { name }),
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
  return `${entry.id}  ${entry.status}  ${JSON.stringify(entry.label)}${name}${route}${depth}`
}

/**
 * Resolve a caller-supplied reference to a durable session id. Names resolve
 * through the tree catalogs; text that is not a name is handed back unchanged
 * as an id, so this is a strict superset of plain id addressing. Older hosts
 * without `resolveName` simply take the text as an id.
 */
async function resolveTarget(ctx, caller, reference, signal) {
  if (typeof ctx.subagents.resolveName !== 'function') return reference
  return ctx.subagents.resolveName(caller, reference, signal)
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
      'Use the id or the name with send_subagent_message, redirect_subagent or interrupt_subagent, ' +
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
          description: 'The id or name of a subagent in your tree, from list_subagents.',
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
            'The id or name of a subagent created under you: a direct child or any deeper descendant.',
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
          description: 'The id or name of a subagent created under you, from list_subagents.',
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
