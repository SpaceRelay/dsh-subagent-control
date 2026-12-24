# Changelog

## 0.1.5 — 2026-12-25

DSH 0.3 compatibility. No behaviour change on 0.2.x.

- The RPC channel is now gated on `connection` and `webServer`, and the service is read with
  `scope.get('connection')` instead of `scope.root.connection`. Cordis 4.2 (DSH 0.3) has no
  `ctx.root`; the old accessor threw and was swallowed, leaving the host half with no channel
  (HTTP 404 on the browser's calls). The webServer dependency is what
  `connection.rpc.handle` registers its route on in both host lines.
- `engines.dsh` opened to `>=0.2.1-rc.1` (no upper bound), so the plugin installs on
  0.3.0-rc.5 and later without a profile exemption.

## 0.1.4 — 2026-11-15

Documentation only, no behaviour change.

- Plain wording in the README: one scan reads at most 30,000 pieces of content, instead of a
  scanning budget counted in text blocks.

## 0.1.3 — 2026-11-15

Documentation only, no behaviour change.

- The README now speaks to the people who run the plugin rather than the people
  who maintain it: install from the market, the shortcuts, the settings page,
  the "installed it and nothing happened" case, privacy, and uninstall.
- Implementation notes, `cordis.patch.yml` overrides, development commands and
  the acceptance record moved to `docs/implementation.md`
  (English: `docs/implementation.en.md`).

## 0.1.2 — 2026-11-15

The shortcut commands now declare the two fields the host reads unconditionally,
so the keyboard reference page stops crashing and a shortcut invoked from a menu
with a modal open returns instead of throwing. Thanks to @deepseekmaid for
reporting it and sending the fix (#2).

- Every command carries `aliases`, so Settings → Shortcuts can build its rows
  instead of throwing `row.aliases is not iterable`.
- Every command carries `modals: []`, so a native menu invocation with a modal
  open returns instead of throwing on `undefined.includes`.

## 0.1.1 — 2026-10-27

First release published by GitHub Actions with npm provenance (trusted publishing).

- No behaviour change from 0.1.0; the source is the same apart from this entry and
  the version bump. The point of the release is to prove the OIDC pipeline
  (`publish-dsh-find-session.yml`, tag `dsh-find-session-v*`) end to end.

## 0.1.0 — 2026-10-27

First release.

- In-session find bar (`Ctrl+F`) searches the conversation it is docked in; the
  cross-session panel (`Ctrl+Shift+F`) searches every stored session and lists
  hits with the session title, workspace and timestamp. `F3` / `Shift+F3` step
  through the current result set (the bar must be open).
- Results jump to the turn (and the folded row inside it) and flash the target
  line; matches are painted with CSS Custom Highlight, so the page text itself is
  never mutated.
- Literal (default) and regular-expression modes, case-insensitive, with tools
  and thinking content opt-in — the default corpus is the conversation text.
- Filters: workspace, time window, archived sessions, agent preset, child
  sessions. The Host half scans with a Unicode-aware substring matcher instead of
  SQLite FTS, whose `unicode61` tokenizer treats a whole CJK run as one token and
  would never find 「会话」 inside 「会话上下文关键词查找」.
- The search input is non-controlled and treats a missing `compositionend` as
  harmless, so an IME composition interrupted by the Host stealing focus can no
  longer latch the field into "types once, then swallows every key".
- Shortcut defaults are declared for the desktop profiles only, and a page-level
  listener covers the two open gestures when the shortcut service is absent —
  a rejected default used to abort the whole registration batch silently.
- Tests: 22 offline tests (`node --test`, plus the Host smoke test) and the jsdom
  harnesses that drive the real `lib/client.js` (IME latch, shortcut dispatch,
  page fallback).
