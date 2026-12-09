/**
 * Delegation budget and stop reasons: a read-only look at what the caller has
 * below it, in one tree walk.
 *
 * Two questions share the same descendant catalog:
 * - the budget: how deep the chain already goes, how many agents sit on each
 *   level, how many are running, and what the configured depth limit is.
 *   These counts always cover the whole tree below the caller.
 * - the outcomes: why each subagent's last turn ended. `list_agents` and
 *   `list_subagents` report whether a subagent is running, and the completion
 *   notice a parent receives is a fixed sentence carrying no failure code. The
 *   reason itself is recorded in the subagent's own session log, as the
 *   `turn/end` event that closed its last turn, and no shipped tool reads it.
 *   So this component reads that one boundary per subagent through the same
 *   persistence service the host uses: finished, stopped by whom, blocked
 *   before its next step, out of output tokens, failed with a provider error
 *   code and message, or a turn that was never closed because the host went
 *   away mid-turn. Outcome rows cover the direct children by default; `scope`,
 *   `subagent_id`, `include_completed` and `limit` narrow them.
 *
 * Reading the whole log is deliberate. Opening a stored session dominates the
 * cost of reading it — on a 24 MB log, open took about 1.2 s and reading every
 * event took 18 ms — so a tail slice would add bookkeeping without saving time.
 *
 * The boundary is the caller's own descendants: a session is only opened when
 * the subagent catalog lists it below the caller, so this never turns into a
 * general reader of other sessions. It never starts, stops or messages anything.
 */
import { childrenOf, requireAgent } from '../shared.js'

export const name = 'subagent-control-budget'

export const inject = ['tools', 'subagents', 'agents', 'sessionPersistence']

/** Every answer the outcome part can give, one per shape the log can hold. */
const OUTCOMES = [
  'running',
  'completed',
  'stopped-by-user',
  'stopped-by-parent',
  'stopped-by-hook',
  'stopped-by-shutdown',
  'stopped',
  'blocked',
  'error',
  'max-tokens',
  'interrupted',
  'forked',
  'corrupt',
  'unsupported',
  'unavailable',
  'unreadable',
  'unknown',
]

/** Catalog diagnostics double as outcomes: they say the log itself is the problem. */
const DIAGNOSTIC_OUTCOMES = new Set(['corrupt', 'unsupported', 'unavailable'])

const ROW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'outcome'],
  properties: {
    id: { type: 'string' },
    label: { type: 'string' },
    depth: { type: 'number' },
    parent: { type: 'string' },
    outcome: { type: 'string', enum: OUTCOMES },
    code: { type: 'string', description: 'Provider-neutral failure code, on error.' },
    detail: {
      type: 'string',
      description: 'The provider message on error, or the hook that stopped it, or why the log could not be read.',
    },
    at: { type: 'string', description: 'ISO time of the last turn boundary in its log.' },
  },
}

const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['running', 'inactive', 'examined', 'finished', 'unclean', 'rows'],
  properties: {
    maxDepth: { type: 'number', description: 'The configured delegation depth limit, when the host reports one.' },
    running: { type: 'number', description: 'Agents below the caller with a turn executing right now, over the whole tree.' },
    inactive: { type: 'number', description: 'Agents below the caller with no turn executing right now, over the whole tree.' },
    deepest: { type: 'number', description: 'How deep the tree below the caller already goes.' },
    levels: {
      type: 'array',
      description: 'How many agents sit on each level below the caller.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['depth', 'count'],
        properties: {
          depth: { type: 'number' },
          count: { type: 'number' },
        },
      },
    },
    examined: { type: 'number', description: 'How many subagents the outcome part looked at, within scope.' },
    finished: { type: 'number', description: 'How many of those ended by finishing their work.' },
    unclean: { type: 'number', description: 'How many did not finish: still running, stopped, blocked or failed.' },
    rows: { type: 'array', items: ROW_SCHEMA, description: 'The ones worth reporting, newest first.' },
  },
}

/** The recorded reason as one outcome word, plus the detail worth keeping. */
function describeReason(reason) {
  const kind = typeof reason === 'object' && reason !== null ? reason.kind : undefined
  if (kind === 'completed') return { outcome: 'completed' }
  if (kind === 'max-tokens') return { outcome: 'max-tokens' }
  if (kind === 'blocked') return { outcome: 'blocked' }
  if (kind === 'interrupted') return { outcome: 'interrupted' }
  if (kind === 'forked') return { outcome: 'forked' }
  if (kind === 'error') {
    const failure = typeof reason.error === 'object' && reason.error !== null ? reason.error : {}
    const described = { outcome: 'error' }
    if (typeof failure.code === 'string' && failure.code !== '') described.code = failure.code
    if (typeof failure.message === 'string' && failure.message !== '') described.detail = failure.message
    return described
  }
  if (kind === 'aborted') {
    const cause = typeof reason.reason === 'object' && reason.reason !== null ? reason.reason : {}
    if (cause.kind === 'user') return { outcome: 'stopped-by-user' }
    if (cause.kind === 'parent') return { outcome: 'stopped-by-parent' }
    if (cause.kind === 'disposed') return { outcome: 'stopped-by-shutdown' }
    if (cause.kind === 'hook') {
      return typeof cause.reason === 'string' && cause.reason !== ''
        ? { outcome: 'stopped-by-hook', detail: cause.reason }
        : { outcome: 'stopped-by-hook' }
    }
    // An imported log whose original record carried no cause.
    return { outcome: 'stopped' }
  }
  return { outcome: 'unknown' }
}

function isBoundary(event) {
  return typeof event === 'object' && event !== null && (event.type === 'turn/start' || event.type === 'turn/end')
}

/** The last turn boundary in a log: the end that settled it, or the start left open. */
function lastBoundary(events) {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    if (isBoundary(events[index])) return events[index]
  }
  return undefined
}

/** ISO time without the millisecond noise, or undefined. */
function isoOf(event) {
  const time = typeof event?.time === 'number' ? event.time : undefined
  if (time === undefined || !Number.isFinite(time)) return undefined
  try {
    return new Date(time).toISOString().replace(/\.\d{3}Z$/, 'Z')
  } catch {
    return undefined
  }
}

/** Read one subagent's log and reduce it to the answer. Never throws. */
async function outcomeOf(ctx, id, signal) {
  let events
  try {
    const handle = await ctx.sessionPersistence.open(id, 'read', { signal })
    try {
      const read = await handle.read(0, undefined, { signal })
      events = read.events
    } finally {
      await handle.close()
    }
  } catch (error) {
    const name = error?.name
    if (name === 'SessionPersistenceNotFoundError') {
      return { outcome: 'unreadable', detail: 'its session log is no longer stored' }
    }
    // The storage layer classifies its own refusals; keep those words rather
    // than flattening every one of them into "unreadable".
    if (name === 'SessionFormatUnsupportedError') return { outcome: 'unsupported' }
    if (name === 'SessionPersistenceCorruptionError') return { outcome: 'corrupt' }
    return { outcome: 'unreadable', detail: String(error?.message ?? error) }
  }

  const boundary = lastBoundary(events)
  if (boundary === undefined) return { outcome: 'unknown' }
  const at = isoOf(boundary)
  const withTime = (described) => (at === undefined ? described : { ...described, at })

  if (boundary.type === 'turn/start') {
    // An open turn on a live agent is work in progress. An open turn on an agent
    // that is no longer running is the signature of a host that stopped
    // mid-turn: the loop never appends that closer live.
    const live = ctx.agents.get(id)?.status === 'running'
    return withTime({ outcome: live ? 'running' : 'interrupted' })
  }
  return withTime(describeReason(boundary.data?.reason))
}

function renderRow(row) {
  const code = row.code === undefined ? '' : ` ${row.code}`
  const detail = row.detail === undefined ? '' : `  ${row.detail}`
  const at = row.at === undefined ? '' : `  at ${row.at}`
  const depth = row.depth === undefined ? '' : `  depth=${row.depth}`
  return `${row.id}  ${row.outcome}${code}${detail}${at}${depth}`
}

/** Newest first; rows without a time keep their catalog order at the end. */
function order(left, right) {
  if (left.at !== undefined && right.at !== undefined) {
    if (left.at !== right.at) return left.at < right.at ? 1 : -1
  } else if (left.at !== undefined) return -1
  else if (right.at !== undefined) return 1
  const leftDepth = left.depth ?? 0
  const rightDepth = right.depth ?? 0
  if (leftDepth !== rightDepth) return leftDepth - rightDepth
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0
}

export function apply(ctx) {
  ctx.tools.register({
    name: 'subagent_budget',
    description:
      'Report the delegation budget and why subagents stopped, in one read-only call. ' +
      'Budget: the configured depth limit, how deep the agents below you already go, how many sit on ' +
      'each level, and how many are running — always counted over the whole tree below you. ' +
      'Outcomes: reads each subagent own session log and reports the reason its last turn ended: ' +
      'completed, stopped by you, stopped by its parent, blocked before its next step, out of output ' +
      'tokens, failed with a provider error code and message, or a turn that was never closed because ' +
      'the host stopped mid-turn. running means the turn is still open. Outcome rows cover your direct ' +
      'children by default; scope, subagent_id, include_completed and limit narrow them. ' +
      'It never starts, stops or messages anything. Only the subagents below you are opened.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        subagent_id: {
          type: 'string',
          description: 'Explain just this one subagent below you, from list_subagents. The budget counts still cover the whole tree.',
        },
        scope: {
          type: 'string',
          enum: ['children', 'descendants'],
          description:
            'children (default) looks at the subagents you started yourself, one level down. ' +
            'descendants looks at the whole tree below you. Only the outcome rows follow this; the budget counts always cover the whole tree.',
        },
        include_completed: {
          type: 'boolean',
          description: 'Also list the subagents that finished cleanly (default false: only the rest are listed).',
        },
        limit: {
          type: 'number',
          description: 'Maximum outcome rows to list, 1 to 200 (default 20). The counts still cover everything.',
        },
      },
    },
    output: {
      schema: RESULT_SCHEMA,
      render: (args, result) => {
        const parts = []
        if (result.maxDepth !== undefined) parts.push(`depth limit ${result.maxDepth}`)
        parts.push(`${result.running} running`, `${result.inactive} not running`)
        if (result.deepest !== undefined) parts.push(`deepest ${result.deepest}`)
        if (result.levels !== undefined && result.levels.length > 0) {
          parts.push(`levels ${result.levels.map((level) => `${level.depth}:${level.count}`).join(' ')}`)
        }
        const lines = [parts.join(', ')]
        if (result.examined > 0) {
          if (result.unclean === 0) {
            lines.push(`all ${result.examined} subagent(s) in scope finished cleanly`)
          } else {
            // With completed rows included the list is the whole examined set, so the
            // shortfall is everything left over; without them it is only the unclean
            // ones that did not fit.
            const includeCompleted = args.include_completed === true
            const hidden = (includeCompleted ? result.examined : result.unclean) - result.rows.length
            lines.push(
              includeCompleted
                ? `${result.examined} subagent(s): ${result.finished} finished cleanly, ${result.unclean} did not`
                : `${result.unclean} of ${result.examined} subagent(s) did not finish cleanly:`,
            )
            for (const row of result.rows) lines.push(renderRow(row))
            if (hidden > 0) lines.push(`... and ${hidden} more not listed`)
          }
        }
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    async execute(args, exec) {
      const caller = requireAgent(exec, 'subagent_budget')
      const target = typeof args.subagent_id === 'string' && args.subagent_id !== '' ? args.subagent_id : undefined
      const scope = args.scope === 'descendants' ? 'descendants' : 'children'
      const includeCompleted = args.include_completed === true
      const requested = typeof args.limit === 'number' ? args.limit : 20
      const limit = Math.min(Math.max(Math.trunc(requested), 1), 200)

      let catalog = []
      try {
        catalog = await ctx.subagents.listDescendants(caller.id, exec.signal)
      } catch {
        catalog = []
      }

      // Budget: the whole tree below the caller, children rows only.
      const levels = new Map()
      let running = 0
      let inactive = 0
      let deepest = 0
      for (const row of childrenOf(catalog)) {
        levels.set(row.depth, (levels.get(row.depth) ?? 0) + 1)
        if (row.depth > deepest) deepest = row.depth
        if (ctx.agents.get(row.id)?.status === 'running') running += 1
        else inactive += 1
      }
      const result = { running, inactive }
      if (deepest > 0) result.deepest = deepest
      if (levels.size > 0) {
        result.levels = [...levels.entries()]
          .sort((left, right) => left[0] - right[0])
          .map(([depth, count]) => ({ depth, count }))
      }
      try {
        const depthLimit = ctx.subagents.resolveMaxDepth?.()
        if (typeof depthLimit === 'number') result.maxDepth = depthLimit
      } catch {
        /* the limit stays unknown rather than failing the report */
      }

      // Outcomes: the scoped set, diagnostics included.
      const wanted = catalog.filter((row) => {
        if (target !== undefined) return row.id === target
        return scope === 'descendants' || row.depth === 1
      })
      if (target !== undefined && wanted.length === 0) {
        throw new Error(`subagent_budget: ${target} is not a subagent below this agent`)
      }

      const found = []
      let finished = 0
      for (const row of wanted) {
        const base = { id: row.id }
        if (typeof row.label === 'string') base.label = row.label
        if (typeof row.depth === 'number') base.depth = row.depth
        if (typeof row.parentId === 'string') base.parent = row.parentId
        const described =
          row.kind === 'diagnostic'
            ? {
                outcome: DIAGNOSTIC_OUTCOMES.has(row.reason) ? row.reason : 'unknown',
                detail: 'its catalog entry could not be read',
              }
            : await outcomeOf(ctx, row.id, exec.signal)
        if (described.outcome === 'completed') finished += 1
        found.push({ ...base, ...described })
      }

      const unclean = found.length - finished
      const listed = includeCompleted ? found : found.filter((row) => row.outcome !== 'completed')
      listed.sort(order)
      result.examined = found.length
      result.finished = finished
      result.unclean = unclean
      result.rows = listed.slice(0, limit)
      return result
    },
  })
}