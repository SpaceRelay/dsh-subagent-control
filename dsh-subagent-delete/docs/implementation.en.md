# Implementation — Subagent Delete (dsh-subagent-delete)

The subagent deleter: delete or restore subagents one at a time or in batches at the header's "N subagents" cell, and keep the count, the panel and the model-visible subagent lists in step with the disk.

## How it hooks in

| Layer | What it holds |
|---|---|
| Host half | `index.js`: registers eight `connection.fetch` routes (`/api/dsh-subagent-delete/*`), one model tool `delete_subagent`, the trash manifest, the directory moves, batch delete/interrupt and the durable tombstone ledger |
| Browser half | `client.js`: a classic script plus `window.__ModuleLoader__`; registers one cell side by side with the shipped count cell (`id: subagent-delete`, `order: 11`) and does single/batch delete, restore and batch purge in a popover |
| Data plane | One subagent's or one batch's session directories move into the same `<trashRoot>/<entryId>/` (a same-volume `rename`), the projection cache `sessions/<id>.json` moves with them; the parent session's log is not touched |
| Tombstones | The ledger lives at `<dshHome>/subagent-delete/tombstones.json`, read and written serially by the host half. The browser half gets `tombstones` from `/state` to filter the count and panel; the host half also wraps `ctx.subagents.listDescendants` (and `listChildren` when present) so live lists agree |

## Behaviour boundaries

- **Delete one** = validate → stop the agent (only when the plugin holds that session's `AgentHandle`) → `rename` the directory → move the projection cache → write the manifest → write the tombstone ledger → `emit('api-session/removed')`. If any step before the disk write fails, the disk does not change.
- **Batch delete** (`deleteBatch`) has three modes sharing one commit path, `commitDeletion`:
  - `selected`: each ticked top-level row together with its whole subtree; if any target is running the whole request is refused with `child-running`.
  - `inactive`: for each top-level subtree, first check whether any member is running; a subtree with a running member is skipped whole and reported in `skipped` with `runningId`, the rest go into one entry.
  - `all`: without `interruptRunning` it refuses any running target just like an ordinary delete; with it, loop "re-read the catalog → find running members → call `ctx.subagents.interrupt(id, { kind: 'user' })` deepest first (at most once per id per second) → wait 40 ms" until no member is running. The overall deadline is 20 seconds; on timeout it answers `interrupt-timeout` and moves nothing. Once quiet, the catalog is read again so descendants spawned while waiting are taken along.
- **Restore** = `rename` everything back the way the manifest records it → delete the manifest → drop those ids' tombstones (only when the tombstone still points at that `entryId`) → emit the refresh.
- **Delete forever** = first mark every id in the manifest `permanent: true` in the ledger and persist it → then remove the whole `<entryId>` directory. If the ledger cannot be written the directory is not touched. A single failure answers `purge-failed`; a batch collects failures in `failed[]` and does not roll back the ones that succeeded.
- A running target, a target that was already resident before the plugin loaded, and a single target with descendants that came without `cascade` are all refused, and nothing is written.
- A ghost row (in the catalog, no session files) can be deleted; the manifest records `moved: false` and only a tombstone is written.
- **Visibility** = ids in `book.map` (temporary or permanent) are filtered out of the results of `listDescendants` (and `listChildren` when the host has it); after a restore removes the record they are visible again at once. The internal `listRows` also goes through the wrapped methods, so hidden rows are never picked again by a batch.

## Key implementation constraints (why it is written this way)

| Constraint | Consequence |
|---|---|
| The parent session's log is append-only; `subagent/catalog` has no removal event | A row cannot disappear from the log; uninstalling the plugin brings the count back |
| `list_agents` calls `ctx.subagents.listDescendants` directly (the only list method on the current host) | Filtering in the browser is not enough; the service's list methods must be wrapped. The wrapper is idempotent (a `VISIBILITY` symbol holds the current book) |
| Trash entries get purged, after which their manifest no longer exists | Tombstones cannot be derived from manifests alone; a separate, atomically written durable ledger is needed, seeded from old manifests on first run |
| A batch interrupt may meet a parent that keeps spawning while it winds down | Interrupt deepest first, re-read the catalog until the whole tree is quiet, and read it once more before committing so newborns join the same batch |
| `SessionProjectionCache` owns the `session_projcache` domain exclusively | The plugin cannot `open` the same domain a second time and moves the file instead, `sessions/<id>.json` |
| `ctx.agents` exposes no `dispose-by-id` | The plugin captures an `AgentHandle` by wrapping `resume`/`create`; only the ones it has seen can be released |
| `session.lock` is held for the whole life of a write handle | The agent must be released before the directory can move |
| A list cell's `(id, priority)` must be unique; only the same id replaces | Add one more cell side by side under the new id `subagent-delete`, **without a priority**, and the shipped `subagent-catalog` stays as it is |
| The client projection store is push-only | The count can only be filtered at render time from the server-side ledger; the hook wraps `ctx.sessions.list.set`, and the shipped component is not touched |

## Slot and routes

- Client seat: `conversation.session.header.actions`, fixed at `{ id: 'subagent-delete', order: 11 }` (no priority, so the shipped `subagent-catalog` is not shadowed).
- The count stays in step through a wrapper around `ctx.sessions.list.set`: before publishing, tombstoned ids are filtered out of `projectionsBySession[*].values.subagentCatalog`, while `ids`/`byId`/`phase` are left as they are (a child session can still be opened).
- A child session (`origin === 'subagent'`) renders no count cell, matching shipped behaviour.
- Routes: `POST /api/dsh-subagent-delete/{state,list,delete,delete-batch,restore,purge,purge-batch,purge-all}`, all `requestBody: 'buffered'`, refusals returned as `{ ok: false, code, message }`.
- All batch routes go through `enqueueBook` and share one queue with single delete, restore and purge, so two batches never move the same directory at once.

## Version and output contract

- `engines.dsh >=0.2.1-rc.1` (no upper bound), `engines.node >=24`; the host composes the patch layer from `dsh.bundle` and loads the browser half per `dsh.client.platform = 'web'` (the desktop build loads the same bundle).
- The `delete_subagent` tool output keeps its fixed schema (`ok / dryRun / entryId / parentId / deleted[] / refused{code,message}`); a refusal is not an exception but `ok: false`. Batch operations are currently exposed through the HTTP routes and the panel only.
- The tool's `name` resolves relative to the calling agent: the host's `ctx.subagents.resolveName` only accepts names from the tree root, `lead`, and raw Session ids, and returns a short name unchanged where it would be treated as an id. The tool therefore builds `caller path/name` from `namesOf(caller).self`, tries `resolveName`, and then falls back to the root-relative full path; an unresolved name is refused as `not-found` instead of reaching `stat`. `sessionId` goes straight to the delete flow.
- The trash manifest `entry.json` is version `1`; one entry may hold several subtrees, and `label` joins the top-level rows with "、".
- The tombstone ledger `tombstones.json` is `{ version: 1, tombstones: { [id]: { entryId, parentId, deletedAt, permanent } } }`, written via a temp file plus atomic rename.

## Tests

`scripts/selftest.mjs` (host half, 164 checks) and `scripts/client-smoke.mjs` (browser half, the 28 legacy checks plus batch UI checks) are plain Node and do not need the host running. The host half covers `delete_subagent` with short names from a root or nested caller, full paths, sessionId and unknown names, the three batch modes, interrupt order and descendants spawned while waiting, partial skips, permanent tombstones staying hidden across a restart, the visibility wrapper, and retrying a restore after a partial move. The browser half uses fake React/fetch to check ticking, confirmations, request bodies, the skip notice and the busy state.
