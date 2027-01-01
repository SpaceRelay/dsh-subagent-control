# dsh-ui-organize · UI Organize

<img src="https://raw.githubusercontent.com/SpaceRelay/dsh-subagent-control/main/dsh-ui-organize/assets/icon-256.png" width="72" height="72" alt="UI Organize icon">

**Put the left sidebar and the Settings list in the order that suits you.**

中文 | [English](https://github.com/SpaceRelay/dsh-subagent-control/blob/main/dsh-ui-organize/README.en.md)

Keep everyday entries within easy reach, tuck away the ones you rarely use, and switch to another layout when you want to focus. UI Organize only arranges entries in the left sidebar and the left column of Settings. It does not change what DeepSeek Harness itself can do.

![Schematic: pinned entries and colour-coded groups in the sidebar, with three feature cards](https://raw.githubusercontent.com/SpaceRelay/dsh-subagent-control/main/dsh-ui-organize/docs/schematics/01-sidebar.png)

![Schematic: tidy toolbar, drop indicator, width bubble and the switches in Settings](https://raw.githubusercontent.com/SpaceRelay/dsh-subagent-control/main/dsh-ui-organize/docs/schematics/02-tidy-and-settings.png)

> Both pictures are illustrative diagrams, not screenshots of the running app. The entry names, groups and colours are examples; your installed interface is the reference for how things actually look.

## What it organizes

- **The whole left sidebar**: the brand area, New session, workspaces, built-in panels and third-party plugin entries, and the bottom actions such as Help, Account and Settings.
- **The left column of Settings**: the category entries that take you to each settings page.
- The right sidebar, conversation tabs, the toolbar above the message box and the main content are outside its scope. If a new area is not recognised, it is left untouched and you are told that this part cannot be organized yet.

A fresh install leaves the existing arrangement alone and only adds a few controls. Entries start following your own arrangement once you drag, hide or group them.

Tidying changes the order inside each area without moving the framework of DeepSeek Harness around: the brand stays at the top, New session stays in place, the bottom actions remain at the bottom and Settings stays down there. Groups can only live in a list. Buttons in the brand row, New session row, footer and Settings row can be reordered, hidden or pinned within their own strip, but cannot be dragged elsewhere.

## Installation

Requires **DeepSeek Harness 0.3.0-rc.5 or newer**. The manifest declares only the lower bound `>=0.3.0-rc.5` for `engines.dsh`, with no upper bound. Version 1.1.1 keeps support for the 0.3 interface and carries forward the 1.1.0 adaptation to the sidebar and Settings structure in 0.4.0-rc.2 and 0.4.1-alpha.1.

1. Open DeepSeek Harness Settings and go to the plugin marketplace.
2. Search for `dsh-ui-organize` and install it. You can also use the plugin manager to install by its npm package name.
3. Completely quit DeepSeek Harness and open it again. Refreshing the page is not enough.

You can also check the version on [npm](https://www.npmjs.com/package/dsh-ui-organize). The npm package already contains the built runtime files; installing it does not require a build step.

## Getting started

At the top of the panel list in the left sidebar you will find a **Tidy** row. A pencil appears at the top right of Settings, and **UI Organize** appears in the Settings list. Right-clicking an entry also works day to day.

The first time you press **Tidy** or the pencil, a three-step guide explains dragging, grouping and hiding. Choose **Start tidying** to begin; **Skip** or Esc takes you in as well. The guide appears automatically only once. To read it again, open **UI Organize → General** and choose **Show the guide again** at the bottom.

## Everyday use

You do not have to enter tidy mode for ordinary changes. Right-click any entry that can be organized to pin it, unpin it, hide it, put it back, move it into a group, take it out of a group, or start a new group with it. After each action a notice appears at the top right with an **Undo** button.

A group looks like a folder: an icon on the left, its name in the middle, and the number of entries plus an arrow on the right. Hover over a group and a **⋯** button appears where the count was; use it to rename the group, change its icon and colour, or dissolve it. Right-click works too. Inside an expanded group, members are indented and carry a thin vertical line in the group colour. An empty group is marked **(empty)** next to its name.

Pinned entries come first. They cannot be hidden or placed in a group until you unpin them. Menus work with the mouse or keyboard: Up and Down move between items, Home and End jump to either end, Enter or Space activates an item, Right opens the group submenu and Esc closes one level at a time.

Changes are reversible. Hiding and showing, pinning and unpinning, putting entries into or out of a group, dissolving a group, drag-reordering, resizing and switching, saving, renaming, duplicating or resetting layouts can be undone and redone. Up to 50 steps are kept. Use Ctrl+Z to undo and Ctrl+Y or Ctrl+Shift+Z to redo on Windows; on Mac use Cmd+Z and Cmd+Shift+Z. When the caret is in a text field or a dialog is open, those shortcuts are left to the field or dialog.

## Tidying: preview first, save when ready

Press **Tidy** or the pencil in Settings to enter tidy mode. A bar appears at the bottom of that side: **Done** saves the changes to the current layout and **Cancel** throws them away. While there are unsaved changes, the bar says **Not saved yet**.

The sidebar and the Settings list are tidied separately. Entering from the sidebar only changes the sidebar; entering from the pencil only changes the Settings list. Each side finishes with its own Done or Cancel.

- In tidy mode the Tidy row turns into a toolbar: a layout picker on the left, **New group** in the middle, undo and redo on the right. You can create an empty group first and then drag entries into it.
- A drag handle appears at the left of every row. Hold it and drag up or down; release to drop the entry in its new place. A line shows where it will land. Drop an entry onto another entry to stack them into a new group and give it a name. Drop onto an existing group to put the entry inside. Press Esc to cancel a drag in progress.
- Hidden entries do not take up a row while you tidy. At the end of the panel list a collapsed **Hidden · N** strip lists them; expand it and pick an entry to bring it back.
- If a drop went to the wrong place, use undo or redo in the toolbar or the keyboard shortcuts. Pressing **Cancel** discards the preview and its undo steps together, so they will not unexpectedly come back later.

If you try to switch layouts, leave or close the tidy control while unsaved changes remain, you are asked whether to save, discard or keep tidying. Tick the option to stop asking and discard automatically if you prefer. You can change that habit again in Settings.

## Sidebar width

Move the pointer to the right edge of the left sidebar and a slim handle appears. Drag left or right to resize it; a small bubble next to the pointer shows the width in pixels. The drag is a preview and the width is stored when you release. Double-click the edge to return to the original DeepSeek Harness default.

In Settings you can also choose presets of 240, 280, 320 or 360 pixels, type a number, move a slider, or press **Restore default width**. The minimum is 120 pixels and the main area must keep at least 360 pixels, so the upper limit shrinks as the window gets narrower. While the sidebar is collapsed to its icon rail, width changes wait until you expand it; your saved width is still there.

## Several layouts for different occasions

A layout remembers which entries in the sidebar and the Settings list are shown or hidden, their order, which group they belong to, what is pinned, and the width. Keep one for focused writing with distractions tucked away, and another for debugging with all your tools out.

Under **UI Organize → Layouts** you can create a fresh layout or save the current arrangement as a new one. Saved layouts can be renamed, duplicated or deleted; at least one always remains. If a layout gets too messy you can reset just that layout, or reset everything to defaults.

The two sides can switch layouts together or independently, each remembering its own arrangement. Together is the default, and each layout keeps its own width unless you choose one shared width for all layouts. When you switch back to an older layout, entries installed since then can either show up normally or keep the visibility they had before you switched, so they do not suddenly surprise you.

## The UI Organize settings page

Choose **UI Organize** in the Settings list to open three tabs: **General**, **Layouts** and **Backup**. Click a tab or use the Left and Right arrow keys.

**General** holds the switches and habits. At the top is the **Main switch** for UI Organize. Turning it off puts the interface back the way it was without organizing, while layouts, groups, widths, hidden entries and the switches on this page are kept. Turn it on again and your arrangement returns.

Under **Where you can tidy** are four independent gates:

- **The “Tidy” row in the sidebar**: the Tidy row at the top of the panel list.
- **The pencil at the top right of Settings**: the pencil that starts tidying the Settings list.
- **Right-click menu**: the menu of quick actions on entries. This gate only controls that menu; use the main switch above to put away every tidying effect at once.
- **This settings page**: the UI Organize entry in the Settings list.

Turning one gate off only removes that control. Saved layouts and widths still apply. If all four gates are turned off, UI Organize goes to sleep and all organizing effects are put away; a dialog tells you so. After that, refreshing the page or disabling and enabling the plugin in the plugin list opens only **This settings page**, with the main switch back on and the other three gates still off. You can turn on whichever ones you want. An ordinary disable and re-enable keeps the gates exactly as you left them.

Further down are a few conveniences:

- **Hidden entries**: every entry you hid from the sidebar or the Settings list is collected here. Press **Put back** to restore one to its former place, or **Put all back** to restore everything. While tidying, they are also listed in a collapsed **Hidden · N** strip at the end of the panel list, where you can expand it and bring one back.
- **Ask before discarding**: whether to check with you when you leave unsaved changes in tidy mode.
- **Start with groups closed**: groups begin folded when the plugin opens, showing only their names and counts until you expand them.
- **How newly installed entries appear**: for entries installed after a layout was saved, either show them normally or remember their visibility from before you switched back to that layout.[^future]
- **Show the guide again**: replay the three-step introduction without entering tidy mode.

**Layouts** contains the current layout, saved layouts, and whether widths belong to each layout or are shared. The operations are the same as in the section above.

**Backup** has export and import.

- Export chooses one of three scopes: only the layout in use, both sides’ current arrangements combined into one layout, or every layout together with the switches and habits on this page. The result is a JSON text file you can keep or move to another computer.
- Import adds layouts and never overwrites or deletes the ones you already have; duplicate names receive a suffix. When the file contains all layouts and settings, the switches and habits in that file are restored too. If the settings portion is not recognised, only the layouts are imported and a message tells you that the settings were left alone.
- **Reset to defaults** can reset only the current layout or perform a **Factory reset**. A factory reset clears UI Organize’s own layouts, groups, widths, hidden-entry records and switches back to a fresh install. It cannot be undone. Your other DeepSeek Harness plugins and settings are not touched.

[^future]: An entry installed later may be missing from an older layout’s records. This choice decides whether it appears normally the next time that older layout is selected, or keeps the visibility it had before you switched away.

## Privacy: it works inside your own interface

UI Organize adjusts the order of entries in the current DeepSeek Harness page and stores your arrangement preferences in that app’s own browser-local storage. It makes no network requests and has no account, analytics, telemetry or reporting. It does not read your conversations or send your preferences anywhere.

It does not modify files in the DeepSeek Harness installation directory, install other software or request system permissions. The only stored data is its own arrangement record for the current page, under the key `dsh-ui-organize:v1`. If an earlier version left a record on the same machine, it is read once and moved under the new name.

## Disabling, uninstalling and restoring the original interface

To stop using it for a while, disable UI Organize in the plugin list. The sidebar and Settings return to their original look. Disabling or uninstalling does not erase the layouts in browser storage; reinstall the plugin and your arrangement is still there. To remove those records as well, press **Factory reset** on the Backup tab before disabling or uninstalling. Uninstalling removes only this plugin and leaves DeepSeek Harness and other plugins alone.

## Questions people ask

**I installed it, but cannot see Tidy.** Check that you fully quit and reopened DeepSeek Harness and that UI Organize is enabled in the plugin list. In **UI Organize → General**, make sure the main switch and the relevant gate are on. If the sidebar is collapsed, expand it first; tidy controls are not shown on the icon rail.

**I want to stop tidying the sidebar. Will I lose my arrangement?** No. Finish the draft with Done or Cancel, then turn off the main switch or disable the plugin. Your layouts, groups and width remain and return when you turn it back on or enable the plugin again.

**Can it organize the right-hand panels?** No. UI Organize handles the left sidebar and the Settings list only. The right sidebar, conversation tabs, toolbar above the message box and main content are left alone.

**Why will a group not accept a certain button?** In the left sidebar, only entries in the panel list can join groups; buttons in other strips can only be reordered in place, hidden or pinned. Category entries in the Settings list can be grouped normally. Pinned entries cannot join a group until you unpin them.

**I hid UI Organize’s own controls. How do I get back?** Open **UI Organize → General → Hidden entries** and press **Put back** on it. If you hid the settings page entry too, turn **This settings page** back on below the main switch. If you turned all four gates off and it went to sleep, refresh or re-enable the plugin as described under General; only the settings page gate reopens, so you can find your way back.

**Will it work on other versions?** The manifest requires 0.3.0-rc.5 or newer and sets no upper bound. Version 1.1.1 keeps support for the 0.3 interface and carries forward the 1.1.0 adaptation to 0.4.0-rc.2 and 0.4.1-alpha.1: version 1.1.0 was actually loaded and active in the runtime of both versions. Version 1.1.1 changes how the plugin watches and looks up host elements; offline regression still covers the new sidebar, Settings list and width controls, and the width layout was also checked in isolated pages in real Chromium. It has not yet been accepted page by page, theme by theme and zoom level by zoom level in the real desktop window of those versions. If a future version changes the interface again, unfamiliar areas are left untouched with a notice instead of being forced into a new shape.

**Where do I report something that looks wrong?** Open an issue on [GitHub](https://github.com/SpaceRelay/dsh-subagent-control/issues). Include the DeepSeek Harness version, interface language, light or dark theme, and display scaling. A screenshot with the problem marked is helpful.

## Building and testing from source

The full source is in `src/`, split by responsibility. `build.mjs` joins the files in filename order into a single `client.js` that DeepSeek Harness loads directly. Offline tests live in `test/` and use jsdom and React to render a simulated page.

```sh
git clone https://github.com/SpaceRelay/dsh-subagent-control.git
cd dsh-subagent-control/dsh-ui-organize
npm ci --ignore-scripts
npm test
```

The tests do not open a browser or touch the DeepSeek Harness you are using. After changing the source, rebuild and test again:

```sh
npm run build
npm test
```

The current offline suite passes all 32 groups: the original 30 cover everyday right-click actions, draft save and cancel, undo and redo, group and member appearance, dragging the width, layouts and backups, migration of old records and backups, the four gates and re-enabling, and returning the page to its original state without leftovers. One group contains seven regression checks for a 0.4 host: discovering the new sidebar and Settings interface from the live DOM, fitting the wide grid and protecting the right panel, host re-renders and replacement of the sidebar node, collapsing and drawer mode, and cleanup when the plugin is switched off or disposed. The new group contains six host-mutation regressions: updates to chat and Settings content and activity inside a workspace do not wake the organizer; native entries added or removed and wholesale replacement of a managed area are still adopted; and a Settings portal is followed from an empty mount through staged fills, closing and reopening. Both the legacy and target host fixtures also check that unrelated updates produce no observer callbacks or render requests. The rule that reserves the right panel its full width while limiting the sidebar, then restores the saved width when the panel closes, was also checked in isolated geometry pages in real Chromium. The tests still use simulated pages and cannot replace looking at every theme and zoom level in the real window. Please judge visual details on your own machine.

## License

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](https://github.com/the-shop/mitnc/blob/v1.1/LICENSE)

Released under the **MIT + No Capture License, version 1.1 (MITNC-1.1)**, copyright SpaceRelay. It allows ordinary people and companies to use, modify, redistribute and resell the work free of charge, including for commercial purposes. NC stands for No Capture, not NonCommercial. The full terms are in this package’s [LICENSE](LICENSE) and on the [license project page](https://github.com/the-shop/mitnc).
