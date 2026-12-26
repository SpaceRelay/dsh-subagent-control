# Changelog

## 0.2.0 — 2026-12-26

Batch deletion, durable hiding after purge, and a subagent list that tells the truth.

- **Batch delete in the header panel.** Tick several rows and delete the selection, delete every subtree that has no running member (`inactive`), or delete all. Each batch becomes one recoverable trash entry. A selected subtree is always taken whole; `inactive` skips a subtree that contains any running member and reports which ones were skipped.
- **Delete all can stop running subagents.** `mode: "all"` with `interruptRunning: true` interrupts running members deepest-first, waits up to 20 seconds for the tree to go quiet, then moves everything that is left. Without the flag a running target is still refused with nothing moved.
- **Purge is permanent.** The plugin keeps a durable tombstone ledger at `<dshHome>/subagent-delete/tombstones.json`. Restore removes a tombstone; purge marks it permanent. Permanently purged rows no longer come back in the header count or the subagent list after the trash entry is gone or the host restarts.
- **The live subagent list is filtered at the service.** The plugin wraps `ctx.subagents.listDescendants` (and `listChildren` when the host provides it), so tools such as `list_agents` no longer show deleted or permanently purged rows. Restoring a row brings it back.
- New HTTP routes: `POST /delete-batch`, `POST /purge-batch`, `POST /purge-all`. `/state` now also returns `tombstones`.
- Batch trash toolbar: purge selected entries or empty the whole trash, each behind an explicit confirmation.
- **`delete_subagent` names are resolved relative to the calling agent.** The host's `resolveName` only understands root-relative paths, `lead` and raw Session ids; a short name was passed through as a possible id and reported as a missing stored session. The tool now tries the caller-relative address first, then the root-relative path; an unknown name is refused as `not-found`. Real-host acceptance covered deleting by id, short name and full path, plus the `child-running` refusal.
- Host self-test is now 164 checks; the browser smoke suite adds batch-selection, confirmation, payload, skipped-notice and busy-state coverage.

## 0.1.3 — 2026-12-26

Documentation only; no code changes.

- The install examples in both READMEs now use a placeholder path instead of a local workspace path.
- Refreshed the package on npm so the published README carries the corrected examples.

## 0.1.2 — 2026-12-24

Opened the DSH range; no code changes.

- `engines.dsh` is now `>=0.2.1-rc.1` (the `<0.3.0-0` upper bound is gone).
- Verified unchanged on DSH 0.3.0-rc.5 and 0.4.0-alpha.1: the agents wrappers attach and `POST /api/dsh-subagent-delete/state` answers `ok: true`.

## 0.1.1 — 2026-12-09

Version bump only, to verify the tag-driven release workflow. No code changes.

## 0.1.0 — 2026-12-08

First release.

- One extra cell next to the shipped subagent count in the session header. The official cell is
  left alone; its number simply drops as rows are deleted.
- Delete moves the child session's directory into `<trashRoot>/<entryId>/` with a same-volume
  `rename`, and moves its projection cache file with it. The parent session log is never written to.
- The browser half filters the deleted rows out of the session list snapshot, so the count follows
  the disk without touching the shipped component.
- Restore renames the directory back and drops the manifest; purge removes the whole entry.
- A ghost row — still in the catalog, its session files already gone — can be deleted too; the
  manifest records `moved: false` and there is no directory to restore.
- Refusals are reported as `ok: false` with a code (`bad-request`, `not-a-subagent`, `not-found`,
  `has-children`, `child-running`, `child-resident`, `cross-device`, `rename-failed`) instead of
  throwing, and every refusal leaves the disk unchanged.
- Model tool `delete_subagent` plus five HTTP routes under `/api/dsh-subagent-delete/`.
- 58 host-side checks and 28 client-side checks, all offline.
