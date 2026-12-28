# Changelog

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
