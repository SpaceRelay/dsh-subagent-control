/**
 * Validate the tool schemas against the Harness's own checker.
 *
 * The smoke tests prove the definitions are shaped like registry entries; they
 * cannot prove the Harness accepts the JSON Schemas, because the checker lives
 * inside the installed DSH. This script imports that checker directly from the
 * installation and runs it over every parameter and output schema this package
 * registers, so a schema violation is caught before installing rather than
 * surfacing as a tool that silently fails to register.
 */
import { apply } from '../index.js'
import { apply as waitApply } from '../components/wait/index.js'
import { apply as budgetApply } from '../components/budget/index.js'

const toolsDir = process.argv[2]
if (toolsDir === undefined) {
  console.error('usage: node test/schema.mjs <path to dsh-tools/lib>')
  process.exit(2)
}

const shared = await import(new URL('shared-DGx6D7zk.js', `file:///${toolsDir.replace(/\\/g, '/')}/`).href)
// The shipped build exports these two validators under minified aliases.
const assertObjectJsonSchema = shared.p
const assertSupportedJsonSchema = shared.m
if (typeof assertObjectJsonSchema !== 'function' || typeof assertSupportedJsonSchema !== 'function') {
  console.error('could not find the schema validators in ' + toolsDir)
  process.exit(2)
}

const registered = new Map()
const ctx = {
  tools: { register: (definition) => registered.set(definition.name, definition) },
  agents: { get: () => undefined },
  get: () => undefined,
  subagents: {
    async listDescendants() {
      return []
    },
    async sendMessage() {
      return 'msg'
    },
    interrupt() {},
    resolveMaxDepth: () => 4,
    rootOf: (caller) => caller,
    async waitForTreeWork() {
      return false
    },
  },
  sessionPersistence: { async open() { throw new Error('not used') } },
}

apply(ctx)
waitApply(ctx)
budgetApply(ctx)

const problems = []
for (const [toolName, definition] of registered) {
  try {
    assertObjectJsonSchema(definition.parameters)
  } catch (error) {
    problems.push(`${toolName}.parameters: ${error.message}`)
  }
  const output = definition.output?.schema
  if (output === undefined) {
    problems.push(`${toolName}.output.schema: missing`)
    continue
  }
  try {
    assertSupportedJsonSchema(output)
  } catch (error) {
    problems.push(`${toolName}.output.schema: ${error.message}`)
  }
}

if (problems.length > 0) {
  console.error('FAILED:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log(`OK: ${registered.size} tool schemas accepted by the Harness checker (${[...registered.keys()].join(', ')}).`)
