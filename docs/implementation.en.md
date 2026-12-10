# dsh-subagent-control — implementation notes

For maintainers. User-facing docs live in [../README.en.md](../README.en.md).

## Why these four tools are still useful

The Harness ships `list_agents`, `send_message` and `interrupt_agent`, and those are the tools to prefer. What they leave open: `list_agents` lists the whole tree from the root and offers no "only the ones I started" filter; `send_message` addresses any agent in the same tree by name and reports only that the message left; `interrupt_agent` is disabled in the shipped configuration; and nothing stops a subagent and re-tasks it in one step.

As of DSH 0.2.2 the Agent Team bundle no longer registers tools with the shipped names, and team membership is ordinary subagent ancestry, so there is no team marker to resolve. This bundle fills those gaps and nothing else.

## Tools and the calls underneath

| Tool | Parameters | Underlying call |
| --- | --- | --- |
| `list_subagents` | `scope?`: `children` \| `descendants` (default `children`) | `ctx.subagents.listDescendants()`, keeping `depth === 1` by default |
| `send_subagent_message` | `subagent_id`, `message` (both required), `wait_ms?` | resolve the reference inside the caller's subtree, then `ctx.subagents.resolveName()` as a fallback, then `ctx.subagents.sendMessage()`, then poll `ctx.agents.get(id).inbox` to see whether it was picked up |
| `interrupt_subagent` | `subagent_id` (required) | confirm the target is below the caller, read `ctx.agents.get(id)` for state, then `ctx.subagents.interrupt()` with ancestor authority |
| `redirect_subagent` | `subagent_id`, `message` (both required) | confirm as above, stop, wait for the target to stop running (up to 1.5 s), then `sendMessage()` with the new instruction |

Each listing line is `id  status  "label"  name=|path=  provider/model  depth=`; `status` comes from `ctx.agents.get(id)?.status === 'running'`. The route column only appears when `dsh-subagent-route` is installed too: it is detected with `ctx.get('llm')`, which adds no dependency, and the column is simply absent when that returns nothing. The address segment is the form the three tools actually accept: a direct child is printed as `name=`, a deeper member as `path=` (its path from the caller), because a deeper bare name can be reused on another branch.

## The three places that report what actually happened

- **`interrupt_subagent` returns one of three states** (`running` / `idle` / `not-loaded`) because `interrupt()` is fire-and-return: when the target is not loaded or is closing, it returns without doing anything. The earlier version answered `accepted: true` unconditionally, which reported "stopped" for work that was never stopped; the state now comes from whether `ctx.agents.get(id)` exists and is running.
- **`send_subagent_message` returns `claimed` / `pending` / `unobserved`** by polling whether the target inbox still holds that `messageId` in `nextTurn` + `nextStep`. `unobserved` means the target is not loaded, so the message sits in durable storage where the process cannot see it; that is reported rather than guessed. `wait_ms` is capped at 30 s and defaults to 0, which checks once.
- **`redirect_subagent` is its own tool rather than an option on interrupt** because order matters: `sendMessage()` uses `delivery: 'steer'` internally, so while the target is still running a new instruction is delivered as steering into the turn being cancelled. Stopping first, waiting until `status` is no longer `running`, and only then sending is what makes it land as a fresh task.

## Addressing by name

The host's `resolveName(caller, name, signal)` resolves from the **tree root**: `lead` returns the root, a slash-separated path walks down through the catalogs, and text that matches no name is handed back unchanged as a Session id. That serves a root caller. It does not serve a subagent: the names its own `list_subagents` shows are its children's, but `resolveName` looks from the root, misses, and passes the text on as an id — so a message comes back `unavailable` and an interrupt answers `not-loaded` for something that is `running`, both without an error.

The plugin therefore resolves inside the caller's own subtree first: it matches `row.name === reference || row.path === reference` against `listDescendants(caller.id)` and returns that id; only when nothing matches does it defer to `resolveName` (root-relative paths and `lead` still work), and text that is not name-shaped is passed through as an id. A reference matching more than one member is an error listing the candidate ids and paths rather than a guess — with one exception: a single depth-1 match wins, since that is what the default listing shows.

Separately, `interrupt()` returns silently for an id it holds no activation for, and the plugin used to read that silence as `not-loaded`, so a wrong address produced a confident "nothing was running". `interrupt_subagent` and `redirect_subagent` now confirm the target is either loaded or inside the caller's subtree and fail with a message otherwise; a genuinely cold subagent still reports `not-loaded`.

## Behaviour and limits

- **One-shot subagents are hidden.** They cannot accept a follow-up message, so listing them would only invite a call that is guaranteed to fail.
- **A broken record is reported, not thrown.** A child whose state cannot be read comes back as a diagnostic entry (`corrupt` / `unsupported` / `unavailable`) instead of turning the whole listing into an error.
- **`send_subagent_message` reaches any agent in the same tree.** That is the service rule as of 0.2.2, and the plugin does not widen it; the shipped `send_message` does the same thing, addressed by name.
- **`interrupt_subagent` and `redirect_subagent` reach descendants**, so any ancestor can also stop a grandchild.
- **Every failure names its cause**: no calling agent, unknown id, or an id that is not yours.
- **No config, no storage.** The four core tools read only those two services (`subagents` and `agents`) and write nothing; the optional components additionally read session logs read-only, see below.

## Stopping and re-steering are two different things

What follows was measured on a live Harness on 2026-12-10, not inferred. The method: start a subagent, have it run a long command, call each tool while it is running, then read that subagent's own session log back event by event.

Called on its own, `interrupt_subagent` aborts the step that is running. The job behind the command settles, the tool result comes back as `Error: tool call aborted`, and the turn then ends as aborted by the parent. The subagent still exists; it has simply stopped and does nothing. To get it working again you have to send it another message, which it reads at the start of the next turn. In other words, there is one turn boundary between stopping it and telling it what to do instead.

`redirect_subagent` joins those two steps into one operation. The order in the measured log was: the old job settles, the old turn aborts, the new instruction enters the inbox as a pending message, a new turn starts immediately and reads it. It is the same subagent with the same context, not a replacement. The instruction arrives after the abort, so it is never cut off mid-delivery.

Two things are easy to misread here. First, both tools answer with a one-line acknowledgement ("interrupt requested", "stopped and handed the new instruction"). That means the request was delivered, not that it is finished; to confirm the subagent really stopped, read the session log or list it again and check the status. Second, messages already queued when an interrupt lands are not lost — the next turn reads them as usual, which the `interrupt_subagent` run confirmed.

## Compatibility

- DSH with the `tools`, `subagents` and `agents` services (0.2.x and later).
- Node `^22.19.0 || >=24.0.0`.
- **Zero external dependencies** — no runtime dependency, no peer dependency, no bare-specifier import; the only imports are package-relative helpers (`components/shared.js`). The tools are plain tool-table objects with explicit JSON Schemas, so they install and behave identically from npm or from a linked checkout.

## Name collisions

`dsh-subagent-library` also registers a global `list_subagents` tool. Two global registrations of one name cannot both win: install one of them, or remember that the other may shadow this one.

The three new names were chosen precisely because they do **not** collide with the built-in `list_agents` / `send_message` / `interrupt_agent`.

## Installing as a developer

Through the plugin panel / market, or with `plugin_manager install_bundle`. From a checkout, pass the **directory path** instead of the npm spec. A host-side plugin applies immediately — no restart — and the three tool names are visible right away.

## The two optional components

Two extra tools ship as **separate components**, each with its own row and switch in the plugin panel (Wait for subagents, Delegation budget & outcomes). Both start disabled; turning one on registers exactly one tool.

| Component | Tool | What it does | Risk |
| --- | --- | --- | --- |
| Wait for subagents | `wait_subagents` | Wait for the whole subtree (bounded by `timeout_seconds`) instead of ending your turn first | blocks up to the timeout |
| Delegation budget & outcomes | `subagent_budget` | Read-only report: depth limit, how deep the tree goes, how many sit on each level, running/inactive counts, plus why each subagent stopped. Outcome rows can be narrowed with `subagent_id`, `scope`, `include_completed`, `limit` | reads session logs read-only, see below |

The counting half of "Delegation budget & outcomes" comes from `ctx.subagents.listDescendants()` and always covers the whole subtree; the outcome half opens each subagent's own session log through `sessionPersistence.open(id, 'read')` and takes the last turn's end reason (completed, who stopped it, error code, and so on). The narrowing parameters only affect the outcome rows. This component therefore also injects `sessionPersistence`: if that service is unavailable the whole component fails to load. It writes nothing and never starts, stops or messages anything.

## Tests

```powershell
npm test    # node test/smoke.mjs && node test/smoke-extras.mjs
```

Coverage: registry shape, projection and rendering, the parameters of the service calls behind each tool (`listDescendants`, `sendMessage`, `interrupt` and `resolveName`), subtree addressing by name and path (including the caller-is-itself-a-subagent case, against a fake `resolveName` that reproduces the host's root-anchored behaviour), the duplicate-name error, a target outside the subtree being rejected, the error when there is no calling agent, the outcome projection over every session-log end shape, and that each of the two components mounts alone and registers exactly one tool.
