# Changelog

## 1.1.2 — 2026-12-24

Opened the DSH range; no code changes.

- `engines.dsh` is now `>=0.2.1-rc.1` (the `<0.3.0-0` upper bound is gone), so DSH 0.3.0-rc.5 and 0.4.0-alpha.1 accept the bundle without an exemption.
- Verified unchanged on 0.3.0-rc.5 and 0.4.0-alpha.1 in a throwaway profile: the four tools register and the service calls they make resolve.

## 1.1.1 — 2026-12-11

A subagent can now address its own children by the name it was shown.

- **Names resolve inside the caller's own subtree first.** The host's
  `ctx.subagents.resolveName()` anchors at the tree root: a caller that is itself a
  subagent passes `verify-leaf-a`, the lookup starts at the root's direct children,
  misses, and — because the text has no slash — comes back unchanged to be used as a
  Session id. The tool then looked for a live agent under a name that is not an id and
  found nothing. Since `list_subagents` is what showed that name, the plugin now reads
  the same catalog it prints (`listDescendants(caller.id)`) and matches the reference
  there, falling back to `resolveName` for the root-relative path and `lead`.
- **`list_subagents` prints an address that works.** A direct child is shown as
  `name=`, a deeper member as `path=` (its path from the caller), because a bare name
  can be reused on another branch. The path is the same address the tools accept, so
  the listing no longer prints something the caller cannot use.
- **A duplicated name is reported, not guessed.** If a reference matches more than one
  member below the caller, the error lists the candidates with their ids and paths
  instead of silently picking a branch. A direct child still wins when it is the only
  depth-1 match, since that is what the default listing shows.
- **`interrupt_subagent` and `redirect_subagent` reject a target outside the subtree.**
  The host's `interrupt()` returns silently for an id it holds no activation for, and
  the plugin read that silence as `state: 'not-loaded'` — so a wrong address produced a
  confident "nothing was running" instead of an error. A target that is neither loaded
  nor in the caller's catalog now fails with a message saying so; a genuine cold
  descendant still reports `not-loaded`.
- **Smoke test covers the caller-is-a-subagent case**, with a fake `resolveName` that
  reproduces the host's root-anchored behaviour, so the regression cannot come back
  unnoticed.

## 1.1.0 — 2026-12-10

Reporting what actually happened, addressing by name, and re-tasking in one call.

- **New tool `redirect_subagent`.** Stop a subagent's current turn and hand it the new
  instruction in one call: it interrupts, waits for the target to stop running (up to 1.5 s),
  then sends. Split across `interrupt_subagent` + `send_subagent_message`, the new line arrives
  as steering into the turn being cancelled instead of as a fresh task, because
  `sendMessage()` delivers with `delivery: 'steer'` whenever the target is still running.
- **`interrupt_subagent` no longer claims success unconditionally.** It used to return
  `accepted: true` even when `interrupt()` did nothing — the service is fire-and-return and
  silently returns for a target that is not loaded or is closing. It now reports
  `state: running | idle | not-loaded` plus `interrupted`, read from the live agent before the
  call. `idle` and `not-loaded` say that nothing was stopped instead of pretending otherwise.
- **`send_subagent_message` reports pickup.** The result carries
  `status: claimed | pending | unobserved` by polling whether the target inbox still holds the
  message id. `unobserved` is a target that is not loaded (the message sits in durable storage,
  invisible to this process) and is reported rather than guessed. New optional `wait_ms`
  parameter, capped at 30 s, default 0 (check once and return).
- **`subagent_id` accepts a name as well as an id** on all three tools that take one, via the
  public `ctx.subagents.resolveName()`. Text that matches no name is used as an id unchanged,
  so this is a strict superset of the old behaviour, and hosts without that method are
  unaffected.
- **`list_subagents` shows an addressable name** in a `name=` segment when the catalog carries
  one, so a caller can pass that name straight to the other tools.
- **New offline schema check** (`test/schema.mjs`) runs every parameter and output schema
  through the validator shipped in the DSH installation. The smoke tests prove the definitions
  are registry-shaped; they cannot prove the Harness accepts the schemas.

## 1.0.14 — 2026-12-09

The "Delegation budget" component absorbs the outcome reader: one switch, one tool.

- **`subagent_budget` now also reports why each subagent stopped.** It reads each subagent's own
  session log (read-only) and maps the last turn's end reason: completed, stopped by you, stopped
  by its parent, stopped at shutdown, stopped by a hook, blocked before its next step, out of
  output tokens, failed with the provider error code and message, or interrupted mid-turn. The
  counting half is unchanged and always covers the whole subtree; the new `subagent_id`, `scope`,
  `include_completed` and `limit` parameters only narrow the outcome rows.
- **The separate outcome component is gone.** Its panel row ("Subagent outcomes") and its
  `subagent_outcome` tool no longer exist; everything it did lives in `subagent_budget`. The panel
  row is renamed "Delegation budget & outcomes" (委派预算与停因). Two optional components remain:
  Wait for subagents and Delegation budget & outcomes, both off by default.
- The component now also needs the `sessionPersistence` service; if that service is unavailable
  the component fails to load instead of reporting half a result.
- The core module shares its calling-agent check with the components (`components/shared.js`)
  instead of carrying a second copy. No external dependency is added — the only imports are
  package-relative.

## 1.0.13 — 2026-12-09

- **`list_subagents` can show which channel and model each subagent is on.** When
  `dsh-subagent-route` is installed, every row carries one extra column between the label and the
  depth, read from the live agent. The column is skipped when that plugin is absent, so nothing here
  depends on it: the check is `ctx.get('llm') !== undefined`, not a hard import.
- Reading the route never changes anything, and a subagent that is not loaded simply has no route
  to show.

## 1.0.12

Two components removed, one repaired, and the tool descriptions corrected for DSH 0.2.2.

- **Removed the cross-layer relay component** (`relay_subagent_message`). Its premise was that a
  message can only reach a direct child, so a deeper descendant needed the middle hops to forward
  it. The 0.2.2 subagent service delivers to any agent in the same tree, and the shipped
  `send_message` does it by name, so the relay was solving a problem that no longer exists.
- **Removed the release component** (`drain_subagents`, the "Release subagents" row). It called
  `drainChildren`, which the host no longer has; the replacement `drainDescendants` does not
  recycle run slots as advertised. It closes the whole tree's admission permanently — the host
  records the root in `closingRoots`, which is only cleared when that agent is disposed — so after
  one call the session can no longer start any subagent. Recycling slots is not worth losing the
  ability to delegate, so the component is gone rather than reworded.
- **Repaired the wait component** (`wait_subagents`). It called `waitForChildren`, which the host
  no longer has either; it now calls `waitForTreeWork`, and refuses to run outside a subagent tree
  root instead of reporting a wait that never happened.
- **Repaired `list_subagents`**. Its default scope called `listChildren`, which the host no longer
  has, so the plain call threw. It now reads the descendant catalog once and keeps the depth-1
  entries for the default scope.
- **Corrected the descriptions that 0.2.2 invalidated.** `list_subagents` no longer claims a
  `team=teammate` / `team=lead` marker (0.2.2 has no team markers — team membership is ordinary
  subagent ancestry), and `send_subagent_message` no longer claims only a direct child accepts a
  message. Both descriptions now also point at the shipped tool that does the same thing.
- **Dropped the "including a team member" clause** from the package description, both locale files,
  both READMEs and the market submission. Once teammates are plain subagents, singling them out
  reads like "including humans" — true but noise.
- The optional feature count in both READMEs and in `docs/implementation*.md` drops from four to
  two.

## 1.0.10

Documentation only, no behaviour change.

- The README opens by saying the repository holds five packages and pointing at the other four.
- The related plugins section lists `dsh-subagent-route`, and the team-limits and human-wait lines
  now match what those packages do today.

## 1.0.9

Packaging only, no behaviour change.

- The `description` in `package.json` no longer claims the package ships exactly three tools; it
  now says what the tools do, the same sentence the marketplace entry uses.

## 1.0.8

Documentation only, no behaviour change.

- The README explains what a subagent is before the word is used, drops internal terms (host,
  profile patch layer, wall-clock budget) and describes the companion bundles by what they do
  instead of justifying why they ship separately.

## 1.0.7

- Rewrote the README for users instead of maintainers: what the three tools are for, how to install
  from the market, when to use each optional component, FAQ, privacy and uninstall. The Chinese
  README is now the primary one and `README.en.md` is the English translation.
- The install example no longer pins a version, so it cannot go stale.
- Implementation notes, the boundary with the built-in tools and the test coverage moved to
  `docs/implementation.md` and `docs/implementation.en.md`.

## 1.0.6

- Declares the harness versions this bundle supports: `engines.dsh` is now
  `>=0.2.1-rc.1 <0.3.0-0`. The field was absent, so the installer had nothing to check against
  the running harness before installing.

## 1.0.5

- The `subagent_budget` tool says "not running" instead of "inactive", and its line now lists how
  many subagents sit on each level (`levels 1:3 2:1`).
- The `drain_subagents` description no longer claims a released child can never be woken again.
  Drain drops the activation and gives the run back; the session stays continuable, so a later
  message cold-resumes it.

## 1.0.4

- The single optional `extras` row is split into four independent components, each with its own
  switch in the plugin panel and its own localized title and description: Cross-layer relay,
  Wait for subagents, Release subagents, Delegation budget. Enabling one registers exactly one
  tool instead of all four.
- Removed the `dsh-subagent-control/extras` export in favour of `./relay`, `./wait`, `./drain`
  and `./budget`, each also exporting `package.json` and `locale/*.json` for the panel.
- Unchanged: the base row still registers exactly the three original tools, and every component
  still starts disabled.

## 1.0.3

- `list_subagents` marks Team members, which are continuable subagents: each row carries
  `team=teammate` (or `team=lead`) when the Agent Teams service can resolve it.
- New `include_teammates` parameter (default `true`); set it to `false` to keep only plain
  subagents. Existing behaviour is unchanged for callers that pass nothing.

## 1.0.2

- New optional `extras` component (`dsh-subagent-control/extras`), shipped **disabled**:
  `relay_subagent_message`, `wait_subagents`, `drain_subagents`, `subagent_budget`.
- The default install is unchanged: still exactly the three original tools while extras stays off.
- New companion bundle `dsh-team-limits`, published separately, for raising the Agent Team
  member/task/message limits by overriding the `agent-team` row.

## 1.0.1

- Documentation: bilingual README (English + 简体中文) with usage examples, the
  security model, and the name-collision note.
- Release: publishing now runs on GitHub Actions with npm trusted publishing
  (OIDC) and provenance. No npm token is stored in the repository.
- No runtime change: the three tools and their JSON Schemas are identical to
  1.0.0.

## 1.0.0

First release.

- `list_subagents` — list the caller's direct children or its whole descendant tree, with `running` / `inactive` status.
- `send_subagent_message` — send a follow-up message to a subagent the caller started.
- `interrupt_subagent` — stop a subagent (or any descendant) the caller started.
- Registers three new global tool names instead of shadowing the team bundle's `list_agents` / `send_message` / `interrupt_agent`.
- No runtime or peer dependencies; the module imports nothing.
- Localized display metadata (zh / en) and an SVG icon.
