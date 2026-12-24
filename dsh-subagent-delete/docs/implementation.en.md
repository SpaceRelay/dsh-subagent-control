# Implementation — Subagent Delete (dsh-subagent-delete)

The subagent deleter: delete or restore **one** subagent at the header's "N subagents" cell, and keep the count in step with the disk.

## How it hooks in

| Layer | What it holds |
|---|---|
| Host half | `index.js`: registers the five `connection.fetch` routes (`/api/dsh-subagent-delete/*`), one model tool `delete_subagent`, and the trash manifest plus the directory moves |
| Browser half | `client.js`: a classic script plus `window.__ModuleLoader__`; registers one cell side by side with the shipped count cell (`id: subagent-delete`, `order: 11`) and does delete/restore in a popover |
| Data plane | The session directory moves into `<trashRoot>/<entryId>/` (a same-volume `rename`), the projection cache `sessions/<id>.json` moves with it; the parent session's log is not touched |
| Tombstones | The browser half only reads the server-side manifest (`/state`) and filters the `childIds` out of the count and the list — the client projection is push-only, so rows cannot be dropped locally |

## Behaviour boundaries

- **Delete** = validate → stop the agent (only when the plugin holds that session's `AgentHandle`) → `rename` the directory → move the projection cache → write the manifest → `emit('api-session/removed')`. If any step before the disk write fails, the disk does not change.
- **Restore** = `rename` everything back the way the manifest records it → delete the manifest → `emit('api-session/added')`.
- **Delete forever** = remove the whole `<entryId>` directory.
- A running target, a target that was already resident before the plugin loaded, and a target with descendants that came without `cascade` are all refused, and nothing is written.
- A ghost row (in the catalog, no session files) can be deleted; the manifest records `moved: false`.

## Key implementation constraints (why it is written this way)

| Constraint | Consequence |
|---|---|
| The parent session's log is append-only; `subagent/catalog` has no removal event | A row cannot disappear from the log, only the browser half can filter it; uninstalling the plugin brings the count back |
| `SessionProjectionCache` owns the `session_projcache` domain exclusively | The plugin cannot `open` the same domain a second time and moves the file instead, `sessions/<id>.json` |
| `ctx.agents` exposes no `dispose-by-id` | The plugin captures an `AgentHandle` by wrapping `resume`/`create`; only the ones it has seen can be released |
| `session.lock` is held for the whole life of a write handle | The agent must be released before the directory can move |
| A list cell's `(id, priority)` must be unique; only the same id replaces | Add one more cell side by side under the new id `subagent-delete`, **without a priority**, and the shipped `subagent-catalog` stays as it is |
| The client projection store is push-only | The count can only be filtered at render time from the server-side manifest; the hook is a wrapper around `ctx.sessions.list.set`, and the shipped component is not touched |

## Slot and routes

- Client seat: `conversation.session.header.actions`, fixed at `{ id: 'subagent-delete', order: 11 }` (no priority, so the shipped `subagent-catalog` is not shadowed).
- The count stays in step through a wrapper around `ctx.sessions.list.set`: before publishing, the tombstoned `childId`s are filtered out of `projectionsBySession[*].values.subagentCatalog`, while `ids`/`byId`/`phase` are left as they are (a child session can still be opened).
- A child session (`origin === 'subagent'`) renders no count cell, matching shipped behaviour.
- Routes: `POST /api/dsh-subagent-delete/{state,list,delete,restore,purge}`, all `requestBody: 'buffered'`, refusals returned as `{ ok: false, code, message }`.

## Version and output contract

- `engines.dsh >=0.2.1-rc.1` (no upper bound), `engines.node >=24`; the host composes the patch layer from `dsh.bundle` and loads the browser half per `dsh.client.platform = 'web'` (the desktop build loads the same bundle).
- The tool output has a fixed schema (`ok / dryRun / entryId / parentId / deleted[] / refused{code,message}`); a refusal is not an exception but `ok: false`.
- The trash manifest `entry.json` is version `1`; its fields are in the README.

## Tests

`scripts/selftest.mjs` (host half, 58 tests) and `scripts/client-smoke.mjs` (browser half, 28 tests) are plain Node and do not need the host running.
