# Changelog

## 1.1.1 — 2027-01-01

Performance fix for UI Organize. Published through the repository's GitHub Actions trusted-publishing workflow.

- Limit host change notifications to the managed sidebar and Settings structures and the anchors needed to notice their replacement. Chat activity, workspace updates and Settings page content no longer wake the organizer. Late-mounted Settings portals, closing and reopening Settings, and replacements of native entries are still picked up.
- Find known host elements with native class-token selectors instead of scanning every classed descendant for each lookup. Skip width cleanup queries while no custom width is active.
- Validation: the offline suite passes 32 groups, including six host-mutation checks covering quiet unrelated updates and live adoption of managed changes in legacy and target host fixtures. These tests run in jsdom; desktop frame rate and CPU use were not measured as part of the suite.

## 1.1.0 — 2026-12-31

Compatibility update for DeepSeek Harness 0.4. Published through the repository's GitHub Actions trusted-publishing workflow.

- Recognise the sidebar and Settings class prefixes from the live DOM instead of relying only on the 0.3 generated hashes, and support the 0.4 markup for the sidebar, Settings navigation, close controls and Escape handling. Existing 0.3 layouts, saved widths and legacy migration remain supported.
- Fit a custom sidebar width to the 0.4 frame grid instead of only styling the sidebar root. When the right panel is open, its full width and the centre column's minimum are reserved; the saved width is kept and comes back when the panel closes. Drawer mode, collapsing, React re-renders and replacement of the sidebar node are handled, and disabling or disposing the plugin removes the added track rule.
- Declare `engines.dsh` as `>=0.3.0-rc.5`: the upper bound is removed while the existing lower bound is kept.
- Validation: the 1.1.0 package entry loaded and became active in both the 0.4.0-rc.2 and 0.4.1-alpha.1 runtimes. The offline suite passes 31 groups, including seven regression checks against the 0.4 host structure. Width behaviour was checked separately in real Chromium using isolated geometry fixtures. Full desktop-window acceptance across themes and zoom levels was not performed.

## 1.0.1 — 2026-12-28

Patch release published through the repository's GitHub Actions trusted-publishing workflow. There are no runtime or interface changes; the client bundle is unchanged from 1.0.0.

## 1.0.0 — 2026-12-28

First public release, published as an independent package in this repository.

- Organize the whole left sidebar and the left column of Settings: hide entries, reorder them, pin them to the top, or gather entries in named groups with an icon and colour. Right-click menus cover everyday changes and can be undone.
- Tidy mode previews changes before saving. The sidebar and Settings have separate drafts, with Done, Cancel and a Not saved yet mark. Leaving a dirty draft asks whether to save, discard or keep tidying.
- Drag handles reorder entries and drop indicators show where they will land. Groups display members with an indent and a matching rail; empty groups are marked as such.
- Resize the sidebar by dragging its right edge, with a live pixel bubble, or use presets, a number field and a slider in Settings. The original width can be restored with a double-click or a button.
- Keep several layouts for the sidebar and Settings, either switched together or independently. Layouts record visibility, order, groups and pins; widths can follow each layout or be shared.
- Back up the current layout or all layouts and settings to JSON. Imports add layouts without overwriting existing ones; a full backup also restores switches and habits when its settings section is recognised.
- The General tab collects the main switch, four independent gates for the tidy entry points, the hidden-entry list with one-step restore, and preferences for reminders, initially folded groups and newly installed entries.
- Turning off the main switch or disabling the plugin restores the original interface while keeping saved arrangements. Turning all four gates off puts the plugin to sleep; the next load reopens only the Settings page gate.
- Fully local: the plugin makes no network requests and only stores its own arrangement record in browser-local storage. Removal of its styles, controls and listeners was covered by the offline suite.
- Tested against DeepSeek Harness 0.3.0-rc.5; the package declares the 0.3 series in `engines.dsh`. The offline suite has 30 groups covering behaviour, migration, appearance regressions and source/style checks.
