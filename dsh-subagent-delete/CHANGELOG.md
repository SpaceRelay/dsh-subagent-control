# Changelog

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
