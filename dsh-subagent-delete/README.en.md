# dsh-subagent-delete

**Delete subagents one at a time or in batches, into a local trash you can restore from, with the header count and subagent lists following.**

> English | [中文](README.md)

Delete **one or a batch of** subagents (child sessions), keep the header's "N subagents" count in step with the disk, and make sure lists such as `list_agents` stop showing rows that were removed. The desktop (Electron) and web builds share the same plugin.

## What it solves

1. The official API has only `archiveSession` / `unarchiveSession`, with no way to delete a session; archiving just adds the id to `archivedSessionIds` and the files on disk do not move an inch.
2. The parent session's log is append-only: `subagent/catalog` events are only ever added, so once a subagent has been created its row in the parent's catalog **stays forever**, and no plugin can remove it by editing the log.
3. The header count is taken straight from the number of rows in the parent's catalog (`projections[sessionId].values.subagentCatalog`), so "the files are gone" does not mean "it stops counting".
4. `list_agents` goes through `ctx.subagents.listDescendants` (older hosts also had `listChildren`), which reads that same append-only catalog, so "the files are gone" does not mean "it leaves the list" either.

What this plugin does: move the child session's directory into a recoverable trash and keep a durable tombstone ledger at `<dshHome>/subagent-delete/tombstones.json`. The browser half filters the count and the panel with it, while the host half wraps `ctx.subagents.listDescendants` (and `listChildren` too when the host provides it), so model tools and the UI see the same facts. Not a byte of the parent session's log is touched.

## What it does

- The conversation header gains one delete button (trash icon plus the number deleted). The shipped "N subagents" cell is left exactly as it is; only its number drops as deletions happen.
- Each row shows: name, label, mode (continuable / one-shot / external / unknown), running state, how many descendants it has, and a checkbox (running rows cannot be ticked).
- Delete one: if the target is running the whole request is refused and the disk does not change; if the target still has descendants it answers `has-children` first, and after the client confirms a second time the whole subtree is deleted with `cascade`.
- **Batch delete** (panel toolbar):
  - **Delete selected**: each ticked subtree is moved as one trash entry. Running rows cannot be ticked; if a selected target is still running at commit time the whole request is refused and the disk does not change.
  - **Delete inactive**: starting at each top-level subagent, the whole subtree is deleted only when no member is running. A subtree with any running member is skipped whole, and the panel names what was skipped.
  - **Delete all**: interrupt running members one by one, leaves first, wait for the whole tree to go quiet (up to 20 seconds), then move every remaining subtree into **one** trash entry. Subagents spawned while a parent winds down are included. A timeout is refused with the disk untouched.
- **Batch trash cleanup**: tick some entries and **Delete forever**, or **Empty trash**; both need a second confirmation click.
- Ghost rows: a row that is still in the catalog while the session files are long gone can be deleted just the same (only a tombstone is written, there is no directory to move), and the count still drops.
- A trash area: **Restore** (the directory goes back where it was, the tombstone disappears, count and lists come back) and **Delete forever** (a real delete, not recoverable; the id stays in the tombstone ledger as permanent and does not reappear after a restart).
- A model tool, `delete_subagent` (`sessionId` or `name`, `cascade`, `dryRun`, `parentId`). `name` resolves relative to the calling agent: a short name such as `worker` or a slash-separated path below the caller both work, and a full path from the root is still accepted; `sessionId` targets a session directly without name resolution.
- Eight HTTP routes, for the browser half and for external scripts.

## Install

1. Open **Settings → Plugins → Market** and search for `dsh-subagent-delete`
2. Install it
3. **Quit DSH completely, then start it again**

The desktop (Electron) and web builds share the same plugin, so installing it once is enough. Requires DSH 0.2.2 or newer.

### Install from a local directory (when you are changing the code)

The plugin is a zero-dependency local package (it imports only `node:` built-in modules), so it can also be linked straight from the source directory.

```bash
dsh plugin --profile web add "D:/path/to/dsh-subagent-control/dsh-subagent-delete"
```

The desktop profile is owned exclusively by Electron and the command line is refused (`profile "desktop" is managed exclusively by the Electron application`), so do it by hand in three steps:

1. Add this to the `dependencies` in `$DSH_HOME/profiles/desktop/package.json`:
   `"dsh-subagent-delete": "link:D:/path/to/dsh-subagent-control/dsh-subagent-delete"`;
2. Add `"dsh-subagent-delete"` to the `dsh.profile.bundles` array in the same file;
3. Run `pnpm install` in that profile directory; it builds the link from `dependencies`.

Then **quit the desktop build completely and start it again** (the Electron host only assembles the profile at startup).

> You can also install this package from the desktop build's plugin market page; the result is the same.

### Verify the install

```bash
dsh --profile web --dump-config | tail -20
# the end of the output should show:
#   - id: subagent-delete
#     name: dsh-subagent-delete
#     config: { trashRoot: null, headerMode: additive }
```

## Configuration

The `config` in `cordis.patch.yml`, all optional:

| Key | Default | Meaning |
| --- | --- | --- |
| `dshHome` | `$DSH_HOME` → `~/.dsh` | The host home directory; the plugin only reads it to derive the next two |
| `trashRoot` | `<dshHome>/session-trash` | Trash root. **Must be on the same volume as the session directory**, otherwise `rename` reports `EXDEV` |
| `projcacheDir` | `<dshHome>/storages/session_projcache/sessions` | Projection cache directory; a delete moves that session's `.json` along with it |
| `headerMode` | `additive` | Only one behaviour is left: add one more cell side by side under a new id. `shadow` (reusing the shipped cell id to displace the original count cell) is gone; setting it still runs as `additive` |

## What lands on disk

After deleting one subagent (or a batch, which shares one `entryId`):

```
<trashRoot>/<entryId>/
  entry.json                     the manifest: parentId, childIds, label, name, deletedAt, items[].originalDir/moved
  sessions/<childId>/            the whole former <sessions>/<slug>/<childId>/ directory
  projcache/<childId>.json       the former projection cache record
```

- `items[].moved: false` in `entry.json` marks a ghost row (there was no directory to move); restoring it only deletes the manifest.
- Restore moves everything back the way the manifest records it, then deletes the manifest and drops those tombstones; delete forever removes the whole `<entryId>` directory but marks the ids `permanent: true` in the tombstone ledger, so they stay hidden for good.
- The ledger lives apart from the trash at `<dshHome>/subagent-delete/tombstones.json`. An upgrade seeds it from existing manifests; a damaged ledger is reported loudly instead of pretending nothing was deleted.
- The parent session's `session.v4.jsonl.zstd` is never modified.

## HTTP API

All `POST` with `application/json`, path prefix `/api/dsh-subagent-delete`:

| Route | Request | Returns |
| --- | --- | --- |
| `/state` | `{}` | `{ ok, headerMode, trash: [...], tombstones: [...] }` |
| `/list` | `{ parentId }` | `{ ok, parentId, children: [...], descendants, diagnostics, trash }` |
| `/delete` | `{ childId, parentId?, cascade?, dryRun? }` | `{ ok, entryId, childIds, parentId }` |
| `/delete-batch` | `{ parentId, mode: 'selected', childIds: [...], dryRun? }` | `{ ok, entryId, childIds, parentId }`; one commit for the selected subtrees |
| `/delete-batch` | `{ parentId, mode: 'inactive', dryRun? }` | `{ ok, entryId?, childIds, parentId, skipped: [{ id, label, runningId }] }` |
| `/delete-batch` | `{ parentId, mode: 'all', interruptRunning: true, dryRun? }` | interrupts running members, then moves the whole tree; same shape as above without `skipped`. Without `interruptRunning` any running member refuses the whole request |
| `/restore` | `{ entryId }` | `{ ok, childIds, parentId }` |
| `/purge` | `{ entryId }` | `{ ok, childIds, parentId }` |
| `/purge-batch` | `{ entryIds: [...] }` | `{ ok, purged: [...], childIds: [...], failed: [{ entryId, message }] }` |
| `/purge-all` | `{}` | `{ ok, purged: [...], childIds: [...], failed: [...] }` |

A refusal is always `HTTP 200` plus `{ ok: false, code, message }`.

`dryRun: true` on a batch only reports which ids would be touched; it moves nothing, interrupts nothing and writes no tombstone. For `mode: 'all'` a dry run lists the currently running ids in `skipped`.

## Refusal codes

| code | Meaning | Disk |
| --- | --- | --- |
| `bad-request` | Missing or invalid argument (including path traversal) | unchanged |
| `not-a-subagent` | The target is not a child session (it has an `origin` but it is not `subagent`) | unchanged |
| `not-found` | There is no such session directory and the caller passed no `parentId` | unchanged |
| `has-children` | The target still has descendants and `cascade` was not passed | unchanged |
| `child-running` | The target or one of its descendants is running | unchanged |
| `child-resident` | The target is still resident in memory and the plugin never got its handle (it was there before the plugin loaded) | unchanged |
| `cross-device` | The trash and the session directory are not on the same volume | rolled back |
| `rename-failed` | The move was blocked by a lock or by permissions and still failed after retrying | rolled back |
| `interrupt-timeout` | `mode: 'all'` still saw running subagents after 20 seconds | no file moved (interrupts already sent are not undone) |
| `purge-failed` | A single `/purge` could not remove the directory | the tombstone is already permanent; files may remain |

## Risks and limits

- **How the shipped count cell goes down**: the plugin does not touch the shipped component. In the browser half it wraps the session list snapshot (`ctx.sessions.list.set`) and filters tombstoned rows out of `subagentCatalog`. The shipped count cell reads that same snapshot as before, so its number comes out lower. If a host upgrade changes the `subagentCatalog` projection key or the shape of the list snapshot, the filter stops working silently (the count comes back; deleting still works).
- **How `list_agents` goes clean too**: the host half wraps `ctx.subagents.listDescendants` (and `listChildren` too when the host provides it) and filters their results through the same tombstone ledger. Restored rows become visible again at once; permanently purged rows stay gone after a restart. If a future host changes the result shape or makes those methods read-only, the plugin logs a warning and deleting still works.
- **The shipped cell can disappear entirely**: the shipped component does not render the count cell when there are no entries (`entries.length > 0` is what makes it visible), so once everything is deleted the button is gone. That is shipped behaviour; use this plugin's own cell to restore.
- **A restart is needed to take effect**: after changing the profile the host must be restarted; a restart interrupts any session that is running (including a subagent that is running).
- **A running subagent cannot be deleted by default**: single delete and delete-inactive skip or refuse a subtree that is running. Delete-all is the only entry that interrupts them for you, and only after an explicit confirmation; it stops them so their files can move and makes no promise about preserving output they were producing.
- **Child sessions that were already resident before the plugin loaded**: the plugin gets an `AgentHandle` by wrapping `ctx.agents.resume/create`, so it can only release the ones it has seen. A child session that was already in memory at startup is refused with `child-resident` — restart the host and delete it then.
- **The parent session's log cannot be cleaned up**: the catalog rows stay forever and both count and lists rely on the tombstone filter. If you uninstall this plugin the deleted rows reappear in the count and lists (restorable directories are still in the trash and `/restore` moves them back; permanently purged ones only have a ledger record that nothing reads once the plugin is gone).
- **Projection cache**: the `session_projcache` domain is owned exclusively by `SessionProjectionCache`, so the plugin cannot open it a second time and moves the file directly instead (`sessions/<id>.json`). The host rebuilds it from what is on disk after a restart, so losing the cache does not affect correctness.
- **Crossing volumes fails**: `trashRoot` must be on the same volume as the session directory, otherwise `rename` throws `EXDEV` and the plugin reports `cross-device` and rolls back.
- **When the desktop and web builds share the same `$DSH_HOME`** the trash is shared too: delete on one side and the other sees the tombstone after a refresh.

## Tests

```bash
npm test    # 164 host-half checks + 28 legacy browser checks and the batch UI checks
```

Neither suite goes online or touches real sessions: they build fixtures in a temporary directory.

## Compatibility

- `engines.dsh`: `>=0.2.1-rc.1` (no upper bound; measured on 0.2.2-rc.5, 0.3.0-rc.5 and 0.4.0-alpha.1).
- `engines.node`: `>=24`.
- When it is not compatible the host marks the row `disabled` at startup and prints a warning; let it through with
  `dsh plugin --profile <p> allow-version dsh-subagent-delete@0.1.0 --dsh-version <exact> --accept-risk`.

## Technical details

How the host half and the browser half divide the work, why not a byte of the parent session's log is touched, and which constraints forced the current shape: [docs/implementation.en.md](https://github.com/SpaceRelay/dsh-subagent-control/blob/main/dsh-subagent-delete/docs/implementation.en.md).

## License

MITNC-1.1
