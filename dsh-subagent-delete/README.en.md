# dsh-subagent-delete

**Delete one subagent at a time, into a local trash you can restore from, with the header count following.**

> English | [中文](README.md)

Delete **one** subagent (that is, one child session) and keep the header's "N subagents" count in step with the disk. The desktop (Electron) and web builds share the same plugin.

## What it solves

1. The official API has only `archiveSession` / `unarchiveSession`, with no way to delete a session; archiving just adds the id to `archivedSessionIds` and the files on disk do not move an inch.
2. The parent session's log is append-only: `subagent/catalog` events are only ever added, so once a subagent has been created its row in the parent's catalog **stays forever**, and no plugin can remove it by editing the log.
3. The header count is taken straight from the number of rows in the parent's catalog (`projections[sessionId].values.subagentCatalog`), so "the files are gone" does not mean "it stops counting".

What this plugin does: move the child session's directory into a recoverable trash, and use a "tombstone list" in the browser half to filter those rows out of the count and the list. Not a byte of the parent session's log is touched.

## What it does

- The conversation header gains one delete button (trash icon plus the number deleted). The shipped "N subagents" cell is left exactly as it is; only its number drops as deletions happen.
- Each row shows: name, label, mode (continuable / one-shot / external / unknown), running state, and how many descendants it has.
- Delete: if the target is running the whole request is refused and the disk does not change; if the target still has descendants it answers `has-children` first, and after the client confirms a second time the whole subtree is deleted with `cascade`.
- Ghost rows: a row that is still in the catalog while the session files are long gone can be deleted just the same (only a tombstone is written, there is no directory to move), and the count still drops.
- A trash area: **Restore** (the directory goes back where it was, the tombstone disappears, the count comes back) and **Delete forever** (a real delete, not recoverable).
- A model tool, `delete_subagent` (`sessionId` or `name`, `cascade`, `dryRun`, `parentId`).
- Five HTTP routes, for the browser half and for external scripts.

## Install

1. Open **Settings → Plugins → Market** and search for `dsh-subagent-delete`
2. Install it
3. **Quit DSH completely, then start it again**

The desktop (Electron) and web builds share the same plugin, so installing it once is enough. Requires DSH 0.2.2 or newer.

### Install from a local directory (when you are changing the code)

The plugin is a zero-dependency local package (it imports only `node:` built-in modules), so it can also be linked straight from the source directory.

```bash
dsh plugin --profile web add "D:/DeepSeek harness/my projects/dsh-subagent-control/dsh-subagent-delete"
```

The desktop profile is owned exclusively by Electron and the command line is refused (`profile "desktop" is managed exclusively by the Electron application`), so do it by hand in three steps:

1. Add this to the `dependencies` in `$DSH_HOME/profiles/desktop/package.json`:
   `"dsh-subagent-delete": "link:D:/DeepSeek harness/my projects/dsh-subagent-control/dsh-subagent-delete"`;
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

After deleting one subagent:

```
<trashRoot>/<entryId>/
  entry.json                     the manifest: parentId, childIds, label, name, deletedAt, items[].originalDir/moved
  sessions/<childId>/            the whole former <sessions>/<slug>/<childId>/ directory
  projcache/<childId>.json       the former projection cache record
```

- `items[].moved: false` in `entry.json` marks a ghost row (there was no directory to move); restoring it only deletes the manifest.
- Restore moves everything back the way the manifest records it, then deletes the manifest; delete forever removes the whole `<entryId>` directory.
- The parent session's `session.v4.jsonl.zstd` is never modified.

## HTTP API

All `POST` with `application/json`, path prefix `/api/dsh-subagent-delete`:

| Route | Request | Returns |
| --- | --- | --- |
| `/state` | `{}` | `{ ok, headerMode, trash: [...] }` |
| `/list` | `{ parentId }` | `{ ok, parentId, children: [...], descendants, diagnostics, trash }` |
| `/delete` | `{ childId, parentId?, cascade?, dryRun? }` | `{ ok, entryId, childIds, parentId }` |
| `/restore` | `{ entryId }` | `{ ok, childIds, parentId }` |
| `/purge` | `{ entryId }` | `{ ok, childIds, parentId }` |

A refusal is always `HTTP 200` plus `{ ok: false, code, message }`.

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

## Risks and limits

- **How the shipped count cell goes down**: the plugin does not touch the shipped component. In the browser half it wraps the session list snapshot (`ctx.sessions.list.set`) and filters the deleted rows out of `subagentCatalog`. The shipped count cell reads that same snapshot as before, so its number comes out lower. If a host upgrade changes the `subagentCatalog` projection key or the shape of the list snapshot, the filter stops working silently (the count comes back; deleting still works).
- **The shipped cell can disappear entirely**: the shipped component does not render the count cell when there are no entries (`entries.length > 0` is what makes it visible), so once everything is deleted the button is gone. That is shipped behaviour; use this plugin's own cell to restore.
- **A restart is needed to take effect**: after changing the profile the host must be restarted; a restart interrupts any session that is running (including a subagent that is running).
- **A running subagent cannot be deleted**: stop it first. The plugin will not `cancel` a subagent that is still producing output for you.
- **Child sessions that were already resident before the plugin loaded**: the plugin gets an `AgentHandle` by wrapping `ctx.agents.resume/create`, so it can only release the ones it has seen. A child session that was already in memory at startup is refused with `child-resident` — restart the host and delete it then.
- **The parent session's log cannot be cleaned up**: the catalog rows stay forever and the count relies on the tombstone filter. If you uninstall this plugin the deleted rows reappear in the count (the session files are still in the trash and `/restore` moves them back).
- **Projection cache**: the `session_projcache` domain is owned exclusively by `SessionProjectionCache`, so the plugin cannot open it a second time and moves the file directly instead (`sessions/<id>.json`). The host rebuilds it from what is on disk after a restart, so losing the cache does not affect correctness.
- **Crossing volumes fails**: `trashRoot` must be on the same volume as the session directory, otherwise `rename` throws `EXDEV` and the plugin reports `cross-device` and rolls back.
- **When the desktop and web builds share the same `$DSH_HOME`** the trash is shared too: delete on one side and the other sees the tombstone after a refresh.

## Tests

```bash
npm test    # 58 host-half tests + 28 browser-half tests
```

Neither suite goes online or touches real sessions: they build fixtures in a temporary directory.

## Compatibility

- `engines.dsh`: `>=0.2.1-rc.1 <0.3.0-0` (measured on 0.2.2-rc.5: the web host and the desktop build's `dsh-desktop-runtime` 0.2.2-rc.5).
- `engines.node`: `>=24`.
- When it is not compatible the host marks the row `disabled` at startup and prints a warning; let it through with
  `dsh plugin --profile <p> allow-version dsh-subagent-delete@0.1.0 --dsh-version <exact> --accept-risk`.

## Technical details

How the host half and the browser half divide the work, why not a byte of the parent session's log is touched, and which constraints forced the current shape: [docs/implementation.en.md](https://github.com/SpaceRelay/dsh-subagent-control/blob/main/dsh-subagent-delete/docs/implementation.en.md).

## License

MIT
