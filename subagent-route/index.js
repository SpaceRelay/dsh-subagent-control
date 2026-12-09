/**
 * dsh-subagent-route — one obvious thing the official subagent tool cannot do:
 * send a subagent to another provider/model from a conversation that already
 * exists.
 *
 * Why the official tool cannot: it only exposes provider/model arguments when
 * the conversation recorded a "subagent/model-selection-policy" event, and that
 * event is written once, at creation time, from the settings page. Older
 * conversations have no such event, so their subagents inherit the parent route
 * and nothing else.
 *
 * This plugin sidesteps that by registering its own tool and calling
 * ctx.subagents.startActivation() directly. The service itself does not consult
 * the policy — only the official tool wrapper does — so no history has to be
 * rewritten and no official package has to be patched.
 *
 * The route is checked with the provider before a child session is created, so
 * a provider name this machine has no adapter for, or a reasoning level the
 * model does not offer, fails here with a readable message instead of leaving
 * behind a subagent that cannot answer. A model id the catalog does not list is
 * not refused on that basis alone: catalogs are advisory, and some adapters
 * accept ids they never advertise.
 */

let Schema
try {
  const loaded = await import('@deepseek-ai/schemastery')
  Schema = loaded.default ?? loaded.Schema
} catch {
  // A link-installed bundle must not require the host's packages; the plugin
  // still works with its defaults when schemastery cannot be resolved.
  Schema = undefined
}

export const name = 'dsh-subagent-route'

/**
 * `llm` checks a route before it is handed to the subagent service;
 * `subagents` starts the child and lists the tree it lives in; `agents`
 * hands out the live child whose model can be switched; `tools` publishes
 * the tools below.
 */
export const inject = ['tools', 'subagents', 'llm', 'agents']

/** The in-process provider the official `subagent` tool uses. */
const SUBAGENT_PROVIDER = 'spawn'

export const Config = Schema === undefined
  ? undefined
  : Schema.object({
    allowedModels: Schema.array(Schema.object({
      provider: Schema.string().description('LLM provider id, as list_routes reports it.'),
      model: Schema.string().description('Model id within that provider.'),
    })).default([]).volatile()
      .description('Routes subagent_route may use. Empty means every registered route is allowed.'),
  })

/**
 * Resolve a possibly volatile config value (the settings layer may wrap it).
 * @param {object} source
 * @param {string} key
 */
function readScalar(source, key) {
  const value = source[key]
  if (value !== null && typeof value === 'object') {
    if (typeof value.get === 'function') return value.get()
    if (typeof value.value !== 'undefined') return value.value
  }
  return value
}

/** @param {unknown} entry */
function routeOf(entry) {
  if (entry === null || typeof entry !== 'object') return undefined
  const provider = typeof entry.provider === 'string' ? entry.provider.trim() : ''
  const model = typeof entry.model === 'string' ? entry.model.trim() : ''
  if (provider === '' || model === '') return undefined
  return { provider, model }
}

/**
 * Normalise the plugin config into the values the tools use.
 * @param {unknown} config
 * @returns {{ allowedModels: { provider: string, model: string }[] }}
 */
export function normalizeConfig(config) {
  const source = config !== null && typeof config === 'object' ? config : {}

  const rawAllowed = readScalar(source, 'allowedModels')
  const list = Array.isArray(rawAllowed) ? rawAllowed : []
  const allowedModels = []
  for (const entry of list) {
    const route = routeOf(entry)
    if (route !== undefined) allowedModels.push(route)
  }

  return { allowedModels }
}

/** @param {unknown} error */
function messageOf(error) {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  try {
    return String(error)
  } catch {
    return 'unknown error'
  }
}

/**
 * Copy the reasoning levels out of a resolved model description. Only plain
 * fields are taken, so the result stays serialisable and detached from the
 * objects the LLM service owns.
 * @param {object} row
 * @param {object} info
 */
function attachReasoning(row, info) {
  if (info === undefined || info === null) return
  if (info.reasoning === undefined || info.reasoning === null) return
  row.reasoning = { efforts: [] }
  if (info.reasoning.defaultEffort !== undefined) {
    row.reasoning.default_effort = String(info.reasoning.defaultEffort)
  }
  for (const effort of info.reasoning.efforts ?? []) {
    row.reasoning.efforts.push({
      id: String(effort.id),
      name: typeof effort.name === 'string' ? effort.name : String(effort.id),
      ...(effort.description === undefined ? {} : { description: effort.description }),
    })
  }
}

/**
 * @param {object} ctx
 * @returns {{ info: Function, warn: Function }}
 */
function createLogger(ctx) {
  const noop = () => {}
  try {
    const factory = ctx?.logger
    if (typeof factory === 'function') {
      const scoped = factory('dsh-subagent-route')
      if (scoped !== null && typeof scoped === 'object') {
        return {
          info: typeof scoped.info === 'function' ? (...args) => scoped.info(...args) : noop,
          warn: typeof scoped.warn === 'function' ? (...args) => scoped.warn(...args) : noop,
        }
      }
    }
  } catch {
    // fall through to the silent fallback
  }
  return { info: noop, warn: noop }
}

/**
 * The route a conversation is actually using right now. A request header wins
 * over the options the agent was created with, because the header is what the
 * current turn really sends.
 * @param {object} parent
 * @returns {{ provider?: string, model?: string, reasoningEffort?: string }}
 */
function parentAgentOptions(parent) {
  const options = parent?.options !== null && typeof parent?.options === 'object' ? parent.options : {}
  let requestConfig
  try {
    requestConfig = parent?.session?.requestHeader?.()?.config
  } catch {
    requestConfig = undefined
  }
  if (requestConfig === undefined || requestConfig === null) return { ...options }

  const { provider: _provider, model: _model, reasoningEffort: _reasoningEffort, ...rest } = options
  return {
    ...rest,
    provider: requestConfig.provider,
    model: requestConfig.model,
    ...(requestConfig.reasoningEffort === undefined ? {} : { reasoningEffort: requestConfig.reasoningEffort }),
  }
}

/**
 * Ask the LLM service whether this route can be called. One call covers the
 * two mistakes every adapter agrees on: a provider nothing is registered for,
 * and a reasoning effort the model does not offer. A model id outside the
 * catalog is deliberately not one of them — catalog membership is advisory, and
 * an adapter such as the DeepSeek one accepts any id and degrades instead of
 * refusing.
 * @param {object} llm
 * @param {{ provider?: string, model?: string, reasoningEffort?: string }} parentOptions
 * @param {{ provider?: string, model?: string, reasoningEffort?: string }} requested
 * @param {AbortSignal} signal
 */
async function preflightRoute(llm, parentOptions, requested, signal) {
  const provider = requested.provider ?? parentOptions.provider
  const model = requested.model ?? parentOptions.model
  if (provider === undefined || model === undefined) {
    throw new Error('cannot pick a child route: neither the request nor the calling conversation names a provider and model')
  }
  const routeChanged = provider !== parentOptions.provider || model !== parentOptions.model
  // A different model usually has a different set of efforts, so the parent's
  // effort is only carried over when the route stays the same.
  const reasoningEffort = requested.reasoningEffort ?? (routeChanged ? undefined : parentOptions.reasoningEffort)
  await llm.resolveCallConfig({
    provider,
    model,
    ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
  }, signal)
}

/**
 * Ask the provider whether it will answer for a model it did not list. A model
 * list is only a catalogue; the adapter behind the provider decides what it can
 * actually call. Returns either the resolved description or the reason the
 * provider refused.
 * @param {object} llm
 * @param {string} provider
 * @param {string} model
 * @param {AbortSignal} signal
 * @returns {Promise<{ info?: object, rejection?: string }>}
 */
async function probeUnlistedModel(llm, provider, model, signal) {
  try {
    return { info: await llm.resolveModelInfo(provider, model, signal) }
  } catch (error) {
    return { rejection: messageOf(error) }
  }
}

/**
 * The rows of the tree below the caller, without the diagnostic ones.
 * @param {object} ctx
 * @param {object} caller
 * @param {AbortSignal} signal
 * @returns {Promise<object[]>}
 */
async function childRows(ctx, caller, signal) {
  const rows = await ctx.subagents.listDescendants(caller.id, signal)
  if (!Array.isArray(rows)) return []
  return rows.filter((row) => row !== null && typeof row === 'object' && (row.kind === undefined || row.kind === 'child'))
}

/**
 * How a row is addressed: the path list_subagents shows when the host gives
 * one, otherwise the label, otherwise the session id.
 * @param {object} row
 * @returns {string}
 */
function displayNameOf(row) {
  if (typeof row?.path === 'string' && row.path !== '') return row.path
  if (typeof row?.label === 'string' && row.label !== '') return row.label
  return String(row?.id ?? '')
}

/**
 * Find one subagent in the tree below the caller. The tree is the permission
 * boundary, exactly as it is for the other tools here: a name or an id from
 * somewhere else cannot match.
 * @param {object} ctx
 * @param {object} caller
 * @param {string} wanted
 * @param {AbortSignal} signal
 * @returns {Promise<object>}
 */
async function findTreeRow(ctx, caller, wanted, signal) {
  const rows = await childRows(ctx, caller, signal)
  const hit = rows.find((row) => row.id === wanted)
    ?? rows.find((row) => row.path === wanted)
    ?? rows.find((row) => typeof row.path === 'string' && row.path.split('/').at(-1) === wanted)
    ?? rows.find((row) => row.label === wanted)
  if (hit === undefined) {
    const known = rows.map((row) => displayNameOf(row)).join(', ')
    const hint = known === '' ? '' : ` (known: ${known})`
    throw new Error(`no subagent named "${wanted}" is below this conversation${hint}; run list_subagents to see the ones you started`)
  }
  return hit
}

/**
 * The live agent behind a just-started activation. The host may hand back the
 * child id; otherwise the tree is asked for the name it just created.
 * @param {object} ctx
 * @param {object} caller
 * @param {object} started
 * @param {AbortSignal} signal
 * @returns {Promise<object | undefined>}
 */
async function resolveStartedChild(ctx, caller, started, signal) {
  const direct = started?.childId ?? started?.id
  if (typeof direct === 'string' && direct !== '') {
    const agent = ctx.agents?.get?.(direct)
    if (agent !== undefined && agent !== null) return agent
  }
  const name = typeof started?.name === 'string' ? started.name : ''
  if (name === '') return undefined
  try {
    const row = await findTreeRow(ctx, caller, name, signal)
    return ctx.agents?.get?.(row.id)
  } catch {
    return undefined
  }
}

/**
 * Split a "provider/model" string. Everything before the first slash is the
 * provider id, so a model id may contain slashes of its own.
 * @param {unknown} value
 * @returns {{ provider: string, model: string } | undefined}
 */
function parseRemapTo(value) {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  const cut = trimmed.indexOf('/')
  const provider = cut <= 0 ? '' : trimmed.slice(0, cut).trim()
  const model = cut <= 0 ? '' : trimmed.slice(cut + 1).trim()
  if (provider === '' || model === '') {
    throw new Error(`remap_to must look like "provider/model" (got "${trimmed}")`)
  }
  return { provider, model }
}

/** @param {{ provider?: string, model?: string }} route */
function routePair(route) {
  const pair = {}
  if (typeof route?.provider === 'string' && route.provider !== '') pair.provider = route.provider
  if (typeof route?.model === 'string' && route.model !== '') pair.model = route.model
  return pair
}

/** @param {{ provider?: string, model?: string }} route */
function routeText(route) {
  const pair = routePair(route)
  return `${pair.provider ?? 'unknown'}/${pair.model ?? 'unknown'}`
}

/**
 * The route a live agent is on right now.
 * @param {object} agent
 * @returns {Promise<{ provider?: string, model?: string, reasoningEffort?: string }>}
 */
async function readRoute(agent) {
  const current = await agent.model.current()
  const route = routePair(current)
  if (typeof current?.reasoningEffort === 'string' && current.reasoningEffort !== '') {
    route.reasoningEffort = current.reasoningEffort
  }
  return route
}

/**
 * The single place that moves a live subagent to another route. The switch
 * tool and subagent_route with remap_to both come through here, so the
 * allow-list, the provider preflight and the read-back check are never skipped.
 * @param {object} ctx
 * @param {object} config
 * @param {object} target a live agent, from ctx.agents.get()
 * @param {{ provider: string, model: string, reasoningEffort?: string }} requested
 * @param {AbortSignal} signal
 * @param {string} displayName
 * @returns {Promise<{ name: string, changed: boolean, previous: object, current: object }>}
 */
async function applyRouteToChild(ctx, config, target, requested, signal, displayName) {
  const live = normalizeConfig(config)
  const { provider, model } = requested
  const reasoningEffort = requested.reasoningEffort

  if (live.allowedModels.length > 0) {
    const allowed = live.allowedModels.some((route) => route.provider === provider && route.model === model)
    if (!allowed) {
      const list = live.allowedModels.map((route) => `${route.provider}/${route.model}`).join(', ')
      throw new Error(`route "${provider}/${model}" is not in this plugin's allow-list (allowed: ${list})`)
    }
  }

  const modelApi = target?.model
  if (modelApi === undefined || modelApi === null
    || typeof modelApi.current !== 'function' || typeof modelApi.select !== 'function') {
    throw new Error(`subagent ${displayName} does not expose a switchable model, so its route cannot be changed`)
  }

  const previous = await readRoute(target)
  await preflightRoute(ctx.llm, previous, { provider, model, reasoningEffort }, signal)
  signal.throwIfAborted()

  // The same rule a spawn follows: a different model gets its own default
  // effort, while an unchanged route keeps the effort it already has.
  const routeChanged = previous.provider !== provider || previous.model !== model
  const effort = reasoningEffort ?? (routeChanged ? undefined : previous.reasoningEffort)

  if (!routeChanged && effort === previous.reasoningEffort) {
    return { name: displayName, changed: false, previous: routePair(previous), current: { provider, model } }
  }

  await modelApi.select({
    provider,
    model,
    ...(effort === undefined ? {} : { reasoningEffort: effort }),
  })

  // A route that did not stick is a failure, not a success with a warning: say
  // so instead of pretending the child moved.
  const now = await readRoute(target)
  if (now.provider !== provider || now.model !== model) {
    throw new Error(`asked ${displayName} to move to ${provider}/${model}, but it still reports ${routeText(now)}; nothing was changed`)
  }
  return { name: displayName, changed: true, previous: routePair(previous), current: routePair(now) }
}

const ROUTE_PAIR = {
  type: 'object',
  additionalProperties: false,
  properties: {
    provider: { type: 'string' },
    model: { type: 'string' },
  },
}

const SWITCH_OUTPUT = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'changed', 'previous', 'current'],
  properties: {
    name: { type: 'string' },
    changed: { type: 'boolean' },
    previous: ROUTE_PAIR,
    current: ROUTE_PAIR,
  },
}

const ACTIVATION_OUTPUT = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'name'],
  properties: {
    kind: { type: 'string', enum: ['activation'] },
    name: { type: 'string' },
  },
}

const EFFORT_ITEM = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'name'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
  },
}

const MODEL_ITEM = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'name'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    reasoning: {
      type: 'object',
      additionalProperties: false,
      required: ['efforts'],
      properties: {
        default_effort: { type: 'string' },
        efforts: { type: 'array', items: EFFORT_ITEM },
      },
    },
  },
}

const PROVIDER_GROUP = {
  type: 'object',
  additionalProperties: false,
  required: ['provider', 'name', 'models'],
  properties: {
    provider: { type: 'string' },
    name: { type: 'string' },
    models: { type: 'array', items: MODEL_ITEM },
    note: { type: 'string' },
  },
}

/**
 * @param {object} ctx
 * @param {object} config
 */
export function apply(ctx, config) {
  const logger = createLogger(ctx)

  // Own the settings page: the browser half renders the form, so the host must
  // not auto-generate a second one from the Config schema.
  ctx.inject(['settings'], (child) => {
    try {
      child.settings.configure({ auto: false }, ctx.fiber)
    } catch (error) {
      logger.warn(`could not take over the settings page: ${messageOf(error)}`)
    }
  })

  ctx.tools.register({
    name: 'subagent_route',
    description:
      'Start a subagent on a provider and model you name, in any conversation, including one that was already running before this plugin existed. ' +
      'Use it when the work should run on a different channel or a cheaper or stronger model than the current one. ' +
      'The route is checked with the provider first, so a misspelled provider or a reasoning level the model does not offer fails immediately instead of leaving a child that cannot answer. ' +
      'The subagent gets no copy of this conversation; write the whole task into prompt. ' +
      'Use list_routes to see what provider and model ids exist.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['description', 'prompt', 'provider', 'model'],
      properties: {
        description: {
          type: 'string',
          description: 'A short (3-5 word) description of the delegated task, for display. Use the language of the current request.',
        },
        prompt: {
          type: 'string',
          description: 'The complete, self-contained task for the subagent. It does not share this conversation, so include everything it needs.',
        },
        provider: {
          type: 'string',
          description: 'LLM provider id, exactly as list_routes reports it.',
        },
        model: {
          type: 'string',
          description: 'Model id within that provider, exactly as list_routes reports it.',
        },
        reasoning_effort: {
          type: 'string',
          description: 'Reasoning effort id for the chosen model. Omit to use that model\'s default effort.',
        },
        name: {
          type: 'string',
          description: 'Optional short name for the subagent, unique among the subagents you start: lower-case letters, digits, and hyphens, starting with a letter, at most 32 characters.',
        },
        cwd: {
          type: 'string',
          description: 'Optional working directory for the subagent. Defaults to this conversation\'s directory.',
        },
        remap_to: {
          type: 'string',
          description: 'Optional "provider/model" to move the new subagent onto right after it starts. Its first step still runs on provider/model; from its next step on it uses this route. Fails the whole call when the move does not stick.',
        },
      },
    },
    output: {
      schema: ACTIVATION_OUTPUT,
      render: (args, value) => [{
        type: 'text',
        text: `started subagent ${value.name} on ${args.provider}/${args.model}`,
      }],
      presentationMeta: (_args, value) => ({ kind: value.kind, name: value.name }),
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const live = normalizeConfig(config)

      const parent = exec.agent
      if (parent === undefined) {
        throw new Error('subagent_route requires a calling agent (exec.agent was undefined)')
      }

      const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : ''
      if (prompt === '') throw new Error('subagent_route needs a non-empty prompt')
      const provider = typeof args.provider === 'string' ? args.provider.trim() : ''
      if (provider === '') throw new Error('subagent_route needs a non-empty provider')
      const model = typeof args.model === 'string' ? args.model.trim() : ''
      if (model === '') throw new Error('subagent_route needs a non-empty model')

      const rawEffort = args.reasoning_effort
      const reasoningEffort = typeof rawEffort === 'string' && rawEffort.trim() !== '' ? rawEffort.trim() : undefined

      // Parse the remap before anything is started, so a malformed string costs
      // nothing. Whether the route is reachable is only known once the child
      // exists, and that failure is reported as a spawn failure below.
      const remap = parseRemapTo(args.remap_to)

      if (live.allowedModels.length > 0) {
        const allowed = live.allowedModels.some((route) => route.provider === provider && route.model === model)
        if (!allowed) {
          const list = live.allowedModels.map((route) => `${route.provider}/${route.model}`).join(', ')
          throw new Error(`route "${provider}/${model}" is not in this plugin's allow-list (allowed: ${list})`)
        }
      }

      if (ctx.subagents.getProvider(SUBAGENT_PROVIDER) === undefined) {
        throw new Error(`no subagent provider is registered under "${SUBAGENT_PROVIDER}"; cannot start a subagent`)
      }

      await preflightRoute(ctx.llm, parentAgentOptions(parent), { provider, model, reasoningEffort }, exec.signal)
      exec.signal.throwIfAborted()

      const maxDepth = ctx.subagents.resolveMaxDepth()
      const label = typeof args.description === 'string' && args.description.trim() !== ''
        ? args.description.trim()
        : `subagent on ${provider}/${model}`

      const started = await ctx.subagents.startActivation({
        provider: SUBAGENT_PROVIDER,
        label,
        ...(args.name === undefined ? {} : { name: args.name }),
        prompt: [{ type: 'text', text: prompt }],
        parent,
        ...(args.cwd === undefined ? {} : { cwd: args.cwd }),
        agentOptions: {
          provider,
          model,
          ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
        },
        ...(maxDepth === undefined ? {} : { maxDepth }),
        signal: exec.signal,
        delivery: 'parent',
      })

      logger.info(`started ${started.name} on ${provider}/${model}`)

      // A remap that does not stick is a failed spawn, not a warning: the caller
      // asked for this route, and a child running somewhere else would answer on
      // a channel the caller never chose.
      if (remap !== undefined) {
        const child = await resolveStartedChild(ctx, parent, started, exec.signal)
        if (child === undefined) {
          throw new Error(`started subagent ${started.name}, but it could not be found afterwards, so remap_to ${remap.provider}/${remap.model} was not applied`)
        }
        const moved = await applyRouteToChild(ctx, config, child, remap, exec.signal, started.name)
        logger.info(`remapped ${moved.name} to ${moved.current.provider}/${moved.current.model}`)
      }

      return { kind: 'activation', name: started.name }
    },
  })

  ctx.tools.register({
    name: 'list_routes',
    description:
      'List the provider and model ids that subagent_route accepts. ' +
      'Pass provider to narrow the list, or provider and model together to see that model\'s reasoning efforts. ' +
      'Without arguments it lists every registered provider, which can be long.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        provider: {
          type: 'string',
          description: 'Only list this provider. Omit to list every registered provider.',
        },
        model: {
          type: 'string',
          description: 'Only this model, including its reasoning efforts. Requires provider.',
        },
      },
    },
    output: {
      schema: { type: 'array', items: PROVIDER_GROUP },
      render: (_args, groups) => {
        if (groups.length === 0) return [{ type: 'text', text: '(no providers)' }]
        const lines = []
        for (const group of groups) {
          const count = group.models.length
          lines.push(`${group.provider}  (${group.name})  ${count} ${count === 1 ? 'model' : 'models'}`)
          if (group.note !== undefined) lines.push(`  ! ${group.note}`)
          for (const model of group.models) {
            const efforts = model.reasoning === undefined
              ? ''
              : `  efforts: ${model.reasoning.efforts.map((effort) => effort.id).join(', ')}`
            lines.push(`  ${model.id}${model.name === model.id ? '' : `  (${model.name})`}${efforts}`)
          }
        }
        return [{ type: 'text', text: lines.join('\n') }]
      },
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const llm = ctx.llm
      const onlyProvider = typeof args.provider === 'string' && args.provider.trim() !== '' ? args.provider.trim() : undefined
      const onlyModel = typeof args.model === 'string' && args.model.trim() !== '' ? args.model.trim() : undefined

      if (onlyModel !== undefined && onlyProvider === undefined) {
        throw new Error('list_routes needs provider when model is given')
      }

      const providers = llm.listProviders()
      const wanted = onlyProvider === undefined ? providers : providers.filter((entry) => entry.id === onlyProvider)
      if (onlyProvider !== undefined && wanted.length === 0) {
        const known = providers.map((entry) => entry.id).join(', ')
        throw new Error(`no LLM provider is registered under "${onlyProvider}" (known: ${known})`)
      }

      const groups = []
      for (const provider of wanted) {
        exec.signal.throwIfAborted()
        const group = { provider: provider.id, name: provider.name, models: [] }
        let models = []
        try {
          models = await llm.listModels(provider.id)
        } catch (error) {
          group.note = `this provider did not return a model list: ${messageOf(error)}`
        }

        for (const model of models) {
          if (onlyModel !== undefined && model.id !== onlyModel) continue
          const row = { id: model.id, name: model.name }
          if (model.description !== undefined) row.description = model.description
          if (onlyModel !== undefined) {
            try {
              attachReasoning(row, await llm.resolveModelInfo(provider.id, model.id, exec.signal))
            } catch (error) {
              group.note = `could not read the details of ${model.id}: ${messageOf(error)}`
            }
          }
          group.models.push(row)
        }

        // A model missing from the catalogue is not proof that the route is
        // dead: the provider itself is the authority, and some adapters accept
        // any id. Ask it directly before saying the model does not exist.
        if (onlyModel !== undefined && group.models.length === 0) {
          const notes = group.note === undefined ? [] : [group.note]
          const probe = await probeUnlistedModel(llm, provider.id, onlyModel, exec.signal)
          if (probe.rejection === undefined) {
            const row = { id: onlyModel, name: onlyModel }
            attachReasoning(row, probe.info)
            group.models.push(row)
            notes.push(`"${onlyModel}" is not in this provider's model list, but the provider accepts it`)
          } else {
            notes.push(`"${onlyModel}" is not listed by this provider: ${probe.rejection}`)
          }
          group.note = notes.join('; ')
        }
        groups.push(group)
      }

      return groups
    },
  })

  ctx.tools.register({
    name: 'switch_subagent_model',
    description:
      'Move a subagent that already exists onto a different provider or model, without restarting it and without losing what it has done so far. ' +
      'The change takes effect on its next step, never in the middle of the step it is running now. ' +
      'Pass the subagent by the name list_subagents shows. The subagent must be below this conversation, and the route must be one this plugin allows. ' +
      'Use list_routes to see what provider and model ids exist.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'provider', 'model'],
      properties: {
        name: {
          type: 'string',
          description: 'The subagent to move, as list_subagents shows it: its path, its label, or its session id.',
        },
        provider: {
          type: 'string',
          description: 'LLM provider id to move it to, exactly as list_routes reports it.',
        },
        model: {
          type: 'string',
          description: 'Model id within that provider, exactly as list_routes reports it.',
        },
        reasoning_effort: {
          type: 'string',
          description: 'Reasoning effort id for the new model. Omit to use that model\'s default effort.',
        },
      },
    },
    output: {
      schema: SWITCH_OUTPUT,
      render: (args, value) => [{
        type: 'text',
        text: value.changed
          ? `moved ${value.name} from ${routeText(value.previous)} to ${routeText(value.current)}; it applies on its next step`
          : `${value.name} was already on ${routeText(value.current)}; nothing changed`,
      }],
      presentationMeta: (_args, value) => ({ kind: 'switch', name: value.name, changed: value.changed }),
    },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const caller = exec.agent
      if (caller === undefined) {
        throw new Error('switch_subagent_model requires a calling agent (exec.agent was undefined)')
      }

      const wanted = typeof args.name === 'string' ? args.name.trim() : ''
      if (wanted === '') throw new Error('switch_subagent_model needs a non-empty name')
      const provider = typeof args.provider === 'string' ? args.provider.trim() : ''
      if (provider === '') throw new Error('switch_subagent_model needs a non-empty provider')
      const model = typeof args.model === 'string' ? args.model.trim() : ''
      if (model === '') throw new Error('switch_subagent_model needs a non-empty model')

      const rawEffort = args.reasoning_effort
      const reasoningEffort = typeof rawEffort === 'string' && rawEffort.trim() !== '' ? rawEffort.trim() : undefined

      // The tree below the caller is the permission boundary: a name or id that
      // belongs to someone else's subagent simply is not in this list.
      const row = await findTreeRow(ctx, caller, wanted, exec.signal)
      const target = ctx.agents?.get?.(row.id)
      if (target === undefined || target === null) {
        throw new Error(`subagent ${displayNameOf(row)} is not loaded right now, so its model cannot be switched; it starts again on the route it was created with`)
      }

      const result = await applyRouteToChild(
        ctx,
        config,
        target,
        { provider, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) },
        exec.signal,
        displayNameOf(row),
      )

      logger.info(result.changed
        ? `moved ${result.name} to ${result.current.provider}/${result.current.model}`
        : `${result.name} was already on ${result.current.provider}/${result.current.model}`)

      return result
    },
  })

  logger.info('subagent_route, list_routes and switch_subagent_model are available')
}