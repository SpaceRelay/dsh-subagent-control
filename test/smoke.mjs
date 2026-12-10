/**
 * Offline smoke test for dsh-subagent-control.
 *
 * Imports the plugin with a fake ctx and exercises the four tools end to end
 * against the shapes the real subagent service returns. It proves the module
 * loads, the definitions are registry-shaped, and the render/project paths do
 * not throw; it cannot prove the live Harness accepts the JSON Schemas, which
 * only `install_bundle` + a real tool call can show.
 */
import { apply } from '../index.js'

const registered = new Map()
const calls = []

const ctx = {
  tools: {
    register(definition) {
      registered.set(definition.name, definition)
      return () => registered.delete(definition.name)
    },
  },
  agents: {
    get(id) {
      // A target that is not loaded has no live agent at all.
      if (id === 'cold-session') return undefined
      return { id, status: id === 'child-running' ? 'running' : 'idle' }
    },
  },
  get() {
    return undefined
  },
  subagents: {
    async listDescendants(rootId) {
      calls.push(['listDescendants', rootId])
      return [
        {
          kind: 'child',
          id: 'child-running',
          name: 'reviewer',
          label: 'compute pi',
          mode: 'continuable',
          parentId: rootId,
          depth: 1,
          activity: 'running',
          hasChildren: true,
        },
        {
          kind: 'child',
          id: 'child-idle',
          label: 'review notes',
          mode: 'continuable',
          parentId: rootId,
          depth: 1,
          activity: 'inactive',
          hasChildren: false,
        },
        {
          kind: 'child',
          id: 'child-oneshot',
          label: 'one shot',
          mode: 'one-shot',
          parentId: rootId,
          depth: 1,
          activity: 'inactive',
          hasChildren: false,
        },
        {
          kind: 'child',
          id: 'grandchild',
          label: 'deeper work',
          mode: 'continuable',
          parentId: 'child-running',
          depth: 2,
          activity: 'inactive',
          hasChildren: false,
        },
        { kind: 'diagnostic', id: 'broken', reason: 'corrupt', parentId: rootId, depth: 1 },
      ]
    },
    async sendMessage(sender, targetId, content, options) {
      calls.push(['sendMessage', sender.id, targetId, content, options])
      return 'msg-1'
    },
    interrupt(targetId, authority) {
      calls.push(['interrupt', targetId, authority])
    },
  },
}

apply(ctx)

const problems = []
const check = (ok, message) => {
  if (!ok) problems.push(message)
}

const caller = { id: 'lead' }
const exec = { agent: caller, signal: undefined }

const list = registered.get('list_subagents')
const send = registered.get('send_subagent_message')
const interrupt = registered.get('interrupt_subagent')
const redirect = registered.get('redirect_subagent')

check(list && send && interrupt && redirect, 'all four tools registered')

for (const [toolName, definition] of registered) {
  check(typeof definition.name === 'string' && definition.name === toolName, `${toolName}: name`)
  check(
    typeof definition.description === 'string' && definition.description.length > 40,
    `${toolName}: description`,
  )
  check(definition.parameters?.type === 'object', `${toolName}: parameters.type`)
  check(typeof definition.output?.schema === 'object', `${toolName}: output.schema`)
  check(typeof definition.output?.render === 'function', `${toolName}: output.render`)
  check(typeof definition.execute === 'function', `${toolName}: execute`)
  check(
    !/team=|team=teammate|include_teammates/.test(definition.description ?? ''),
    `${toolName}: no stale team wording`,
  )
}

/* Default scope asks the service for the whole tree, then keeps depth 1. */
const children = await list.execute({}, exec)
check(calls.at(-1)[0] === 'listDescendants', 'children: reads the descendant catalog')
check(children.length === 3, `children: one-shot filtered out, diagnostic kept (got ${children.length})`)
check(children[0].status === 'running' && children[1].status === 'inactive', 'children: status mapping')
check(children[0].kind === 'child', 'children: kind')
check(children[0].depth === 1 && children[0].parent === 'lead', 'children: position kept')
check(children[0].name === 'reviewer', 'children: name carried when the catalog has one')
check(!('name' in children[1]), 'children: name omitted when the catalog has none')
check(!('team' in children[0]), 'children: no team marker any more')
check(
  children.every((entry) => entry.depth === 1),
  'children: deeper rows excluded from the default scope',
)
check(
  children.some((entry) => entry.kind === 'diagnostic' && entry.id === 'broken'),
  'children: a broken direct child still shows up as a diagnostic',
)

const listText = list.output.render({}, children)[0].text
check(listText.includes('child-running'), 'children: render lists the id')
check(listText.includes('name=reviewer'), 'children: render shows the addressable name')
check(listText.includes('depth=1'), 'children: render shows depth')
check(!listText.includes('team='), 'children: render has no team segment')
check(listText.split('\n').length === 3, 'children: one line per entry')

const emptyText = list.output.render({}, [])[0].text
check(emptyText === '(no subagents)', 'children: empty render')

const descendants = await list.execute({ scope: 'descendants' }, exec)
check(descendants.length === 4, `descendants: rows including the grandchild (got ${descendants.length})`)
check(descendants[0].depth === 1 && descendants[0].parent === 'lead', 'descendants: position')
check(
  descendants[2].id === 'grandchild' && descendants[2].depth === 2,
  'descendants: deeper row',
)
check(
  descendants.some((entry) => entry.kind === 'diagnostic' && entry.reason === 'corrupt'),
  'descendants: diagnostic kept',
)
check(list.output.render({}, descendants)[0].text.includes('[corrupt]'), 'descendants: diagnostic render')

const sent = await send.execute({ subagent_id: 'child-running', message: 'also try e' }, exec)
check(sent.messageId === 'msg-1', 'send: messageId')
check(calls.at(-1)[1] === 'lead' && calls.at(-1)[2] === 'child-running', 'send: sender + target')
check(calls.at(-1)[3][0].type === 'text' && calls.at(-1)[3][0].text === 'also try e', 'send: content block')
// The fake agent has no inbox, so pickup cannot be observed and is not claimed.
check(sent.status === 'unobserved', `send: unobserved without an inbox (${sent.status})`)
check(
  send.output.render({ subagent_id: 'child-running' }, sent)[0].text.includes('child-running'),
  'send: render',
)

const stopped = await interrupt.execute({ subagent_id: 'child-running' }, exec)
check(stopped.interrupted === true && stopped.state === 'running', `interrupt: running (${stopped.state})`)
const [, target, authority] = calls.at(-1)
check(
  target === 'child-running' && authority.kind === 'ancestor' && authority.agent === caller,
  'interrupt: authority',
)

// An idle but loaded subagent is reported honestly instead of as a success.
const idleStop = await interrupt.execute({ subagent_id: 'child-idle' }, exec)
check(idleStop.interrupted === false && idleStop.state === 'idle', `interrupt: idle (${idleStop.state})`)
check(
  interrupt.output.render({ subagent_id: 'child-idle' }, idleStop)[0].text.includes('nothing was stopped'),
  'interrupt: idle render says nothing was stopped',
)

// A target with no live agent is not loaded: nothing was cancelled.
const coldStop = await interrupt.execute({ subagent_id: 'cold-session' }, exec)
check(coldStop.interrupted === false && coldStop.state === 'not-loaded', `interrupt: not-loaded (${coldStop.state})`)

/* -------------------------------------------------------------- redirect */

const callsBefore = calls.length
const moved = await redirect.execute({ subagent_id: 'child-running', message: 'switch to delta' }, exec)
check(moved.state === 'running' && moved.interrupted === true, `redirect: running (${moved.state})`)
check(moved.messageId === 'msg-1', 'redirect: message id')
const redirectCalls = calls.slice(callsBefore)
check(
  redirectCalls.some(([name, id]) => name === 'interrupt' && id === 'child-running'),
  'redirect: stops the current turn first',
)
const sendAfterStop = redirectCalls.findIndex(([name]) => name === 'sendMessage')
const stopAt = redirectCalls.findIndex(([name]) => name === 'interrupt')
check(stopAt !== -1 && sendAfterStop > stopAt, 'redirect: delivers the message after stopping')
check(
  redirectCalls[sendAfterStop][3][0].text === 'switch to delta',
  'redirect: carries the new instruction',
)
check(
  redirect.output.render({ subagent_id: 'child-running' }, moved)[0].text.includes('new instruction'),
  'redirect: render',
)

// An idle target is not interrupted at all, just given the message.
const idleBefore = calls.length
const nudged = await redirect.execute({ subagent_id: 'child-idle', message: 'try again' }, exec)
check(nudged.state === 'idle' && nudged.interrupted === false, `redirect: idle (${nudged.state})`)
check(
  !calls.slice(idleBefore).some(([name]) => name === 'interrupt'),
  'redirect: idle target is not interrupted',
)

let noAgent = false
try {
  await list.execute({}, { agent: undefined })
} catch (error) {
  noAgent = /requires a calling agent/.test(error.message)
}
check(noAgent, 'list: rejects a caller with no agent')

/* The route column appears only when the plugin that can change it is present. */
const routedRegistered = new Map()
apply({
  tools: { register: (definition) => routedRegistered.set(definition.name, definition) },
  agents: {
    get: (id) => ({
      id,
      status: 'idle',
      model: { current: () => ({ provider: 'alpha', model: 'model-x' }) },
    }),
  },
  get: (name) => (name === 'llm' ? { listProviders: () => [] } : undefined),
  subagents: {
    async listDescendants(rootId) {
      return [{
        kind: 'child', id: 'child-running', label: 'compute pi', mode: 'continuable',
        parentId: rootId, depth: 1, activity: 'inactive', hasChildren: false,
      }]
    },
  },
})

const routedList = routedRegistered.get('list_subagents')
const routed = await routedList.execute({}, { agent: caller, signal: undefined })
check(routed[0].route === 'alpha/model-x', 'route: shown when the llm service is there')
check(
  routedList.output.render({}, routed)[0].text.includes('alpha/model-x'),
  'route: rendered next to the status',
)

const plain = await list.execute({}, exec)
check(!('route' in plain[0]), 'route: absent when no llm service is installed')

/* ------------------------------------------------- name resolution + inbox */

// resolveName is used when the host has it, so a caller never has to list first,
// and pickup is reported by watching the target inbox.
const namedTools = new Map()
const liveAgent = { id: 'resolved-id', status: 'idle', inbox: { nextTurn: [], nextStep: [] } }
const namedCtx = {
  tools: { register: (definition) => namedTools.set(definition.name, definition) },
  agents: {
    get(id) {
      if (id === 'resolved-id') return liveAgent
      return undefined
    },
  },
  get: () => undefined,
  subagents: {
    async resolveName(_caller, reference) {
      return reference === 'reviewer' ? 'resolved-id' : reference
    },
    async sendMessage(_sender, targetId, content) {
      liveAgent.inbox.nextTurn.push({ id: 'msg-9', content })
      setTimeout(() => {
        liveAgent.inbox.nextTurn = liveAgent.inbox.nextTurn.filter((m) => m.id !== 'msg-9')
      }, 30)
      return 'msg-9'
    },
    interrupt() {},
  },
}

apply(namedCtx)

const namedExec = { agent: caller, signal: undefined }
const namedSend = namedTools.get('send_subagent_message')
const claimed = await namedSend.execute({ subagent_id: 'reviewer', message: 'hi', wait_ms: 2000 }, namedExec)
check(claimed.messageId === 'msg-9', 'send: named target message id')
check(claimed.status === 'claimed', `send: reports pickup when the inbox drains (${claimed.status})`)

const unknown = await namedSend.execute({ subagent_id: 'cold-id', message: 'hi' }, namedExec)
check(unknown.status === 'unobserved', `send: unloaded target is unobserved (${unknown.status})`)

// An interrupt reaches a name too.
const namedInterrupt = namedTools.get('interrupt_subagent')
const byName = await namedInterrupt.execute({ subagent_id: 'reviewer' }, namedExec)
check(byName.state === 'idle', `interrupt: resolves a name to the id (${byName.state})`)

if (problems.length > 0) {
  console.error('FAILED:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log('OK: 4 tools, registry shape, projection, render and service calls all behave.')
