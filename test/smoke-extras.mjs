/**
 * Offline smoke test for the two opt-in components.
 *
 * Each component is a separate module with its own switch. The fake ctx mirrors
 * the shapes the real services return: this proves the modules load, the
 * definitions are registry-shaped, and the call paths behave. It cannot prove
 * the live Harness accepts the JSON Schemas.
 */
import { apply as waitApply } from '../components/wait/index.js'
import { apply as budgetApply } from '../components/budget/index.js'

const registered = new Map()
const calls = []

const catalog = [
  { kind: 'child', id: 'child-a', label: 'child a', mode: 'continuable', depth: 1, parentId: 'lead', hasChildren: true },
  { kind: 'child', id: 'grand-b', label: 'grand b', mode: 'continuable', depth: 2, parentId: 'child-a', hasChildren: true },
  { kind: 'child', id: 'great-c', label: 'great c', mode: 'continuable', depth: 3, parentId: 'grand-b', hasChildren: false },
  { kind: 'diagnostic', id: 'broken', reason: 'corrupt', depth: 1, parentId: 'lead' },
]

/**
 * Session logs keyed by id. Each one ends the way its name says, so the
 * projection is exercised against every shape the host can record.
 */
const logs = new Map([
  [
    'child-a',
    [
      { type: 'turn/start', seq: 0, time: 1000, data: { turn: 1 } },
      { type: 'turn/end', seq: 1, time: 2000, data: { turn: 1, reason: { kind: 'error', error: { message: 'The operation was aborted due to timeout', code: 'TIMEOUT' } } } },
    ],
  ],
  [
    'grand-b',
    [
      { type: 'turn/start', seq: 0, time: 3000, data: { turn: 1 } },
      { type: 'turn/end', seq: 1, time: 4000, data: { turn: 1, reason: { kind: 'aborted', reason: { kind: 'parent' } } } },
    ],
  ],
  [
    'great-c',
    [
      { type: 'turn/start', seq: 0, time: 5000, data: { turn: 1 } },
      { type: 'turn/end', seq: 1, time: 6000, data: { turn: 1, reason: { kind: 'completed' } } },
    ],
  ],
])

const persistence = {
  async open(id) {
    calls.push(['open', id])
    const events = logs.get(id)
    if (events === undefined) {
      const error = new Error('no such session')
      error.name = 'SessionPersistenceNotFoundError'
      throw error
    }
    return {
      id,
      access: 'read',
      async read(offset = 0) {
        calls.push(['read', id, offset])
        return { eventState: 'owned', events: events.slice(offset) }
      },
      async close() {
        calls.push(['close', id])
      },
    }
  },
}

const ctx = {
  tools: {
    register(definition) {
      registered.set(definition.name, definition)
      return () => registered.delete(definition.name)
    },
  },
  agents: {
    get(id) {
      return id === 'child-a' || id === 'grand-b' ? { status: 'running' } : { status: 'idle' }
    },
  },
  sessionPersistence: persistence,
  subagents: {
    resolveMaxDepth: () => 4,
    async listDescendants() {
      calls.push(['listDescendants'])
      return catalog
    },
    rootOf(caller) {
      calls.push(['rootOf', caller.id])
      return caller
    },
    async waitForTreeWork(root) {
      calls.push(['waitForTreeWork', root.id])
      return true
    },
  },
}

const problems = []
const check = (ok, message) => {
  if (!ok) problems.push(message)
}

/** Each component must mount on its own and register exactly one tool. */
for (const [label, apply, toolName] of [
  ['wait', waitApply, 'wait_subagents'],
  ['budget', budgetApply, 'subagent_budget'],
]) {
  const before = new Set(registered.keys())
  apply(ctx)
  const added = [...registered.keys()].filter((name) => !before.has(name))
  check(added.length === 1 && added[0] === toolName, `${label}: registers exactly ${toolName} (got ${added.join(', ') || 'none'})`)
}

for (const [toolName, definition] of registered) {
  check(typeof definition.name === 'string' && definition.name === toolName, `${toolName}: name`)
  check(typeof definition.description === 'string' && definition.description.length > 40, `${toolName}: description`)
  check(definition.parameters?.type === 'object', `${toolName}: parameters.type`)
  check(typeof definition.output?.schema === 'object', `${toolName}: output.schema`)
  check(typeof definition.output?.render === 'function', `${toolName}: render`)
  check(typeof definition.execute === 'function', `${toolName}: execute`)
}

const caller = { id: 'lead' }
const exec = { agent: caller, signal: undefined }

const budget = registered.get('subagent_budget')
const wait = registered.get('wait_subagents')

check(budget && wait, 'both tools registered')

/* ------------------------------------------------------------------ budget */

// The budget counts always cover the whole tree: child-a and grand-b running,
// great-c idle, three levels deep.
const report = await budget.execute({}, exec)
check(report.maxDepth === 4, `budget: maxDepth (${report.maxDepth})`)
check(report.running === 2, `budget: running (${report.running})`)
check(report.inactive === 1, `budget: inactive (${report.inactive})`)
check(report.deepest === 3, `budget: deepest (${report.deepest})`)
check(report.levels.length === 3, `budget: levels (${report.levels.length})`)
check(budget.output.render({}, report)[0].text.includes('depth limit 4'), 'budget: render')

const waited = await wait.execute({}, exec)
check(waited.joined === true && waited.timedOut === false, `wait: joined (${JSON.stringify(waited)})`)
check(waited.running === 2, `wait: running (${waited.running})`)
check(calls.some(([name, id]) => name === 'waitForTreeWork' && id === 'lead'), 'wait: asks the service for tree work')

const realRootOf = ctx.subagents.rootOf
ctx.subagents.rootOf = () => ({ id: 'someone-else' })
let waitNotRoot = false
try {
  await wait.execute({}, exec)
} catch (error) {
  waitNotRoot = /only works from the root/.test(error.message)
}
check(waitNotRoot, 'wait: refuses to run below the root')
ctx.subagents.rootOf = realRootOf

/* ---------------------------------------------------------------- outcomes */

// The outcome rows default to direct children: child-a (failed) and the broken
// diagnostic. The budget counts in the same result still cover the whole tree.
check(report.examined === 2, `outcome: examined direct children (${report.examined})`)
check(report.finished === 0, `outcome: finished among direct children (${report.finished})`)
check(report.unclean === 2, `outcome: unclean among direct children (${report.unclean})`)
const failedRow = report.rows.find((row) => row.id === 'child-a')
check(failedRow?.outcome === 'error', `outcome: error row outcome (${failedRow?.outcome})`)
check(failedRow?.code === 'TIMEOUT', `outcome: error row code (${failedRow?.code})`)
check(
  failedRow?.detail === 'The operation was aborted due to timeout',
  `outcome: error row detail (${failedRow?.detail})`,
)
check(failedRow?.at === '1970-01-01T00:00:02Z', `outcome: error row time (${failedRow?.at})`)
check(failedRow?.depth === 1, `outcome: error row depth (${failedRow?.depth})`)
const brokenRow = report.rows.find((row) => row.id === 'broken')
check(brokenRow?.outcome === 'corrupt', `outcome: diagnostic row outcome (${brokenRow?.outcome})`)
check(report.rows.every((row) => row.outcome !== 'completed'), 'outcome: clean subagents are not listed by default')

// The whole tree: the finished grandchild appears only when asked for.
const tree = await budget.execute({ scope: 'descendants' }, exec)
check(tree.examined === 4, `outcome: examined whole tree (${tree.examined})`)
check(tree.finished === 1, `outcome: finished in whole tree (${tree.finished})`)
check(tree.unclean === 3, `outcome: unclean in whole tree (${tree.unclean})`)
const parentStop = tree.rows.find((row) => row.id === 'grand-b')
check(parentStop?.outcome === 'stopped-by-parent', `outcome: stopped by parent (${parentStop?.outcome})`)
check(tree.rows.every((row) => row.id !== 'great-c'), 'outcome: completed grandchild hidden by default')

const withCompleted = await budget.execute({ scope: 'descendants', include_completed: true }, exec)
check(withCompleted.rows.length === 4, `outcome: include_completed lists all (${withCompleted.rows.length})`)
const clean = withCompleted.rows.find((row) => row.id === 'great-c')
check(clean?.outcome === 'completed', `outcome: completed row outcome (${clean?.outcome})`)

// One named subagent, and a refusal for anything not below the caller.
const one = await budget.execute({ subagent_id: 'grand-b' }, exec)
check(one.examined === 1 && one.rows[0].id === 'grand-b', `outcome: one by id (${one.examined})`)
let notBelow = false
try {
  await budget.execute({ subagent_id: 'not-a-subagent' }, exec)
} catch (error) {
  notBelow = /is not a subagent below this agent/.test(error.message)
}
check(notBelow, 'outcome: refuses an id that is not below the caller')

// limit caps the listed rows without changing the counts.
const capped = await budget.execute({ scope: 'descendants', limit: 1 }, exec)
check(capped.rows.length === 1, `outcome: limit caps rows (${capped.rows.length})`)
check(capped.unclean === 3, `outcome: limit keeps counts (${capped.unclean})`)
check(
  budget.output.render({}, capped)[0].text.includes('and 2 more not listed'),
  'outcome: render says how many are not listed',
)

// With completed rows included the shortfall is against the whole examined set,
// not against the unclean count.
const cappedAll = await budget.execute({ scope: 'descendants', include_completed: true, limit: 1 }, exec)
check(
  budget.output.render({ include_completed: true }, cappedAll)[0].text.includes('and 3 more not listed'),
  `outcome: render counts the unlisted against everything examined (${
    budget.output.render({ include_completed: true }, cappedAll)[0].text
  })`,
)

// An open turn on a live agent is running; the same log on a dead one was cut off.
const openTurn = new Map([['child-a', [{ type: 'turn/start', seq: 0, time: 7000, data: { turn: 1 } }]]])
const realOpen = persistence.open
persistence.open = async (id) => {
  const events = openTurn.get(id)
  if (events !== undefined) {
    return {
      id,
      access: 'read',
      async read() {
        return { eventState: 'owned', events }
      },
      async close() {},
    }
  }
  return realOpen.call(persistence, id)
}
const live = await budget.execute({ subagent_id: 'child-a' }, exec)
check(live.rows[0].outcome === 'running', `outcome: open turn on a live agent is running (${live.rows[0].outcome})`)
const realStatus = ctx.agents.get
ctx.agents.get = () => ({ status: 'idle' })
const cutOff = await budget.execute({ subagent_id: 'child-a' }, exec)
check(cutOff.rows[0].outcome === 'interrupted', `outcome: open turn on a dead agent is interrupted (${cutOff.rows[0].outcome})`)
ctx.agents.get = realStatus
persistence.open = realOpen

// A subagent whose log is gone is reported, not fatal.
const realLogs = new Map(logs)
logs.clear()
const gone = await budget.execute({ subagent_id: 'child-a' }, exec)
check(gone.rows[0].outcome === 'unreadable', `outcome: missing log is unreadable (${gone.rows[0].outcome})`)
for (const [id, events] of realLogs) logs.set(id, events)

let noAgent = false
try {
  await budget.execute({}, { agent: undefined })
} catch (error) {
  noAgent = /requires a calling agent/.test(error.message)
}
check(noAgent, 'budget: rejects a caller with no agent')

if (problems.length > 0) {
  console.error('FAILED:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log(
  'OK: 2 opt-in components mount individually; registry shape, budget projection, wait calls and outcome reads all behave.',
)