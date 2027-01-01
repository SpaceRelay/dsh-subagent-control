/* dsh-ui-organize · built from src/ by build.mjs. No external dependencies besides the React supplied by DeepSeek Harness. */
window.__ModuleLoader__.load({
  id: 'dsh-ui-organize',
  factory(require) {
'use strict';
const React = require('react');
const PLUGIN_ID = 'dsh-ui-organize';
const SECTION_ID = 'ui-organize';
const STORAGE_KEY = 'dsh-ui-organize:v1';
/* Stable token for our own row in the Settings list. The pre-rename token is read for compatibility. */
const SELF_PAGE_TOKEN = 't:page:' + SECTION_ID;
const LEGACY_SELF_PAGE_TOKEN = 't:page:ui-tidy';
/* Releases before the public rename stored the same state under this key. */
const LEGACY_STORAGE_KEY = 'dsh-ui-tidy:v1';
const EXPORT_FORMAT = 'dsh-ui-organize-export';
const LEGACY_EXPORT_FORMAT = 'dsh-ui-tidy-export';
const REGIONS = ['sidebar', 'settings'];
const COLOR_FALLBACK = '#4C9A8A';
const PALETTE = ['#4C9A8A', '#4C8FBF', '#7C83E8', '#A678D8', '#D77DA8', '#D9786C', '#DF9A45', '#B5A243', '#69A95C', '#8B8F96'];
const EMOJI_SUGGESTIONS = ['📁', '⭐', '❤️', '📚', '⚡', '🧰', '🎮', '🎨', '🌙', '☕'];
let localeApi = null;
/* D[key] = [中文, English]. The active language follows the Host locale service. */
const D = {
nav:["界面整理","UI Organize"],
defaultLayoutName:["默认布局","Default layout"],
pageIntro:["整理左侧栏和设置左列：藏起不用的、调整顺序、把入口收进带名字的分组。改动先预览，点「完成」才保存。","Tidy the sidebar and the settings list: hide what you do not use, change the order, and put entries into named groups. Changes are previewed first and saved only when you press “Done”."],
master:["总开关","Main switch"],
masterDesc:["关掉后，界面回到初始状态。布局、宽度、分组和这里的设置都保留，重新打开后恢复原样。","When off, the interface returns to its initial state. Layouts, widths, groups and the settings on this page are kept and come back when you turn it on again."],
gatesTitle:["哪些地方可以整理","Where you can tidy"],
gatesDesc:["每一项都能单独关闭。关掉只是收起入口，不影响已经整理好的布局。","Each one can be turned off on its own. Turning one off only hides that entry point; your layouts stay as they are."],
gateSidebar:["左侧栏的「整理」按钮","The “Tidy” row in the sidebar"],
gateSidebarDesc:["左侧栏面板列表最上面那一行「整理」。","The “Tidy” row at the top of the panel list in the sidebar."],
gateSettings:["设置右上角的铅笔","The pencil at the top right of Settings"],
gateSettingsDesc:["打开设置时，右上角会多一枚铅笔。点它开始整理设置左列。","When Settings is open, a pencil appears at the top right. Click it to start tidying the settings list."],
gateContext:["右键菜单","Right-click menu"],
gateContextDesc:["平时右键任意一个入口，就能直接藏起来、收进分组或置顶。","Right-click any entry to hide it, put it in a group or pin it to the top."],
gatePage:["这里的配置页","This settings page"],
gatePageDesc:["关掉后，设置左列不再出现「界面整理」。如果正停在这一页，内容会继续显示。","When off, UI Organize no longer appears in the settings list. If you are on this page, its contents stay visible."],
layoutsTitle:["布局","Layouts"],
layoutsDesc:["一套布局保存两边每个入口的显示和隐藏、顺序、分组和置顶状态。默认情况下，宽度也保存在这套布局里。","A layout keeps the show and hide state, order, groups and pins for the entries on both sides. By default the width is kept in the layout too."],
modeLabel:["两边怎么换布局","How the two sides switch layouts"],
modeLinked:["两边一起换","Switch both sides together"],
modeLinkedDesc:["选一个名字，左侧栏和设置左列一起切换。保存时更新这一套布局。","Pick one name and both the sidebar and the settings list switch to it. Saving updates that layout."],
modeIndependent:["两边各换各的","Each side switches on its own"],
modeIndependentDesc:["名字还是同一份，但两边各自保存自己的布置，可以停在不同的布局上。","Both sides still share one list of names, but each side keeps its own arrangement and can stay on a different layout."],
currentSidebar:["左侧栏正在用","Sidebar is using"],
currentSettings:["设置左列正在用","Settings list is using"],
currentLayout:["正在用的布局","Current layout"],
newBlank:["新建一套（从初始状态开始）","New layout (start from the initial state)"],
saveAs:["把当前布置另存为新布局","Save the current arrangement as a new layout"],
renameLayout:["改名","Rename"],
deleteLayout:["删除","Delete"],
layoutNamePrompt:["给新布局起个名字","Name this layout"],
layoutNamePlaceholder:["例如：专注、简洁、周末","For example: Focus, Minimal, Weekend"],
layoutRenamePrompt:["改成什么名字","New name"],
layoutNameRequired:["名字不能为空。","Please enter a name."],
layoutDeleteConfirm:["确定删除布局「{name}」？","Delete the layout “{name}”?"],
layoutDeleteDetail:["删除的是整套布置。正在使用它的位置会切换到另一套已有的布局。","This removes the whole arrangement. Any side using it switches to another existing layout."],
layoutDelete:["删除","Delete"],
layoutLastError:["至少要保留一套布局。","Keep at least one layout."],
layoutDeletionDone:["已删除布局「{name}」。","Deleted “{name}”."],
mergeTitle:["两边现在用的布局不一样","The two sides use different layouts"],
mergeMessage:["要把两边改成一起换，以哪一边为准？","To make both sides switch together, which arrangement should lead?"],
mergeSidebar:["以左侧栏为准，设置左列换成「{name}」","Follow the sidebar; the settings list switches to “{name}”"],
mergeSettings:["以设置左列为准，左侧栏换成「{name}」","Follow the settings list; the sidebar switches to “{name}”"],
mergeBoth:["把两边当前的布置合成一套新布局","Combine the current arrangements into a new layout"],
mergeSideName:["合成后的布局叫什么名字？","Name the combined layout"],
mergedDefaultName:["合并布局","Combined layout"],
futureTitle:["以后切回旧布局，后来新装的入口怎么显示？","When you switch back to an older layout, how should newly installed entries appear?"],
futureShow:["正常显示","Show them"],
futureShowDesc:["新入口第一次出现在这套旧布局里时，按初始状态显示。","When a new entry first appears in an older layout, show it in its initial state."],
futureRemember:["保留切换前的状态","Keep their state from before the switch"],
futureRememberDesc:["新入口会保留切换前的显示和隐藏、置顶和分组。","New entries keep the show and hide state, pin and group they had before the switch."],
widthTitle:["侧栏宽度","Sidebar width"],
widthDesc:["拖左侧栏的右边界可以直接改宽，双击边界回到默认宽度。也可以在这里输入数字或拖动滑杆。","Drag the right edge of the sidebar to resize it, or double-click that edge to return to the default width. You can also type a number or move the slider here."],
widthFollowLayout:["每套布局各自保存宽度","Each layout keeps its own width"],
widthGlobal:["所有布局共用一个宽度","All layouts share one width"],
widthInput:["宽度（像素）","Width in pixels"],
widthDefaultNote:["默认宽度是 {n}px。","The default width is {n}px."],
widthRange:["现在可调 {min}–{max}px，窗口中间至少保留360px。右侧面板打开时会为它保留完整宽度，可调上限随可用空间缩小；关闭后恢复你设定的宽度。","You can set {min}–{max}px now, leaving at least 360px for the middle of the window. When the right panel is open it keeps its full width, so the available range can be smaller; closing it restores the width you chose."],
widthReset:["恢复默认宽度","Restore default width"],
widthNotWide:["侧栏现在是收起的图标列，展开后才能调整宽度。","The sidebar is collapsed to an icon rail. Expand it to change the width."],
widthUnsupported:["没有识别出控制侧栏宽度的那一层，所以没有改动宽度。其余布置仍然生效。","The layer that controls the sidebar width was not recognised, so the width was left unchanged. Everything else still works."],
resetCurrent:["重置当前布局","Reset current layout"],
resetCurrentDesc:["把这套布局的入口还原成初始状态{widthNote}，其它布局不受影响。","Restore the entries in this layout to their initial state{widthNote}. Other layouts are not affected."],
resetWidthAlso:["，宽度也回到默认宽度"," and restore the default width too"],
resetWidthKeep:["，宽度保持现在的设置"," without changing the current width"],
resetCurrentConfirm:["确定重置当前布局？","Reset the current layout?"],
resetCurrentDetail:["「{name}」里的显示和隐藏、顺序、分组、置顶和宽度都会回到初始状态。导入的其它布局和设置不受影响。","The show and hide state, order, groups, pins and width in “{name}” all return to their initial state. Other imported layouts and settings are not affected."],
resetDone:["「{name}」已重置。","“{name}” was reset."],
factoryTitle:["全部恢复出厂","Factory reset"],
factoryDesc:["清掉所有布局、导入的内容、分组和这里的开关设置，回到刚装好时的样子。DeepSeek 里的插件和设置不受影响。","Remove all layouts, imported content, groups and the switches on this page, and return to a fresh install. DeepSeek’s own plugins and settings are not affected."],
factoryConfirm:["确定全部恢复出厂？","Reset everything to factory defaults?"],
factoryDetail:["这一步不能撤销。所有自定义布局、分组、宽度和开关都会被清掉。重置的只有「界面整理」自己的数据。","This cannot be undone. All custom layouts, groups, widths and switches are cleared. Only UI Organize’s own data is reset."],
factoryButton:["全部恢复出厂","Factory reset"],
factoryDone:["已恢复出厂设置。","Factory defaults restored."],
dataTitle:["导出与导入","Export and import"],
dataDesc:["导出的文件只包含「界面整理」自己的布局和设置。","Exported files contain only UI Organize’s own layouts and settings."],
exportCurrent:["只导出当前用的这一套","Export the current layout only"],
exportCurrentMerged:["把两边当前的布置合成一套导出","Export the current arrangements as one layout"],
exportAll:["打包导出全部布局和设置","Export all layouts and settings"],
exportMergedName:["当前布置","Current arrangement"],
importButton:["选择文件并导入","Choose a file to import"],
importDesc:["导入只新增布局，不覆盖也不删除现有布局，重名会自动加后缀。只导出当前布局或合成布局的文件，不会改动你现在的开关和宽度设置。打包导出全部布局和设置的文件，会连文件里的开关和习惯一起恢复。","Importing only adds layouts. Existing layouts are never overwritten or deleted, and duplicate names get a suffix. A file with only the current or combined layout leaves your switches and width setting alone. A file with all layouts and settings also restores the switches and preferences it contains."],
  importSettingsRestored:["文件里的开关和习惯也一起恢复了。","The switches and preferences in the file were restored too."],
  importSettingsKept:["文件里的设置部分无法识别，没有恢复，只导入了布局。","The settings in the file could not be read, so only the layouts were imported."],
importBadFile:["这个文件不是「界面整理」导出的布局，没有导入。","This file was not exported by UI Organize, so nothing was imported."],
importDone:["已把「{name}」作为新布局导入。","Imported “{name}” as a new layout."],
importNothing:["文件里没有可用的布局。","The file contains no usable layouts."],
exportFailed:["这次导出没有完成：{detail}","The export did not complete: {detail}"],
save:["保存","Save"],
saveAsShort:["另存为新布局","Save as new"],
cancel:["取消","Cancel"],
confirm:["确定","Confirm"],
delete:["删除","Delete"],
iKnow:["知道了","Got it"],
ok:["好的","OK"],
undo:["撤销","Undo"],
toolbarNewDrawer:["新建分组","New group"],
toolbarLayouts:["布局","Layouts"],
  toolbarSaved:["已保存到布局「{name}」","Saved to layout “{name}”"],
toastDiscard:["已取消，界面恢复到整理前的样子。","Cancelled. The interface is back to the way it was before tidying."],
drawerNewTitle:["新建分组","New group"],
drawerEditTitle:["编辑分组","Edit group"],
drawerName:["分组名字","Group name"],
drawerNamePlaceholder:["比如：常用、偶尔、备用","For example: Often used, Sometimes, Backup"],
drawerIcon:["选择图标","Choose an icon"],
drawerEmoji:["或者输入一个 emoji","Or type an emoji"],
drawerEmojiPlaceholder:["例如 ☕ 或 🌙","For example ☕ or 🌙"],
drawerColor:["颜色","Colour"],
drawerCustomColor:["自选颜色","Custom colour"],
drawerPreview:["预览","Preview"],
drawerNameRequired:["请填写分组名称。","Please enter a group name."],
drawerDissolve:["解散分组","Dissolve group"],
drawerDissolveHint:["解散后，里面的入口回到原来的位置，变成普通的可见入口。","After dissolving, the entries inside return to their original places as ordinary visible entries."],
drawerCreate:["创建","Create"],
drawerSave:["保存","Save"],
dragNewDrawerTitle:["给新分组起个名字","Name the new group"],
drawerDefaultName:["分组 {n}","Group {n}"],
drawerCount:["{n}","{n}"],
drawerCountTitle:["里面有 {n} 个入口","{n} entries inside"],
drawerEmptyHint:["空分组，把一个入口拖进来","Empty group — drag an entry in"],
drawerEmptyNormal:["空分组","Empty group"],
menuPin:["置顶","Pin to top"],
menuUnpin:["取消置顶","Unpin"],
menuHide:["藏起来","Hide"],
menuShow:["显示出来","Show"],
menuTakeOut:["从分组里取出来","Take out of the group"],
menuIntoDrawer:["收进分组","Put in a group"],
menuNewDrawer:["收进新分组…","Put in a new group…"], menuPinCannotHide:["置顶的不能藏","Pinned entries cannot be hidden"], menuUndoLast:["撤销上一步","Undo the last step"],
menuCreateDrawer:["新建分组并收进去","Create a group and put it inside"],
menuPinHint:["置顶的入口排在最前面，不能藏，也不能收进分组。先取消置顶再操作。","Pinned entries stay at the top and cannot be hidden or grouped. Unpin it first."],
menuEditAppearance:["改名 / 换图标颜色","Rename / change icon and colour"],
menuDissolve:["解散分组","Dissolve group"],
menuRegionSidebar:["左侧栏","Sidebar"],
toastHidden:["已藏起「{name}」","Hid “{name}”"],
toastPutDrawer:["「{name}」已收进分组「{drawer}」","Put “{name}” in the group “{drawer}”"],
zoneNoDrawer:["只有面板列表里的入口能收进分组，其它位置的按钮可以直接藏起来","Only entries in the panel list can go into a group. Buttons in other rows can be hidden instead."],
zoneNoMove:["这一项只能在自己所在的那一行里调整顺序","This item can only be reordered inside its own row."],
zoneDrawerFixed:["有按钮原来收在分组里，但它不在面板列表里，已经放回原位。","Some buttons were inside a group but are not in the panel list. They have been put back in place."],
toastTakeOut:["「{name}」已从分组里取出来","Took “{name}” out of its group"],
guardTitle:["还没保存","Not saved yet"],
guardMessage:["「{name}」这套布局正在整理，改动还没保存。要先保存吗？","You are tidying “{name}” and the changes are not saved yet. Save them first?"],
guardDiscard:["不保存","Don’t save"],
guardStay:["继续整理","Keep tidying"],
guardNoAsk:["以后不再询问，直接不保存","Do not ask again, just don’t save"],
allOffTitle:["所有入口都关了","Every entry point is off"],
allOffBody:["入口全关了，界面已经回到初始状态，相当于停用了「界面整理」。以后想再用，刷新页面即可，届时只会打开这里的设置页。在插件列表里把「界面整理」停用再启用，效果相同。布局、宽度和分组都还在。","Every entry point is off, so the interface is back to its initial state and UI Organize is effectively paused. To use it again, refresh the page, or disable and re-enable UI Organize in the plugin list. Only this settings page reopens. Layouts, widths and groups are kept."],
settingsGearTitle:["整理界面","Tidy the interface"],
editActiveTitle:["正在整理","Tidying"],
dragTitle:["拖动调整侧栏宽度，双击恢复默认宽度","Drag to resize the sidebar; double-click to restore the default width"],
toastWidthRestored:["侧栏已回到默认宽度。","Sidebar width restored to the default."],
layoutCurrentBadge:["正在用","In use"],
importLabel:["导入","Import"],
exportLabel:["导出","Export"],
sourceCode:["v0.1.0 · 自用版","v0.1.0 · local edition"]
};
Object.assign(D, {
  hiddenPileTitle:["已藏起 · {n} 项","Hidden · {n}"],
  hiddenPileExpand:["展开已藏起的入口","Expand hidden entries"],
  hiddenCardTitle:["藏起来的入口","Hidden entries"],
  hiddenCardDesc:["你在左侧栏和设置左列里藏起来的入口都列在这里。点「放回来」，它就回到原来的位置。","Everything you hid from the sidebar and the settings list is listed here. Press “Put back” and it returns to where it was."],
  hiddenRegionSidebar:["左侧栏","Sidebar"],
  hiddenRegionSettings:["设置左列","Settings list"],
  hiddenRestore:["放回来","Put back"],
  hiddenRestoreAll:["全部放回来","Put all back"],
  unnamedEntry:["未命名入口","Unnamed entry"],
  tidyLabel:["整理","Tidy"],
  tidyHint:["整理左侧栏：拖动改顺序，改完点「完成」","Tidy the sidebar: drag to reorder, then press Done"],
  toolsLabel:["整理工具","Tidy tools"],
  finishBarLabel:["完成或取消","Finish or cancel"],
  editingMark:["整理中","Tidying"],
  unsavedMark:["还没保存","Not saved yet"],
  finish:["完成","Done"],
  dropNewGroup:["松手新建分组","Drop to create a group"],
  entryBrand:["品牌标识","Brand"],
  entryWorkspaces:["工作区","Workspaces"],
  unrecognizedTitle:["部分区域未能识别","Some areas were not recognised"],
  unrecognizedHelp:["这些区域保持初始状态。其余部分仍然可以整理。","These areas stay in their initial state. Everything else can still be tidied."],
  regionSidebarRoot:["左侧栏整体","the sidebar"],
  regionSidebarParts:["左侧栏内部结构","the sidebar internals"],
  regionSettingsPanel:["设置左列","the settings list"],
  importedMany:["已导入 {n} 套新布局，重名的已自动加后缀。","{n} new layouts were imported. Duplicate names got a suffix."],
  importedOne:["已把「{name}」作为新布局导入。","Imported “{name}” as a new layout."],
  importSkipped:["有 {n} 条记录无法识别，已经跳过。","{n} records could not be read and were skipped."],
  masterOffEdit:["总开关已关闭，请先打开总开关再整理。","The main switch is off. Turn it on before tidying."],
  toastPinned:["已把「{name}」置顶。","Pinned “{name}” to the top."],
  toastUnpinned:["已取消「{name}」的置顶。","Unpinned “{name}”."],
  toastDrawerDissolved:["已解散分组「{name}」，里面的入口回到了原位。","Dissolved the group “{name}”. Its entries returned to their original places."],
  toastDrawerUpdated:["已保存分组「{name}」的名称、图标和颜色。","Saved the name, icon and colour of the group “{name}”."],
  settingsClosed:["设置现在没有打开，打开后才能整理这一边。","Settings is closed. Open it to tidy this side."],
  drawerDropHere:["收进「{name}」","Put into “{name}”"],
  resetIndependentNote:["两边现在用的布局不同，会一起重置。","The two sides use different layouts right now. Both will be reset."],
  exportMergedPrompt:["给导出的布局起个名字","Name the exported layout"],
  importRead:["读取文件时出错：{detail}","Could not read the file: {detail}"],
  historyUndo:["撤销","Undo"],
  historyRedo:["恢复","Redo"],
  historyUndoHint:["撤销上一步（Ctrl+Z）","Undo the last step (Ctrl+Z)"],
  historyRedoHint:["恢复刚撤销的一步（Ctrl+Y）","Redo (Ctrl+Y)"],
  histUndone:["已撤销：{what}","Undone: {what}"],
  histRedone:["已恢复：{what}","Redone: {what}"],
  histHide:["藏起「{name}」","Hide “{name}”"],
  histShow:["显示「{name}」","Show “{name}”"],
  histPin:["置顶「{name}」","Pin “{name}”"],
  histUnpin:["取消置顶「{name}」","Unpin “{name}”"],
  histIntoDrawer:["把「{name}」收进分组","Put “{name}” into a group"],
  histTakeOut:["把「{name}」移出分组","Take “{name}” out of its group"],
  histNewDrawer:["新建分组","New group"],
  histDrawerLook:["修改分组「{name}」","Edit the group “{name}”"],
  histDissolve:["解散分组「{name}」","Dissolve the group “{name}”"],
  histMove:["调整顺序","Reorder"],
  histWidth:["调整宽度","Change the width"],
  histWidthReset:["恢复默认宽度","Restore the default width"],
  histSwitchLayout:["换到布局「{name}」","Switch to the layout “{name}”"],
  histNewLayout:["新建布局","New layout"],
  histSaveAs:["另存为布局","Save as a layout"],
  histRenameLayout:["修改布局名称","Rename a layout"],
  histDeleteLayout:["删除布局","Delete a layout"],
  histMode:["改两边换布局的方式","Change how the two sides switch layouts"],
  histWidthMode:["改宽度的保存方式","Change how the width is saved"],
  histImport:["导入","Import"],
  toastShown:["已显示「{name}」","“{name}” is shown again."],
  toastClose:["关闭提示","Dismiss"]
});
function isZh(){
  try { if (localeApi && typeof localeApi.getLocale === 'function') { const a = String(localeApi.getLocale().active || '').toLowerCase(); if (a) return a.indexOf('zh') === 0; } } catch (_) {}
  try { return String(document.documentElement.lang || navigator.language || '').toLowerCase().indexOf('zh') === 0; } catch (_) { return true; }
}
function t(key, vars){
  const row = D[key]; const s = row ? row[isZh() ? 0 : 1] : key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m) : s;
}
/* Original, small line icons drawn for drawers. */
const ICONS = {
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.3h7a2 2 0 0 1 2 2v8.7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  star: '<path d="M12 3.8l2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.7-5 2.7 1-5.6-4.1-4 5.6-.8z"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  book: '<path d="M4 5.5c2.8-.7 5.4-.2 8 1.6 2.6-1.8 5.2-2.3 8-1.6v12.8c-2.8-.7-5.4-.2-8 1.6-2.6-1.8-5.2-2.3-8-1.6zM12 7.1v12.8"/>',
  bolt: '<path d="M13.2 2.8L5.8 13h5.8l-1 8.2L18.2 11h-5.8z"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',
  flag: '<path d="M5.5 21V4M5.5 4.8c4-2 7.5 2 13 0v8.6c-5.5 2-9-2-13 0"/>',
  tag: '<path d="M3.8 11V4.5a.8.8 0 0 1 .8-.8H11l8.9 8.9a1.4 1.4 0 0 1 0 2l-6.5 6.5a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.3"/>',
  tool: '<path d="M14.2 6.1a4.2 4.2 0 0 1 5.4-2.7l-3.1 3.1 1.9 1.9 3.1-3.1a4.2 4.2 0 0 1-5.7 5.3L6.3 20.1a1.8 1.8 0 0 1-2.5-2.5l9.5-9.6a4.2 4.2 0 0 1 .9-1.9z"/>',
  globe: '<circle cx="12" cy="12" r="8.8"/><path d="M3.4 12h17.2M12 3.2c2.7 2.5 3.9 5.4 3.9 8.8s-1.2 6.3-3.9 8.8c-2.7-2.5-3.9-5.4-3.9-8.8s1.2-6.3 3.9-8.8z"/>',
  terminal: '<rect x="3.3" y="4.5" width="17.4" height="15" rx="2"/><path d="M7 9l3 3-3 3M12.5 15h4"/>',
  note: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
  spark: '<path d="M11 3l1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7zM18.2 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  image: '<rect x="3.3" y="4.8" width="17.4" height="14.4" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 17l4.8-4.2 3.4 3 2.7-2.4 5.1 4"/>',
  chat: '<path d="M4 5.3h16a1.5 1.5 0 0 1 1.5 1.5v8.7a1.5 1.5 0 0 1-1.5 1.5h-8l-4.8 3.5V17H4a1.5 1.5 0 0 1-1.5-1.5V6.8A1.5 1.5 0 0 1 4 5.3z"/><path d="M7.5 9h9M7.5 12.5h6"/>',
  code: '<path d="M8.5 7l-5 5 5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/>'
};
const ICON_KEYS = Object.keys(ICONS);
/* Small line icons for the settings cards. */
const CARD_ICONS = {
  master: ICONS.spark,
  gates: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9 4.5v15"/><path d="M12.5 9.5h5M12.5 13h5"/>',
  hidden: '<path d="M3 12s3.4-6.5 9-6.5S21 12 21 12s-3.4 6.5-9 6.5S3 12 3 12z"/><circle cx="12" cy="12" r="2.6"/><path d="M5 5l14 14"/>',
  width: '<path d="M4 12h16"/><path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/>',
  habit: '<circle cx="12" cy="12" r="8.3"/><path d="M12 7.5V12l3 2"/>',
  guide: '<circle cx="12" cy="12" r="8.3"/><path d="M9.7 9.6a2.4 2.4 0 1 1 3.5 2.2c-.7.4-1.2.9-1.2 1.8"/><circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none"/>',
  current: '<path d="M12 4.2l8 4.3-8 4.3-8-4.3z"/><path d="M4 12.6l8 4.3 8-4.3"/><path d="M4 16.4l8 4.3 8-4.3"/>',
  saved: '<path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1z"/>',
  widthMode: '<rect x="3.5" y="8" width="17" height="8" rx="2"/><path d="M7.5 8v3.2"/><path d="M12 8v4.2"/><path d="M16.5 8v3.2"/>',
  export: '<path d="M12 15V4.5"/><path d="M7.5 9L12 4.5 16.5 9"/><path d="M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>',
  import: '<path d="M12 4.5V15"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3"/>',
  reset: '<path d="M4.8 12a7.2 7.2 0 1 0 2.3-5.3"/><path d="M2.8 5.4v5.4h5.4"/>'
};
const CHEVRON = '<path d="M9 6l6 6-6 6"/>';
const PENCIL = '<path d="M4 20l1-4L16.4 4.6a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3"/>';
const UNLINK = '<path d="M5 5l14 14M9.5 5.5l1.8-1.8a3.6 3.6 0 1 1 5.1 5.1l-1.8 1.8M14.5 18.5l-1.8 1.8a3.6 3.6 0 0 1-5.1-5.1l1.8-1.8M8.5 13l-1.6 1.6M15.5 11l-1.5 1.5"/>';
const UNDO = '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>';
const REDO = '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>';
const CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>'; const PLUS = '<path d="M12 5v14M5 12h14"/>';
const INFO = '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.6"/>';
const DOTS = '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>';
const FOLDER_SOLID = '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.3h7a2 2 0 0 1 2 2v8.7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" fill="currentColor" stroke="none"/>';
let uidCounter = 0;
function uid(prefix){ uidCounter += 1; return prefix + '_' + Date.now().toString(36) + '_' + uidCounter.toString(36) + Math.random().toString(36).slice(2, 6); }
function svg(path, cls){ return '<svg class="' + (cls || 'dx-svg') + '" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>'; }
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
function isHex(v){ return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
function safeColor(v){ return isHex(v) ? v : COLOR_FALLBACK; }
function clone(v){ return JSON.parse(JSON.stringify(v)); }
Object.assign(D, {
  tabCommon:["常规","General"],
  tabLayouts:["布局","Layouts"],
  tabBackup:["备份","Backup"],
  metaGates:["已开 {n}/{m}","{n}/{m} on"],
  metaHidden:["{n} 项","{n} items"],
  metaLayouts:["{n} 套","{n} sets"],
  tabListLabel:["设置页分栏","Settings sections"],
  currentLayoutTitle:["当前布局","Current layout"],
  savedLayoutsTitle:["已保存的布局","Saved layouts"],
  widthModeTitle:["宽度怎么记","How the width is remembered"],
  exportTitle:["导出","Export"],
  importTitle:["导入","Import"],
  resetsTitle:["恢复出厂","Reset to defaults"],
  widthPreset:["宽度 {n} 像素","Width {n} px"],
  layoutEntryCount:["{n} 个入口","{n} entries"],
  duplicateLayout:["复制","Duplicate"],
  layoutCopyName:["{name} 副本","{name} copy"],
  histDuplicateLayout:["复制布局","Duplicate a layout"],
  layoutDuplicated:["已复制为「{name}」。","Copied as “{name}”."],
  drawerEmptyMark:["（空）","(empty)"],
  drawerMore:["更多操作","More actions"],
  guideSkip:["跳过","Skip"],
  guideNext:["下一步","Next"],
  guideStart:["开始整理","Start tidying"],
  guideGotIt:["知道了","Got it"],
  guideReplay:["再看一次引导","Show the guide again"],
  guideCardTitle:["怎么用","How to use"],
  guideCardDesc:["忘了怎么拖动、分组或藏起入口？重看第一次使用时的三步说明。","Forgot how to drag, group or hide entries? Read the three-step guide from the first run again."],
  guide1Title:["拖动换位置","Drag to move"],
  guide1Text:["按住每行左边的手柄，上下拖。","Hold the handle on the left of a row and drag it up or down."],
  guide2Title:["叠在一起变分组","Stack them into a group"],
  guide2Text:["把一项拖到另一项中间松手，就归成一个分组。","Drop one item onto another and they become a group."],
  guide3Title:["不想看的藏起来","Hide what you don't need"],
  guide3Text:["右键点它选「藏起来」，想放回来时点「整理」，在最下面的「已藏起」里找它。","Right-click it and choose “Hide”. To bring it back, press “Tidy” and look for it under “Hidden” at the bottom of the list."]
});
/* Line icons for the three-step guide. */
const GUIDE_DRAG = '<circle cx="6" cy="6.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="10.5" cy="6.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="10.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="6" cy="17.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="10.5" cy="17.5" r="1.3" fill="currentColor" stroke="none"/><path d="M17.5 4.5v15M14.5 7.5l3-3 3 3M14.5 16.5l3 3 3-3"/>';
const GUIDE_STACK = '<rect x="4" y="3" width="16" height="6" rx="2"/><rect x="4" y="15" width="16" height="6" rx="2"/><path d="M12 9.8v3.6M10 11.6l2 2 2-2"/>';
const GUIDE_HIDE = '<path d="M2.8 12s3.4-6.3 9.2-6.3 9.2 6.3 9.2 6.3-3.4 6.3-9.2 6.3S2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.6"/><path d="M4.5 19.5l15-15"/>';


function drawerToken(id){ return 'dr:' + id; }
function newArrangement(){ return { known: [], entries: {}, order: [], drawers: [] }; }
function normalizeArrangement(raw){
  const a = newArrangement(); if (!raw || typeof raw !== 'object') return a;
  /* The plugin's own Settings row had a different component token before the rename. Map that
     single token in saved state and in older exported layouts so its order, pin and visibility survive. */
  const currentToken = id => id === LEGACY_SELF_PAGE_TOKEN ? SELF_PAGE_TOKEN : id;
  if (Array.isArray(raw.known)) for (const legacyId of raw.known) { const id = currentToken(legacyId); if (typeof id === 'string' && id && a.known.indexOf(id) < 0) a.known.push(id); }
  const rawEntries = Object.assign({}, raw.entries && typeof raw.entries === 'object' ? raw.entries : {});
  if (rawEntries[LEGACY_SELF_PAGE_TOKEN]) { if (!rawEntries[SELF_PAGE_TOKEN]) rawEntries[SELF_PAGE_TOKEN] = rawEntries[LEGACY_SELF_PAGE_TOKEN]; delete rawEntries[LEGACY_SELF_PAGE_TOKEN]; }
  for (const id of Object.keys(rawEntries)) if (a.known.indexOf(id) < 0) a.known.push(id);
  for (const id of a.known) { const m = rawEntries[id] || {}; a.entries[id] = { hidden: m.hidden === true, pinned: m.pinned === true, drawer: typeof m.drawer === 'string' ? m.drawer : null }; }
  const seenDrawers = {};
  if (Array.isArray(raw.drawers)) for (const d of raw.drawers) {
    if (!d || typeof d !== 'object') continue;
    let id = typeof d.id === 'string' && d.id ? d.id : uid('dr'); if (seenDrawers[id]) continue; seenDrawers[id] = true;
    const isEmoji = d.icon === 'emoji' && typeof d.emoji === 'string' && d.emoji.trim();
    const icon = isEmoji ? 'emoji' : (typeof d.icon === 'string' && ICONS[d.icon] ? d.icon : 'folder');
    a.drawers.push({ id: id, name: typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 80) : t('drawerDefaultName', {n:a.drawers.length + 1}), icon: icon, emoji: isEmoji ? d.emoji.trim().slice(0, 16) : '', color: safeColor(d.color), expanded: d.expanded === true, members: [] });
  }
  const orderRaw = Array.isArray(raw.order) ? raw.order : []; const seenTokens = {};
  for (const rawToken of orderRaw) { const token = typeof rawToken === 'string' ? currentToken(rawToken) : rawToken; if (typeof token !== 'string' || seenTokens[token]) continue; if (a.known.indexOf(token) >= 0) { seenTokens[token] = true; a.order.push(token); } else if (token.indexOf('dr:') === 0 && a.drawers.some(d => drawerToken(d.id) === token)) { seenTokens[token] = true; a.order.push(token); } }
  for (const id of a.known) if (!seenTokens[id]) a.order.push(id);
  for (const d of a.drawers) if (!seenTokens[drawerToken(d.id)]) a.order.push(drawerToken(d.id));
  const validDrawer = id => a.drawers.some(d => d.id === id);
  for (const id of a.known) { const m = a.entries[id]; if (m.pinned) { m.drawer = null; m.hidden = false; continue; } if (m.drawer && !validDrawer(m.drawer)) m.drawer = null; if (m.drawer) m.hidden = false; }
  const claimed = {};
  if (Array.isArray(raw.drawers)) for (const rd of raw.drawers) { if (!rd || !seenDrawers[rd.id] || !Array.isArray(rd.members)) continue; const d = a.drawers.find(x => x.id === rd.id); for (const rawId of rd.members) { const id = typeof rawId === 'string' ? currentToken(rawId) : rawId; const m = a.entries[id]; if (!m || m.pinned || m.drawer !== d.id || claimed[id]) continue; claimed[id] = true; d.members.push(id); } }
  for (const id of a.known) { const m = a.entries[id]; if (m.drawer && !claimed[id]) { const d = a.drawers.find(x => x.id === m.drawer); if (d) d.members.push(id); } }
  /* Pinned entries stay a front group even if a saved/imported file had a stray order. */
  const isPinnedTop = tok => { const m = a.entries[tok]; return !!(m && m.pinned); };
  a.order = a.order.filter(isPinnedTop).concat(a.order.filter(tok => !isPinnedTop(tok)));
  return a;
}
function defaultState(){
  const id = 'layout-original';
  return { version: 1, master: true, gates: { sidebar: true, settings: true, context: true, page: true }, needsReenable: false, mode: 'linked', askOnDiscard: true, drawersStartClosed: false, futureNewEntries: 'show', widthMode: 'layout', globalWidth: null, guideSeen: false, layouts: [{ id: id, name: t('defaultLayoutName'), width: null, sidebar: newArrangement(), settings: newArrangement() }], current: { sidebar: id, settings: id } };
}
function normalizeState(raw){
  if (!raw || typeof raw !== 'object') return defaultState();
  const s = { version: 1, master: raw.master !== false, gates: {}, needsReenable: raw.needsReenable === true, guideSeen: raw.guideSeen === true, mode: raw.mode === 'independent' ? 'independent' : 'linked', askOnDiscard: raw.askOnDiscard !== false, drawersStartClosed: raw.drawersStartClosed === true, futureNewEntries: raw.futureNewEntries === 'remember' ? 'remember' : 'show', widthMode: raw.widthMode === 'global' ? 'global' : 'layout', globalWidth: typeof raw.globalWidth === 'number' && isFinite(raw.globalWidth) ? Math.max(120, Math.round(raw.globalWidth)) : null, layouts: [], current: { sidebar: '', settings: '' } };
  const g = raw.gates && typeof raw.gates === 'object' ? raw.gates : {}; for (const k of ['sidebar','settings','context','page']) s.gates[k] = g[k] !== false;
  const ids = {};
  if (Array.isArray(raw.layouts)) for (const r of raw.layouts) { if (!r || typeof r !== 'object') continue; let id = typeof r.id === 'string' && r.id ? r.id : uid('layout'); if (ids[id]) id = uid('layout'); ids[id] = true; s.layouts.push({ id: id, name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : t('defaultLayoutName'), width: typeof r.width === 'number' && isFinite(r.width) && r.width > 0 ? Math.max(120, Math.round(r.width)) : null, sidebar: normalizeArrangement(r.sidebar), settings: normalizeArrangement(r.settings) }); }
  if (!s.layouts.length) { const d = defaultState(); s.layouts = d.layouts; }
  const rc = raw.current && typeof raw.current === 'object' ? raw.current : {}; const first = s.layouts[0].id;
  s.current.sidebar = ids[rc.sidebar] ? rc.sidebar : first; s.current.settings = ids[rc.settings] ? rc.settings : first;
  if (s.mode === 'linked') s.current.settings = s.current.sidebar;
  return s;
}
function loadState(){
  let s = null;
  try { const text = window.localStorage.getItem(STORAGE_KEY); if (text) s = normalizeState(JSON.parse(text)); } catch (_) { s = null; }
  /* One-time handover from the pre-rename install: copy its saved state into the new key,
     then remove the old key only after the new copy was written successfully. */
  if (!s) {
    try {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        const migrated = normalizeState(JSON.parse(legacy));
        s = migrated;
        if (saveState(migrated)) { try { window.localStorage.removeItem(LEGACY_STORAGE_KEY); } catch (_) {} }
      }
    } catch (_) { s = null; }
  }
  if (!s) s = defaultState();
  if (s.drawersStartClosed) collapseDrawers(s);
  /* Dormant on the next load only after a manual all-four-gates-off: that is the one state where master is off, every gate is off and the marker was set together. */
  if (s.needsReenable && !s.master && !anyGate(s)) { s.master = true; s.gates = { sidebar: false, settings: false, context: false, page: true }; s.needsReenable = false; saveState(s); }
  /* A lone marker with master or any gate still on was written by an older version's host-teardown hook. Re-enabling the plugin keeps the saved switches, so ignore and clear it. */
  else if (s.needsReenable) { s.needsReenable = false; saveState(s); }
  return s;
}
function saveState(state){ try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch (_) { return false; } }
function anyGate(state){ return !!(state.gates.sidebar || state.gates.settings || state.gates.context || state.gates.page); }
function collapseDrawers(state){ for (const l of state.layouts) for (const rg of REGIONS) for (const d of l[rg].drawers) d.expanded = false; }
function activeLayout(state, region){ return state.layouts.find(l => l.id === state.current[region]) || state.layouts[0]; }
function arrangementOf(state, region, layout){ return (layout || activeLayout(state, region))[region]; }
function uniqueName(existing, wanted, exceptId){
  const base = String(wanted || '').trim().slice(0, 80) || (isZh() ? '未命名' : 'Untitled'); const used = {}; for (const n of existing) used[String(n).toLowerCase()] = true;
  if (!used[base.toLowerCase()] || exceptId && existing.length === 0) return base; let i = 2; while (used[(base + ' ' + i).toLowerCase()]) i += 1; return base + ' ' + i;
}
function uniqueLayoutName(state, wanted, exceptId){ return uniqueName(state.layouts.filter(l => l.id !== exceptId).map(l => l.name), wanted); }
function uniqueDrawerName(arr, wanted, exceptId){ return uniqueName(arr.drawers.filter(d => d.id !== exceptId).map(d => d.name), wanted); }
function drawerById(arr, id){ return arr.drawers.find(d => d.id === id) || null; }
function entryInDrawer(arr, id){ for (const d of arr.drawers) if (d.members.indexOf(id) >= 0) return d; return null; }
/* Remove a drawer from the data model. Member tokens stayed in order, so entries reappear in their original slots. */
function dissolveDrawer(arr, drawerId){ const i = arr.drawers.findIndex(d => d.id === drawerId); if (i < 0) return; const d = arr.drawers[i]; for (const id of d.members) { const m = arr.entries[id]; if (m && m.drawer === drawerId) m.drawer = null; } arr.drawers.splice(i, 1); const token = drawerToken(drawerId); arr.order = arr.order.filter(x => x !== token); }
function createDrawerObject(arr, info){ return { id: uid('dr'), name: uniqueDrawerName(arr, info.name), icon: info.icon === 'emoji' ? 'emoji' : (ICONS[info.icon] ? info.icon : 'folder'), emoji: info.icon === 'emoji' ? String(info.emoji || '📁').slice(0, 16) : '', color: safeColor(info.color), expanded: info.expanded === true, members: [] }; }
function insertTopToken(arr, id, targetId, after){ arr.order = arr.order.filter(x => x !== id); let i = arr.order.indexOf(targetId); if (i < 0) { arr.order.push(id); return; } if (after) i += 1; arr.order.splice(i, 0, id); }
function pinEntry(arr, id){ const m = arr.entries[id]; if (!m) return; if (m.pinned) return; const old = m.drawer; if (old) { const d = drawerById(arr, old); if (d) d.members = d.members.filter(x => x !== id); } m.pinned = true; m.hidden = false; m.drawer = null; arr.order = arr.order.filter(x => x !== id); let i = 0; while (i < arr.order.length && arr.entries[arr.order[i]] && arr.entries[arr.order[i]].pinned) i += 1; arr.order.splice(i, 0, id); }
function unpinEntry(arr, id){ const m = arr.entries[id]; if (!m || !m.pinned) return; m.pinned = false; arr.order = arr.order.filter(x => x !== id); let i = 0; while (i < arr.order.length && arr.entries[arr.order[i]] && arr.entries[arr.order[i]].pinned) i += 1; arr.order.splice(i, 0, id); }
function removeEntryFromDrawer(arr, id){ const m = arr.entries[id]; if (!m || !m.drawer) return; const d = drawerById(arr, m.drawer); if (d) d.members = d.members.filter(x => x !== id); m.drawer = null; }
function putEntryInDrawer(arr, id, drawerId, index){ const m = arr.entries[id]; const d = drawerById(arr, drawerId); if (!m || !d || m.pinned) return; removeEntryFromDrawer(arr, id); m.drawer = drawerId; m.hidden = false; if (typeof index === 'number' && index >= 0 && index <= d.members.length) d.members.splice(index, 0, id); else d.members.push(id); }
function hideEntry(arr, id, hide){ const m = arr.entries[id]; if (!m || m.pinned) return; if (hide) { removeEntryFromDrawer(arr, id); m.hidden = true; } else m.hidden = false; }


/* Injected once into document.head. Host theme aliases have neutral fallbacks for older builds. */
const CSS_TEXT = "/* All injected chrome lives under the dx- prefix and follows the Host's theme tokens. */\n.dx-svg{display:block;flex:none;width:18px;height:18px;overflow:visible}\n.dx-edit-trigger{appearance:none;-webkit-appearance:none;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;margin:0;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#6b6f76);font:inherit;cursor:pointer;-webkit-app-region:no-drag;transition:background .14s,color .14s}\n.dx-edit-trigger:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));color:var(--dsw-alias-label-primary,#202124)}\n.dx-edit-trigger:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:1px}\n.dx-edit-trigger[data-active=\"true\"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 16%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-gear-trigger{margin-right:2px}\n\n/* In-place drawer rows and hidden pile: these are ordinary children of the Host nav, ordered by CSS order. */\n.dx-drawer-row{box-sizing:border-box;display:flex;align-items:center;position:relative;flex:none;min-height:32px;border-radius:8px;color:var(--dsw-alias-label-primary,#202124);background:transparent;transition:background .12s}\n.dx-drawer-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.11))}\n.dx-drawer-row[data-expanded=\"true\"]{background:color-mix(in srgb,var(--dx-drawer-color,#8a8f98) 8%,transparent)}\n.dx-drawer-row[data-expanded=\"true\"]:hover{background:color-mix(in srgb,var(--dx-drawer-color,#8a8f98) 13%,transparent)}\n.dx-drawer-head{appearance:none;-webkit-appearance:none;flex:1;min-width:0;height:32px;display:flex;align-items:center;gap:6px;box-sizing:border-box;padding:0 6px 0 8px;margin:0;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:14px;line-height:1;text-align:left;cursor:pointer;outline:none}\n.dx-drawer-head:focus-visible{box-shadow:inset 0 0 0 2px var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-drawer-chev{display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;color:var(--dsw-alias-label-tertiary,#8a8f98);transition:transform .14s}\n.dx-drawer-chev .dx-svg{width:13px;height:13px}\n.dx-drawer-row[data-expanded=\"true\"] .dx-drawer-chev{transform:rotate(90deg)}\n.dx-drawer-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:20px;height:20px;color:var(--dx-drawer-color,#8a8f98)}\n.dx-drawer-icon .dx-svg{width:18px;height:18px}\n.dx-drawer-icon .dx-emoji{font-size:16px;line-height:1;font-family:\"Segoe UI Emoji\",\"Apple Color Emoji\",\"Noto Color Emoji\",sans-serif}\n.dx-drawer-name-wrap{flex:1;min-width:0;display:flex;align-items:center;gap:4px;overflow:hidden}\n.dx-drawer-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:450}\n.dx-drawer-empty-mark{flex:none;font-size:12px;color:var(--dsw-alias-label-tertiary,#8a8f98)}\n.dx-drawer-row.dx-empty .dx-drawer-icon{opacity:.45}\n.dx-drawer-count{flex:none;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:11px;font-variant-numeric:tabular-nums;line-height:18px;min-width:18px;text-align:center;padding:0 4px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-label-tertiary,#8a8f98) 11%,transparent)}\n.dx-drawer-actions{display:none;align-items:center;gap:1px;flex:none;margin-right:3px}\n.dx-editing .dx-drawer-actions{display:inline-flex}\n.dx-editing .dx-drawer-head{padding-left:22px;padding-right:2px}\n.dx-icon-action{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:23px;height:23px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);cursor:pointer}\n.dx-icon-action .dx-svg{width:14px;height:14px}\n.dx-icon-action:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16));color:var(--dsw-alias-label-primary,#202124)}\n.dx-drawer-more{position:absolute;right:26px;top:50%;transform:translateY(-50%);opacity:0;transition:opacity .12s}\n.dx-drawer-row:hover .dx-drawer-more,.dx-drawer-more:focus-visible{opacity:1}\n.dx-drawer-row:hover .dx-drawer-count{opacity:0}\n.dx-editing .dx-drawer-row:hover .dx-drawer-count{opacity:1}\n.dx-editing .dx-drawer-more{display:none}\n.dx-drawer-row.dx-rail{width:36px;justify-content:center}\n.dx-rail .dx-drawer-head{width:36px;padding:0;justify-content:center}\n.dx-rail .dx-drawer-chev,.dx-rail .dx-drawer-name-wrap,.dx-rail .dx-drawer-count,.dx-rail .dx-drawer-actions,.dx-rail .dx-drawer-more{display:none}\n.dx-drawer-empty{box-sizing:border-box;flex:none;padding:3px 12px 7px 31px;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-tertiary,#8a8f98)}\n.dx-hidden-pile{box-sizing:border-box;flex:none;margin-top:7px;padding-top:4px;border-top:1px dashed var(--dsw-alias-border-l3,rgba(127,127,127,.28));color:var(--dsw-alias-label-secondary,#6b6f76)}\n.dx-pile-head{appearance:none;display:flex;align-items:center;gap:6px;width:100%;min-height:30px;box-sizing:border-box;padding:4px 8px;margin:0;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;font-size:12px;text-align:left;cursor:pointer}\n.dx-pile-head:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}\n.dx-pile-head .dx-drawer-chev{width:14px;height:14px}\n.dx-pile-head[aria-expanded=\"true\"] .dx-drawer-chev{transform:rotate(90deg)}\n.dx-pile-title{flex:1;min-width:0;font-weight:500;letter-spacing:.01em}\n.dx-pile-list{display:flex;flex-direction:column;gap:1px;padding:2px 0 2px}\n.dx-pile-item{appearance:none;display:flex;align-items:center;gap:7px;width:100%;min-height:29px;box-sizing:border-box;padding:4px 8px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary,#6b6f76);font:inherit;font-size:12.5px;text-align:left;cursor:pointer}\n.dx-pile-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));color:var(--dsw-alias-label-primary,#202124)}\n.dx-pile-item .dx-svg{width:14px;height:14px;opacity:.6}\n.dx-pile-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dx-pile-show{font-size:11px;color:var(--dsw-alias-state-business-primary,#4176e6);flex:none}\n.dx-rail-hidden{display:none!important}\n\n/* Group members: a 2px rail in the group colour at the left edge of every member row. A background strip is clipped by the row's own rounded corners and never fights the Host's ::after. */\n.dx-group-line{background-image:linear-gradient(to right,var(--dx-group-color,var(--dsw-alias-border-l3,rgba(127,127,127,.28))) 0,var(--dx-group-color,var(--dsw-alias-border-l3,rgba(127,127,127,.28))) 2px,transparent 2px)!important;background-repeat:no-repeat!important;background-size:100% 100%!important}\n/* Drag feedback. Rows in the panel list show a grip on their left; the small icon rows only get an outline. The landing spot is a 2px line with a dot at each end, or a dashed outline with a label when the item goes into a group. */\n.dx-editing [data-dx-bound=\"entry\"]:not([data-dx-id=\"top:toggle\"]),.dx-editing .dx-drawer-row{position:relative}\n.dx-editing [data-dx-bound=\"entry\"],.dx-editing .dx-drawer-row{cursor:grab!important}\n.dx-editing [data-dx-bound=\"entry\"]:active,.dx-editing .dx-drawer-row:active{cursor:grabbing!important}\n.dx-editing [data-dx-bound=\"entry\"][data-dx-zone=\"list\"]{padding-left:24px!important}\n.dx-editing [data-dx-bound=\"entry\"][data-dx-zone=\"list\"]::before,.dx-editing .dx-drawer-row::before{content:\"\";position:absolute;left:8px;top:50%;width:10px;height:15px;margin-top:-7.5px;opacity:.42;pointer-events:none;background:radial-gradient(circle,currentColor 0 1.3px,transparent 1.7px) 0 0/5px 5px}\n.dx-editing [data-dx-bound=\"entry\"]:not([data-dx-zone=\"list\"]){outline:1px dashed var(--dsw-alias-border-l4,#00000029);outline-offset:1px;border-radius:8px}\n.dx-dragging{opacity:.42!important}\n.dx-drop-before::after,.dx-drop-after::after{content:\"\";position:absolute;z-index:8;left:2px;right:2px;height:6px;pointer-events:none;background:radial-gradient(circle,var(--dsw-alias-state-business-primary,#4176e6) 0 3px,transparent 3.5px) left center/6px 6px no-repeat,radial-gradient(circle,var(--dsw-alias-state-business-primary,#4176e6) 0 3px,transparent 3.5px) right center/6px 6px no-repeat,linear-gradient(var(--dsw-alias-state-business-primary,#4176e6),var(--dsw-alias-state-business-primary,#4176e6)) center/100% 2px no-repeat}\n.dx-drop-before::after{top:-3px}\n.dx-drop-after::after{bottom:-3px}\n.dx-drop-left::after,.dx-drop-right::after{content:\"\";position:absolute;z-index:8;top:2px;bottom:2px;width:6px;pointer-events:none;background:radial-gradient(circle,var(--dsw-alias-state-business-primary,#4176e6) 0 3px,transparent 3.5px) center top/6px 6px no-repeat,radial-gradient(circle,var(--dsw-alias-state-business-primary,#4176e6) 0 3px,transparent 3.5px) center bottom/6px 6px no-repeat,linear-gradient(var(--dsw-alias-state-business-primary,#4176e6),var(--dsw-alias-state-business-primary,#4176e6)) center/2px 100% no-repeat}\n.dx-drop-left::after{left:0}\n.dx-drop-right::after{right:0}\n.dx-drop-into{outline:2px dashed var(--dsw-alias-state-business-primary,#4176e6)!important;outline-offset:-2px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 10%,transparent)!important}\n.dx-drop-into::after{content:attr(data-dx-drop-label);position:absolute;z-index:9;right:8px;top:50%;transform:translateY(-50%);padding:3px 9px;border-radius:10px;background:var(--dsw-alias-state-business-primary,#4176e6);color:var(--dsw-alias-label-on-color,#fff);font-size:11.5px;font-weight:500;line-height:1.3;white-space:nowrap;pointer-events:none}\n/* Corner handle for resizing the sidebar. */\n.dx-has-handle{position:relative!important}\n.dx-resize-handle{position:absolute;z-index:25;top:0;right:-4px;bottom:0;width:8px;cursor:col-resize;touch-action:none;-webkit-app-region:no-drag;background:transparent}\n.dx-resize-handle::after{content:\"\";position:absolute;top:0;bottom:0;left:50%;width:3px;margin-left:-1.5px;border-radius:1.5px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 55%,transparent);opacity:0;transition:opacity .14s}\n.dx-resize-handle:hover::after,.dx-resize-handle.dx-resizing::after{opacity:1}\n.dx-resize-handle.dx-resizing::after{width:2px;margin-left:-1px;background:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-resize-bubble{position:fixed;z-index:60;display:none;padding:3px 8px;border-radius:8px;background:var(--dsw-alias-state-business-primary,#4176e6);color:var(--dsw-alias-label-on-color,#fff);font-size:11.5px;font-weight:500;line-height:1.3;white-space:nowrap;pointer-events:none;transform:translateY(-50%)}\n.dx-resize-handle.dx-resizing .dx-resize-bubble{display:block}\n.dx-resizing,.dx-resizing *{cursor:col-resize!important;user-select:none!important}\n\n/* Shared buttons for toolbar, dialogs and the settings page. */\n.dx-btn{appearance:none;-webkit-appearance:none;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 13px;margin:0;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:8px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:13px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;transition:background .12s,border-color .12s,filter .12s}\n.dx-btn:hover{border-color:var(--dsw-alias-border-l4,var(--dsw-alias-border-l3,#aaa));background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.09))}\n.dx-btn:focus-visible,.dx-input:focus-visible,.dx-select:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:1px}\n.dx-btn:disabled{opacity:.45;cursor:default;pointer-events:none}\n.dx-btn.sm{height:28px;padding:0 9px;font-size:12.5px;border-radius:7px}\n.dx-btn.primary{background:var(--dsw-alias-state-business-primary,#4176e6);border-color:transparent;color:var(--dsw-alias-label-on-color,#fff)}\n.dx-btn.primary:hover{filter:brightness(1.06);background:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-btn.ghost{background:transparent;border-color:transparent}\n.dx-btn.ghost:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));border-color:transparent}\n.dx-btn.danger{color:var(--dsw-alias-state-error-primary,#d93026)}\n.dx-btn.danger:hover{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d93026) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d93026) 8%,transparent)}\n.dx-btn.danger-solid{color:var(--dsw-alias-label-on-color,#fff);background:var(--dsw-alias-state-error-primary,#d93026);border-color:transparent}\n\n/* Sidebar entry point: one quiet row at the top of the panel list. While tidying it becomes the tools, and 取消 / 完成 sit at the very bottom of the sidebar. */\n.dx-tidy-row{box-sizing:border-box;display:flex;align-items:center;gap:4px;flex:none;min-height:32px;margin:0 0 2px}\n.dx-tidy-btn{appearance:none;-webkit-appearance:none;display:flex;align-items:center;gap:7px;flex:1;min-width:0;height:30px;box-sizing:border-box;padding:0 9px;margin:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#6b6f76);font:inherit;font-size:13px;font-weight:500;line-height:1;text-align:left;cursor:pointer;transition:background .14s,color .14s}\n.dx-tidy-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));color:var(--dsw-alias-label-primary,#202124)}\n.dx-tidy-btn:focus-visible,.dx-tool-btn:focus-visible,.dx-tool-select:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:1px}\n.dx-tidy-btn .dx-svg{width:16px;height:16px;opacity:.85}\n.dx-tidy-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dx-tidy-row.dx-tools{padding:0 2px}\n.dx-tool-select{appearance:auto;flex:1;min-width:0;height:28px;padding:0 6px;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:7px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:12.5px;outline:none;cursor:pointer}\n.dx-tool-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:5px;flex:none;height:28px;box-sizing:border-box;padding:0 8px;margin:0;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:7px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:12.5px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;transition:background .12s,border-color .12s}\n.dx-tool-btn:hover{border-color:var(--dsw-alias-border-l4,var(--dsw-alias-border-l3,#aaa));background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.09))}\n.dx-tool-btn .dx-svg{width:15px;height:15px}\n.dx-tool-btn:disabled{opacity:.4;cursor:default;pointer-events:none}\n.dx-finish-bar{box-sizing:border-box;display:flex;align-items:center;gap:8px;flex:none;min-height:48px;margin-top:6px;padding:8px 2px 2px;border-top:1px solid var(--dsw-alias-border-l3,#0000001f)}\n.dx-finish-status{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:12px;line-height:1.3}\n.dx-finish-status[data-dirty=\"true\"]{color:var(--dsw-alias-state-business-primary,#4176e6);font-weight:500}\n.dx-finish-bar .dx-btn{height:34px;padding:0 16px;font-size:13.5px;border-radius:9px}\n/* Context menu, toast. */\n.dx-menu{position:fixed;z-index:2147483400;min-width:220px;max-width:300px;max-height:min(72vh,470px);overflow-y:auto;box-sizing:border-box;padding:6px;border:1px solid var(--dsw-alias-border-l3,#d6d9df);border-radius:12px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);box-shadow:0 10px 34px rgba(0,0,0,.2),0 2px 6px rgba(0,0,0,.08);font-family:inherit;font-size:13px;line-height:1.35;-webkit-app-region:no-drag}\n.dx-menu-item{appearance:none;display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;min-height:30px;padding:6px 8px;margin:0;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}\n.dx-menu-item:hover,.dx-menu-item:focus-visible{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6);outline:none}\n.dx-menu-item.danger{color:var(--dsw-alias-state-error-primary,#d93026)}\n.dx-menu-item .dx-menu-glyph{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:none}\n.dx-menu-item .dx-menu-glyph .dx-svg{width:15px;height:15px}\n.dx-menu-swatch{width:8px;height:8px;border-radius:50%;flex:none;background:var(--sw);margin:0 5px}\n.dx-menu-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dx-menu-title{padding:5px 8px 3px;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:11px;font-weight:500;letter-spacing:.03em}\n.dx-menu-sep{height:1px;background:var(--dsw-alias-border-l3,#0000001f);margin:5px 5px}\n.dx-menu-hint{padding:5px 8px 6px;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:11.5px;line-height:1.55;white-space:normal}\n.dx-toast-stack{position:fixed;top:14px;right:14px;z-index:2147483500;display:flex;flex-direction:column;gap:8px;width:320px;max-width:calc(100vw - 28px);pointer-events:none}\n.dx-toast-stack .dx-toast{position:static;transform:none;pointer-events:auto;display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;max-width:none;margin:0;padding:10px 8px 10px 12px;border:1px solid var(--dsw-alias-border-l3,#d6d9df);border-radius:12px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);box-shadow:0 8px 24px rgba(0,0,0,.14);font-family:inherit;font-size:13px;line-height:1.45;-webkit-app-region:no-drag}\n.dx-toast-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:16px;height:16px;color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-toast-icon .dx-svg{width:16px;height:16px}\n.dx-toast-close{appearance:none;flex:none;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin:0;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);cursor:pointer}\n.dx-toast-close:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#0f1115) 8%,transparent);color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-toast-close .dx-svg{width:13px;height:13px}\n.dx-toast-text{min-width:0;overflow-wrap:anywhere}\n.dx-toast-action{appearance:none;flex:none;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-state-business-primary,#4176e6);font:inherit;font-weight:600;font-size:12.5px;padding:4px 8px;cursor:pointer}\n.dx-toast-action:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent)}\n\n/* Dialogs. */\n.dx-mask{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;background:rgba(16,19,24,.42);-webkit-app-region:no-drag;font-family:inherit;animation:dx-fade .12s ease-out}\n@keyframes dx-fade{from{opacity:0}to{opacity:1}}\n.dx-dialog{box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 40px);overflow-y:auto;padding:21px 22px 19px;border:1px solid var(--dsw-alias-border-l3,#d6d9df);border-radius:16px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);box-shadow:0 20px 60px rgba(0,0,0,.24),0 2px 8px rgba(0,0,0,.1);font-size:14px;line-height:1.6;outline:none}\n.dx-dialog.wide{width:min(500px,calc(100vw - 32px))}\n.dx-dialog-title{margin:0 0 7px;font-size:16px;line-height:1.45;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115);letter-spacing:.01em}\n.dx-dialog-message{margin:0;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));font-size:13.5px;white-space:pre-wrap;overflow-wrap:anywhere}\n.dx-dialog-actions{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:8px;margin-top:19px}\n.dx-dialog-actions .dx-spacer{flex:1}\n.dx-field{margin-top:14px}\n.dx-field-label{display:block;margin-bottom:6px;font-size:12.5px;font-weight:500;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98))}\n.dx-input{appearance:none;box-sizing:border-box;display:block;width:100%;height:36px;padding:0 11px;margin:0;border:1px solid var(--dsw-alias-border-l3,#d6d9df);border-radius:9px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:14px;line-height:normal;outline:none}\n.dx-input::placeholder{color:var(--dsw-alias-label-tertiary,#9499a1)}\n.dx-input.dx-emoji-input{width:150px}\n.dx-input:focus{border-color:var(--dsw-alias-state-business-primary,#4176e6);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 16%,transparent)}\n.dx-icon-grid,.dx-color-grid{display:flex;flex-wrap:wrap;gap:6px;align-items:center}\n.dx-icon-choice{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border:1px solid transparent;border-radius:9px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));cursor:pointer}\n.dx-icon-choice .dx-svg{width:19px;height:19px}\n.dx-icon-choice:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-icon-choice[aria-pressed=\"true\"]{border-color:var(--dsw-alias-state-business-primary,#4176e6);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 13%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-emoji-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:8px}\n.dx-emoji-quick{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:1px solid transparent;border-radius:8px;background:transparent;font-size:16px;line-height:1;cursor:pointer}\n.dx-emoji-quick:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}\n.dx-color-dot{appearance:none;width:24px;height:24px;padding:0;border:2px solid var(--dsw-alias-bg-layer-2,#fff);border-radius:50%;background:var(--sw);box-shadow:0 0 0 1px rgba(127,127,127,.3);cursor:pointer}\n.dx-color-dot[aria-pressed=\"true\"]{box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-2,#fff),0 0 0 4px var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-color-custom{display:inline-flex;align-items:center;gap:5px;margin-left:3px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8f98)}\n.dx-color-native{appearance:none;width:26px;height:26px;padding:1px;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:7px;background:var(--dsw-alias-bg-layer-2,#fff);cursor:pointer}\n.dx-drawer-preview{display:flex;align-items:center;gap:8px;margin-top:15px;padding:9px 11px;border:1px dashed var(--dsw-alias-border-l3,#d6d9df);border-radius:10px;background:var(--dsw-alias-bg-layer-2,#fff)}\n.dx-preview-caption{flex:none;margin-right:4px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8f98)}\n.dx-preview-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:25px;height:25px;border-radius:7px;color:var(--preview-color);background:color-mix(in srgb,var(--preview-color) 16%,transparent)}\n.dx-preview-icon .dx-svg{width:17px;height:17px}\n.dx-preview-icon .dx-emoji{font-size:16px;line-height:1}\n.dx-preview-name{font-size:13.5px;font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.dx-error{min-height:18px;margin:5px 0 0;color:var(--dsw-alias-state-error-primary,#d93026);font-size:12px;line-height:1.45}\n.dx-dialog-note{margin:9px 0 0;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:12px;line-height:1.55}\n.dx-check-line{display:flex;align-items:flex-start;gap:8px;margin-top:14px;padding:9px 10px;border-radius:9px;background:var(--dsw-alias-bg-layer-2,#fff);border:1px solid var(--dsw-alias-border-l3,#0000001f);font-size:12.5px;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));cursor:pointer;user-select:none}\n.dx-check-line input{margin:2px 0 0;accent-color:var(--dsw-alias-state-business-primary,#4176e6);flex:none}\n\n/* The settings page itself. */\n.dx-config{box-sizing:border-box;width:100%;max-width:760px;padding:4px 24px 42px;margin:0 auto;color:var(--dsw-alias-label-primary,#0f1115);font-family:inherit;font-size:13.5px;line-height:1.6}\n.dx-config *{box-sizing:border-box}\n.dx-config-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}\n.dx-config h2{margin:0 0 5px;font-size:19px;line-height:1.4;font-weight:600;letter-spacing:.01em;color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-config-intro{margin:0;max-width:620px;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));font-size:13px}\n.dx-config-version{flex:none;margin-top:5px;color:var(--dsw-alias-label-tertiary,#9499a1);font-size:11px;white-space:nowrap}\n.dx-card{margin-top:12px;padding:16px 18px;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:14px;background:var(--dsw-alias-bg-layer-2,#fff)}\n.dx-card h3{margin:0;font-size:14.5px;line-height:1.5;font-weight:600;color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-card-desc{margin:4px 0 0;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));font-size:12.5px;line-height:1.65}\n.dx-rows{margin-top:10px;display:flex;flex-direction:column}\n.dx-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:9px 0}\n.dx-row + .dx-row{border-top:1px solid color-mix(in srgb,var(--dsw-alias-border-l3,#0000001f) 65%,transparent)}\n.dx-row-text{flex:1;min-width:0}\n.dx-row-title{display:block;color:var(--dsw-alias-label-primary,#0f1115);font-size:13.5px;font-weight:500;line-height:1.5}\n.dx-row-desc{display:block;margin-top:1px;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:12px;line-height:1.55}\n.dx-switch{appearance:none;-webkit-appearance:none;flex:none;position:relative;width:36px;height:21px;margin:0;border:0;border-radius:11px;background:var(--dsw-alias-border-l3,#c9cdd4);cursor:pointer;transition:background .16s;outline:none}\n.dx-switch::after{content:\"\";position:absolute;top:2.5px;left:2.5px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.22);transition:transform .16s}\n.dx-switch[aria-checked=\"true\"]{background:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-switch[aria-checked=\"true\"]::after{transform:translateX(15px)}\n.dx-switch:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:2px}\n.dx-master-line{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:12px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l3,#0000001f)}\n.dx-master-status{font-size:12.5px;font-weight:500;color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-master-status[data-off=\"true\"]{color:var(--dsw-alias-label-tertiary,#8a8f98);font-weight:400}\n.dx-subhead{margin:16px 0 0;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));letter-spacing:.01em}\n.dx-choice-row{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}\n.dx-choice{display:inline-flex;align-items:flex-start;gap:7px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:9px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));font-size:12.5px;line-height:1.5;cursor:pointer;transition:border-color .12s,background .12s}\n.dx-choice:hover{border-color:var(--dsw-alias-border-l4,var(--dsw-alias-border-l3,#0000001f))}\n.dx-choice:has(input:checked){border-color:var(--dsw-alias-state-business-primary,#4176e6);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 9%,transparent);color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-choice input{flex:none;margin:2px 0 0;accent-color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-choice-block{display:flex;width:100%;padding:9px 11px}\n.dx-choice-copy{display:flex;flex-direction:column;gap:1px}\n.dx-choice-copy small{color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:11.5px;line-height:1.5}\n.dx-layout-controls{display:flex;flex-direction:column;gap:9px;margin-top:10px}\n.dx-select-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}\n.dx-select-label{flex:none;min-width:108px;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));font-size:12.5px}\n.dx-select{appearance:auto;flex:1;min-width:150px;height:32px;padding:0 9px;border:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:8px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);font:inherit;font-size:13px;outline:none}\n.dx-button-row{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-top:11px}\n.dx-layout-list{display:flex;flex-direction:column;gap:4px;margin-top:11px;padding-top:9px;border-top:1px solid var(--dsw-alias-border-l3,#0000001f)}\n.dx-layout-item{display:flex;align-items:center;gap:7px;min-height:31px;padding:2px 1px 2px 3px;border-radius:8px}\n.dx-layout-item:hover{background:color-mix(in srgb,var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.09)) 65%,transparent)}\n.dx-layout-mark{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-business-primary,#4176e6);flex:none;margin:0 5px}\n.dx-layout-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-badge{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6);font-size:10.5px;line-height:1.5;font-weight:500;vertical-align:1px}\n.dx-width-line{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:11px}\n.dx-width-number{appearance:textfield;width:82px;text-align:center;padding:0 6px;font-variant-numeric:tabular-nums}\n.dx-width-number::-webkit-inner-spin-button,.dx-width-number::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}\n.dx-width-unit{color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:12px;margin-left:-4px}\n.dx-range{flex:1;min-width:110px;height:20px;margin:0 4px;accent-color:var(--dsw-alias-state-business-primary,#4176e6);cursor:pointer}\n.dx-note{margin:7px 0 0;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:12px;line-height:1.6}\n.dx-note.warn{color:var(--dsw-alias-state-error-primary,#d93026)}\n.dx-danger-zone{margin-top:9px;display:flex;flex-direction:column;gap:11px}\n.dx-danger-item{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}\n.dx-danger-copy{flex:1;min-width:180px}\n.dx-config-footer{margin-top:13px;color:var(--dsw-alias-label-tertiary,#9499a1);font-size:11.5px}\n@media (max-width:520px){.dx-card{padding:14px}.dx-config-head{flex-direction:column;gap:2px}.dx-config-version{margin-top:0}}";


/* Supplemental rules; kept separate so the original stylesheet stays easy to diff. */
const EX_CSS_TEXT = "/* Extra rules for the corner edit button, inline drawer rows inside the host boxes and the settings navigation. Every native box keeps its place and its look, and entries only sort inside their own box. A custom sidebar width is handled separately by the scoped track rule, which cleanup removes. */\n.dx-host-collapsed .dx-tidy-row{display:none!important}\n.dx-resize-handle.dx-collapsed-handle{display:none}\n.dx-resize-handle.dx-inside-handle{right:0!important;width:8px!important}\n.dx-in-drawer{margin-left:22px!important}\n.dx-host-collapsed .dx-in-drawer{margin-left:4px!important}\n.dx-drawer-row{box-sizing:border-box;width:auto;align-self:stretch;min-width:0}\n.dx-host-collapsed .dx-drawer-row{width:36px!important;align-self:flex-start!important;margin-left:0!important}\n.dx-host-collapsed .dx-drawer-row .dx-drawer-head{width:36px;padding:0;justify-content:center}\n.dx-host-collapsed .dx-drawer-row .dx-drawer-chev,.dx-host-collapsed .dx-drawer-row .dx-drawer-name-wrap,.dx-host-collapsed .dx-drawer-row .dx-drawer-count,.dx-host-collapsed .dx-drawer-row .dx-drawer-actions,.dx-host-collapsed .dx-drawer-row .dx-drawer-more{display:none}\n.dx-hidden-pile{align-self:stretch}\n.dx-drop-left{box-shadow:inset 2px 0 0 0 var(--dsw-alias-state-business-primary,#4176e6)!important;border-radius:7px}\n.dx-drop-right{box-shadow:inset -2px 0 0 0 var(--dsw-alias-state-business-primary,#4176e6)!important;border-radius:7px}\n.dx-settings-nav{position:relative}\n.dx-settings-nav .dx-drawer-row{min-height:40px;border-radius:var(--dsw-radius-md,10px)}\n.dx-settings-nav .dx-drawer-head{height:40px;font-size:14px}\n.dx-settings-nav .dx-drawer-icon{width:24px;height:24px}\n.dx-settings-nav .dx-hidden-pile{align-self:stretch}\n.dx-menu-item[aria-disabled=\"true\"]{opacity:.45;pointer-events:none}\n.dx-toast-stack .dx-toast{animation:dx-toast-in .16s ease-out}\n@keyframes dx-toast-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}\n@media (prefers-reduced-motion: reduce){.dx-toast-stack .dx-toast{animation:none!important}}\n.dx-tool-btn.dx-tool-icon{padding:0 6px}\n.dx-config details.dx-card>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px}\n.dx-config details.dx-card>summary::-webkit-details-marker{display:none}\n.dx-host-collapsed [data-dx-bound]::before{display:none!important}\n.dx-host-collapsed .dx-finish-bar{flex-direction:column;align-items:stretch;gap:6px;min-height:0;padding:6px 0 0}\n.dx-host-collapsed .dx-finish-status{display:none}\n.dx-drag-ghost{position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;max-width:240px;padding:6px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-2,#fff);border:.5px solid var(--dsw-alias-border-l3,#0000001f);box-shadow:0 6px 18px rgba(0,0,0,.14);color:var(--dsw-alias-label-primary,#0f1115);font-size:13px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.96}\nbody.dx-drag-active,body.dx-drag-active *{user-select:none!important;-webkit-user-select:none!important}\nbody.dx-drag-active{cursor:grabbing!important}\n.dx-finish-bar.dx-settings-finish{margin:8px 0 0;padding:10px 0 12px}\n.dx-finish-bar.dx-settings-finish .dx-btn{height:30px;padding:0 12px}\n.dx-menu-item.dx-active,.dx-menu-item:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6);outline:none}\n.dx-menu-key{margin-left:auto;padding-left:14px;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:11.5px;white-space:nowrap;flex:none}\n.dx-menu-arrow{display:inline-flex;align-items:center;margin-left:auto;color:var(--dsw-alias-label-tertiary,#8a8f98);flex:none}\n.dx-menu-arrow .dx-svg{width:14px;height:14px}\n.dx-menu-has-sub.dx-open{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent)}\n.dx-menu.dx-submenu{min-width:190px}\n.dx-config [hidden]{display:none!important}\n.dx-tabs{display:flex;gap:4px;padding:4px;margin-top:2px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-border-l3,#0000001f) 45%,transparent)}\n.dx-tab{appearance:none;flex:1;min-width:0;height:32px;padding:0 12px;border:0;border-radius:9px;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);font:inherit;font-size:13.5px;font-weight:500;cursor:pointer;transition:background .16s,color .16s}\n.dx-tab:hover{color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-tab[aria-selected='true']{background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#0f1115);box-shadow:0 1px 2px rgba(0,0,0,.08)}\n.dx-tab:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:1px}\n.dx-tabpanel:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:2px;border-radius:10px}\n.dx-width-presets{display:flex;gap:8px;margin-top:12px}\n.dx-width-presets .dx-btn{flex:1;min-width:0;padding:0 6px;font-variant-numeric:tabular-nums}\n.dx-layout-list.dx-layout-list-first{margin-top:2px;padding-top:0;border-top:0}\n.dx-layout-count{flex:none;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8f98);font-variant-numeric:tabular-nums}\n.dx-switch.dx-switch-lg{width:46px;height:27px;border-radius:14px}\n.dx-switch.dx-switch-lg::after{top:3.5px;left:3.5px;width:20px;height:20px}\n.dx-switch.dx-switch-lg[aria-checked='true']::after{transform:translateX(19px)}\n.dx-config-status{margin:12px 0 0;padding:9px 12px;border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 10%,transparent);color:var(--dsw-alias-label-primary,#0f1115);font-size:12.5px;line-height:1.6}\n.dx-import-file{display:none}\n";


/* Styles for the three-step first-run guide. */
const GUIDE_CSS_TEXT = "/* First-run guide: a small centred card, one icon and one sentence per step. */\n.dx-dialog.dx-guide-dialog{position:relative;width:min(360px,calc(100vw - 32px));padding:22px 22px 18px}\n.dx-guide-skip{position:absolute;top:9px;right:9px;height:28px;padding:0 9px;margin:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);font:inherit;font-size:12.5px;line-height:1;cursor:pointer}\n.dx-guide-skip:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1));color:var(--dsw-alias-label-primary,#0f1115)}\n.dx-guide-skip:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:1px}\n.dx-guide-body{display:flex;flex-direction:column;align-items:center;margin:6px 0 0;text-align:center}\n.dx-guide-icon{display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0 0 12px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-guide-icon .dx-svg{width:20px;height:20px}\n.dx-guide-dialog .dx-dialog-title{margin:0 0 6px;text-align:center}\n.dx-guide-text{margin:0;max-width:290px;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98));font-size:14px;line-height:1.65}\n.dx-guide-dots{display:flex;align-items:center;gap:6px}\n.dx-guide-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-border-l3,#0000001f);transition:background-color .15s ease}\n.dx-guide-dot.on{background:var(--dsw-alias-state-business-primary,#4176e6)}\n@media (prefers-reduced-motion:reduce){.dx-guide-dot{transition:none}}";


/* Settings cards: a small tinted icon chip in front of each title; the guide card gets a soft tint. */
const CARD_CSS_TEXT = "/* Settings cards: a small tinted icon chip before each card title; the guide card gets a soft tint. */\n.dx-card h3{display:flex;align-items:center;gap:9px}\n.dx-card-ico{flex:none;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 12%,transparent);color:var(--dsw-alias-state-business-primary,#4176e6)}\n.dx-card-ico .dx-svg{width:16px;height:16px;stroke-width:1.7}\n.dx-card-title{min-width:0}\n.dx-card.dx-card-danger .dx-card-ico{background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d93026) 12%,transparent);color:var(--dsw-alias-state-error-primary,#d93026)}\n.dx-card.dx-card-accent{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 6%,var(--dsw-alias-bg-layer-2,#fff));border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 26%,transparent)}\n.dx-tab[aria-selected='true']{color:var(--dsw-alias-state-business-primary,#4176e6)}";


/* Skin for the settings page: square cards with corner brackets, chamfered code tags, monospace numbers,
   a frosted tab bar, one accent blue and one danger red. README 外观口径 records that this is our own
   reading of a few weak web articles, not an established style spec. */
const FUNC_CSS_TEXT = `
.dx-config{--dx-mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,"Liberation Mono",monospace}
.dx-config .dx-tabs{position:sticky;top:0;z-index:3;gap:0;padding:0;margin-top:2px;border:0;border-bottom:1px solid var(--dsw-alias-border-l3,#0000001f);border-radius:0;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2,#fff) 84%,transparent);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2)}
.dx-config .dx-tab{flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;height:38px;padding:0 16px;border-radius:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8a8f98);font-size:13.5px;font-weight:500;box-shadow:none}
.dx-config .dx-tab:hover{color:var(--dsw-alias-label-primary,#0f1115)}
.dx-config .dx-tab[aria-selected='true']{background:transparent;color:var(--dsw-alias-label-primary,#0f1115);box-shadow:inset 0 -2px 0 var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-tab-code{font-family:var(--dx-mono,monospace);font-size:11px;letter-spacing:.06em;color:var(--dsw-alias-label-tertiary,#8a8f98)}
.dx-config .dx-tab[aria-selected='true'] .dx-tab-code{color:var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-card{position:relative;margin-top:10px;padding:14px 16px 14px 18px;border-radius:2px;background:var(--dsw-alias-bg-layer-2,#fff)}
.dx-config .dx-card::before,.dx-config .dx-card::after{content:'';position:absolute;width:9px;height:9px;pointer-events:none;border:0 solid color-mix(in srgb,var(--dsw-alias-label-tertiary,#8a8f98) 55%,transparent)}
.dx-config .dx-card::before{top:-1px;left:-1px;border-top-width:1.5px;border-left-width:1.5px}
.dx-config .dx-card::after{right:-1px;bottom:-1px;border-right-width:1.5px;border-bottom-width:1.5px}
.dx-config .dx-card h3{gap:8px;padding-right:120px}
.dx-config .dx-card-ico{width:16px;height:16px;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary,var(--dsw-alias-label-tertiary,#8a8f98))}
.dx-config .dx-card-ico .dx-svg{width:16px;height:16px;stroke-width:1.5}
.dx-config .dx-card-title{font-size:14.5px;font-weight:600;letter-spacing:.01em}
.dx-config .dx-card-code,.dx-config .dx-card-meta{position:absolute;top:13px;display:inline-flex;align-items:center;height:18px;padding:0 8px 0 6px;font-family:var(--dx-mono,monospace);font-size:11px;font-weight:500;letter-spacing:.06em;line-height:1;white-space:nowrap;clip-path:polygon(0 0,calc(100% - 6px) 0,100% 6px,100% 100%,0 100%)}
.dx-config .dx-card-code{right:12px;color:var(--dsw-alias-label-tertiary,#8a8f98);background:color-mix(in srgb,var(--dsw-alias-border-l3,#0000001f) 60%,transparent)}
.dx-config .dx-card-meta{right:46px;color:var(--dsw-alias-state-business-primary,#4176e6);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4176e6) 10%,transparent);font-variant-numeric:tabular-nums}
.dx-config .dx-card.dx-card-accent{background:var(--dsw-alias-bg-layer-2,#fff);border-color:var(--dsw-alias-border-l3,#0000001f);box-shadow:inset 2px 0 0 var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-card.dx-card-danger{box-shadow:inset 2px 0 0 var(--dsw-alias-state-error-primary,#d93026)}
.dx-config .dx-card.dx-card-accent .dx-card-ico{background:transparent;color:var(--dsw-alias-state-business-primary,#4176e6)}
.dx-config .dx-card.dx-card-danger .dx-card-ico{background:transparent;color:var(--dsw-alias-state-error-primary,#d93026)}
.dx-config .dx-btn{border-radius:2px}
.dx-config .dx-width-number{font-family:var(--dx-mono,monospace)}
.dx-config .dx-width-unit{font-family:var(--dx-mono,monospace);font-style:italic;font-size:11px;letter-spacing:.04em}
.dx-config .dx-config-footer{font-family:var(--dx-mono,monospace);font-size:11px;letter-spacing:.06em}
@media (prefers-reduced-motion:reduce){.dx-config .dx-tab{transition:none}}
`;


function hasClassSuffix(node, suffix){
  if (!node || !node.classList) return false;
  const target = '_' + suffix;
  for (let i = 0; i < node.classList.length; i++) if (node.classList[i] === target || node.classList[i].endsWith(target)) return true;
  return false;
}
/* CSS Modules append a build-local hash prefix to each local class name. Discover that prefix from the live host instead of pinning a release hash. */
function classPrefixFor(node, suffix){
  if (!node || !node.classList) return '';
  const end = '_' + suffix;
  for (let i = 0; i < node.classList.length; i++) { const token = node.classList[i]; if (token.length > end.length && token.endsWith(end)) return token.slice(0, -end.length); }
  return '';
}
/* The 0.4 frame is a three-track grid. Leave its native inline template untouched and override only the expanded sidebar track in our own stylesheet. */
function splitHostColumns(raw){
  const text = String(raw || '').trim(); let depth = 0, i = 0;
  for (; i < text.length; i++) { const ch = text[i]; if (ch === '(') depth += 1; else if (ch === ')') depth -= 1; else if (/\s/.test(ch) && depth === 0) break; }
  const first = text.slice(0, i).trim(), rest = text.slice(i).trim();
  if (!/^\d+(?:\.\d+)?px$/.test(first)) return null;
  /* The host renders the right column as a minmax floor/ceiling pair. Its ceiling is also the width passed to the right-side panel, so the panel does not shrink with a squeezed track. */
  const tracks = rest.match(/^minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*1fr\s*\)\s+minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*(\d+(?:\.\d+)?)px\s*\)$/);
  if (!tracks) return null;
  return { first: first, rest: rest, centerMin: Number(tracks[1]), rightMax: Number(tracks[3]) };
}
/* The closest ancestor that actually owns a three-track inline template is the 0.4 frame. A drawer is an overlay, not a grid column. */
function findHostGridFrame(root){
  if (!root || root.getAttribute('role') === 'dialog') return null;
  let el = root.parentElement, steps = 0;
  while (el && el !== document.body && steps < 4) { if (el.style && splitHostColumns(el.style.getPropertyValue('grid-template-columns'))) return el; el = el.parentElement; steps += 1; }
  return null;
}
function makeEl(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function iconEl(path, cls){ const span = document.createElement('span'); span.style.display = 'inline-flex'; span.innerHTML = svg(path, cls || 'dx-svg'); return span.firstChild; }
function setDrawerIcon(container, d){
  container.textContent = '';
  if (d.icon === 'emoji') { const s = makeEl('span', 'dx-emoji', d.emoji || '📁'); container.appendChild(s); }
  else container.innerHTML = svg(d.icon && d.icon !== 'folder' && ICONS[d.icon] ? ICONS[d.icon] : FOLDER_SOLID, 'dx-svg');
}
function injectStyles(){
  let style = document.getElementById('dx-ui-organize-styles');
  if (!style) { style = document.createElement('style'); style.id = 'dx-ui-organize-styles'; (document.head || document.documentElement).appendChild(style); }
  const full = CSS_TEXT + '\n' + (typeof EX_CSS_TEXT === 'string' ? EX_CSS_TEXT : '') + (typeof GUIDE_CSS_TEXT === 'string' ? '\n' + GUIDE_CSS_TEXT : '') + (typeof CARD_CSS_TEXT === 'string' ? '\n' + CARD_CSS_TEXT : '') + (typeof FUNC_CSS_TEXT === 'string' ? '\n' + FUNC_CSS_TEXT : '');
  if (style.textContent !== full) style.textContent = full;
}
/* Keep the native right-side panel's full resolved width and the centre's protected minimum. A squeezed right grid track would otherwise desync the absolutely positioned panel, whose own width comes from the host's unmodified column calculation. */
function hostSidebarLimit(s){
  const frame = s && s.hostFrame;
  if (!frame || !frame.isConnected || s.drawer || frame.hasAttribute('data-sidebar-drawer')) return null;
  const raw = frame.style.getPropertyValue('grid-template-columns') || frame.style.gridTemplateColumns;
  const cols = splitHostColumns(raw);
  if (!cols || !(cols.rightMax > 0)) return null;
  const rect = typeof frame.getBoundingClientRect === 'function' ? frame.getBoundingClientRect() : null;
  const width = (rect && rect.width > 0) ? rect.width : (frame.clientWidth > 0 ? frame.clientWidth : (window.innerWidth || 1280));
  return Math.floor(width - cols.centerMin - cols.rightMax);
}
function maxSidebarWidth(ctrl){
  const globalMax = Math.max(120, (window.innerWidth || 1280) - 360);
  const hostMax = hostSidebarLimit(ctrl && ctrl.sidebar);
  return hostMax === null ? globalMax : Math.max(120, Math.min(globalMax, hostMax));
}
function clearDropClasses(node){ if (!node || !node.classList) return; node.classList.remove('dx-dragging', 'dx-drop-before', 'dx-drop-after', 'dx-drop-into', 'dx-drop-left', 'dx-drop-right', 'dx-drop-end'); node.removeAttribute('data-dx-drop-label'); }

/* One modal at a time. All keyboard handling is capture-phase so Escape closes this dialog before the Host settings dialog. */
function openModal(ctrl, options){
  return new Promise(function(resolve){
    const prevFocus = document.activeElement;
    const titleId = uid('dx_title');
    const mask = makeEl('div', 'dx-mask');
    const dialog = makeEl('div', 'dx-dialog' + (options.wide ? ' wide' : ''));
    dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', titleId); dialog.tabIndex = -1;
    const title = makeEl('h3', 'dx-dialog-title', options.title || ''); title.id = titleId; dialog.appendChild(title);
    if (options.message) dialog.appendChild(makeEl('p', 'dx-dialog-message', options.message));
    let settled = false;
    function close(value){
      if (settled) return; settled = true;
      document.removeEventListener('keydown', onKey, true);
      if (mask.parentNode) mask.parentNode.removeChild(mask);
      if (ctrl.activeModal && ctrl.activeModal.owner === mask) ctrl.activeModal = null;
      if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') { try { prevFocus.focus({preventScroll:true}); } catch (_) {} }
      resolve(value);
    }
    function focusable(){ return Array.from(dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(n => n.offsetParent !== null); }
    function onKey(e){
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(options.dismissValue === undefined ? null : options.dismissValue); return; }
      if (e.key === 'Tab') { const list = focusable(); if (!list.length) { e.preventDefault(); dialog.focus(); return; } const first = list[0], last = list[list.length - 1]; if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { e.preventDefault(); first.focus(); } }
    }
    mask.appendChild(dialog);
    const api = { mask: mask, dialog: dialog, close: close, ctrl: ctrl };
    if (typeof options.render === 'function') options.render(api);
    else {
      const actions = makeEl('div', 'dx-dialog-actions');
      for (const b of (options.buttons || [{label:t('ok'),value:'ok',primary:true}])) {
        const btn = makeEl('button', 'dx-btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), b.label); btn.type = 'button';
        btn.addEventListener('click', function(){ close(b.value); }); actions.appendChild(btn);
      }
      dialog.appendChild(actions);
    }
    document.addEventListener('keydown', onKey, true);
    ctrl.activeModal = { owner: mask, close: close };
    if (ctrl.closeMenu) ctrl.closeMenu();
    document.body.appendChild(mask);
    const target = dialog.querySelector('[data-autofocus]') || dialog;
    setTimeout(function(){ try { if (mask.isConnected) target.focus({preventScroll:true}); } catch (_) {} }, 0);
  });
}
function dialogChoice(ctrl, opts){
  return openModal(ctrl, { title: opts.title, message: opts.message || '', wide: !!opts.wide, dismissValue: opts.dismissValue === undefined ? null : opts.dismissValue, render: function(api){
    const actions = makeEl('div', 'dx-dialog-actions');
    if (opts.cancelLabel) { const c = makeEl('button', 'dx-btn ghost', opts.cancelLabel); c.type = 'button'; c.addEventListener('click', function(){ api.close(null); }); actions.appendChild(c); }
    for (const b of (opts.buttons || [])) { const btn = makeEl('button', 'dx-btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), b.label); btn.type = 'button'; btn.addEventListener('click', function(){ api.close(b.value); }); actions.appendChild(btn); }
    api.dialog.appendChild(actions);
  }});
}
function dialogNotice(ctrl, title, message, okLabel){ return dialogChoice(ctrl, { title: title, message: message, buttons: [{label: okLabel || t('iKnow'), value: 'ok', primary: true}] }).then(function(){ return true; }); }
function dialogConfirm(ctrl, opts){
  return dialogChoice(ctrl, { title: opts.title, message: opts.message || '', buttons: [{label: t('cancel'), value: 'cancel'}, {label: opts.okLabel || t('confirm'), value: 'ok', primary: !opts.danger, danger: !!opts.danger}], cancelLabel: null }).then(function(v){ return v === 'ok'; });
}
function dialogPrompt(ctrl, opts){
  return openModal(ctrl, { title: opts.title, message: opts.message || '', render: function(api){
    const form = makeEl('form'); form.noValidate = true;
    const field = makeEl('div', 'dx-field'); const label = makeEl('label', 'dx-field-label', opts.label || ''); const input = makeEl('input', 'dx-input'); input.type = 'text'; input.value = opts.value || ''; input.placeholder = opts.placeholder || ''; input.maxLength = 80; input.setAttribute('data-autofocus', ''); input.setAttribute('aria-label', opts.label || opts.title || ''); field.appendChild(label); field.appendChild(input); form.appendChild(field);
    const error = makeEl('p', 'dx-error'); error.setAttribute('role', 'alert'); form.appendChild(error);
    const actions = makeEl('div', 'dx-dialog-actions'); const cancel = makeEl('button', 'dx-btn ghost', t('cancel')); cancel.type = 'button'; cancel.addEventListener('click', function(){ api.close(null); }); const ok = makeEl('button', 'dx-btn primary', opts.okLabel || t('confirm')); ok.type = 'submit'; actions.appendChild(cancel); actions.appendChild(ok); form.appendChild(actions);
    form.addEventListener('submit', function(e){ e.preventDefault(); const v = input.value.trim(); if (!v) { error.textContent = opts.requiredMessage || t('layoutNameRequired'); input.focus(); return; } api.close(v); });
    input.addEventListener('input', function(){ error.textContent = ''; });
    api.dialog.appendChild(form);
  }});
}
/* Save / discard / keep editing, with the persistent "do not ask again" checkbox. */
function dialogGuard(ctrl, layoutName){
  return openModal(ctrl, { title: t('guardTitle'), message: t('guardMessage', {name: layoutName}), render: function(api){
    const checkLabel = makeEl('label', 'dx-check-line'); const check = makeEl('input'); check.type = 'checkbox'; checkLabel.appendChild(check); checkLabel.appendChild(makeEl('span', '', t('guardNoAsk'))); api.dialog.appendChild(checkLabel);
    const actions = makeEl('div', 'dx-dialog-actions'); const discard = makeEl('button', 'dx-btn danger', t('guardDiscard')); discard.type = 'button'; discard.addEventListener('click', function(){ api.close({choice:'discard', noAsk:check.checked}); }); const stay = makeEl('button', 'dx-btn ghost', t('guardStay')); stay.type = 'button'; stay.addEventListener('click', function(){ api.close({choice:'stay', noAsk:false}); }); const save = makeEl('button', 'dx-btn primary', t('save')); save.type = 'button'; save.addEventListener('click', function(){ api.close({choice:'save', noAsk:check.checked}); }); actions.appendChild(discard); actions.appendChild(stay); actions.appendChild(save); api.dialog.appendChild(actions);
  }});
}
/* Drawer name, built-in icon or emoji, colour picker, and dissolve. */
function dialogDrawer(ctrl, opts){
  return openModal(ctrl, { title: opts.title, wide: true, render: function(api){
    const init = opts.initial || {}; const state = { icon: init.icon === 'emoji' ? 'folder' : (ICONS[init.icon] ? init.icon : 'folder'), color: safeColor(init.color) };
    const form = makeEl('form'); form.noValidate = true;
    const nameField = makeEl('div', 'dx-field'); nameField.style.marginTop = '4px'; const nameLabel = makeEl('label', 'dx-field-label', t('drawerName')); const nameInput = makeEl('input', 'dx-input'); nameInput.type = 'text'; nameInput.maxLength = 80; nameInput.value = init.name || ''; nameInput.placeholder = t('drawerNamePlaceholder'); nameInput.setAttribute('data-autofocus', ''); nameInput.id = uid('dx_drawer_name'); nameLabel.htmlFor = nameInput.id; nameField.appendChild(nameLabel); nameField.appendChild(nameInput); form.appendChild(nameField);
    const iconField = makeEl('div', 'dx-field'); iconField.appendChild(makeEl('span', 'dx-field-label', t('drawerIcon'))); const iconGrid = makeEl('div', 'dx-icon-grid'); iconGrid.setAttribute('role', 'group'); iconGrid.setAttribute('aria-label', t('drawerIcon'));
    const choices = [];
    for (const key of ICON_KEYS) { const b = makeEl('button', 'dx-icon-choice'); b.type = 'button'; b.title = key; b.setAttribute('aria-label', key); b.dataset.icon = key; b.innerHTML = svg(ICONS[key], 'dx-svg'); b.addEventListener('click', function(){ state.icon = key; emojiInput.value = ''; refresh(); }); choices.push(b); iconGrid.appendChild(b); }
    iconField.appendChild(iconGrid); const emojiRow = makeEl('div', 'dx-emoji-row'); const emojiInput = makeEl('input', 'dx-input dx-emoji-input'); emojiInput.type = 'text'; emojiInput.maxLength = 16; emojiInput.placeholder = t('drawerEmojiPlaceholder'); emojiInput.value = init.icon === 'emoji' ? (init.emoji || '') : ''; emojiInput.setAttribute('aria-label', t('drawerEmoji')); emojiRow.appendChild(emojiInput);
    for (const e of EMOJI_SUGGESTIONS) { const b = makeEl('button', 'dx-emoji-quick', e); b.type = 'button'; b.title = t('drawerEmoji'); b.addEventListener('click', function(){ emojiInput.value = e; refresh(); }); emojiRow.appendChild(b); }
    iconField.appendChild(emojiRow); form.appendChild(iconField);
    const colorField = makeEl('div', 'dx-field'); colorField.appendChild(makeEl('span', 'dx-field-label', t('drawerColor'))); const colorGrid = makeEl('div', 'dx-color-grid'); colorGrid.setAttribute('role', 'group'); colorGrid.setAttribute('aria-label', t('drawerColor'));
    const dots = [];
    for (const c of PALETTE) { const b = makeEl('button', 'dx-color-dot'); b.type = 'button'; b.style.setProperty('--sw', c); b.title = c; b.setAttribute('aria-label', c); b.dataset.color = c; b.addEventListener('click', function(){ state.color = c; refresh(); }); dots.push(b); colorGrid.appendChild(b); }
    const customWrap = makeEl('label', 'dx-color-custom'); const native = makeEl('input', 'dx-color-native'); native.type = 'color'; native.setAttribute('aria-label', t('drawerCustomColor')); native.value = state.color; native.addEventListener('input', function(){ state.color = native.value.toLowerCase(); refresh(); }); customWrap.appendChild(native); customWrap.appendChild(makeEl('span', '', t('drawerCustomColor'))); colorGrid.appendChild(customWrap); colorField.appendChild(colorGrid); form.appendChild(colorField);
    const preview = makeEl('div', 'dx-drawer-preview'); preview.appendChild(makeEl('span', 'dx-preview-caption', t('drawerPreview'))); const pIcon = makeEl('span', 'dx-preview-icon'); preview.appendChild(pIcon); const pName = makeEl('span', 'dx-preview-name'); preview.appendChild(pName); form.appendChild(preview);
    function refresh(){
      const emoji = emojiInput.value.trim(); const shown = { icon: emoji ? 'emoji' : state.icon, emoji: emoji, color: state.color };
      pIcon.style.setProperty('--preview-color', state.color); setDrawerIcon(pIcon, shown); pName.textContent = nameInput.value.trim() || '…';
      for (const b of choices) b.setAttribute('aria-pressed', String(!emoji && b.dataset.icon === state.icon));
      for (const b of dots) b.setAttribute('aria-pressed', String(b.dataset.color.toLowerCase() === state.color));
      native.value = state.color;
    }
    nameInput.addEventListener('input', refresh); emojiInput.addEventListener('input', refresh); refresh();
    const error = makeEl('p', 'dx-error'); error.setAttribute('role', 'alert'); form.appendChild(error);
    const actions = makeEl('div', 'dx-dialog-actions');
    if (opts.allowDissolve) { const dis = makeEl('button', 'dx-btn danger ghost', t('drawerDissolve')); dis.type = 'button'; dis.addEventListener('click', function(){ api.close({dissolve:true}); }); actions.appendChild(dis); const spacer = makeEl('span', 'dx-spacer'); actions.appendChild(spacer); }
    const cancel = makeEl('button', 'dx-btn ghost', t('cancel')); cancel.type = 'button'; cancel.addEventListener('click', function(){ api.close(null); }); const ok = makeEl('button', 'dx-btn primary', opts.okLabel || t('save')); ok.type = 'submit'; actions.appendChild(cancel); actions.appendChild(ok); form.appendChild(actions);
    if (opts.allowDissolve) form.appendChild(makeEl('p', 'dx-dialog-note', t('drawerDissolveHint')));
    form.addEventListener('submit', function(e){ e.preventDefault(); const name = nameInput.value.trim(); if (!name) { error.textContent = t('drawerNameRequired'); nameInput.focus(); return; } const emoji = emojiInput.value.trim(); api.close({name:name, icon: emoji ? 'emoji' : state.icon, emoji: emoji, color: state.color}); });
    nameInput.addEventListener('input', function(){ error.textContent = ''; });
    api.dialog.appendChild(form);
  }});
}
/* First-run guide: three steps, one icon and one sentence each. Resolves 'start' after the last step, or 'skip' from the corner button and Escape. */
function dialogGuide(ctrl, opts){
  const fromEdit = !!(opts && opts.fromEdit);
  const steps = [{ icon: GUIDE_DRAG, title: t('guide1Title'), text: t('guide1Text') }, { icon: GUIDE_STACK, title: t('guide2Title'), text: t('guide2Text') }, { icon: GUIDE_HIDE, title: t('guide3Title'), text: t('guide3Text') }];
  return openModal(ctrl, { title: steps[0].title, dismissValue: 'skip', render: function(api){
    const dialog = api.dialog; dialog.classList.add('dx-guide-dialog'); dialog.setAttribute('data-dx-guide-step', '1');
    const titleEl = dialog.querySelector('.dx-dialog-title');
    const skip = makeEl('button', 'dx-guide-skip', t('guideSkip')); skip.type = 'button'; skip.addEventListener('click', function(){ api.close('skip'); });
    const body = makeEl('div', 'dx-guide-body'); body.setAttribute('aria-live', 'polite');
    const iconBox = makeEl('span', 'dx-guide-icon'); iconBox.setAttribute('aria-hidden', 'true');
    const text = makeEl('p', 'dx-guide-text');
    body.appendChild(iconBox); body.appendChild(titleEl); body.appendChild(text);
    const actions = makeEl('div', 'dx-dialog-actions');
    const dots = makeEl('div', 'dx-guide-dots'); dots.setAttribute('aria-hidden', 'true');
    const dotList = steps.map(function(){ const d = makeEl('span', 'dx-guide-dot'); dots.appendChild(d); return d; });
    const next = makeEl('button', 'dx-btn primary', t('guideNext')); next.type = 'button'; next.setAttribute('data-autofocus', '');
    actions.appendChild(dots); actions.appendChild(makeEl('span', 'dx-spacer')); actions.appendChild(next);
    let i = 0;
    function paint(){
      const s = steps[i]; iconBox.innerHTML = svg(s.icon, 'dx-svg'); titleEl.textContent = s.title; text.textContent = s.text;
      dotList.forEach(function(d, k){ d.classList.toggle('on', k === i); });
      next.textContent = i < steps.length - 1 ? t('guideNext') : (fromEdit ? t('guideStart') : t('guideGotIt'));
      dialog.setAttribute('data-dx-guide-step', String(i + 1));
    }
    next.addEventListener('click', function(){ if (i < steps.length - 1) { i += 1; paint(); } else api.close('start'); });
    dialog.insertBefore(skip, dialog.firstChild); dialog.appendChild(body); dialog.appendChild(actions); paint();
  }});
}


/* Core: discovery of native UI, state reconciliation, and rendering the owned rows. */
function dxWarn(scope, err){ try { console.warn('[dsh-ui-organize] ' + scope, err); } catch (_) {} }
/* Each region tidies on its own: the sidebar and the Settings list keep separate edit sessions, so starting one never puts the other into edit mode. */
function sessionOf(ctrl, region){ const s = ctrl.sessions || (ctrl.sessions = { sidebar: { on: false, draft: null, dirty: false }, settings: { on: false, draft: null, dirty: false } }); return s[region] || s.sidebar; }
function isEditing(ctrl, region){ return !!sessionOf(ctrl, region).on; }
function anyEditing(ctrl){ return isEditing(ctrl, 'sidebar') || isEditing(ctrl, 'settings'); }
function working(ctrl, region){ const ses = sessionOf(ctrl, region); return ses.on && ses.draft ? ses.draft : ctrl.state; }
/* The drag affordances are scoped to the region being tidied: the class sits on the sidebar root or on the Settings panel, never on the whole page. */
function syncEditingClass(ctrl, forceOff){
  try {
    const sb = ctrl.sidebar && ctrl.sidebar.root; if (sb) sb.classList.toggle('dx-editing', !forceOff && isEditing(ctrl, 'sidebar'));
    const st = ctrl.settings && ctrl.settings.ok && ctrl.settings.open ? ctrl.settings.panel : null; if (st) st.classList.toggle('dx-editing', !forceOff && isEditing(ctrl, 'settings'));
  } catch (_) {}
}
const SETTINGS_DIALOG_SELECTOR = '[role="dialog"][data-shortcut-modal="settings"]';
/* Watch the native controls this plugin reads or rearranges, not the whole application. These are the sidebar containers whose child lists or nested actions determine its entries. */
const SIDEBAR_WATCH_SUBTREE = ['logoRow', 'newSessionRow', 'panelList', 'footerActions', 'settingsArea'];
/* Register one node for the host observer. Containers this plugin manages are watched inside; only direct child changes are needed on their ancestors to notice replacement. */
function addHostWatchTarget(targets, node, scope, subtree){
  if (!node || node.nodeType !== 1 || !node.isConnected) return;
  const previous = targets.get(node);
  targets.set(node, { scope: previous && previous.scope === 'managed' || scope === 'managed' ? 'managed' : 'anchor', subtree: !!(subtree || (previous && previous.subtree)) });
}
function addHostWatchWithin(targets, node, subtree, boundary){
  addHostWatchTarget(targets, node, 'managed', subtree);
  for (let parent = node.parentElement; parent; parent = parent.parentElement) addHostWatchTarget(targets, parent, boundary && boundary.contains(parent) ? 'managed' : 'anchor', false);
}
function hostObservationTargets(ctrl){
  const targets = new Map(), body = document.body;
  if (!body) return targets;
  addHostWatchTarget(targets, body, 'anchor', false);
  addHostWatchTarget(targets, document.documentElement, 'anchor', false);
  const sidebar = ctrl.sidebar;
  if (sidebar && sidebar.root && sidebar.root.isConnected) {
    const root = sidebar.root;
    addHostWatchTarget(targets, root, 'managed', false);
    for (let parent = root.parentElement; parent; parent = parent.parentElement) addHostWatchTarget(targets, parent, 'anchor', false);
    for (const part of SIDEBAR_WATCH_SUBTREE) if (sidebar[part] && sidebar[part].isConnected) addHostWatchWithin(targets, sidebar[part], true, root);
    /* The workspace area is one entry. Watch its parent for the area being added, removed or replaced; its own session activity is deliberately outside the watch. */
    const area = sidebar.regionArea;
    if (area && area.parentElement && area.parentElement.isConnected) addHostWatchWithin(targets, area.parentElement, false, root);
  }
  const settings = ctrl.settings;
  if (settings && settings.open && settings.panel && settings.panel.isConnected) {
    const boundary = settings.overlay || settings.panel;
    if (settings.ok && settings.navList) {
      addHostWatchWithin(targets, settings.navList, true, boundary);
      /* The header and actions can be replaced independently. Watch their direct children so a newly rendered gear is reattached, not the page content below options. */
      for (const node of [settings.actions, settings.header, settings.nav, settings.panel]) if (node && node.isConnected) addHostWatchWithin(targets, node, false, boundary);
    } else {
      /* The dialog has mounted but its CSS-module prefix is not known yet. Use the subtree only while it is incomplete. */
      addHostWatchWithin(targets, settings.panel, true, boundary);
    }
  }
  /* The desktop host portals Settings straight into body as an empty layer followed by its overlay. Watch that layer only when it is created; the dialog itself is bound on the next render. */
  const fixtureMount = document.getElementById('settings-root'); if (fixtureMount) addHostWatchTarget(targets, fixtureMount, 'managed', false);
  /* Until the sidebar is first found, or while the host is rebuilding it, a bounded startup watch is required to discover it. It ends as soon as the root is bound. */
  if (!sidebar || !sidebar.root || !sidebar.root.isConnected) addHostWatchTarget(targets, body, 'anchor', true);
  return targets;
}
function hostAnchorRecordRelevant(rec, ctrl){
  const oldRoot = ctrl.sidebar && ctrl.sidebar.root, oldPanel = ctrl.settings && ctrl.settings.panel;
  const containsOld = function(node, old){ return !!old && !!node.contains && node.contains(old); };
  const hasSettings = function(node){ return (node.matches && node.matches(SETTINGS_DIALOG_SELECTOR)) || !!(node.querySelector && node.querySelector(SETTINGS_DIALOG_SELECTOR)); };
  for (const node of Array.from(rec.removedNodes || [])) if (node.nodeType === 1 && (containsOld(node, oldRoot) || containsOld(node, oldPanel))) return true;
  for (const node of Array.from(rec.addedNodes || [])) if (node.nodeType === 1 && (hasSettings(node) || containsOld(node, oldRoot))) return true;
  return false;
}
function createController(locale){
  localeApi = locale || null; injectStyles();
  const ctrl = { state: loadState(), sessions: { sidebar: { on: false, draft: null, dirty: false }, settings: { on: false, draft: null, dirty: false } }, activeModal: null, configHost: null, warnings: [], boundNative: new Set(), ownedNodes: [], hiddenOpen: {sidebar:false, settings:false}, menuEl: null, menuCleanup: null, toastEl: null, toastTimer: null, needsConfigRefresh: false, disposed: false, rendering: false };
  ctrl.closeMenu = function(){ if (ctrl.menuCleanup) { try { ctrl.menuCleanup(); } catch (_) {} ctrl.menuCleanup = null; } if (ctrl.menuSub && ctrl.menuSub.parentNode) ctrl.menuSub.parentNode.removeChild(ctrl.menuSub); ctrl.menuSub = null; ctrl.menuSubParent = null; if (ctrl.menuEl && ctrl.menuEl.parentNode) ctrl.menuEl.parentNode.removeChild(ctrl.menuEl); ctrl.menuEl = null; };
  ctrl.observer = new MutationObserver(function(records){
    /* Ignore our own DOM additions/removals; otherwise rebuilding the toolbar or config page would schedule itself forever. */
    const ownBox = function(n){ return !!(n && n.nodeType === 1 && n.matches && n.matches('.dx-owned,.dx-toolbar,.dx-toast,.dx-menu,.dx-mask,.dx-resize-handle,.dx-config,[data-dx-config],.dx-config-mount')); };
    for (const rec of records) {
      const target = rec.target && rec.target.nodeType === 1 ? rec.target : rec.target && rec.target.parentElement;
      if (target && target.closest && target.closest('.dx-owned,.dx-toolbar,.dx-toast,.dx-menu,.dx-mask,.dx-config,.dx-config-mount')) continue;
      const nodes = Array.from(rec.addedNodes || []).concat(Array.from(rec.removedNodes || []));
      if (nodes.length && nodes.every(ownBox)) continue;
      /* Portal layers are created empty and then receive their content. Bind only the new layer and its direct children; never the portal's contents as a whole. */
      const portalTarget = rec.target && rec.target.nodeType === 1 && rec.target.matches('[data-document-portal]');
      if (portalTarget || nodes.some(function(node){ return node.nodeType === 1 && node.matches('[data-document-portal]'); })) {
        const layers = portalTarget ? [rec.target] : nodes.filter(function(node){ return node.nodeType === 1 && node.matches('[data-document-portal]'); });
        for (const layer of layers) for (const node of [layer].concat(Array.from(layer.children || []))) {
          if (!node.isConnected || !ctrl.hostWatchTargets || ctrl.hostWatchTargets.has(node)) continue;
          try { ctrl.observer.observe(node, { childList: true }); ctrl.hostWatchTargets.set(node, { scope: 'anchor', subtree: false }); } catch (_) {}
        }
      }
      const watch = ctrl.hostWatchTargets && ctrl.hostWatchTargets.get(rec.target);
      if (watch && watch.scope === 'managed') { scheduleRender(ctrl); return; }
      const sidebar = ctrl.sidebar;
      /* Discovery is the only broad phase. Once the native root is bound, notifications from outside the managed controls are ignored. */
      if (!sidebar || !sidebar.root || !sidebar.root.isConnected) { scheduleRender(ctrl); return; }
      if (hostAnchorRecordRelevant(rec, ctrl)) { scheduleRender(ctrl); return; }
    }
  });
  return ctrl;
}
function observeHost(ctrl){
  if (ctrl.disposed || ctrl.rendering || !document.body) return;
  try {
    ctrl.observer.disconnect();
    ctrl.hostWatchTargets = hostObservationTargets(ctrl);
    for (const [target, meta] of ctrl.hostWatchTargets) ctrl.observer.observe(target, { childList: true, subtree: meta.subtree });
  } catch (e) { dxWarn('observe', e); }
}
function scheduleRender(ctrl){
  if (ctrl.disposed || ctrl.raf || ctrl.widthDragging) return;
  ctrl.raf = window.requestAnimationFrame(function(){ ctrl.raf = 0; renderAll(ctrl); });
}
function nodeLabel(node){
  if (!node) return '';
  const s = String(node.getAttribute('aria-label') || node.getAttribute('title') || node.textContent || '').replace(/\s+/g, ' ').trim();
  return s.slice(0, 100);
}
function labelKey(s){ return String(s || '').trim().toLowerCase().replace(/[\s/\\:]+/g, '_').slice(0, 70); }
/* Host rows do not expose their registration ids in the DOM. Prefer a record's own stable attributes or its icon geometry over its translated caption, so a language switch does not invent new entries. Rows without either still fall back to their caption. */
function shortHash(text){ let h = 2166136261; for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16)).slice(-8); }
function iconFingerprint(node){ if (!node) return ''; const svg = node.matches && node.matches('svg') ? node : (node.querySelector ? node.querySelector('svg') : null); if (svg) { const shapes = Array.from(svg.querySelectorAll('path,circle,ellipse,rect,line,polyline,polygon,use')).map(function(el){ const attrs = ['d','cx','cy','r','rx','ry','x','y','x1','x2','y1','y2','width','height','points','href','xlink:href']; return el.tagName.toLowerCase() + '(' + attrs.map(function(a){ return el.getAttribute(a) || ''; }).join(',') + ')'; }).join(';'); if (shapes) return 'svg:' + shortHash(shapes); } const img = node.matches && node.matches('img') ? node : (node.querySelector ? node.querySelector('img') : null); if (img) { const src = img.getAttribute('src') || ''; if (src) return 'img:' + shortHash(src); } return ''; }
function stableEntryId(out, prefix, label, node, iconNode){ let identity = ''; if (node && node.getAttribute) { for (const a of ['data-panel','data-section','data-entry-id','data-entry','data-command','data-shortcut','href','name']) { const v = node.getAttribute(a); if (v && !(a === 'href' && /^javascript:/i.test(v))) { identity = a + ':' + v; break; } } } if (!identity) identity = iconFingerprint(iconNode || node); const base = identity ? '@' + shortHash(identity) : (labelKey(label) || 'entry'); return uniqueId(out, prefix + base); }
function uniqueId(out, base){ let id = base, n = 2; while (out.seen[id]) { id = base + '~' + n; n += 1; } out.seen[id] = true; return id; }
function pushMeta(out, id, label, node, zone, extra){ const m = Object.assign({ id: id, label: label || t('unnamedEntry'), node: node, zone: zone || 'main' }, extra || {}); out.entries.push(m); out.map[id] = m; return m; }
function classNode(root, name, prefix){
  if (!root) return null;
  if (!prefix) return root.querySelector('[class~="' + name + '"]');
  const token = prefix + '_' + name;
  return root.querySelector('[class~="' + token + '"]');
}
function classAll(root, name, prefix){
  if (!root) return [];
  if (!prefix) return Array.from(root.querySelectorAll('[class~="' + name + '"]'));
  const token = prefix + '_' + name;
  return Array.from(root.querySelectorAll('[class~="' + token + '"]'));
}
/* Prefer the exact 0.3 markup first. On 0.4, require the expanded sidebar's recognizable parts so an unrelated root class cannot be mistaken for it. */
function findHostSidebarRoot(){
  const legacy = document.querySelector('[class~="wtg9ga_root"]:not([role="dialog"])') || document.querySelector('[class~="wtg9ga_root"]');
  if (legacy) return { root: legacy, prefix: 'wtg9ga' };
  let fallback = null;
  const needed = ['logoRow', 'scrollRegion', 'scrollArea', 'panelList', 'footArea', 'footerActions', 'settingsArea'];
  for (const el of Array.from(document.querySelectorAll('[class]'))) {
    for (let i = 0; i < el.classList.length; i++) {
      const token = el.classList[i]; if (!token.endsWith('_root') || token === '_root') continue;
      const prefix = token.slice(0, -5);
      if (!needed.every(function(name){ return classNode(el, name, prefix); })) continue;
      if (el.getAttribute('role') !== 'dialog') return { root: el, prefix: prefix };
      if (!fallback) fallback = { root: el, prefix: prefix };
      break;
    }
  }
  return fallback;
}
function settingsClassPrefix(panel){
  const candidates = [];
  const own = classPrefixFor(panel, 'panel'); if (own) candidates.push(own);
  for (const el of Array.from(panel.querySelectorAll('[class]'))) { const p = classPrefixFor(el, 'navList'); if (p && candidates.indexOf(p) < 0) candidates.push(p); }
  for (const prefix of candidates) if (['navList', 'nav', 'header', 'actions'].every(function(name){ return classNode(panel, name, prefix); })) return prefix;
  return '';
}
function actionableIn(boundary){
  if (!boundary) return [];
  const all = Array.from(boundary.querySelectorAll('button, a[href], [role="button"]'));
  const act = 'button, a[href], [role="button"]';
  return all.filter(function(el){
    if (el.closest('.dx-owned')) return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    let p = el.parentElement;
    while (p && p !== boundary) { if (p.matches && p.matches(act)) return false; p = p.parentElement; }
    return true;
  });
}
function collectNative(ctrl){
  const out = { sidebar: { ok:false, entries: [], map: {}, seen:{} }, settings: { ok:false, open:false, entries: [], map: {}, seen:{} } };
  const warnings = [];
  const foundRoot = findHostSidebarRoot();
  const root = foundRoot && foundRoot.root;
  out.sidebar.root = root || null;
  if (!root) warnings.push(t('regionSidebarRoot'));
  else {
    const s = out.sidebar; s.prefix = foundRoot.prefix; s.drawer = root.getAttribute('role') === 'dialog'; s.hostFrame = findHostGridFrame(root);
    s.logoRow = classNode(root, 'logoRow', s.prefix); s.scrollRegion = classNode(root, 'scrollRegion', s.prefix); s.scrollArea = classNode(root, 'scrollArea', s.prefix); s.panelList = classNode(root, 'panelList', s.prefix); s.footArea = classNode(root, 'footArea', s.prefix); s.footerActions = classNode(root, 'footerActions', s.prefix); s.settingsArea = classNode(root, 'settingsArea', s.prefix); s.regionArea = classNode(root, 'regionArea', s.prefix); s.newSessionRow = classNode(root, 'newSessionRow', s.prefix);
    s.collapsed = root.classList.contains(s.prefix + '_collapsed');
    /* Supplemental styles use our own marker, so a new host hash never requires a new stylesheet. */
    for (const marked of Array.from(document.querySelectorAll('.dx-host-collapsed'))) if (marked !== root || !s.collapsed) marked.classList.remove('dx-host-collapsed');
    root.classList.toggle('dx-host-collapsed', !!s.collapsed);
    const essential = [s.logoRow, s.scrollRegion, s.scrollArea, s.panelList, s.footArea, s.footerActions, s.settingsArea];
    if (essential.some(function(n){ return !n; })) warnings.push(t('regionSidebarParts'));
    else {
      s.ok = true;
      const brand = classNode(s.logoRow, 'brand', s.prefix);
      if (brand) { const m = pushMeta(s, 'top:brand', t('entryBrand'), brand, 'top'); m.kind = 'brand'; m.box = 'logo'; }
      let toggle = s.logoRow.querySelector('[data-sidebar-toggle]'); if (toggle && !toggle.matches('button,a,[role="button"]')) toggle = toggle.closest('button') || toggle;
      if (toggle && s.logoRow.contains(toggle)) { const m = pushMeta(s, 'top:toggle', nodeLabel(toggle) || '收起 / 展开侧栏', toggle, 'top'); m.kind = 'toggle'; m.box = 'logo'; }
      if (s.newSessionRow) { for (const el of actionableIn(s.newSessionRow)) { const lbl = nodeLabel(el); const id = stableEntryId(s, 'new:', lbl, el); const m = pushMeta(s, id, lbl, el, 'top'); m.kind = 'action'; m.box = 'new'; } }
      for (const pe of classAll(s.panelList, 'panelEntry', s.prefix)) {
        if (pe.closest('.dx-owned')) continue;
        const row = classNode(pe, 'panelRow', s.prefix) || pe.querySelector('button'); if (!row) continue;
        const lbl = nodeLabel(row); const id = stableEntryId(s, 'panel:', lbl, row, classNode(pe, 'panelGlyph', s.prefix)); const m = pushMeta(s, id, lbl, pe, 'main'); m.kind = 'panel'; m.row = row;
      }
      const moreBtn = s.panelList.querySelector('button[aria-haspopup="menu"]');
      if (moreBtn) { const anchor = moreBtn.closest('[class~="' + s.prefix + '_moreAnchor"]') || moreBtn; const m = pushMeta(s, 'panel:more', nodeLabel(moreBtn), anchor, 'main'); m.kind = 'more'; m.row = moreBtn; }
      if (s.regionArea) { const m = pushMeta(s, 'area:workspaces', t('entryWorkspaces'), s.regionArea, 'main'); m.kind = 'region'; }
      for (const el of actionableIn(s.footerActions)) { const lbl = nodeLabel(el); const id = stableEntryId(s, 'foot:', lbl, el); const m = pushMeta(s, id, lbl, el, 'footer'); m.kind = 'action'; m.box = 'foot'; }
      for (const el of actionableIn(s.settingsArea)) { const lbl = nodeLabel(el); const id = stableEntryId(s, 'set:', lbl, el); const m = pushMeta(s, id, lbl, el, 'settings'); m.kind = 'action'; m.box = 'foot'; }
    }
  }
  const panel = document.querySelector('[role="dialog"][data-shortcut-modal="settings"]');
  out.settings.panel = panel || null; out.settings.open = !!panel;
  if (panel) {
    const s = out.settings; s.prefix = settingsClassPrefix(panel);
    if (s.prefix) {
      s.navList = classNode(panel, 'navList', s.prefix); s.nav = classNode(panel, 'nav', s.prefix); s.header = classNode(panel, 'header', s.prefix); s.actions = classNode(panel, 'actions', s.prefix); s.overlay = classNode(panel, 'overlay', s.prefix);
      if (!s.overlay) { let outer = panel.parentElement; while (outer && outer !== document.body && outer !== document.documentElement) { if (outer.classList && outer.classList.contains(s.prefix + '_overlay')) { s.overlay = outer; break; } outer = outer.parentElement; } }
    }
    if (!s.navList || !s.nav || !s.header || !s.actions) warnings.push(t('regionSettingsPanel'));
    else {
      s.cells = classAll(s.navList, 'navCell', s.prefix);
      if (!s.cells.length) warnings.push(t('regionSettingsPanel')); else { s.ok = true; for (const cell of s.cells) { const lblNode = classNode(cell, 'navLabel', s.prefix); const lbl = (lblNode ? lblNode.textContent : nodeLabel(cell)).replace(/\s+/g, ' ').trim(); let own = cell.hasAttribute('data-dx-own-page'); /* The host renders this row from our settings.section registration; the row itself is not ours. Its live localized label identifies it. */ if (!own && lbl === t('nav')) { cell.setAttribute('data-dx-own-page', 'true'); own = true; } const id = own ? SELF_PAGE_TOKEN : stableEntryId(s, 'nav:', lbl, cell, classNode(cell, 'navIcon', s.prefix)); const m = pushMeta(s, id, lbl, cell, 'main'); m.kind = 'cell'; m.own = own; } }
    }
  }
  ctrl.warnings = warnings; ctrl.sidebar = out.sidebar; ctrl.settings = out.settings;
  return out;
}
function pinnedAt(arr, index){ const id = arr.order[index]; const m = id ? arr.entries[id] : null; return !!(m && m.pinned); }
/* A newly found entry goes next to the entry that sits before it on screen, so a plugin installed later shows up in its natural place instead of at the bottom. */
function insertTokenNatural(arr, id, before){
  let anchor = -1, next = -1; const mine = before.indexOf(id);
  for (let i = 0; i < before.length; i += 1) {
    if (i === mine) continue; const at = arr.order.indexOf(before[i]); if (at < 0) continue;
    if (i < mine) { if (anchor < 0 || at > anchor) anchor = at; } else if (next < 0 || at < next) next = at;
  }
  let at = arr.order.length;
  if (anchor >= 0) { at = anchor + 1; if (pinnedAt(arr, anchor)) while (pinnedAt(arr, at)) at += 1; }
  else if (next >= 0) at = next;
  arr.order.splice(at, 0, id);
}
function reconcileRegion(ctrl, region, found){
  if (!found.ok) return false; const arr = arrangementOf(working(ctrl, region), region); let changed = false;
  const before = found.entries.map(function(m){ return m.id; });
  for (const m of found.entries) { if (arr.known.indexOf(m.id) < 0) { arr.known.push(m.id); arr.entries[m.id] = { hidden:false, pinned:false, drawer:null }; insertTokenNatural(arr, m.id, before); changed = true; } }
  return changed;
}

/* width is handled in the interaction section; this only clears what we changed. */
function clearNativeProps(ctrl, force){
  for (const node of Array.from(ctrl.boundNative)) {
    if (!node || !node.style) continue;
    try {
      clearDropClasses(node); node.classList.remove('dx-in-drawer'); node.removeAttribute('data-dx-bound'); node.removeAttribute('data-dx-id'); node.removeAttribute('data-dx-drawer'); node.removeAttribute('data-dx-member'); node.removeAttribute('data-dx-zone'); node.classList.remove('dx-item'); node.classList.remove('dx-new-item'); node.classList.remove('dx-group-line'); if (node.getAttribute('draggable') === 'true' || node.getAttribute('draggable') === 'false') node.removeAttribute('draggable');
      node.style.removeProperty('display'); node.style.removeProperty('order'); node.style.removeProperty('margin-left'); node.style.removeProperty('--dx-group-color');
      if (!node.getAttribute('style')) node.removeAttribute('style');
    } catch (_) {}
  }
  ctrl.boundNative.clear();
  /* The finish bar stays put while tidying, so its buttons keep focus and hover state when the sidebar re-renders. */
  const keepBar = !force && isEditing(ctrl, 'sidebar') && ctrl.state && ctrl.state.master && ctrl.finishBar && ctrl.finishBar.parentNode ? ctrl.finishBar : null;
  const keepSettingsBar = !force && isEditing(ctrl, 'settings') && ctrl.state && ctrl.state.master && ctrl.settingsFinishBar && ctrl.settingsFinishBar.parentNode ? ctrl.settingsFinishBar : null;
  for (const kept of [keepBar, keepSettingsBar]) { if (!kept) continue; const at = ctrl.ownedNodes.indexOf(kept); if (at !== -1) ctrl.ownedNodes.splice(at, 1); }
  for (const n of ctrl.ownedNodes) if (n.parentNode) n.parentNode.removeChild(n); ctrl.ownedNodes = [];
  if (ctrl.sidebarTrigger && ctrl.sidebarTrigger.parentNode) ctrl.sidebarTrigger.parentNode.removeChild(ctrl.sidebarTrigger); ctrl.sidebarTrigger = null; ctrl.sidebarTools = null;
  if (!keepBar && ctrl.finishBar && ctrl.finishBar.parentNode) ctrl.finishBar.parentNode.removeChild(ctrl.finishBar); ctrl.finishBar = keepBar;
  if (!keepSettingsBar && ctrl.settingsFinishBar && ctrl.settingsFinishBar.parentNode) ctrl.settingsFinishBar.parentNode.removeChild(ctrl.settingsFinishBar); ctrl.settingsFinishBar = keepSettingsBar;
  if (ctrl.settingsTrigger && ctrl.settingsTrigger.parentNode) ctrl.settingsTrigger.parentNode.removeChild(ctrl.settingsTrigger); ctrl.settingsTrigger = null;
  for (const box of (ctrl.touchedBoxes || [])) { try { box.removeAttribute('data-dx-box'); box.classList.remove('dx-brand-host'); box.style.removeProperty('order'); box.style.removeProperty('display'); if (!box.getAttribute('style')) box.removeAttribute('style'); } catch (_) {} }
  ctrl.touchedBoxes = [];
  for (const wrap of (ctrl.touchedWrappers || [])) { try { wrap.style.removeProperty('order'); if (!wrap.getAttribute('style')) wrap.removeAttribute('style'); } catch (_) {} }
  ctrl.touchedWrappers = [];

  if (ctrl.sidebar && ctrl.sidebar.root) { ctrl.sidebar.root.removeAttribute('data-dx-flat'); ctrl.sidebar.root.removeAttribute('data-dx-custom'); }
  if (ctrl.settings && ctrl.settings.navList) ctrl.settings.navList.classList.remove('dx-settings-nav');
}
function setOrder(node, value){ const v = String(value); if (node.style.getPropertyValue('order') !== v || node.style.getPropertyPriority('order') !== 'important') node.style.setProperty('order', v, 'important'); }
function hideNode(node){ if (node.style.getPropertyValue('display') !== 'none' || node.style.getPropertyPriority('display') !== 'important') node.style.setProperty('display', 'none', 'important'); }
function showNode(node){ if (node.style.getPropertyValue('display') !== '') node.style.removeProperty('display'); }
function indentNode(node, px, color){
  if (px) {
    node.style.setProperty('margin-left', px + 'px', 'important'); node.classList.add('dx-in-drawer');
    /* Members of a group carry a 2px rail in the group colour at their left edge. */
    if (color) { node.style.setProperty('--dx-group-color', color); node.classList.add('dx-group-line'); }
    else { node.classList.remove('dx-group-line'); node.style.removeProperty('--dx-group-color'); }
  } else {
    node.style.removeProperty('margin-left'); node.classList.remove('dx-in-drawer'); node.classList.remove('dx-group-line'); node.style.removeProperty('--dx-group-color');
  }
}
function visualOrder(arr){
  const seq = [];
  for (const token of arr.order) {
    if (token.indexOf('dr:') === 0) { const d = drawerById(arr, token.slice(3)); if (!d) continue; seq.push({ type:'drawer', drawer:d }); if (d.expanded) for (const id of d.members) { const m = arr.entries[id]; if (m && !m.hidden && m.drawer === d.id) seq.push({ type:'entry', id:id, drawer:d, member:true }); } }
    else { const m = arr.entries[token]; if (m && !m.hidden && !m.drawer) seq.push({ type:'entry', id:token }); }
  }
  return seq;
}
function recordOwned(ctrl, el){ ctrl.ownedNodes.push(el); return el; }
function makeChevron(){ const s = makeEl('span', 'dx-drawer-chev'); s.innerHTML = svg(CHEVRON, 'dx-svg'); return s; }
function makeDrawerRow(ctrl, region, d){
  const collapsed = region === 'sidebar' && ctrl.sidebar && ctrl.sidebar.collapsed;
  const row = makeEl('div', 'dx-drawer-row dx-owned dx-owned-region' + (collapsed ? ' dx-rail' : '') + (d.members.length === 0 ? ' dx-empty' : ''));
  row.setAttribute('data-dx-drawer', d.id); row.setAttribute('data-dx-bound', 'drawer'); row.setAttribute('data-expanded', String(!!d.expanded)); row.style.setProperty('--dx-drawer-color', safeColor(d.color));
  row.removeAttribute('draggable');
  const head = makeEl('button', 'dx-drawer-head'); head.type = 'button'; head.setAttribute('aria-expanded', String(!!d.expanded)); head.title = d.name;
  const ic = makeEl('span', 'dx-drawer-icon'); setDrawerIcon(ic, d); head.appendChild(ic); const nameWrap = makeEl('span', 'dx-drawer-name-wrap'); nameWrap.appendChild(makeEl('span', 'dx-drawer-name', d.name)); if (d.members.length === 0) nameWrap.appendChild(makeEl('span', 'dx-drawer-empty-mark', t('drawerEmptyMark'))); head.appendChild(nameWrap); const count = makeEl('span', 'dx-drawer-count', t('drawerCount', {n: d.members.length})); count.title = t('drawerCountTitle', {n:d.members.length}); head.appendChild(count); head.appendChild(makeChevron());
  head.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); setDrawerExpanded(ctrl, region, d.id, !d.expanded); });
  head.addEventListener('contextmenu', function(e){ if (!isEditing(ctrl, region) && ctrl.state.master && ctrl.state.gates.context) { e.preventDefault(); e.stopPropagation(); openDrawerMenu(ctrl, region, d.id, e.clientX, e.clientY); } });
  row.appendChild(head);
  /* Normal mode: a quiet more button sits over the count badge and opens the group menu. */
  if (!isEditing(ctrl, region) && ctrl.state.master && ctrl.state.gates.context) {
    const more = makeEl('button', 'dx-drawer-more dx-icon-action'); more.type = 'button'; more.title = t('drawerMore'); more.setAttribute('aria-label', t('drawerMore')); more.innerHTML = svg(DOTS, 'dx-svg');
    more.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); const r = more.getBoundingClientRect(); openDrawerMenu(ctrl, region, d.id, Math.round(r.left), Math.round(r.bottom + 4)); });
    row.appendChild(more);
  }
  const actions = makeEl('span', 'dx-drawer-actions');
  const edit = makeEl('button', 'dx-icon-action'); edit.type = 'button'; edit.title = t('menuEditAppearance'); edit.setAttribute('aria-label', t('menuEditAppearance')); edit.innerHTML = svg(PENCIL, 'dx-svg'); edit.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); openDrawerDialog(ctrl, region, d.id); });
  const dis = makeEl('button', 'dx-icon-action'); dis.type = 'button'; dis.title = t('menuDissolve'); dis.setAttribute('aria-label', t('menuDissolve')); dis.innerHTML = svg(UNLINK, 'dx-svg'); dis.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dissolveDrawerAction(ctrl, region, d.id); });
  actions.appendChild(edit); actions.appendChild(dis); row.appendChild(actions);
  row.style.order = '0';
  return row;
}
function makeHiddenPile(ctrl, region, hidden){
  const pile = makeEl('div', 'dx-hidden-pile dx-owned dx-owned-region'); pile.setAttribute('data-dx-pile', region);
  const head = makeEl('button', 'dx-pile-head'); head.type = 'button'; const open = !!ctrl.hiddenOpen[region]; head.setAttribute('aria-expanded', String(open)); head.title = t('hiddenPileExpand'); head.appendChild(makeChevron()); head.appendChild(makeEl('span', 'dx-pile-title', t('hiddenPileTitle', {n: hidden.length})));
  head.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); ctrl.hiddenOpen[region] = !open; scheduleRender(ctrl); }); pile.appendChild(head);
  if (open) { const list = makeEl('div', 'dx-pile-list'); for (const id of hidden) { const m = ctrl[region].map[id]; if (!m) continue; const b = makeEl('button', 'dx-pile-item'); b.type = 'button'; b.title = m.label; const ic = makeEl('span'); ic.innerHTML = svg(ICONS.folder, 'dx-svg'); b.appendChild(ic); b.appendChild(makeEl('span', 'dx-pile-name', m.label)); b.appendChild(makeEl('span', 'dx-pile-show', t('menuShow'))); b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); setEntryHidden(ctrl, region, id, false); }); list.appendChild(b); } pile.appendChild(list); }
  return pile;
}
/* True while nothing has been arranged: no drawer, nothing hidden, and every entry still sits where the host put it. The sidebar is then left exactly as the host built it. */
function sidebarIsPristine(ctrl, arr, s){
  if (isEditing(ctrl, 'sidebar')) return false;
  if (arr.drawers && arr.drawers.length) return false;
  const present = {}; let count = 0;
  for (const m of s.entries) { const e = arr.entries[m.id]; if (!e) continue; if (e.hidden || e.drawer) return false; present[m.id] = true; count += 1; }
  const walk = [];
  for (const tok of arr.order) { if (tok.indexOf('dr:') === 0) return false; if (present[tok]) walk.push(tok); }
  if (walk.length !== count) return false;
  let k = 0;
  for (const m of s.entries) { if (!present[m.id]) continue; if (walk[k] !== m.id) return false; k += 1; }
  return true;
}
/* Every entry belongs to one of the host's own boxes: the brand row, the new-session row, the panel list, the workspace area, the footer actions row or the settings row. Entries are only sorted inside their own box, so no host box ever changes its place or its look. */
function entryZone(ctrl, region, id){
  if (region !== 'sidebar') return 'list';
  const info = ctrl.sidebar && ctrl.sidebar.map ? ctrl.sidebar.map[id] : null;
  if (!info) return 'list';
  if (info.kind === 'region') return 'area';
  if (info.box === 'logo') return 'logo';
  if (info.box === 'new') return 'new';
  if (info.zone === 'footer') return 'footActions';
  if (info.zone === 'settings') return 'settings';
  return 'list';
}
function zoneContainer(s, zone){
  if (!s) return null;
  if (zone === 'logo') return s.logoRow;
  if (zone === 'new') return s.newSessionRow;
  if (zone === 'list') return s.panelList;
  if (zone === 'area') return s.regionArea;
  if (zone === 'footActions') return s.footerActions;
  if (zone === 'settings') return s.settingsArea;
  return null;
}
function zonePeers(ctrl, region, id){
  const info = region === 'sidebar' ? ctrl.sidebar : ctrl.settings; if (!info || !info.entries) return 1;
  const zone = entryZone(ctrl, region, id); let n = 0;
  for (const m of info.entries) if (entryZone(ctrl, region, m.id) === zone) n += 1;
  return n;
}
/* Drawers live in the panel list only; a button from another box is hidden instead. */
function canJoinDrawer(ctrl, region, id){ return entryZone(ctrl, region, id) === 'list'; }
/* An entry may move next to another entry only when both sit in the same host box and that box holds more than one entry. */
function canMoveNextTo(ctrl, region, sourceId, targetId){
  if (!sourceId || !targetId || sourceId === targetId) return false;
  if (entryZone(ctrl, region, sourceId) !== entryZone(ctrl, region, targetId)) return false;
  return zonePeers(ctrl, region, sourceId) > 1;
}
/* An older arrangement could hold a brand-row, new-session, workspace or footer entry inside a drawer. Only the panel list takes drawers, so such an entry goes back to its own box. */
function normalizeZones(ctrl, region, found){
  if (region !== 'sidebar' || !found || !found.ok) return false;
  const arr = arrangementOf(working(ctrl, region), region); let changed = false;
  for (const m of found.entries) { const e = arr.entries[m.id]; if (!e || !e.drawer) continue; if (entryZone(ctrl, region, m.id) === 'list') continue; removeEntryFromDrawer(arr, m.id); changed = true; }
  return changed;
}
/* The element that really carries an entry inside its box: when the host wraps a button in slot layers, the order has to be written on the direct child of the box. */
function flexItemFor(container, node){
  if (!container || !node || node.parentNode === container) return node;
  let cur = node;
  while (cur && cur.parentNode && cur.parentNode !== container) { const p = cur.parentNode; if (!p || p.nodeType !== 1 || p === document.body || p === document.documentElement) return node; cur = p; }
  return cur && cur.parentNode === container ? cur : node;
}
/* Switching layouts from the tools row keeps the sidebar in tidying mode: unsaved changes are settled first, then the new layout opens as a fresh draft. */
async function switchLayoutFromTools(ctrl, id){
  try {
    await switchLayoutAction(ctrl, 'sidebar', id);
    if (ctrl.disposed) return;
    if (!isEditing(ctrl, 'sidebar')) startEdit(ctrl, 'sidebar'); else renderAll(ctrl);
  } catch (e) { dxWarn('switch layout', e); }
}
function mountSidebarTidy(ctrl, s, show){
  if (!show || s.collapsed || !s.panelList) return;
  const row = makeEl('div', 'dx-tidy-row dx-owned' + (isEditing(ctrl, 'sidebar') ? ' dx-tools' : '')); row.setAttribute('data-dx-tidy', isEditing(ctrl, 'sidebar') ? 'tools' : 'button');
  if (!isEditing(ctrl, 'sidebar')) {
    const b = makeEl('button', 'dx-tidy-btn'); b.type = 'button'; b.title = t('tidyHint'); b.setAttribute('aria-label', t('tidyLabel')); b.innerHTML = svg(PENCIL, 'dx-svg'); b.appendChild(makeEl('span', 'dx-tidy-text', t('tidyLabel')));
    b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleEditFrom(ctrl, 'sidebar'); });
    b.addEventListener('contextmenu', function(e){ e.stopPropagation(); });
    b.addEventListener('dragstart', function(e){ e.preventDefault(); e.stopPropagation(); });
    row.appendChild(b); recordOwned(ctrl, row); s.panelList.insertBefore(row, s.panelList.firstChild); ctrl.sidebarTrigger = b; return;
  }
  row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', t('toolsLabel'));
  const sel = makeEl('select', 'dx-tool-select'); sel.title = t('toolbarLayouts'); sel.setAttribute('aria-label', t('toolbarLayouts'));
  for (const l of ctrl.state.layouts) { const o = makeEl('option', '', l.name); o.value = l.id; if (l.id === ctrl.state.current.sidebar) o.selected = true; sel.appendChild(o); }
  sel.addEventListener('change', function(){ switchLayoutFromTools(ctrl, sel.value); });
  row.appendChild(sel);
  const add = makeEl('button', 'dx-tool-btn'); add.type = 'button'; add.title = t('toolbarNewDrawer'); add.setAttribute('aria-label', t('toolbarNewDrawer')); add.innerHTML = svg(ICONS.folder, 'dx-svg'); add.appendChild(makeEl('span', '', t('toolbarNewDrawer'))); add.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); openDrawerDialog(ctrl, 'sidebar'); });
  const historyBtn = function(kind, icon, labelKey, hintKey){ const b = makeEl('button', 'dx-tool-btn dx-tool-icon'); b.type = 'button'; b.title = t(hintKey); b.setAttribute('aria-label', t(labelKey)); b.setAttribute('data-dx-history', kind); b.innerHTML = svg(icon, 'dx-svg'); b.disabled = kind === 'undo' ? !canUndo(ctrl) : !canRedo(ctrl); b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); if (kind === 'undo') undoStep(ctrl); else redoStep(ctrl); }); return b; };
row.appendChild(add); row.appendChild(historyBtn('undo', UNDO, 'historyUndo', 'historyUndoHint')); row.appendChild(historyBtn('redo', REDO, 'historyRedo', 'historyRedoHint')); recordOwned(ctrl, row); s.panelList.insertBefore(row, s.panelList.firstChild); ctrl.sidebarTools = row;
}
function syncFinishStatus(ctrl, region, bar){
  if (!bar) return;
  const status = bar.querySelector('.dx-finish-status');
  if (!status) return;
  const dirty = !!sessionOf(ctrl, region).dirty;
  status.textContent = t(dirty ? 'unsavedMark' : 'editingMark');
  if (dirty) status.setAttribute('data-dirty', 'true'); else status.removeAttribute('data-dirty');
}
function makeFinishBar(ctrl, region, extra){
  const bar = makeEl('div', 'dx-finish-bar dx-owned' + (extra ? ' ' + extra : ''));
  bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', t('finishBarLabel'));
  bar.appendChild(makeEl('span', 'dx-finish-status'));
  const cancel = makeEl('button', 'dx-btn ghost', t('cancel')); cancel.type = 'button'; cancel.setAttribute('data-dx-finish', 'cancel');
  cancel.addEventListener('click', function(){ guardLeave(ctrl, region).catch(function(e){ dxWarn('cancel draft', e); }); });
  const done = makeEl('button', 'dx-btn primary', t('finish')); done.type = 'button'; done.setAttribute('data-dx-finish', 'save');
  done.addEventListener('click', function(){ saveDraft(ctrl, region); });
  bar.appendChild(cancel); bar.appendChild(done); syncFinishStatus(ctrl, region, bar);
  return recordOwned(ctrl, bar);
}
function mountFinishBar(ctrl, s){
  if (!isEditing(ctrl, 'sidebar') || !s || !s.root) return;
  const kept = ctrl.finishBar;
  if (kept && kept.parentNode === s.root) { syncFinishStatus(ctrl, 'sidebar', kept); return; }
  const bar = makeFinishBar(ctrl, 'sidebar', ''); s.root.appendChild(bar); ctrl.finishBar = bar;
}
/* Settings gets its own finish bar at the bottom of its left column, so tidying started from the gear can be finished without leaving Settings. */
function mountSettingsFinishBar(ctrl, s){
  if (!isEditing(ctrl, 'settings') || !s || !s.ok || !s.nav) return;
  const kept = ctrl.settingsFinishBar;
  if (kept && kept.parentNode === s.nav) { syncFinishStatus(ctrl, 'settings', kept); return; }
  const bar = makeFinishBar(ctrl, 'settings', 'dx-settings-finish'); s.nav.appendChild(bar); ctrl.settingsFinishBar = bar;
}
function applySidebarNative(ctrl){
  const s = ctrl.sidebar; if (!s || !s.root) return; const master = ctrl.state.master;
  if (!master || !s.ok) return;
  const root = s.root;
  const arr = arrangementOf(working(ctrl, 'sidebar'), 'sidebar'); const seq = visualOrder(arr);
  const pristine = sidebarIsPristine(ctrl, arr, s);
  /* An untouched arrangement leaves every host box exactly as it is. Once something is hidden, sorted or put in a drawer, entries are ordered inside their own boxes only: the brand row, the new-session row, the scrolling middle and the pinned footer keep their place and their look. */
  const custom = !pristine;
  if (custom) root.setAttribute('data-dx-custom', 'true');
  const pos = { list: 0, logo: 0, new: 0, area: 0, footActions: 0, settings: 0 }; const seen = {}; const wrappers = new Map();
  for (const item of seq) {
    if (item.type === 'entry') {
      const m = s.map[item.id]; if (!m) continue; const node = m.node; seen[item.id] = true;
      if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', item.id); }
      if (item.drawer) node.setAttribute('data-dx-member', item.drawer.id); else node.removeAttribute('data-dx-member');
      node.setAttribute('data-dx-zone', entryZone(ctrl, 'sidebar', item.id));
      showNode(node);
      if (custom) {
        const zone = entryZone(ctrl, 'sidebar', item.id);
        pos[zone] += 1;
        const itemNode = zone === 'area' ? node : flexItemFor(zoneContainer(s, zone), node);
        if (itemNode && itemNode !== node) {
          const rec = wrappers.get(itemNode) || { count: 0, order: 0 };
          rec.count += 1; if (!rec.order || pos[zone] * 10 < rec.order) rec.order = pos[zone] * 10;
          wrappers.set(itemNode, rec);
        } else if (zone !== 'area') setOrder(node, pos[zone] * 10);
        indentNode(node, item.member ? (s.collapsed ? 4 : 22) : 0, item.member && !s.collapsed ? safeColor(item.drawer.color) : '');
      }
      node.removeAttribute('draggable');
    }
    else if (item.type === 'drawer') {
      const row = recordOwned(ctrl, makeDrawerRow(ctrl, 'sidebar', item.drawer)); pos.list += 1; setOrder(row, pos.list * 10); s.panelList.appendChild(row);
      if (isEditing(ctrl, 'sidebar') && item.drawer.expanded && item.drawer.members.length === 0) { const empty = recordOwned(ctrl, makeEl('div', 'dx-drawer-empty dx-owned dx-owned-region', t(isEditing(ctrl, 'sidebar') ? 'drawerEmptyHint' : 'drawerEmptyNormal'))); setOrder(empty, pos.list * 10 + 1); s.panelList.appendChild(empty); }
    }
  }
  if (custom) {
    /* One wrapper holding several entries cannot be split, so it keeps its natural place. */
    wrappers.forEach(function(rec, node){ if (rec.count === 1) { setOrder(node, rec.order); (ctrl.touchedWrappers = ctrl.touchedWrappers || []).push(node); } });
    for (const m of s.entries) { if (seen[m.id]) continue; const node = m.node; if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', m.id); } hideNode(node); node.setAttribute('data-dx-zone', entryZone(ctrl, 'sidebar', m.id)); node.removeAttribute('draggable'); indentNode(node, 0); }
    const hidden = arr.order.filter(function(id){ const m = arr.entries[id]; return m && m.hidden; });
    if (isEditing(ctrl, 'sidebar')) { const pile = recordOwned(ctrl, makeHiddenPile(ctrl, 'sidebar', hidden)); setOrder(pile, 2000000); s.panelList.appendChild(pile); }
  }
  mountSidebarTidy(ctrl, s, ctrl.state.gates.sidebar); mountFinishBar(ctrl, s);
}
function applySettingsNative(ctrl){
  const s = ctrl.settings; if (!s || !s.ok || !s.open) return; const master = ctrl.state.master; if (!master) return;
  const panel = s.panel, navList = s.navList; navList.classList.add('dx-settings-nav');
  const arr = arrangementOf(working(ctrl, 'settings'), 'settings'); const seq = visualOrder(arr); let pos = 0; const seen = {};
  for (const item of seq) {
    pos += 1; if (item.type === 'entry') { const m = s.map[item.id]; if (!m) continue; const node = m.node; seen[item.id] = true; if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', item.id); } if (item.drawer) node.setAttribute('data-dx-member', item.drawer.id); else node.removeAttribute('data-dx-member'); node.setAttribute('data-dx-zone', 'list'); setOrder(node, pos * 10); indentNode(node, item.member ? 22 : 0, item.member ? safeColor(item.drawer.color) : ''); if (m.own && !ctrl.state.gates.page) hideNode(node); else showNode(node); node.removeAttribute('draggable'); }
    else if (item.type === 'drawer') { const row = recordOwned(ctrl, makeDrawerRow(ctrl, 'settings', item.drawer)); setOrder(row, pos * 10); navList.appendChild(row); if (isEditing(ctrl, 'settings') && item.drawer.expanded && item.drawer.members.length === 0) { const empty = recordOwned(ctrl, makeEl('div', 'dx-drawer-empty dx-owned dx-owned-region', t(isEditing(ctrl, 'settings') ? 'drawerEmptyHint' : 'drawerEmptyNormal'))); setOrder(empty, pos * 10 + 1); navList.appendChild(empty); } }
  }
  for (const m of s.entries) { if (seen[m.id]) continue; const node = m.node; if (!ctrl.boundNative.has(node)) { ctrl.boundNative.add(node); node.setAttribute('data-dx-bound', 'entry'); node.setAttribute('data-dx-id', m.id); } setOrder(node, 1000000); hideNode(node); node.removeAttribute('draggable'); indentNode(node, 0); }
  const hidden = arr.order.filter(function(id){ const m = arr.entries[id]; return m && m.hidden; });
  if (isEditing(ctrl, 'settings')) { const pile = recordOwned(ctrl, makeHiddenPile(ctrl, 'settings', hidden)); setOrder(pile, 2000000); navList.appendChild(pile); }
  if (ctrl.state.gates.settings) { const gear = makeEl('button', 'dx-edit-trigger dx-gear-trigger'); gear.type = 'button'; gear.title = isEditing(ctrl, 'settings') ? t('editActiveTitle') : t('settingsGearTitle'); gear.setAttribute('aria-label', gear.title); gear.setAttribute('data-active', String(!!isEditing(ctrl, 'settings'))); gear.innerHTML = svg(PENCIL, 'dx-svg'); gear.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleEditFrom(ctrl, 'settings'); }); recordOwned(ctrl, gear); s.actions.appendChild(gear); ctrl.settingsTrigger = gear; }
}
function renderAll(ctrl){
  if (ctrl.drag || ctrl.press) { try { cancelDrag(ctrl); } catch (_) {} }
  if (ctrl.disposed || ctrl.rendering) return; ctrl.rendering = true; try {
    if (ctrl.observer) ctrl.observer.disconnect();
    const c = collectNative(ctrl);
    const changedSidebar = reconcileRegion(ctrl, 'sidebar', c.sidebar); const changedSettings = reconcileRegion(ctrl, 'settings', c.settings);
    const fixed = normalizeZones(ctrl, 'sidebar', c.sidebar);
    /* A newly found entry goes into the draft of a region that is being tidied, so only a region that is not being tidied is saved right away. */
    const settled = (changedSidebar && !isEditing(ctrl, 'sidebar')) || (changedSettings && !isEditing(ctrl, 'settings')) || (fixed && !isEditing(ctrl, 'sidebar'));
    if (settled) { saveState(ctrl.state); ctrl.needsConfigRefresh = true; }
    clearNativeProps(ctrl); captureHostWidth(ctrl); applySidebarNative(ctrl); applyWidth(ctrl); applySettingsNative(ctrl); syncEditingClass(ctrl);
    if (fixed) showToast(ctrl, t('zoneDrawerFixed'));
    mountFinishBar(ctrl, ctrl.sidebar); mountSettingsFinishBar(ctrl, ctrl.settings); updateConfigPage(ctrl);
  } catch (e) { dxWarn('render', e); } finally { ctrl.rendering = false; observeHost(ctrl); watchHostGrid(ctrl, ctrl.sidebar); }
}


/* Undo / redo. A region step carries one arrangement (sidebar or settings) plus the widths; a state step carries the whole saved state (layouts, imports). Every step remembers what it was called, so the toast can say what was undone. */
const HISTORY_LIMIT = 50;
function historyOf(ctrl){ if (!ctrl.history) ctrl.history = { undo: [], redo: [], depth: 0 }; return ctrl.history; }
function snapshotOf(state, region){ const l = activeLayout(state, region) || {}; return { arr: clone(l[region] || { order: [], entries: {}, drawers: [] }), lw: l.width === undefined ? null : l.width, gw: state.globalWidth === undefined ? null : state.globalWidth }; }
function regionSnapshot(ctrl, region){ return snapshotOf(working(ctrl, region), region); }
function snapshotSame(a, b){ try { return JSON.stringify(a) === JSON.stringify(b); } catch (_) { return false; } }
function historyClear(ctrl){ const h = historyOf(ctrl); h.undo = []; h.redo = []; }
function historyPush(ctrl, entry){ const h = historyOf(ctrl); h.undo.push(entry); while (h.undo.length > HISTORY_LIMIT) h.undo.shift(); h.redo = []; return entry; }
function recordRegionStep(ctrl, region, label, before){
  if (!before) return null; const after = regionSnapshot(ctrl, region); if (snapshotSame(before, after)) return null;
  return historyPush(ctrl, { kind: 'region', region: region, label: label, before: before, after: after, serial: sessionOf(ctrl, region).serial || 0 });
}
function recordStateStep(ctrl, label, before){
  if (!before) return null; const after = clone(ctrl.state); if (snapshotSame(before, after)) return null;
  return historyPush(ctrl, { kind: 'state', label: label, before: before, after: after });
}
function canUndo(ctrl){ return historyOf(ctrl).undo.length > 0; }
function canRedo(ctrl){ return historyOf(ctrl).redo.length > 0; }
/* Steps taken inside a draft belong to that draft. Once the draft is thrown away they would undo a change nobody made, so they go with it. */
function historyDropSession(ctrl, region, serial){
  if (!serial) return; const h = historyOf(ctrl);
  const keep = function(e){ return !(e.kind === 'region' && e.region === region && e.serial === serial); };
  h.undo = h.undo.filter(keep); h.redo = h.redo.filter(keep);
}
function applyRegionSnap(ctrl, region, snap){
  const ses = sessionOf(ctrl, region); const ws = working(ctrl, region); const l = activeLayout(ws, region); if (!l) return;
  l[region] = clone(snap.arr); l.width = snap.lw; ws.globalWidth = snap.gw;
  if (ses.on && ses.draft) { ses.dirty = !snapshotSame(regionSnapshot(ctrl, region), snapshotOf(ctrl.state, region)); syncDirtyMark(ctrl, region); } else saveState(ctrl.state);
}
function applyStateSnap(ctrl, snap){
  ctrl.state = normalizeState(clone(snap));
  for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (ses.on && ses.draft) { ses.draft = clone(ctrl.state); ses.dirty = false; } }
  saveState(ctrl.state);
}
function undoStep(ctrl){
  if (ctrl.disposed) return false; const h = historyOf(ctrl); const e = h.undo.pop(); if (!e) return false;
  try { if (e.kind === 'region') applyRegionSnap(ctrl, e.region, e.before); else applyStateSnap(ctrl, e.before); h.redo.push(e); renderAll(ctrl); showToast(ctrl, t('histUndone', { what: e.label }), { notice: true }); return true; }
  catch (err) { h.undo.push(e); try { dxWarn('undo', err); } catch (_) {} return false; }
}
function redoStep(ctrl){
  if (ctrl.disposed) return false; const h = historyOf(ctrl); const e = h.redo.pop(); if (!e) return false;
  try { if (e.kind === 'region') applyRegionSnap(ctrl, e.region, e.after); else applyStateSnap(ctrl, e.after); h.undo.push(e); renderAll(ctrl); showToast(ctrl, t('histRedone', { what: e.label }), { notice: true }); return true; }
  catch (err) { h.redo.push(e); try { dxWarn('redo', err); } catch (_) {} return false; }
}


/* Interaction layer: toasts, menus, draft lifecycle, drawers, drag/drop and width. */
function toastStackOf(ctrl){
  if (ctrl.toastStack && ctrl.toastStack.parentNode) return ctrl.toastStack;
  const stack = makeEl('div', 'dx-toast-stack dx-owned');
  /* Windows draws its own title bar over the top of the window, so the stack starts right below it. */
  const bar = document.querySelector('[data-windows-titlebar]');
  if (bar) { let h = 0; try { h = parseFloat(window.getComputedStyle(bar).getPropertyValue('--dsh-windows-titlebar-height')) || 0; } catch (_) {} if (h > 0) stack.style.top = (h + 14) + 'px'; }
  document.body.appendChild(stack); ctrl.toastStack = stack; ctrl.toasts = ctrl.toasts || []; return stack;
}
function showToast(ctrl, message, options){
  options = options || {}; const stack = toastStackOf(ctrl); const list = ctrl.toasts || (ctrl.toasts = []);
  const el = makeEl('div', 'dx-toast'); el.setAttribute('role', 'status');
  const ic = makeEl('span', 'dx-toast-icon'); ic.innerHTML = svg(options.icon || INFO, 'dx-svg'); el.appendChild(ic);
  el.appendChild(makeEl('span', 'dx-toast-text', message));
  const close = makeEl('button', 'dx-toast-close'); close.type = 'button'; close.title = t('toastClose'); close.setAttribute('aria-label', t('toastClose')); close.innerHTML = svg(CLOSE, 'dx-svg'); el.appendChild(close);
  /* Every toast keeps its own clock: hovering pauses it, leaving resumes it, and only the newest four stay. */
  const entry = { el: el, left: options.duration || (options.actionLabel ? 8000 : 5000), timer: null, started: 0, hasAction: false, born: Date.now(), notice: !!options.notice, dismiss: null, addAction: null };
  function dismiss(){ if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; } if (el.parentNode) el.parentNode.removeChild(el); const i = list.indexOf(entry); if (i >= 0) list.splice(i, 1); if (ctrl.toastEl === el) ctrl.toastEl = null; if (ctrl.toastLast === entry) ctrl.toastLast = null; }
  function arm(){ if (entry.timer) clearTimeout(entry.timer); if (entry.left <= 0) { dismiss(); return; } entry.started = Date.now(); entry.timer = setTimeout(function(){ entry.left -= Date.now() - entry.started; if (entry.left <= 0) dismiss(); else arm(); }, entry.left); }
  function pause(){ if (!entry.timer) return; clearTimeout(entry.timer); entry.timer = null; entry.left -= Date.now() - entry.started; }
  function addAction(label, fn){ if (entry.hasAction) return; entry.hasAction = true; const b = makeEl('button', 'dx-toast-action', label); b.type = 'button'; b.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dismiss(); fn(); }); el.insertBefore(b, close); }
  entry.dismiss = dismiss; entry.addAction = addAction;
  close.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); dismiss(); });
  el.addEventListener('pointerenter', pause); el.addEventListener('pointerleave', arm);
  if (options.actionLabel && typeof options.onAction === 'function') addAction(options.actionLabel, options.onAction);
  while (list.length >= 4) list[0].dismiss();
  stack.insertBefore(el, stack.firstChild); list.push(entry); ctrl.toastEl = el; ctrl.toastLast = entry; arm();
  return el;
}
/* A recorded step gets its undo button on the toast the action just showed, so one action never produces two toasts. */
function noteStep(ctrl, entry, quiet){
  if (!entry) return; const last = ctrl.toastLast;
  if (last && !last.hasAction && !last.notice && last.el && last.el.parentNode && (Date.now() - last.born) < 400) { last.addAction(t('undo'), function(){ undoStep(ctrl); }); return; }
  if (quiet) return; showToast(ctrl, entry.label, { actionLabel: t('undo'), onAction: function(){ undoStep(ctrl); } });
}
function regionStep(ctrl, region, label, run){
  const before = regionSnapshot(ctrl, region); const r = run();
  const done = function(){ noteStep(ctrl, recordRegionStep(ctrl, region, label, before), isEditing(ctrl, region)); return r; };
  if (r && typeof r.then === 'function') return r.then(done); return done();
}
function syncDirtyMark(ctrl, region){ syncFinishStatus(ctrl, region, region === 'settings' ? ctrl.settingsFinishBar : ctrl.finishBar); }
function markDirty(ctrl, region){ const ses = sessionOf(ctrl, region); if (ses.on) { ses.dirty = true; syncDirtyMark(ctrl, region); } }
function persistWorking(ctrl, region){ if (!isEditing(ctrl, region)) saveState(ctrl.state); }
function applyWorkingChange(ctrl, region, dirty){ if (dirty) markDirty(ctrl, region); persistWorking(ctrl, region); renderAll(ctrl); }
function undoSnapshot(ctrl, snapshot){ if (ctrl.disposed) return; ctrl.state = normalizeState(clone(snapshot)); saveState(ctrl.state); renderAll(ctrl); }
function setEntryHidden(ctrl, region, id, hide){
  if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; if (!m || m.pinned) return; if (!!m.hidden === !!hide) return;
  const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry');
  regionStep(ctrl, region, t(hide ? 'histHide' : 'histShow', { name: label }), function(){ hideEntry(arr, id, hide); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t(hide ? 'toastHidden' : 'toastShown', { name: label })); });
}
function setDrawerExpanded(ctrl, region, drawerId, expanded){ if (!ctrl.state.master) return; const d = drawerById(arrangementOf(working(ctrl, region), region), drawerId); if (!d) return; if (d.expanded === !!expanded) return; d.expanded = !!expanded; applyWorkingChange(ctrl, region, isEditing(ctrl, region)); }
function dissolveDrawerAction(ctrl, region, drawerId){ if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const d = drawerById(arr, drawerId); if (!d) return; const name = d.name; regionStep(ctrl, region, t('histDissolve', { name: name }), function(){ dissolveDrawer(arr, drawerId); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastDrawerDissolved', { name: name })); }); }
async function openDrawerDialogInner(ctrl, region, drawerId, opts){
  opts = opts || {}; if (!ctrl.state.master) return; if (opts.entryId && !canJoinDrawer(ctrl, region, opts.entryId)) { showToast(ctrl, t('zoneNoDrawer')); return; } const ws = working(ctrl, region); const arr = arrangementOf(ws, region); const existing = drawerId ? drawerById(arr, drawerId) : null; if (drawerId && !existing) return;
  const result = await dialogDrawer(ctrl, { title: t(existing ? 'drawerEditTitle' : 'drawerNewTitle'), initial: existing || {name:'', icon:'folder', color:PALETTE[0]}, allowDissolve:!!existing, okLabel:t(existing ? 'drawerSave' : 'drawerCreate') });
  if (!result || ctrl.disposed) return; if (!ctrl.state.master) return; const w = working(ctrl, region); const a = arrangementOf(w, region);
  if (result.dissolve) { if (existing) { dissolveDrawer(a, drawerId); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastDrawerDissolved', {name:existing.name})); } return; }
  if (existing) { existing.name = uniqueDrawerName(a, result.name, existing.id); existing.icon = result.icon; existing.emoji = result.emoji || ''; existing.color = safeColor(result.color); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastDrawerUpdated', {name:existing.name})); return; }
  const d = createDrawerObject(a, {name:result.name, icon:result.icon, emoji:result.emoji, color:result.color, expanded:!ctrl.state.drawersStartClosed}); a.drawers.push(d); if (opts.entryId && a.entries[opts.entryId]) { const at = a.order.indexOf(opts.entryId); if (at >= 0) a.order.splice(at, 0, drawerToken(d.id)); else a.order.push(drawerToken(d.id)); putEntryInDrawer(a, opts.entryId, d.id); } else a.order.push(drawerToken(d.id)); applyWorkingChange(ctrl, region, true);
  if (!isEditing(ctrl, region) && opts.entryId) { const label = (ctrl[region].map[opts.entryId] || {}).label || t('unnamedEntry'); showToast(ctrl, t('toastPutDrawer', {name:label, drawer:d.name})); }
}
async function openDrawerDialog(ctrl, region, drawerId, opts){
  opts = opts || {}; if (!ctrl.state.master) return;
  const before = regionSnapshot(ctrl, region); const ex = drawerId ? drawerById(arrangementOf(working(ctrl, region), region), drawerId) : null; const name0 = ex ? ex.name : ''; const entryLabel = opts.entryId ? ((ctrl[region].map[opts.entryId] || {}).label || t('unnamedEntry')) : '';
  await openDrawerDialogInner(ctrl, region, drawerId, opts);
  if (ctrl.disposed) return;
  const label = drawerId ? t('histDrawerLook', { name: name0 }) : (opts.entryId ? t('histIntoDrawer', { name: entryLabel }) : t('histNewDrawer'));
  noteStep(ctrl, recordRegionStep(ctrl, region, label, before), true);
}
function putEntryInDrawerAction(ctrl, region, id, drawerId){ if (!ctrl.state.master) return; if (!canJoinDrawer(ctrl, region, id)) { showToast(ctrl, t('zoneNoDrawer')); return; } const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; const d = drawerById(arr, drawerId); if (!m || !d || m.pinned) return; const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry'); const dname = d.name; regionStep(ctrl, region, t('histIntoDrawer', { name: label }), function(){ putEntryInDrawer(arr, id, drawerId); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastPutDrawer', { name: label, drawer: dname })); }); }
function takeOutDrawerAction(ctrl, region, id){ if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; if (!m || !m.drawer) return; const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry'); regionStep(ctrl, region, t('histTakeOut', { name: label }), function(){ removeEntryFromDrawer(arr, id); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t('toastTakeOut', { name: label })); }); }
function togglePinAction(ctrl, region, id, pin){ if (!ctrl.state.master) return; const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; if (!m) return; const label = (ctrl[region].map[id] || {}).label || t('unnamedEntry'); regionStep(ctrl, region, t(pin ? 'histPin' : 'histUnpin', { name: label }), function(){ if (pin) pinEntry(arr, id); else unpinEntry(arr, id); applyWorkingChange(ctrl, region, true); if (!isEditing(ctrl, region)) showToast(ctrl, t(pin ? 'toastPinned' : 'toastUnpinned', { name: label }), { duration: 3500 }); }); }
function menuItemsOf(menu){ return Array.prototype.slice.call(menu.children).filter(function(c){ return c.classList.contains('dx-menu-item'); }); }
function setActiveItem(menu, item){ for (const it of menuItemsOf(menu)) it.classList.toggle('dx-active', it === item); }
function makeMenuItem(menu, label, glyphHtml, onClick, opts){
  opts = opts || {};
  const b = makeEl('button', 'dx-menu-item' + (opts.danger ? ' danger' : ''));
  b.type = 'button'; b.setAttribute('role', 'menuitem');
  if (opts.disabled) b.setAttribute('aria-disabled', 'true');
  if (opts.title) b.title = opts.title;
  const g = makeEl('span', 'dx-menu-glyph'); if (glyphHtml) g.innerHTML = glyphHtml; b.appendChild(g);
  b.appendChild(makeEl('span', 'dx-menu-label', label));
  if (opts.key) b.appendChild(makeEl('span', 'dx-menu-key', opts.key));
  if (opts.submenu) { b.classList.add('dx-menu-has-sub'); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); const a = makeEl('span', 'dx-menu-arrow'); a.innerHTML = svg(CHEVRON); b.appendChild(a); b.__dxSub = opts.submenu; }
  b.addEventListener('pointerenter', function(){ hoverMenuItem(b); });
  if (!opts.disabled) b.addEventListener('click', function(e){ e.preventDefault(); if (b.__dxSub) { openSubmenu(b); return; } ctrlCloseMenuFor(b); if (onClick) onClick(e); });
  menu.appendChild(b); return b;
}
function ctrlCloseMenuFor(node){ const menu = node.closest('.dx-menu'); const ctrl = menu && menu.__dxCtrl; if (ctrl) ctrl.closeMenu(); }
function closeSubmenu(ctrl, keepParent){
  const sub = ctrl.menuSub; if (!sub) return;
  if (sub.parentNode) sub.parentNode.removeChild(sub); ctrl.menuSub = null;
  const parent = ctrl.menuSubParent; ctrl.menuSubParent = null;
  if (parent) { parent.setAttribute('aria-expanded', 'false'); parent.classList.remove('dx-open'); }
  if (keepParent && parent && ctrl.menuEl) setActiveItem(ctrl.menuEl, parent);
}
function openSubmenu(item){
  const menu = item.closest('.dx-menu'); const ctrl = menu && menu.__dxCtrl; if (!ctrl || typeof item.__dxSub !== 'function') return;
  if (ctrl.menuSubParent === item) return;
  closeSubmenu(ctrl, false);
  const sub = makeEl('div', 'dx-menu dx-submenu'); sub.setAttribute('role', 'menu'); sub.__dxCtrl = ctrl;
  item.__dxSub(sub);
  const items = menuItemsOf(sub); if (!items.length) return;
  document.body.appendChild(sub);
  const r = item.getBoundingClientRect(); const m = menu.getBoundingClientRect(); const sr = sub.getBoundingClientRect();
  let left = m.right + 4; if (left + sr.width > window.innerWidth - 8) left = Math.max(8, m.left - sr.width - 4);
  const top = Math.max(8, Math.min(r.top, window.innerHeight - sr.height - 8));
  sub.style.left = left + 'px'; sub.style.top = top + 'px';
  ctrl.menuSub = sub; ctrl.menuSubParent = item; item.setAttribute('aria-expanded', 'true'); item.classList.add('dx-open');
  setActiveItem(sub, items[0]);
}
function hoverMenuItem(b){
  const menu = b.closest('.dx-menu'); const ctrl = menu && menu.__dxCtrl; if (!ctrl || (menu !== ctrl.menuEl && menu !== ctrl.menuSub)) return;
  setActiveItem(menu, b);
  if (b.__dxSub) openSubmenu(b); else if (menu === ctrl.menuEl && ctrl.menuSub) closeSubmenu(ctrl, false);
}
function menuKeydown(ctrl, e){
  const k = e.key; const root = ctrl.menuEl; if (!root) return;
  if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (ctrl.menuSub) closeSubmenu(ctrl, true); else ctrl.closeMenu(); return; }
  if (k === 'Tab') { ctrl.closeMenu(); return; }
  if (k !== 'ArrowDown' && k !== 'ArrowUp' && k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'Enter' && k !== ' ' && k !== 'Home' && k !== 'End') return;
  const active = ctrl.menuSub || root; const items = menuItemsOf(active); if (!items.length) return;
  const cur = items.findIndex(function(it){ return it.classList.contains('dx-active'); });
  if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') {
    e.preventDefault(); e.stopPropagation();
    let next = cur;
    if (k === 'Home') next = 0; else if (k === 'End') next = items.length - 1;
    else if (cur < 0) next = k === 'ArrowDown' ? 0 : items.length - 1;
    else next = (cur + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    setActiveItem(active, items[next]); return;
  }
  if (cur < 0) return;
  const it = items[cur];
  if (k === 'ArrowRight') { if (it.__dxSub) { e.preventDefault(); e.stopPropagation(); openSubmenu(it); } return; }
  if (k === 'ArrowLeft') { if (ctrl.menuSub) { e.preventDefault(); e.stopPropagation(); closeSubmenu(ctrl, true); } return; }
  e.preventDefault(); e.stopPropagation();
  if (it.getAttribute('aria-disabled') === 'true') return;
  if (it.__dxSub) { openSubmenu(it); return; }
  it.click();
}
function placeMenu(ctrl, menu, x, y){
  menu.__dxCtrl = ctrl; ctrl.closeMenu(); ctrl.menuEl = menu; document.body.appendChild(menu);
  const r = menu.getBoundingClientRect(); let left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)); let top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8));
  menu.style.left = left + 'px'; menu.style.top = top + 'px';
  const first = menuItemsOf(menu)[0]; if (first) setActiveItem(menu, first);
  const outside = function(t){ return !menu.contains(t) && !(ctrl.menuSub && ctrl.menuSub.contains(t)); };
  const onDown = function(e){ if (outside(e.target)) ctrl.closeMenu(); };
  const onKey = function(e){ menuKeydown(ctrl, e); };
  const onBlur = function(){ ctrl.closeMenu(); };
  const onScroll = function(e){ if (outside(e.target)) ctrl.closeMenu(); };
  document.addEventListener('pointerdown', onDown, true); document.addEventListener('keydown', onKey, true); window.addEventListener('blur', onBlur); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', onBlur);
  ctrl.menuCleanup = function(){ document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey, true); window.removeEventListener('blur', onBlur); window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onBlur); };
}
function appendUndoItem(ctrl, menu){
  if (!canUndo(ctrl)) return;
  menu.appendChild(makeEl('div', 'dx-menu-sep'));
  makeMenuItem(menu, t('menuUndoLast'), svg(UNDO), function(){ undoStep(ctrl); }, { key: 'Ctrl+Z' });
}
function openEntryMenu(ctrl, region, id, x, y){
  const arr = arrangementOf(working(ctrl, region), region); const m = arr.entries[id]; const info = ctrl[region].map[id]; if (!m || !info) return;
  const menu = makeEl('div', 'dx-menu dx-root'); menu.setAttribute('role', 'menu'); menu.appendChild(makeEl('div', 'dx-menu-title', info.label));
  /* 位置 */
  if (m.pinned) makeMenuItem(menu, t('menuUnpin'), svg(UNLINK), function(){ togglePinAction(ctrl, region, id, false); });
  else makeMenuItem(menu, t('menuPin'), svg(ICONS.flag), function(){ togglePinAction(ctrl, region, id, true); });
  menu.appendChild(makeEl('div', 'dx-menu-sep'));
  /* 显示 */
  if (m.hidden) makeMenuItem(menu, t('menuShow'), svg(ICONS.spark), function(){ setEntryHidden(ctrl, region, id, false); });
  else if (m.pinned) { makeMenuItem(menu, t('menuHide'), svg(ICONS.box), null, { disabled: true, title: t('menuPinCannotHide') }); menu.appendChild(makeEl('div', 'dx-menu-hint', t('menuPinHint'))); }
  else makeMenuItem(menu, t('menuHide'), svg(ICONS.box), function(){ setEntryHidden(ctrl, region, id, true); });
  /* 分组 */
  if (m.drawer) { menu.appendChild(makeEl('div', 'dx-menu-sep')); makeMenuItem(menu, t('menuTakeOut'), svg(UNLINK), function(){ takeOutDrawerAction(ctrl, region, id); }); }
  else if (!m.pinned && canJoinDrawer(ctrl, region, id)) {
    menu.appendChild(makeEl('div', 'dx-menu-sep'));
    makeMenuItem(menu, t('menuIntoDrawer'), svg(ICONS.folder), null, { submenu: function(sub){
      for (const d of arr.drawers) { const sw = '<span class="dx-menu-swatch" style="--sw:' + safeColor(d.color) + '"></span>'; makeMenuItem(sub, d.name, sw, function(){ putEntryInDrawerAction(ctrl, region, id, d.id); }); }
      if (arr.drawers.length) sub.appendChild(makeEl('div', 'dx-menu-sep'));
      makeMenuItem(sub, t('menuNewDrawer'), svg(PLUS), function(){ openDrawerDialog(ctrl, region, null, { entryId: id }); });
    } });
  }
  appendUndoItem(ctrl, menu);
  placeMenu(ctrl, menu, x, y);
}
function openDrawerMenu(ctrl, region, drawerId, x, y){ const d = drawerById(arrangementOf(working(ctrl, region), region), drawerId); if (!d) return; const menu = makeEl('div', 'dx-menu dx-root'); menu.setAttribute('role', 'menu'); menu.appendChild(makeEl('div', 'dx-menu-title', d.name)); makeMenuItem(menu, t('menuEditAppearance'), svg(PENCIL), function(){ openDrawerDialog(ctrl, region, drawerId); }); makeMenuItem(menu, t('menuDissolve'), svg(UNLINK), function(){ dissolveDrawerAction(ctrl, region, drawerId); }, { danger: true }); appendUndoItem(ctrl, menu); placeMenu(ctrl, menu, x, y); }
function startEdit(ctrl, region){ const ses = sessionOf(ctrl, region); ses.on = true; ses.draft = clone(ctrl.state); ses.dirty = false; ses.serial = (ctrl.historySeq = (ctrl.historySeq || 0) + 1); ctrl.hiddenOpen[region] = false; renderAll(ctrl); }
function cancelDrag(ctrl){ endDrag(ctrl, false); }
/* Pointer-driven drag. Native drag-and-drop leaned on the system drag loop, which felt frozen in the real window; every pointer event now does one hit test per frame and nothing else. */
function dragLabel(ctrl, d){
  try {
    if (d.type === 'drawer') { const dr = drawerById(arrangementOf(working(ctrl, d.region), d.region), d.id); return (dr && dr.name) || d.id; }
    const m = ctrl[d.region] && ctrl[d.region].map[d.id]; return (m && m.label) || d.id;
  } catch (_) { return d.id; }
}
function makeDragGhost(ctrl, d){
  const g = makeEl('div', 'dx-drag-ghost dx-owned'); g.setAttribute('aria-hidden', 'true'); g.textContent = dragLabel(ctrl, d);
  (document.body || document.documentElement).appendChild(g); return g;
}
function dragContainer(ctrl, region){ return region === 'sidebar' ? (ctrl.sidebar && ctrl.sidebar.root) : (ctrl.settings && ctrl.settings.navList); }
function resolveDrop(ctrl, d, raw, x, y){
  const el = raw && raw.closest ? raw.closest('[data-dx-bound]') : null; if (!el) return null;
  const container = dragContainer(ctrl, d.region); if (!container || !container.contains(el)) return null;
  const bound = el.getAttribute('data-dx-bound'); if (bound !== 'entry' && bound !== 'drawer') return null;
  if (el === d.node) return null;
  const tid = bound === 'entry' ? el.getAttribute('data-dx-id') : el.getAttribute('data-dx-drawer'); if (!tid || (d.type === 'entry' && bound === 'entry' && tid === d.id)) return null;
  const rect = el.getBoundingClientRect();
  /* Rows that run sideways (brand row, new-session row, footer actions, settings row) drop to the left or right; only the panel list can take an entry into something. */
  const zone = bound === 'entry' ? entryZone(ctrl, d.region, tid) : 'list'; const sideways = zone !== 'list' && zone !== 'area';
  const firstHalf = sideways ? x < rect.left + rect.width * 0.5 : y < rect.top + rect.height * 0.5;
  let pos = 'into';
  if (bound === 'drawer') pos = d.type === 'drawer' ? (firstHalf ? 'before' : 'after') : 'into';
  else if (d.type === 'drawer' || sideways) pos = firstHalf ? 'before' : 'after';
  else if (y < rect.top + rect.height * 0.33) pos = 'before'; else if (y > rect.bottom - rect.height * 0.33) pos = 'after';
  const arrNow = arrangementOf(working(ctrl, d.region), d.region), sourceNow = d.type === 'entry' ? arrNow.entries[d.id] : null, pinnedSource = !!(sourceNow && sourceNow.pinned);
  if (pinnedSource && bound !== 'entry') return null;
  if (bound === 'entry') { const targetNow = arrNow.entries[tid]; if (!targetNow) return null; if (pinnedSource) { if (!targetNow.pinned) return null; pos = firstHalf ? 'before' : 'after'; } else if (targetNow.pinned) return null; }
  let label = null;
  if (pos === 'into') { let dd = null; if (bound === 'drawer') dd = drawerById(arrNow, tid); else { const te = arrNow.entries[tid]; dd = te && te.drawer ? drawerById(arrNow, te.drawer) : null; } label = dd ? t('drawerDropHere', {name: dd.name}) : t('dropNewGroup'); }
  return { targetType: bound, targetId: tid, pos: pos, region: d.region, node: el, sideways: sideways, label: label };
}
function paintDrop(ctrl, drop){
  const prev = ctrl.drop;
  if (prev && prev.node && (!drop || prev.node !== drop.node)) clearDropClasses(prev.node);
  if (!drop) { ctrl.drop = null; return; }
  if (prev && prev.node === drop.node && prev.pos === drop.pos) { ctrl.drop = drop; return; }
  if (prev && prev.node === drop.node) clearDropClasses(prev.node);
  drop.node.classList.add(drop.pos === 'into' ? 'dx-drop-into' : drop.pos === 'before' ? (drop.sideways ? 'dx-drop-left' : 'dx-drop-before') : (drop.sideways ? 'dx-drop-right' : 'dx-drop-after'));
  if (drop.pos === 'into' && drop.label) drop.node.setAttribute('data-dx-drop-label', drop.label);
  ctrl.drop = drop;
}
function autoScroll(ctrl, d, pt){
  const box = d.region === 'sidebar' ? (ctrl.sidebar && (ctrl.sidebar.scrollArea || ctrl.sidebar.root)) : (ctrl.settings && ctrl.settings.navList); if (!box) return;
  const r = box.getBoundingClientRect(); if (!r || !r.height) return;
  const edge = 36; let step = 0;
  if (pt.y < r.top + edge) step = -Math.ceil((r.top + edge - pt.y) / edge * 14); else if (pt.y > r.bottom - edge) step = Math.ceil((pt.y - (r.bottom - edge)) / edge * 14);
  if (!step) return;
  try { const before = box.scrollTop; box.scrollTop = before + step; if (box.scrollTop === before && d.region === 'sidebar' && ctrl.sidebar && ctrl.sidebar.scrollArea && box !== ctrl.sidebar.scrollArea) ctrl.sidebar.scrollArea.scrollTop = before + step; } catch (_) {}
}
function dragFrame(ctrl){
  const d = ctrl.drag; if (!d) return;
  const pt = ctrl.dragPoint || { x: 0, y: 0 };
  if (ctrl.dragGhost) ctrl.dragGhost.style.transform = 'translate(' + (pt.x + 12) + 'px,' + (pt.y + 10) + 'px)';
  let raw = null; try { if (typeof document.elementFromPoint === 'function') raw = document.elementFromPoint(pt.x, pt.y); } catch (_) {}
  if (!raw) raw = ctrl.dragTarget || null;
  paintDrop(ctrl, resolveDrop(ctrl, d, raw, pt.x, pt.y));
  autoScroll(ctrl, d, pt);
}
function endDrag(ctrl, commit){
  const d = ctrl.drag;
  if (ctrl.dragRaf) { try { if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(ctrl.dragRaf); } catch (_) {} ctrl.dragRaf = 0; }
  ctrl.press = null; ctrl.dragTarget = null;
  if (!d) { ctrl.dragPoint = null; return; }
  if (commit) dragFrame(ctrl);
  const drop = ctrl.drop;
  paintDrop(ctrl, null); ctrl.drag = null; ctrl.dragPoint = null;
  if (d.node) { try { d.node.classList.remove('dx-dragging'); } catch (_) {} }
  if (ctrl.dragGhost && ctrl.dragGhost.parentNode) ctrl.dragGhost.parentNode.removeChild(ctrl.dragGhost); ctrl.dragGhost = null;
  try { document.body.classList.remove('dx-drag-active'); } catch (_) {}
  if (!commit) return;
  ctrl.swallowClick = true; try { window.setTimeout(function(){ ctrl.swallowClick = false; }, 400); } catch (_) {}
  if (drop && drop.region === d.region) performDrop(ctrl, d, drop);
}
function onPress(ctrl, e){
  if (!ctrl.state.master || e.button !== 0) return;
  const raw = e.target && e.target.closest ? e.target : null; if (!raw) return;
  if (raw.closest('.dx-finish-bar, .dx-tools, .dx-menu, .dx-mask, .dx-tidy-row, .dx-drag-ghost')) return;
  const el = raw.closest('[data-dx-bound]'); if (!el) return;
  const s = ctrl.sidebar; let region = null;
  if (s && s.root && s.root.contains(el)) region = 'sidebar'; else if (ctrl.settings && ctrl.settings.navList && ctrl.settings.navList.contains(el)) region = 'settings';
  if (!region || !isEditing(ctrl, region)) return;
  const bound = el.getAttribute('data-dx-bound'); const arr = arrangementOf(working(ctrl, region), region);
  if (bound === 'entry') { const id = el.getAttribute('data-dx-id'); if (!arr.entries[id]) return; if (entryZone(ctrl, region, id) === 'area') return; ctrl.press = { type: 'entry', id: id, region: region, node: el, x: e.clientX, y: e.clientY }; }
  else if (bound === 'drawer') { const id = el.getAttribute('data-dx-drawer'); if (!drawerById(arr, id)) return; ctrl.press = { type: 'drawer', id: id, region: region, node: el, x: e.clientX, y: e.clientY }; }
  else return;
  ctrl.swallowClick = false;
}
function onPointerMove(ctrl, e){
  const p = ctrl.press; if (!p) return;
  if (!ctrl.drag) {
    const dx = e.clientX - p.x, dy = e.clientY - p.y; if (dx * dx + dy * dy < 25) return;
    if (!p.node || !p.node.isConnected) { ctrl.press = null; return; }
    ctrl.drag = { type: p.type, id: p.id, region: p.region, node: p.node };
    p.node.classList.add('dx-dragging'); if (typeof ctrl.closeMenu === 'function') ctrl.closeMenu();
    ctrl.dragGhost = makeDragGhost(ctrl, ctrl.drag);
    try { document.body.classList.add('dx-drag-active'); } catch (_) {}
  }
  ctrl.dragPoint = { x: e.clientX, y: e.clientY }; ctrl.dragTarget = e.target || null;
  if (ctrl.dragRaf) return;
  try { ctrl.dragRaf = window.requestAnimationFrame(function(){ ctrl.dragRaf = 0; dragFrame(ctrl); }); } catch (_) { dragFrame(ctrl); }
}
function onPointerUp(ctrl, e){
  if (!ctrl.press) return;
  if (!ctrl.drag) { ctrl.press = null; return; }
  if (e && typeof e.clientX === 'number') { ctrl.dragPoint = { x: e.clientX, y: e.clientY }; ctrl.dragTarget = e.target || ctrl.dragTarget; }
  endDrag(ctrl, true);
}
function discardDraft(ctrl, region, silent){ const ses = sessionOf(ctrl, region); if (!ses.on) return; ctrl.closeMenu(); cancelDrag(ctrl); historyDropSession(ctrl, region, ses.serial); ses.on = false; ses.draft = null; ses.dirty = false; renderAll(ctrl); if (!silent) showToast(ctrl, t('toastDiscard'), {duration:4500}); }
function saveDraft(ctrl, region){
  const ses = sessionOf(ctrl, region); if (!ses.on || !ses.draft) return;
  ctrl.closeMenu(); cancelDrag(ctrl);
  /* Only this region's arrangement is written back, so the other side keeps whatever it has saved or is still drafting. */
  const s = clone(ctrl.state); const dl = activeLayout(ses.draft, region); const sl = activeLayout(s, region);
  if (dl && sl) {
    sl[region] = clone(normalizeArrangement(dl[region]));
    if (region === 'sidebar') { if (s.widthMode === 'global') s.globalWidth = clone(ses.draft.globalWidth); else sl.width = clone(dl.width); }
  }
  ctrl.state = normalizeState(s);
  ses.on = false; ses.draft = null; ses.dirty = false; saveState(ctrl.state); renderAll(ctrl);
  showToast(ctrl, t('toolbarSaved', {name: activeLayout(ctrl.state, region).name}), {duration:3800});
}
async function guardLeave(ctrl, region){
  const ses = sessionOf(ctrl, region); if (!ses.on) return true; if (!ses.dirty) { discardDraft(ctrl, region, true); return true; } if (!ctrl.state.askOnDiscard) { discardDraft(ctrl, region, true); return true; } ctrl.closeMenu();
  const name = activeLayout(ses.draft, region).name; const result = await dialogGuard(ctrl, name); if (!result || result.choice === 'stay') return false; if (result.noAsk) { ctrl.state.askOnDiscard = false; saveState(ctrl.state); } if (result.choice === 'save') saveDraft(ctrl, region); else discardDraft(ctrl, region, true); return true;
}
/* Layout-level changes (switching, renaming, importing, resets) touch both sides, so every open session is settled first. */
async function settleAll(ctrl){ for (const rg of REGIONS) { if (!isEditing(ctrl, rg)) continue; let ok = false; try { ok = await guardLeave(ctrl, rg); } catch (e) { dxWarn('settle', e); } if (!ok || ctrl.disposed) return false; } return true; }
function markGuideSeen(ctrl){ if (!ctrl || ctrl.disposed) return; ctrl.state.guideSeen = true; for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (ses && ses.draft) ses.draft.guideSeen = true; } saveState(ctrl.state); }
/* Seen once: the first press of a tidy button opens the three-step guide, and tidying starts when the guide closes. */
function toggleEditFrom(ctrl, origin){
  if (!ctrl.state.master) { dialogNotice(ctrl, t('nav'), t('masterOffEdit')); return; }
  if (isEditing(ctrl, origin)) return;
  if (ctrl.state.guideSeen === true) { startEdit(ctrl, origin); return; }
  if (ctrl.activeModal) return;
  dialogGuide(ctrl, { fromEdit: true }).then(function(){ if (ctrl.disposed) return; markGuideSeen(ctrl); if (ctrl.state.master && !isEditing(ctrl, origin) && !ctrl.activeModal) startEdit(ctrl, origin); }).catch(function(e){ dxWarn('guide', e); });
}
/* Settings page, backup tab: read the guide again without leaving the page. */
function replayGuideAction(ctrl){ if (!ctrl || ctrl.disposed || ctrl.activeModal) return; dialogGuide(ctrl, { fromEdit: false }).then(function(){ markGuideSeen(ctrl); }).catch(function(e){ dxWarn('guide', e); }); }
/* Width control. */
const HOST_GRID_STYLE_ID = 'dx-ui-organize-host-grid';
const HOST_FRAME_ATTR = 'data-dx-host-frame';
const HOST_FRAME_VALUE = 'dx-organize-custom';
const HOST_WIDTH_ATTR = 'data-dx-host-width';
function clearHostGrid(ctrl){
  /* Most users keep the host width. After the initial cleanup there is nothing to remove until a custom width is active. */
  if (ctrl.hostGridActive === false && !ctrl.gridStyle) return;
  ctrl.hostGridActive = false; ctrl.hostGridFrame = null;
  for (const node of Array.from(document.querySelectorAll('[' + HOST_FRAME_ATTR + '="' + HOST_FRAME_VALUE + '"]'))) { try { node.removeAttribute(HOST_FRAME_ATTR); } catch (_) {} }
  for (const node of Array.from(document.querySelectorAll('[' + HOST_WIDTH_ATTR + ']'))) { try { node.removeAttribute(HOST_WIDTH_ATTR); } catch (_) {} }
  const existing = document.getElementById(HOST_GRID_STYLE_ID); if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  ctrl.gridStyle = null;
}
/* The native frame template uses the sidebar track first. Copy its remaining tracks verbatim so the main and right columns retain the host's own responsive minimums. */
function applyHostSidebarTrack(ctrl, width, s){
  const frame = s && s.hostFrame;
  if (!frame || !frame.isConnected || frame.hasAttribute('data-sidebar-drawer')) { clearHostGrid(ctrl); return false; }
  const cols = splitHostColumns(frame.style.getPropertyValue('grid-template-columns') || frame.style.gridTemplateColumns);
  if (!cols) { clearHostGrid(ctrl); return false; }
  let sheet = ctrl.gridStyle;
  if (!sheet || !sheet.isConnected) { sheet = document.createElement('style'); sheet.id = HOST_GRID_STYLE_ID; (document.head || document.documentElement).appendChild(sheet); ctrl.gridStyle = sheet; }
  const w = Math.round(width), frameRule = '[' + HOST_FRAME_ATTR + '="' + HOST_FRAME_VALUE + '"]';
  const rule = frameRule + '{grid-template-columns:' + w + 'px ' + cols.rest + '!important;transition:none!important}'
    + frameRule + '>[data-side="sidebar"]{display:none!important}'
    + frameRule + ' [' + HOST_WIDTH_ATTR + ']{width:' + w + 'px!important}';
  if (sheet.textContent !== rule) sheet.textContent = rule;
  if (frame.getAttribute(HOST_FRAME_ATTR) !== HOST_FRAME_VALUE) frame.setAttribute(HOST_FRAME_ATTR, HOST_FRAME_VALUE);
  s.root.setAttribute(HOST_WIDTH_ATTR, 'active');
  ctrl.hostGridFrame = frame; ctrl.hostGridActive = true;
  return true;
}
/* Watch only native frame attributes. Our grid lives in a stylesheet, so writing it cannot feed this observer. */
function watchHostGrid(ctrl, s){
  const frame = s && s.root ? s.hostFrame : null, root = s && s.root ? s.root : null, legacy = s && s.prefix === 'wtg9ga';
  if (ctrl.hostGridObserved === frame && ctrl.hostGridRootObserved === root) return;
  if (ctrl.gridObserver) { try { ctrl.gridObserver.disconnect(); } catch (_) {} }
  ctrl.hostGridObserved = frame || null; ctrl.hostGridRootObserved = root || null;
  if ((!frame && (!root || legacy)) || typeof MutationObserver === 'undefined') return;
  if (!ctrl.gridObserver) ctrl.gridObserver = new MutationObserver(function(){ if (!ctrl.disposed) scheduleRender(ctrl); });
  try {
    /* A native rightbar/window change rewrites the frame tracks; React may also replace the docked root or rewrite its inline width and collapsed class. Only observe the attributes this plugin does not author, and ignore our own pending render to avoid feedback. */
    if (frame) ctrl.gridObserver.observe(frame, { attributes: true, attributeFilter: ['style', 'data-sidebar-drawer'] });
    if (root && !legacy && root !== frame) ctrl.gridObserver.observe(root, { attributes: true, attributeFilter: ['style', 'class', 'role'] });
  } catch (_) {}
}
/* On a narrow window the host presents the sidebar as an overlay. Release our inline override so its own column width governs the drawer; the saved preference stays ready for the docked sidebar. */
function releaseDrawerWidth(ctrl, root){
  if (!root) return;
  if (ctrl.positionChanged) { root.style.removeProperty('position'); ctrl.positionChanged = false; }
  if (root.style.getPropertyPriority('width') === 'important') {
    const raw = root.parentElement && root.parentElement.style.getPropertyValue('width');
    if (raw) root.style.setProperty('width', raw, ''); else root.style.removeProperty('width');
  }
  if (!root.getAttribute('style')) root.removeAttribute('style');
  ctrl.effectiveWidth = ctrl.hostDefaultWidth || null;
}
function captureHostWidth(ctrl){
  if (ctrl.hostCaptured || !ctrl.sidebar || !ctrl.sidebar.root || !ctrl.sidebar.ok || ctrl.sidebar.collapsed) return;
  const root = ctrl.sidebar.root; const raw = root.style.getPropertyValue('width'); const rect = root.getBoundingClientRect();
  let n = parseFloat(raw); if (!isFinite(n) || n <= 0) n = Math.round(rect.width); if (!isFinite(n) || n <= 0) return;
  ctrl.hostRawWidth = raw || ''; ctrl.hostDefaultWidth = Math.round(n); ctrl.hostCaptured = true;
}
function effectiveWidthSetting(ctrl){ const ws = working(ctrl, 'sidebar'); if (ws.widthMode === 'global') return typeof ws.globalWidth === 'number' ? ws.globalWidth : null; const l = activeLayout(ws, 'sidebar'); return l && typeof l.width === 'number' ? l.width : null; }
function restoreNativeWidth(ctrl){
  clearHostGrid(ctrl);
  const s = ctrl.sidebar; if (!s || !s.root) return; const root = s.root;
  if (s.drawer) { releaseDrawerWidth(ctrl, root); return; }
  root.style.removeProperty('width'); if (ctrl.hostRawWidth) root.style.setProperty('width', ctrl.hostRawWidth, '');
  if (ctrl.positionChanged) { root.style.removeProperty('position'); ctrl.positionChanged = false; }
  if (!root.getAttribute('style')) root.removeAttribute('style');
  ctrl.effectiveWidth = ctrl.hostDefaultWidth || null;
}
function ensureResizeHandle(ctrl){
  const s = ctrl.sidebar, root = s.root;
  if (!ctrl.resizeHandle || ctrl.handleRoot !== root) {
    if (ctrl.resizeHandle && ctrl.resizeHandle.parentNode) ctrl.resizeHandle.parentNode.removeChild(ctrl.resizeHandle);
    const h = makeEl('div', 'dx-resize-handle'); h.title = t('dragTitle'); h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', 'vertical'); h.setAttribute('aria-label', t('dragTitle')); h.addEventListener('pointerdown', function(e){ beginWidthDrag(ctrl, e); });
    h.addEventListener('dblclick', function(e){ e.preventDefault(); e.stopPropagation(); resetWidthToHost(ctrl); }); h.addEventListener('contextmenu', function(e){ e.stopPropagation(); });
    const bub = makeEl('span', 'dx-resize-bubble'); bub.setAttribute('aria-hidden', 'true'); h.appendChild(bub); ctrl.resizeBubble = bub; ctrl.resizeHandle = h; ctrl.handleRoot = root;
  }
  if (ctrl.resizeHandle.parentNode !== root) root.appendChild(ctrl.resizeHandle);
  ctrl.resizeHandle.classList.toggle('dx-collapsed-handle', !!s.collapsed);
  /* The target sidebar column clips overflow; keep the hit strip and its visible cue inside the root's right edge. */
  ctrl.resizeHandle.classList.toggle('dx-inside-handle', !!s.hostFrame);
  try { if (window.getComputedStyle(root).position === 'static') { root.style.setProperty('position', 'relative'); ctrl.positionChanged = true; } } catch (_) {}
}
function removeResizeHandle(ctrl){ if (ctrl.resizeHandle && ctrl.resizeHandle.parentNode) ctrl.resizeHandle.parentNode.removeChild(ctrl.resizeHandle); ctrl.resizeHandle = null; ctrl.handleRoot = null; ctrl.resizeBubble = null; }
function applyWidth(ctrl){
  const s = ctrl.sidebar; if (!s || !s.root) return; const root = s.root;
  if (s.drawer) { removeResizeHandle(ctrl); clearHostGrid(ctrl); releaseDrawerWidth(ctrl, root); return; }
  if (!ctrl.state.master || !s.ok) { removeResizeHandle(ctrl); restoreNativeWidth(ctrl); return; }
  ensureResizeHandle(ctrl);
  if (s.collapsed) { clearHostGrid(ctrl); root.style.removeProperty('width'); ctrl.effectiveWidth = ctrl.hostDefaultWidth || null; return; }
  const value = effectiveWidthSetting(ctrl);
  if (typeof value === 'number') {
    const w = clamp(Math.round(value), 120, maxSidebarWidth(ctrl)); const v = w + 'px';
    applyHostSidebarTrack(ctrl, w, s);
    if (root.style.getPropertyValue('width') !== v || root.style.getPropertyPriority('width') !== 'important') root.style.setProperty('width', v, 'important');
    ctrl.effectiveWidth = w;
  } else {
    clearHostGrid(ctrl);
    if (ctrl.hostRawWidth) { if (root.style.getPropertyValue('width') !== ctrl.hostRawWidth || root.style.getPropertyPriority('width') !== '') root.style.setProperty('width', ctrl.hostRawWidth, ''); }
    else { root.style.removeProperty('width'); if (!root.getAttribute('style') && !ctrl.positionChanged) root.removeAttribute('style'); }
    ctrl.effectiveWidth = ctrl.hostDefaultWidth || null;
  }
}
function setCustomWidth(ctrl, value, fromDrag, beforeSnap){
  if (!ctrl.state.master) return;
  const v = clamp(Math.round(Number(value) || 120), 120, maxSidebarWidth(ctrl));
  const before = beforeSnap || (fromDrag ? null : regionSnapshot(ctrl, 'sidebar'));
  const ws = working(ctrl, 'sidebar');
  if (ws.widthMode === 'global') ws.globalWidth = v; else { const l = activeLayout(ws, 'sidebar'); if (l) l.width = v; }
  if (fromDrag) {
    /* Live preview: inline preview plus our own track rule, one write per frame. No storage write, no forced layout, no config rebuild; commit on pointerup. */
    ctrl.effectiveWidth = v; const root = ctrl.sidebar && ctrl.sidebar.root;
    if (root) { root.style.setProperty('width', v + 'px', 'important'); applyHostSidebarTrack(ctrl, v, ctrl.sidebar); }
    if (isEditing(ctrl, 'sidebar')) markDirty(ctrl, 'sidebar');
    return;
  }
  if (isEditing(ctrl, 'sidebar')) markDirty(ctrl, 'sidebar'); else saveState(ctrl.state);
  applyWidth(ctrl); refreshWidthUI(ctrl);
  noteStep(ctrl, recordRegionStep(ctrl, 'sidebar', t('histWidth'), before), isEditing(ctrl, 'sidebar'));
}
function resetWidthToHost(ctrl){ if (!ctrl.state.master) return; const before = regionSnapshot(ctrl, 'sidebar'); const ws = working(ctrl, 'sidebar'); if (ws.widthMode === 'global') ws.globalWidth = null; else { const l = activeLayout(ws, 'sidebar'); if (l) l.width = null; } applyWorkingChange(ctrl, 'sidebar', true); if (!isEditing(ctrl, 'sidebar')) showToast(ctrl, t('toastWidthRestored'), {duration:3500}); noteStep(ctrl, recordRegionStep(ctrl, 'sidebar', t('histWidthReset'), before), true); }
function cancelWidthDrag(ctrl){ if (typeof ctrl.widthDragCleanup === 'function') ctrl.widthDragCleanup(false); }
function beginWidthDrag(ctrl, e){
  if (!ctrl.state.master || !ctrl.sidebar || !ctrl.sidebar.root || ctrl.sidebar.collapsed || e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  const root = ctrl.sidebar.root, startX = e.clientX, startW = Math.round(root.getBoundingClientRect().width);
  const ws = working(ctrl, 'sidebar'), beforeLayout = activeLayout(ws, 'sidebar'), before = { global: ws.globalWidth, layout: beforeLayout ? beforeLayout.width : null }, snapBefore = regionSnapshot(ctrl, 'sidebar');
  if (ctrl.widthDragCleanup) ctrl.widthDragCleanup(false);
  if (ctrl.resizeHandle) ctrl.resizeHandle.classList.add('dx-resizing');
  document.body.style.cursor = 'col-resize';
  const bubble = ctrl.resizeBubble || (ctrl.resizeHandle && ctrl.resizeHandle.querySelector('.dx-resize-bubble'));
  const place = function(ev){ if (!bubble || !ev) return; bubble.style.left = (ev.clientX + 12) + 'px'; bubble.style.top = ev.clientY + 'px'; };
  if (bubble) { bubble.textContent = String(startW); place(e); }
  let pending = null, raf = 0, done = false;
  const paint = function(){ raf = 0; if (pending == null || done) return; setCustomWidth(ctrl, pending, true); if (bubble) bubble.textContent = String(Math.round(ctrl.effectiveWidth)); };
  const move = function(ev){ place(ev); pending = clamp(Math.round(startW + ev.clientX - startX), 120, maxSidebarWidth(ctrl)); if (!raf) { try { raf = window.requestAnimationFrame(paint); } catch (_) { paint(); } } };
  const cleanup = function(commit, reschedule){
    if (done) return; done = true;
    window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', cancel, true);
    if (raf) { try { if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(raf); } catch (_) {} raf = 0; }
    if (ctrl.resizeHandle) ctrl.resizeHandle.classList.remove('dx-resizing');
    document.body.style.cursor = ''; ctrl.widthDragging = false; ctrl.widthDragCleanup = null;
    if (commit) { if (pending != null) setCustomWidth(ctrl, pending, false, snapBefore); pending = null; }
    else { const w2 = working(ctrl, 'sidebar'); if (w2.widthMode === 'global') w2.globalWidth = before.global; else { const l2 = activeLayout(w2, 'sidebar'); if (l2) l2.width = before.layout; } try { applyWidth(ctrl); } catch (_) {} }
    if (reschedule && !ctrl.disposed) scheduleRender(ctrl);
  };
  const up = function(){ cleanup(true, true); };
  const cancel = function(){ cleanup(false, true); };
  ctrl.widthDragging = true; ctrl.widthDragCleanup = function(reschedule){ cleanup(false, !!reschedule); };
  window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', cancel, true);
}
/* Drag/drop is draft-only. Edge = reorder, middle of an entry = fold into a drawer. */
function bindInteractions(ctrl){
  ctrl.listeners = []; const add = function(target, type, fn, cap){ target.addEventListener(type, fn, cap); ctrl.listeners.push([target, type, fn, cap]); };
  add(document, 'pointerdown', function(e){ onPress(ctrl, e); }, true);
  add(window, 'pointermove', function(e){ onPointerMove(ctrl, e); }, true);
  add(window, 'pointerup', function(e){ onPointerUp(ctrl, e); }, true);
  add(window, 'pointercancel', function(){ endDrag(ctrl, false); }, true);
  add(window, 'blur', function(){ endDrag(ctrl, false); });
  add(document, 'dragstart', function(e){ if (ctrl.press || ctrl.drag) e.preventDefault(); }, true);
  add(document, 'selectstart', function(e){ if (ctrl.drag) e.preventDefault(); }, true);
  add(document, 'click', function(e){ if (!ctrl.swallowClick || !e.isTrusted) return; ctrl.swallowClick = false; e.preventDefault(); e.stopPropagation(); }, true);
  add(document, 'keydown', function(e){ if (e.key !== 'Escape' || (!ctrl.drag && !ctrl.press)) return; e.preventDefault(); e.stopImmediatePropagation(); endDrag(ctrl, false); }, true);
  add(document, 'contextmenu', function(e){ if (!ctrl.state.master) return; const el = e.target && e.target.closest ? e.target.closest('[data-dx-bound="entry"]') : null; if (!el) return; const s = ctrl.sidebar; let region = null; if (s && s.root && s.root.contains(el)) region = 'sidebar'; else if (ctrl.settings && ctrl.settings.navList && ctrl.settings.navList.contains(el)) region = 'settings'; if (!region) return; if (!isEditing(ctrl, region) && !ctrl.state.gates.context) return; const id = el.getAttribute('data-dx-id'); if (!id || !ctrl[region].map[id]) return; e.preventDefault(); e.stopPropagation(); openEntryMenu(ctrl, region, id, e.clientX, e.clientY); }, false);
  /* Cancel a dirty edit before the host's mask or close button can dismiss Settings. Both the pointer press and the following click must be blocked; otherwise React's onClick runs while our Save/Discard dialog is open. */
  const hostChrome = function(el, suffix){ const prefix = ctrl.settings && ctrl.settings.prefix; if (!prefix || !el || !el.closest) return null; const token = prefix + '_' + suffix; for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (n.classList && n.classList.contains(token)) return n; return null; };
  const interceptSettingsClose = function(e){ if (!isEditing(ctrl, 'settings') || !ctrl.state.master) return; const s = ctrl.settings; if (!s || !s.open || !s.panel) return; const el = e.target && e.target.closest ? e.target : null; if (!el) return; const overlay = hostChrome(el, 'overlay'); const closeBtn = hostChrome(el, 'close'); const outside = !!overlay && !s.panel.contains(el); const onCloseButton = !!closeBtn && s.panel.contains(closeBtn); if (!outside && !onCloseButton) return; e.preventDefault(); e.stopImmediatePropagation(); if (ctrl.activeModal || ctrl.leaveInterceptPending) return; ctrl.leaveInterceptPending = true; guardLeave(ctrl, 'settings').then(function(ok){ ctrl.leaveInterceptPending = false; if (!ok || ctrl.disposed) return; ctrl.requestSettingsClose = true; const now = ctrl.settings || {}; const p = now.panel; const btn = p && classNode(p, 'close', ctrl.settings && ctrl.settings.prefix); if (btn) btn.click(); else if (now.overlay) now.overlay.click(); }); };
  add(document, 'pointerdown', interceptSettingsClose, true); add(document, 'click', interceptSettingsClose, true);
  add(document, 'keydown', function(e){ if (e.key !== 'Escape' || ctrl.activeModal || ctrl.menuEl || !isEditing(ctrl, 'settings') || !ctrl.state.master) return; const s = ctrl.settings; if (!s || !s.open || !s.panel) return; e.preventDefault(); e.stopImmediatePropagation(); guardLeave(ctrl, 'settings').then(function(ok){ if (!ok || ctrl.disposed) return; ctrl.requestSettingsClose = true; const p = ctrl.settings && ctrl.settings.panel; const btn = p && classNode(p, 'close', ctrl.settings && ctrl.settings.prefix); if (btn) btn.click(); else if (s.overlay) s.overlay.click(); }); }, true);
  /* Ctrl/Cmd+Z undoes the last step, Ctrl+Y or Ctrl+Shift+Z brings it back. Typing inside a field keeps its own text undo, and an empty stack is left to the host. */
  add(document, 'keydown', function(e){ if (e.altKey || !(e.ctrlKey || e.metaKey) || ctrl.disposed || ctrl.activeModal || ctrl.menuEl) return; const k = String(e.key || '').toLowerCase(); const wantUndo = k === 'z' && !e.shiftKey; const wantRedo = k === 'y' || (k === 'z' && e.shiftKey); if (!wantUndo && !wantRedo) return; const el = e.target; if (el && el.closest && el.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) return; if (wantUndo ? !canUndo(ctrl) : !canRedo(ctrl)) return; e.preventDefault(); e.stopPropagation(); if (wantUndo) undoStep(ctrl); else redoStep(ctrl); }, true);
  add(window, 'resize', function(){ scheduleRender(ctrl); });
}
function performDropInner(ctrl, drag, drop){
  const region = drag.region; const arr = arrangementOf(working(ctrl, region), region); const source = drag.type === 'entry' ? arr.entries[drag.id] : null; if (drag.type === 'entry' && !source) return;
  /* Entries stay inside their own host box: the panel list, the brand row, the new-session row, the footer actions or the settings row. Only the panel list takes drawers. */
  if (drag.type === 'entry') {
    if (drop.targetType === 'drawer') { if (!canJoinDrawer(ctrl, region, drag.id)) { showToast(ctrl, t('zoneNoDrawer')); return; } }
    else if (drop.targetId === drag.id) return;
    else if (!canMoveNextTo(ctrl, region, drag.id, drop.targetId) || (drop.pos === 'into' && entryZone(ctrl, region, drag.id) !== 'list')) { showToast(ctrl, t('zoneNoMove')); return; }
  }
  else if (drop.targetType === 'entry' && entryZone(ctrl, region, drop.targetId) !== 'list') { showToast(ctrl, t('zoneNoMove')); return; }
/* Pinned entries may change places only with another pinned entry. They stay a front group; ordinary entries and drawers cannot land inside or ahead of it. */
  if (drag.type === 'entry' && source.pinned) { if (drop.targetType !== 'entry' || drop.pos === 'into') return; const pinTarget = arr.entries[drop.targetId]; if (!pinTarget || !pinTarget.pinned || drop.targetId === drag.id) return; insertTopToken(arr, drag.id, drop.targetId, drop.pos === 'after'); applyWorkingChange(ctrl, region, true); return; }
  if (drag.type === 'drawer') { const token = drawerToken(drag.id); let targetToken = null; if (drop.targetType === 'drawer') { if (drop.targetId === drag.id) return; targetToken = drawerToken(drop.targetId); } else targetToken = drop.targetId; insertTopToken(arr, token, targetToken, drop.pos === 'after'); applyWorkingChange(ctrl, region, true); return; }
  if (source.pinned) return;
  if (drop.targetType === 'drawer') { const d = drawerById(arr, drop.targetId); if (!d) return; if (drop.pos === 'into') putEntryInDrawer(arr, drag.id, d.id); else { removeEntryFromDrawer(arr, drag.id); insertTopToken(arr, drag.id, drawerToken(d.id), drop.pos === 'after'); } applyWorkingChange(ctrl, region, true); return; }
  const target = arr.entries[drop.targetId]; if (!target || drop.targetId === drag.id) return; if (target.pinned) return; const tDrawerId = target.drawer;
  if (drop.pos === 'into') { if (target.pinned) return; if (tDrawerId) { const td = drawerById(arr, tDrawerId); if (!td) return; if (source.drawer === tDrawerId) { return; } putEntryInDrawer(arr, drag.id, tDrawerId); } else { const p = dialogDrawer(ctrl, {title:t('dragNewDrawerTitle'), initial:{name:'', icon:'folder', color:PALETTE[0]}, okLabel:t('drawerCreate')}).then(function(res){ if (!res || ctrl.disposed || !isEditing(ctrl, region) || !ctrl.state.master) return; const a = arrangementOf(working(ctrl, region), region); const s = a.entries[drag.id], tg = a.entries[drop.targetId]; if (!s || !tg || s.pinned || tg.pinned || tg.drawer) return; const d = createDrawerObject(a, {name:res.name, icon:res.icon, emoji:res.emoji, color:res.color, expanded:!ctrl.state.drawersStartClosed}); a.drawers.push(d); const at = a.order.indexOf(drop.targetId); if (at >= 0) a.order.splice(at, 0, drawerToken(d.id)); else a.order.push(drawerToken(d.id)); putEntryInDrawer(a, drop.targetId, d.id); putEntryInDrawer(a, drag.id, d.id); applyWorkingChange(ctrl, region, true); }); return p; } applyWorkingChange(ctrl, region, true); return; }
  if (tDrawerId) { const td = drawerById(arr, tDrawerId); if (!td) return; if (source.drawer === tDrawerId) { td.members = td.members.filter(function(x){ return x !== drag.id; }); let idx = td.members.indexOf(drop.targetId); if (idx < 0) idx = td.members.length; if (drop.pos === 'after') idx += 1; td.members.splice(idx, 0, drag.id); applyWorkingChange(ctrl, region, true); return; } let idx = td.members.indexOf(drop.targetId); if (idx < 0) idx = td.members.length; if (drop.pos === 'after') idx += 1; putEntryInDrawer(arr, drag.id, tDrawerId, idx); applyWorkingChange(ctrl, region, true); return; }
  /* Reorder beside a regular visible entry. Taking a drawer member out also returns it to the top level. */ removeEntryFromDrawer(arr, drag.id); insertTopToken(arr, drag.id, drop.targetId, drop.pos === 'after'); applyWorkingChange(ctrl, region, true);
}

/* One drop is one step, whatever it turned into: a move, a group, or a new group after its dialog closed. */
function performDrop(ctrl, drag, drop){
  const region = drag.region; const before = regionSnapshot(ctrl, region);
  const done = function(v){ if (!ctrl.disposed) noteStep(ctrl, recordRegionStep(ctrl, region, t('histMove'), before), true); return v; };
  const r = performDropInner(ctrl, drag, drop);
  if (r && typeof r.then === 'function') return r.then(done);
  return done(r);
}


/* Named layouts, preferences, export/import. All async entry points catch their own errors. */
Object.assign(D, {
  habitTitle:["习惯","Behaviour"],
  drawersStartClosedTitle:["分组每次先收起来","Start groups collapsed"],
  drawersStartClosedDesc:["开着：每次打开界面或换一套布局，分组都先收起来，点一下才展开。关掉：记住每个分组上次是展开还是收起，下次原样恢复。","On: every time the interface opens or you switch layouts, groups start collapsed and open when you click them. Off: each group remembers whether it was expanded or collapsed and comes back the same way."],
  askTitle:["离开时先问我要不要保存","Ask me before leaving with unsaved changes"],
  askAgainDesc:["开着：改动还没保存就要离开时，会问一句「保存 / 不保存 / 继续整理」。关掉：不再询问，直接不保存。想改回来，把这个开关打开就行。","On: when you leave with unsaved changes, you are asked “Save / Don’t save / Keep tidying”. Off: no question is asked and the changes are discarded. Turn the switch on to ask again."],
  exportDone:["导出文件已生成，可在浏览器的下载列表中查看。","The export file was generated. You can find it in your browser’s downloads."],
  importFileLabel:["导入布局文件","Import layout file"],
  layoutsCurrentNote:["两边各换各的时候，两边可以用不同的布局。这里改哪一边，就只换哪一边。","When each side switches on its own, the two sides can use different layouts. Changing one selector here only switches that side."],
  widthCarryNote:["宽度会立即生效。整理时拖边界只改预览中的改动，保存后才写进布局。","The width applies right away. While tidying, dragging the edge only changes the preview; it is written to the layout when you save."],
  readFailedTitle:["文件读取失败","Could not read the file"]
});
function syncGlobalControls(ctrl){ for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (!ses.on || !ses.draft) continue; for (const k of ['master','gates','needsReenable','askOnDiscard','drawersStartClosed','futureNewEntries','widthMode']) ses.draft[k] = clone(ctrl.state[k]); } }
async function toggleMasterAction(ctrl, next){
  if (!next && anyEditing(ctrl)) { const ok = await settleAll(ctrl); if (!ok || ctrl.disposed) return; }
  ctrl.state.master = !!next; if (next) { ctrl.state.needsReenable = false; if (!anyGate(ctrl.state)) ctrl.state.gates.page = true; } syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl);
}
async function toggleGateAction(ctrl, key, next){
  if (!Object.prototype.hasOwnProperty.call(ctrl.state.gates, key)) return; const gates = clone(ctrl.state.gates); gates[key] = !!next; const any = gates.sidebar || gates.settings || gates.context || gates.page;
  if (!any && anyEditing(ctrl)) { const ok = await settleAll(ctrl); if (!ok || ctrl.disposed) return; }
  ctrl.state.gates = gates; let allOff = false;
  if (!any) { ctrl.state.master = false; ctrl.state.needsReenable = true; allOff = true; } else if (next && ctrl.state.needsReenable) { ctrl.state.master = true; ctrl.state.needsReenable = false; }
  syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); if (allOff) dialogNotice(ctrl, t('allOffTitle'), t('allOffBody'));
}
function toggleAskAction(ctrl,next){ ctrl.state.askOnDiscard = !!next; syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); }
function setDrawersStartClosedAction(ctrl,next){ ctrl.state.drawersStartClosed = !!next; if (next) { collapseDrawers(ctrl.state); for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); if (ses.draft) collapseDrawers(ses.draft); } } syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); }
function setFutureAction(ctrl,value){ ctrl.state.futureNewEntries = value === 'remember' ? 'remember' : 'show'; syncGlobalControls(ctrl); saveState(ctrl.state); renderAll(ctrl); }
function setWidthModeAction(ctrl,value){ ctrl.state.widthMode = value === 'global' ? 'global' : 'layout'; syncGlobalControls(ctrl); saveState(ctrl.state); applyWidth(ctrl); renderAll(ctrl); }
function newBlankLayoutObject(state, name, arrangementSide, arrangementSet){ return { id:uid('layout'), name:uniqueLayoutName(state, name), width:null, sidebar: clone(arrangementSide || newArrangement()), settings: clone(arrangementSet || newArrangement()) }; }
function snapshotCurrentLayout(ctrl, wantedName){ const s = ctrl.state; const sb = activeLayout(s, 'sidebar'), st = activeLayout(s, 'settings'); const w = sb && typeof sb.width === 'number' ? sb.width : null; return { id:uid('layout'), name:uniqueLayoutName(s, wantedName || t('defaultLayoutName')), width:w, sidebar:clone(sb.sidebar), settings:clone(st.settings) }; }
function mergeOrderedNewTokens(srcOrder, dstOrder, isNew){
  const original = Object.create(null); for (const tok of dstOrder) original[tok] = true;
  /* Existing target tokens are anchors. New tokens inherit their source order relative to those anchors. */
  const source = srcOrder.filter(function(tok){ return isNew(tok) || original[tok]; });
  const result = dstOrder.slice(); let i = 0;
  while (i < source.length) {
    if (!isNew(source[i])) { i += 1; continue; }
    const start = i; const run = [];
    while (i < source.length && isNew(source[i])) { run.push(source[i]); i += 1; }
    let nextAnchor = null, prevAnchor = null;
    for (let j = i; j < source.length; j += 1) { if (original[source[j]]) { nextAnchor = source[j]; break; } }
    for (let j = start - 1; j >= 0; j -= 1) { if (original[source[j]]) { prevAnchor = source[j]; break; } }
    if (nextAnchor !== null) { const at = result.indexOf(nextAnchor); if (at >= 0) { result.splice(at, 0, ...run); continue; } }
    if (prevAnchor !== null) { const at = result.indexOf(prevAnchor); if (at >= 0) { result.splice(at + 1, 0, ...run); continue; } }
    result.push(...run);
  }
  return result;
}
function mergeRemembered(srcRaw, dstRaw){
  const src = normalizeArrangement(srcRaw); const raw = clone(normalizeArrangement(dstRaw));
  const fresh = Object.create(null); let touched = false;
  for (const id of src.known) { if (raw.known.indexOf(id) >= 0) continue; touched = true; fresh[id] = true; raw.known.push(id); raw.entries[id] = clone(src.entries[id]); }
  if (!touched) return normalizeArrangement(dstRaw);
  const createdDrawers = Object.create(null);
  for (const sd of src.drawers) {
    const isThisFreshMember = function(id){ return !!fresh[id] && !!raw.entries[id] && raw.entries[id].drawer === sd.id; };
    const freshMembers = sd.members.filter(isThisFreshMember); if (!freshMembers.length) continue;
    let dd = raw.drawers.find(function(x){ return x.id === sd.id; });
    if (!dd) { dd = clone(sd); dd.members = []; raw.drawers.push(dd); createdDrawers[drawerToken(dd.id)] = true; dd.members = freshMembers.slice(); }
    else dd.members = mergeOrderedNewTokens(sd.members, dd.members, isThisFreshMember);
  }
  const isNewTop = function(tok){ return !!fresh[tok] || !!createdDrawers[tok]; };
  raw.order = mergeOrderedNewTokens(src.order, raw.order, isNewTop);
  return normalizeArrangement(raw);
}
function switchLayoutNow(ctrl, region, id){ const s = ctrl.state; const target = s.layouts.find(function(l){ return l.id === id; }); if (!target) return; const regions = s.mode === 'linked' ? ['sidebar','settings'] : [region]; for (const rg of regions) { const prevL = activeLayout(s, rg); if (prevL.id === target.id) continue; if (s.futureNewEntries === 'remember') target[rg] = mergeRemembered(prevL[rg], target[rg]); if (s.drawersStartClosed) for (const d of target[rg].drawers) d.expanded = false; s.current[rg] = target.id; } if (s.mode === 'linked') s.current.settings = target.id; saveState(s); renderAll(ctrl); }
async function switchLayoutAction(ctrl, region, id){ if (!anyEditing(ctrl) || await settleAll(ctrl)) { if (ctrl.disposed) return; switchLayoutNow(ctrl, region, id); } }
async function newBlankLayoutAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const name = await dialogPrompt(ctrl, {title:t('layoutNamePrompt'), label:t('layoutNamePrompt'), value:'', placeholder:t('layoutNamePlaceholder'), okLabel:t('confirm'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; const s = ctrl.state; const l = newBlankLayoutObject(s, name); s.layouts.push(l); s.current.sidebar = l.id; s.current.settings = l.id; saveState(s); renderAll(ctrl); }
async function saveAsLayoutAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const name = await dialogPrompt(ctrl, {title:t('layoutNamePrompt'), label:t('layoutNamePrompt'), value:'', placeholder:t('layoutNamePlaceholder'), okLabel:t('saveAsShort'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; const s = ctrl.state; const l = snapshotCurrentLayout(ctrl, name); s.layouts.push(l); s.current.sidebar = l.id; s.current.settings = l.id; saveState(s); renderAll(ctrl); }
async function renameLayoutAction(ctrl, id){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) { if (!ctrl.disposed) renderAll(ctrl); return; } if (ctrl.disposed) return; const l = ctrl.state.layouts.find(function(x){ return x.id === id; }); if (!l) return; const name = await dialogPrompt(ctrl, {title:t('layoutRenamePrompt'), label:t('layoutRenamePrompt'), value:l.name, okLabel:t('confirm'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; const current = ctrl.state.layouts.find(function(x){ return x.id === id; }); if (!current) return; current.name = uniqueLayoutName(ctrl.state, name, id); saveState(ctrl.state); renderAll(ctrl); }
async function deleteLayoutAction(ctrl, id){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const s = ctrl.state; const l = s.layouts.find(function(x){ return x.id === id; }); if (!l) return; if (s.layouts.length <= 1) { dialogNotice(ctrl, t('layoutsTitle'), t('layoutLastError')); return; } const ok = await dialogConfirm(ctrl, {title:t('layoutDeleteConfirm', {name:l.name}), message:t('layoutDeleteDetail'), okLabel:t('deleteLayout'), danger:true}); if (!ok || ctrl.disposed) return; s.layouts = s.layouts.filter(function(x){ return x.id !== id; }); for (const rg of REGIONS) if (s.current[rg] === id) s.current[rg] = s.layouts[0].id; if (s.mode === 'linked') s.current.settings = s.current.sidebar; saveState(s); renderAll(ctrl); showToast(ctrl, t('layoutDeletionDone', {name:l.name}), {duration:3500}); }
async function setModeAction(ctrl, mode){ if (mode !== 'independent' && mode !== 'linked') return; if (mode === ctrl.state.mode) { renderAll(ctrl); return; } if (anyEditing(ctrl) && !(await settleAll(ctrl))) { if (!ctrl.disposed) renderAll(ctrl); return; } if (ctrl.disposed) return; const s = ctrl.state;
  if (mode === 'independent') { s.mode = 'independent'; saveState(s); renderAll(ctrl); return; }
  if (s.current.sidebar === s.current.settings) { s.mode = 'linked'; saveState(s); renderAll(ctrl); return; }
  const sb = activeLayout(s, 'sidebar'), st = activeLayout(s, 'settings'); const choice = await dialogChoice(ctrl, {title:t('mergeTitle'), message:t('mergeMessage'), cancelLabel:t('cancel'), buttons:[{label:t('mergeSidebar', {name:sb.name}), value:'sidebar'}, {label:t('mergeSettings', {name:st.name}), value:'settings'}, {label:t('mergeBoth'), value:'both', primary:true}]}); if (!choice || ctrl.disposed) { /* The native radio has already toggled; rebuild it from persisted state. */ if (!ctrl.disposed) renderAll(ctrl); return; }
  if (choice === 'sidebar') { s.current.settings = s.current.sidebar; s.mode = 'linked'; } else if (choice === 'settings') { s.current.sidebar = s.current.settings; s.mode = 'linked'; } else { const name = await dialogPrompt(ctrl, {title:t('mergeSideName'), label:t('layoutNamePrompt'), value:t('mergedDefaultName'), okLabel:t('confirm'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) { if (!ctrl.disposed) renderAll(ctrl); return; } const l = snapshotCurrentLayout(ctrl, name); s.layouts.push(l); s.current.sidebar = l.id; s.current.settings = l.id; s.mode = 'linked'; } saveState(s); renderAll(ctrl);
}
async function resetCurrentAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const s = ctrl.state; const ids = []; for (const rg of REGIONS) { const l = activeLayout(s, rg); if (ids.indexOf(l.id) < 0) ids.push(l.id); } const names = ids.map(function(id){ return s.layouts.find(function(l){ return l.id === id; }).name; }).join(' / '); const widthNote = s.widthMode === 'layout' ? t('resetWidthAlso') : t('resetWidthKeep'); const ok = await dialogConfirm(ctrl, {title:t('resetCurrentConfirm'), message:t('resetCurrentDetail', {name:names}) + (s.mode === 'independent' && ids.length > 1 ? '\n' + t('resetIndependentNote') : ''), okLabel:t('resetCurrent'), danger:true}); if (!ok || ctrl.disposed) return; for (const id of ids) { const l = s.layouts.find(function(x){ return x.id === id; }); l.sidebar = newArrangement(); l.settings = newArrangement(); if (s.widthMode === 'layout') l.width = null; } saveState(s); renderAll(ctrl); showToast(ctrl, t('resetDone', {name:names}), {duration:4000}); }
async function factoryResetAction(ctrl){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; const ok = await dialogConfirm(ctrl, {title:t('factoryConfirm'), message:t('factoryDetail'), okLabel:t('factoryButton'), danger:true}); if (!ok || ctrl.disposed) return; ctrl.closeMenu(); cancelDrag(ctrl); const guideSeen = ctrl.state.guideSeen === true; ctrl.state = defaultState(); ctrl.state.guideSeen = guideSeen; for (const rg of REGIONS) { const ses = sessionOf(ctrl, rg); ses.on = false; ses.draft = null; ses.dirty = false; } ctrl.hiddenOpen = {sidebar:false, settings:false}; ctrl.configStatus = t('factoryDone'); saveState(ctrl.state); renderAll(ctrl); showToast(ctrl, t('factoryDone'), {duration:4000}); }
/* Export and import. */
/* Preferences snapshot. Layout imports stay additive; only an all-layouts-and-settings backup also restores these preferences. */
function exportSettingsSnapshot(state){ return { version:1, master:!!state.master, gates:{sidebar:!!state.gates.sidebar, settings:!!state.gates.settings, context:!!state.gates.context, page:!!state.gates.page}, mode:state.mode === 'independent' ? 'independent' : 'linked', askOnDiscard:!!state.askOnDiscard, drawersStartClosed:!!state.drawersStartClosed, futureNewEntries:state.futureNewEntries === 'remember' ? 'remember' : 'show', widthMode:state.widthMode === 'global' ? 'global' : 'layout', globalWidth:typeof state.globalWidth === 'number' ? state.globalWidth : null }; }
function makeExportPackage(ctrl, scope, mergedName){
  const s = ctrl.state; let layouts = [];
  if (scope === 'all') layouts = clone(s.layouts);
  else if (scope === 'merged') { const l = snapshotCurrentLayout(ctrl, mergedName); layouts = [l]; }
  else { const sb = activeLayout(s, 'sidebar'); let l = clone(sb); if (s.current.settings !== s.current.sidebar) { const st = activeLayout(s, 'settings'); l.settings = clone(st.settings); } layouts = [l]; }
  const out = { format:'dsh-ui-organize-export', version:1, exportedAt:new Date().toISOString(), scope:scope, layouts:layouts }; if (scope === 'all') out.settings = exportSettingsSnapshot(s); return out;
}
function downloadExport(ctrl, pkg){ const text = JSON.stringify(pkg, null, 2); const blob = new Blob([text], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = makeEl('a'); a.href = url; a.download = 'dsh-ui-organize-' + pkg.scope + '-' + new Date().toISOString().slice(0,10) + '.json'; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(function(){ if (a.parentNode) a.parentNode.removeChild(a); try { URL.revokeObjectURL(url); } catch (_) {} }, 1500); }
async function exportAction(ctrl, scope){ try { if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; let pkg; if (scope === 'merged') { const name = await dialogPrompt(ctrl, {title:t('exportMergedPrompt'), label:t('layoutNamePrompt'), value:t('exportMergedName'), okLabel:t('exportLabel'), requiredMessage:t('layoutNameRequired')}); if (!name || ctrl.disposed) return; pkg = makeExportPackage(ctrl, 'merged', name); } else pkg = makeExportPackage(ctrl, scope); downloadExport(ctrl, pkg); ctrl.configStatus = t('exportDone'); renderAll(ctrl); showToast(ctrl, t('exportDone'), {duration:3500}); } catch (e) { dxWarn('export', e); ctrl.configStatus = t('exportFailed', {detail:String(e && e.message || e)}); renderAll(ctrl); } }
/* Recognize only the complete preference snapshot written by an all-layouts export. Anything doubtful is left alone. */
function parseImportedSettings(raw){
  if (!raw || raw.scope !== 'all' || !raw.settings || typeof raw.settings !== 'object' || Array.isArray(raw.settings)) return null;
  const p = raw.settings; if (p.version !== 1) return null;
  if (typeof p.master !== 'boolean' || typeof p.askOnDiscard !== 'boolean' || typeof p.drawersStartClosed !== 'boolean') return null;
  if (!p.gates || typeof p.gates !== 'object' || Array.isArray(p.gates)) return null;
  for (const k of ['sidebar', 'settings', 'context', 'page']) if (typeof p.gates[k] !== 'boolean') return null;
  if (p.mode !== 'linked' && p.mode !== 'independent') return null;
  if (p.futureNewEntries !== 'show' && p.futureNewEntries !== 'remember') return null;
  if (p.widthMode !== 'layout' && p.widthMode !== 'global') return null;
  if (p.globalWidth !== null && (typeof p.globalWidth !== 'number' || !Number.isFinite(p.globalWidth))) return null;
  return p;
}
function restoreImportedSettings(state, p){
  const gates = { sidebar:p.gates.sidebar, settings:p.gates.settings, context:p.gates.context, page:p.gates.page };
  state.gates = gates; state.master = p.master && (gates.sidebar || gates.settings || gates.context || gates.page); state.needsReenable = false;
  state.mode = p.mode; state.askOnDiscard = p.askOnDiscard; state.drawersStartClosed = p.drawersStartClosed; state.futureNewEntries = p.futureNewEntries; state.widthMode = p.widthMode;
  state.globalWidth = p.globalWidth === null ? null : Math.max(120, Math.round(p.globalWidth));
  if (state.mode === 'linked') state.current.settings = state.current.sidebar;
  if (state.drawersStartClosed) collapseDrawers(state);
}
function importText(ctrl, text){
  let raw; try { raw = JSON.parse(text); } catch (_) { raw = null; }
  /* Files exported before the rename stay importable; everything else is still rejected. */
  const formatOk = raw && (raw.format === EXPORT_FORMAT || raw.format === LEGACY_EXPORT_FORMAT);
  if (!formatOk || raw.version !== 1 || !Array.isArray(raw.layouts)) { dialogNotice(ctrl, t('dataTitle'), t('importBadFile')); return; }
  const s = ctrl.state; const valid = []; let skipped = 0;
  for (const r of raw.layouts) {
    if (!r || typeof r !== 'object' || !r.sidebar || typeof r.sidebar !== 'object' || !r.settings || typeof r.settings !== 'object') { skipped += 1; continue; }
    try {
      const tmp = normalizeState({ layouts:[r], current:{ sidebar:r.id || 'x', settings:r.id || 'x' } }); const src = tmp.layouts[0];
      const requested = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : t('importLabel');
      /* Include accepted rows so duplicate names in one file also get suffixes. */
      const name = uniqueLayoutName({ layouts:s.layouts.concat(valid) }, requested);
      valid.push({ id:uid('layout'), name:name, width:src.width, sidebar:src.sidebar, settings:src.settings });
    } catch (_) { skipped += 1; }
  }
  if (!valid.length) { dialogNotice(ctrl, t('dataTitle'), t('importNothing')); return; }
  for (const l of valid) s.layouts.push(l);
  let settingsNote = ''; const prefs = parseImportedSettings(raw);
  if (prefs) { restoreImportedSettings(s, prefs); settingsNote = t('importSettingsRestored'); }
  else if (Object.prototype.hasOwnProperty.call(raw, 'settings')) settingsNote = t('importSettingsKept');
  saveState(s); ctrl.configStatus = valid.length === 1 ? t('importedOne', {name:valid[0].name}) : t('importedMany', {n:valid.length});
  if (skipped) ctrl.configStatus += ' ' + t('importSkipped', {n:skipped}); if (settingsNote) ctrl.configStatus += ' ' + settingsNote;
  renderAll(ctrl); showToast(ctrl, ctrl.configStatus, {duration:5000});
}
async function importFileChosen(ctrl, file){ if (!file) return; if (anyEditing(ctrl) && !(await settleAll(ctrl))) return; if (ctrl.disposed) return; try { const text = await file.text(); if (ctrl.disposed) return; importText(ctrl, text); } catch (e) { ctrl.configStatus = t('importRead', {detail:String(e && e.message || e)}); renderAll(ctrl); dialogNotice(ctrl, t('readFailedTitle'), ctrl.configStatus); } }
function refreshWidthUI(ctrl){ const w = ctrl.effectiveWidth || effectiveWidthSetting(ctrl) || ctrl.hostDefaultWidth; const maxW = maxSidebarWidth(ctrl); if (ctrl.widthNumber && ctrl.widthNumber.isConnected) { ctrl.widthNumber.max = String(maxW); ctrl.widthNumber.value = String(clamp(w || 120, 120, maxW)); } if (ctrl.widthRange && ctrl.widthRange.isConnected) { ctrl.widthRange.max = String(maxW); ctrl.widthRange.value = String(clamp(w || 120, 120, maxW)); } const set = effectiveWidthSetting(ctrl); if (ctrl.widthReset && ctrl.widthReset.isConnected) ctrl.widthReset.disabled = set === null; }

/* Whole-state steps. Each layout-level action is recorded once, at the outermost call, so nested calls (an import that also adds layouts) stay a single undo step. Resets start a fresh history. */
function stateStep(ctrl, labelOf, inner, args){
  const h = historyOf(ctrl); const before = clone(ctrl.state); h.depth += 1;
  let p; try { p = Promise.resolve(inner.apply(null, args)); } catch (e) { h.depth -= 1; throw e; }
  return p.then(function(v){ h.depth -= 1; if (!ctrl.disposed && h.depth === 0) noteStep(ctrl, recordStateStep(ctrl, labelOf(), before), anyEditing(ctrl)); return v; }, function(err){ h.depth -= 1; throw err; });
}
function wrapStateAction(inner, labelOf){ return function(ctrl){ const args = Array.prototype.slice.call(arguments); return stateStep(ctrl, function(){ return labelOf(ctrl, args); }, inner, args); }; }
switchLayoutAction = wrapStateAction(switchLayoutAction, function(ctrl, args){ const l = activeLayout(ctrl.state, args[1]); return t('histSwitchLayout', { name: l ? l.name : '' }); });
newBlankLayoutAction = wrapStateAction(newBlankLayoutAction, function(){ return t('histNewLayout'); });
saveAsLayoutAction = wrapStateAction(saveAsLayoutAction, function(){ return t('histSaveAs'); });
renameLayoutAction = wrapStateAction(renameLayoutAction, function(){ return t('histRenameLayout'); });
deleteLayoutAction = wrapStateAction(deleteLayoutAction, function(){ return t('histDeleteLayout'); });
setModeAction = wrapStateAction(setModeAction, function(){ return t('histMode'); });
setWidthModeAction = wrapStateAction(setWidthModeAction, function(){ return t('histWidthMode'); });
importText = wrapStateAction(importText, function(){ return t('histImport'); });
importFileChosen = wrapStateAction(importFileChosen, function(){ return t('histImport'); });
const resetCurrentInner = resetCurrentAction; resetCurrentAction = async function(ctrl){ const r = await resetCurrentInner(ctrl); historyClear(ctrl); return r; };
const factoryResetInner = factoryResetAction; factoryResetAction = async function(ctrl){ const r = await factoryResetInner(ctrl); historyClear(ctrl); return r; };
async function duplicateLayoutAction(ctrl, id){
  if (anyEditing(ctrl) && !(await settleAll(ctrl))) { if (!ctrl.disposed) renderAll(ctrl); return; }
  if (ctrl.disposed) return;
  const s = ctrl.state; const src = s.layouts.find(function(x){ return x.id === id; }); if (!src) return;
  const copy = { id: uid('layout'), name: uniqueLayoutName(s, t('layoutCopyName', { name: src.name })), width: src.width === undefined ? null : src.width, sidebar: clone(src.sidebar), settings: clone(src.settings) };
  const at = s.layouts.indexOf(src); s.layouts.splice(at + 1, 0, copy);
  saveState(s); renderAll(ctrl); showToast(ctrl, t('layoutDuplicated', { name: copy.name }));
}
duplicateLayoutAction = wrapStateAction(duplicateLayoutAction, function(){ return t('histDuplicateLayout'); });


/* Plain-DOM settings page. The React section only provides the mounting host and the nav row. */
let cfgGeneration = 0;
function cfgSafe(ctrl, fn){ return Promise.resolve().then(fn).catch(function(e){ dxWarn('config', e); }); }
function cfgButton(label, cls, handler, title){ const b = makeEl('button', 'dx-btn ' + (cls || ''), label); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', function(ev){ cfgSafe(ctrlFor(b), function(){ return handler(ev); }); }); return b; }
function ctrlFor(node){ return node && node.__dxCtrl ? node.__dxCtrl : null; }
function cfgCardCode(parent){ const id = parent && parent.getAttribute ? parent.getAttribute('data-dx-tab') : ''; const letter = id === 'layouts' ? 'B' : id === 'backup' ? 'C' : 'A'; let n = 0; const kids = parent && parent.children ? parent.children : []; for (let i = 0; i < kids.length; i += 1) if (kids[i].classList && kids[i].classList.contains('dx-card')) n += 1; return letter + (n + 1); }
function cfgCard(parent, title, desc, tag, iconKey, tone, meta){ const card = makeEl(tag || 'section', 'dx-card' + (tone ? ' dx-card-' + tone : '')); if (title) { const h = makeEl('h3'); const iconPath = iconKey && CARD_ICONS[iconKey]; if (iconPath) { const ico = makeEl('span', 'dx-card-ico'); ico.setAttribute('aria-hidden', 'true'); ico.innerHTML = svg(iconPath, 'dx-svg'); h.appendChild(ico); } h.appendChild(makeEl('span', 'dx-card-title', title)); card.appendChild(h); } if (desc) card.appendChild(makeEl('p', 'dx-card-desc', desc)); const codeEl = makeEl('span', 'dx-card-code', cfgCardCode(parent)); codeEl.setAttribute('aria-hidden', 'true'); card.appendChild(codeEl); if (meta) card.appendChild(makeEl('span', 'dx-card-meta', meta)); parent.appendChild(card); return card; }
function cfgSwitchRow(ctrl, parent, title, desc, checked, handler, disabled){ const row = makeEl('div', 'dx-row'); const tx = makeEl('div', 'dx-row-text'); tx.appendChild(makeEl('span', 'dx-row-title', title)); if (desc) tx.appendChild(makeEl('span', 'dx-row-desc', desc)); const sw = makeEl('button', 'dx-switch'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', checked ? 'true' : 'false'); sw.setAttribute('aria-label', title); sw.disabled = !!disabled; sw.addEventListener('click', function(){ cfgSafe(ctrl, function(){ return handler(sw.getAttribute('aria-checked') !== 'true'); }); }); row.appendChild(tx); row.appendChild(sw); parent.appendChild(row); return sw; }
function cfgRadio(ctrl, parent, name, value, checked, onPick, title, desc){ const lab = makeEl('label', 'dx-choice' + (desc ? ' dx-choice-block' : '')); const input = makeEl('input'); input.type = 'radio'; input.name = name; input.value = value; input.checked = !!checked; input.addEventListener('change', function(){ if (input.checked) cfgSafe(ctrl, function(){ return onPick(value); }); }); lab.appendChild(input); if (desc) { const copy = makeEl('span', 'dx-choice-copy'); copy.appendChild(makeEl('span', '', title)); copy.appendChild(makeEl('small', '', desc)); lab.appendChild(copy); } else lab.appendChild(makeEl('span', '', title)); parent.appendChild(lab); return input; }
function cfgSelectRow(ctrl, parent, label, value, options, onChange){ const row = makeEl('div', 'dx-select-row'); row.appendChild(makeEl('span', 'dx-select-label', label)); const sel = makeEl('select', 'dx-select'); sel.setAttribute('aria-label', label); for (const o of options) { const opt = makeEl('option', '', o.name); opt.value = o.id; if (o.id === value) opt.selected = true; sel.appendChild(opt); } sel.addEventListener('change', function(){ const wanted = sel.value; sel.value = value; cfgSafe(ctrl, function(){ return onChange(wanted); }); }); row.appendChild(sel); parent.appendChild(row); return sel; }
const CONFIG_TABS = [['common', 'tabCommon'], ['layouts', 'tabLayouts'], ['backup', 'tabBackup']];
function configTabId(ctrl){ const want = ctrl && ctrl.configTab; for (const tab of CONFIG_TABS) if (tab[0] === want) return want; return 'common'; }
function cfgPanel(root, id, gen, panels){ const p = makeEl('div', 'dx-tabpanel'); p.setAttribute('role', 'tabpanel'); p.setAttribute('data-dx-tab', id); p.id = 'dx-panel-' + gen + '-' + id; p.setAttribute('aria-labelledby', 'dx-tab-' + gen + '-' + id); p.tabIndex = 0; root.appendChild(p); panels.push(p); return p; }
function cfgTabBar(ctrl, bar, panels, gen){
  const buttons = []; const order = CONFIG_TABS.map(function(x){ return x[0]; });
  function show(id, focus){
    ctrl.configTab = id;
    for (const b of buttons) { const on = b.getAttribute('data-dx-tab') === id; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }
    for (const p of panels) { if (p.getAttribute('data-dx-tab') === id) p.removeAttribute('hidden'); else p.setAttribute('hidden', ''); }
    if (focus) { for (const b of buttons) if (b.getAttribute('data-dx-tab') === id) { try { b.focus(); } catch (_) {} } }
  }
  for (const tab of CONFIG_TABS) {
    const b = makeEl('button', 'dx-tab'); b.type = 'button'; const tabCode = makeEl('span', 'dx-tab-code', '0' + (order.indexOf(tab[0]) + 1)); tabCode.setAttribute('aria-hidden', 'true'); b.appendChild(tabCode); b.appendChild(makeEl('span', 'dx-tab-label', t(tab[1]))); b.id = 'dx-tab-' + gen + '-' + tab[0]; b.setAttribute('role', 'tab'); b.setAttribute('data-dx-tab', tab[0]); b.setAttribute('aria-controls', 'dx-panel-' + gen + '-' + tab[0]);
    b.addEventListener('click', function(){ show(tab[0], false); });
    b.addEventListener('keydown', function(ev){ const at = order.indexOf(tab[0]); let next = -1; if (ev.key === 'ArrowRight') next = (at + 1) % order.length; else if (ev.key === 'ArrowLeft') next = (at + order.length - 1) % order.length; else if (ev.key === 'Home') next = 0; else if (ev.key === 'End') next = order.length - 1; if (next < 0) return; ev.preventDefault(); ev.stopPropagation(); show(order[next], true); });
    buttons.push(b); bar.appendChild(b);
  }
  show(configTabId(ctrl), false);
}
function layoutEntryCount(l){
  let n = 0;
  for (const rg of REGIONS) {
    const arr = l && l[rg]; if (!arr) continue;
    const order = Array.isArray(arr.order) ? arr.order : [];
    for (const tok of order) if (String(tok).indexOf('dr:') !== 0) n += 1;
    const drawers = Array.isArray(arr.drawers) ? arr.drawers : [];
    for (const d of drawers) n += Array.isArray(d.members) ? d.members.length : 0;
  }
  return n;
}
function buildConfigPage(ctrl){
  cfgGeneration += 1; const gen = cfgGeneration; const state = ctrl.state; const ws = working(ctrl); ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; ctrl.importFileInput = null;
  const root = makeEl('div', 'dx-config'); root.__dxCtrl = ctrl; root.setAttribute('data-dx-config', 'true');
  const warnings = Array.isArray(ctrl.warnings) ? ctrl.warnings : []; if (warnings.length) { const box = makeEl('div', 'dx-config-warning'); box.appendChild(makeEl('strong', '', t('unrecognizedTitle'))); box.appendChild(makeEl('div', '', t('unrecognizedHelp'))); for (const w of warnings) box.appendChild(makeEl('div', '', '· ' + w)); root.appendChild(box); }
  if (state.master && !(ctrl.settings && ctrl.settings.open)) root.appendChild(makeEl('p', 'dx-note', t('settingsClosed')));
  const bar = makeEl('div', 'dx-tabs'); bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', t('tabListLabel')); root.appendChild(bar);
  const panels = []; const tabCommon = cfgPanel(root, 'common', gen, panels); const tabLayouts = cfgPanel(root, 'layouts', gen, panels); const tabBackup = cfgPanel(root, 'backup', gen, panels);

  /* Master switch. */
  const masterCard = cfgCard(tabCommon, t('nav'), t('pageIntro'), null, 'master'); const masterRow = makeEl('div'); const masterSwitch = cfgSwitchRow(ctrl, masterRow, t('master'), t('masterDesc'), state.master, function(next){ return toggleMasterAction(ctrl, next); }); masterSwitch.classList.add('dx-switch-lg'); masterCard.appendChild(masterRow);

  /* Four entry points. */
  const gatesOn = ['sidebar', 'settings', 'context', 'page'].filter(function(k){ return !!state.gates[k]; }).length; const gatesCard = cfgCard(tabCommon, t('gatesTitle'), t('gatesDesc'), null, 'gates', '', t('metaGates', { n: gatesOn, m: 4 })); const gatesRows = makeEl('div', 'dx-rows'); gatesCard.appendChild(gatesRows); const gateDefs = [['sidebar','gateSidebar','gateSidebarDesc'],['settings','gateSettings','gateSettingsDesc'],['context','gateContext','gateContextDesc'],['page','gatePage','gatePageDesc']]; for (const g of gateDefs) { cfgSwitchRow(ctrl, gatesRows, t(g[1]), t(g[2]), !!state.gates[g[0]], function(next){ return toggleGateAction(ctrl, g[0], next); }); }

  /* Hidden entries. */
  if (state.master) {
    const hiddenRows = [];
    for (const region of ['sidebar', 'settings']) {
      const arr = arrangementOf(ws, region); const live = ctrl[region] && ctrl[region].map ? ctrl[region].map : {};
      for (const id of arr.order) { const m = arr.entries[id]; if (m && m.hidden && !m.pinned) hiddenRows.push({ region: region, id: id, label: (live[id] && live[id].label) || id }); }
    }
    if (hiddenRows.length) {
      const hidCard = cfgCard(tabCommon, t('hiddenCardTitle'), t('hiddenCardDesc'), null, 'hidden', '', t('metaHidden', { n: hiddenRows.length })); const rows = makeEl('div', 'dx-rows'); hidCard.appendChild(rows);
      for (const h of hiddenRows) { const row = makeEl('div', 'dx-row'); const tx = makeEl('div', 'dx-row-text'); tx.appendChild(makeEl('span', 'dx-row-title', h.label)); tx.appendChild(makeEl('span', 'dx-row-desc', t(h.region === 'sidebar' ? 'hiddenRegionSidebar' : 'hiddenRegionSettings'))); row.appendChild(tx); row.appendChild(cfgButton(t('hiddenRestore'), 'sm', function(){ return setEntryHidden(ctrl, h.region, h.id, false); }, t('hiddenRestore') + ' · ' + h.label)); rows.appendChild(row); }
      const allRow = makeEl('div', 'dx-button-row'); allRow.appendChild(cfgButton(t('hiddenRestoreAll'), '', function(){ for (const h of hiddenRows) setEntryHidden(ctrl, h.region, h.id, false); })); hidCard.appendChild(allRow);
    }
  }

  /* Sidebar width: presets, number, slider, reset. */
  const widthCard = cfgCard(tabCommon, t('widthTitle'), t('widthDesc'), null, 'width');
  const sidebarKnown = !!(ctrl.sidebar && ctrl.sidebar.ok); const collapsed = !!(ctrl.sidebar && ctrl.sidebar.collapsed); const maxW = maxSidebarWidth(ctrl); const explicit = effectiveWidthSetting(ctrl); const shownW = explicit !== null ? clamp(Math.round(explicit), 120, maxW) : clamp(ctrl.hostDefaultWidth || 120, 120, maxW);
  if (sidebarKnown) {
    const presets = makeEl('div', 'dx-width-presets');
    for (const n of [240, 280, 320, 360]) { const pb = cfgButton(String(n), 'sm', function(){ setCustomWidth(ctrl, clamp(n, 120, maxW)); refreshWidthUI(ctrl); }, t('widthPreset', { n: n })); pb.setAttribute('aria-label', t('widthPreset', { n: n })); pb.disabled = collapsed; presets.appendChild(pb); }
    widthCard.appendChild(presets);
    const line = makeEl('div', 'dx-width-line'); const num = makeEl('input', 'dx-input dx-width-number'); num.type = 'number'; num.min = '120'; num.max = String(maxW); num.step = '1'; num.value = String(shownW); num.setAttribute('aria-label', t('widthInput')); num.disabled = collapsed; num.addEventListener('change', function(){ const v = parseInt(num.value, 10); if (!isFinite(v) || String(num.value).trim() === '') { refreshWidthUI(ctrl); return; } setCustomWidth(ctrl, v); refreshWidthUI(ctrl); }); ctrl.widthNumber = num; line.appendChild(num); line.appendChild(makeEl('span', 'dx-width-unit', 'px')); const range = makeEl('input', 'dx-range'); range.type = 'range'; range.min = '120'; range.max = String(maxW); range.step = '1'; range.value = String(shownW); range.disabled = collapsed; range.setAttribute('aria-label', t('widthInput')); range.addEventListener('input', function(){ const v = parseInt(range.value, 10); if (!isFinite(v)) return; if (!ctrl.sliderBefore) ctrl.sliderBefore = regionSnapshot(ctrl, 'sidebar'); setCustomWidth(ctrl, v, true); num.value = String(v); }); range.addEventListener('change', function(){ const v = parseInt(range.value, 10); if (!isFinite(v)) return; const before = ctrl.sliderBefore; ctrl.sliderBefore = null; setCustomWidth(ctrl, v, false, before || undefined); }); ctrl.widthRange = range; line.appendChild(range); const reset = cfgButton(t('widthReset'), 'sm ghost', function(){ return resetWidthToHost(ctrl); }); reset.disabled = explicit === null; ctrl.widthReset = reset; line.appendChild(reset); widthCard.appendChild(line);
    const notes = []; if (ctrl.hostDefaultWidth) notes.push(t('widthDefaultNote', {n:ctrl.hostDefaultWidth})); notes.push(t('widthRange', {min:120, max:maxW})); widthCard.appendChild(makeEl('p', 'dx-note', notes.join(' '))); if (collapsed) widthCard.appendChild(makeEl('p', 'dx-note warn', t('widthNotWide'))); widthCard.appendChild(makeEl('p', 'dx-note', t('widthCarryNote')));
  } else widthCard.appendChild(makeEl('p', 'dx-note warn', t('widthUnsupported')));

  /* Habits. */
  const habitCard = cfgCard(tabCommon, t('habitTitle'), '', null, 'habit'); const habits = makeEl('div', 'dx-rows'); habitCard.appendChild(habits); cfgSwitchRow(ctrl, habits, t('askTitle'), t('askAgainDesc'), state.askOnDiscard, function(next){ toggleAskAction(ctrl, next); }); cfgSwitchRow(ctrl, habits, t('drawersStartClosedTitle'), t('drawersStartClosedDesc'), state.drawersStartClosed, function(next){ setDrawersStartClosedAction(ctrl, next); }); const futWrap = makeEl('div'); futWrap.style.marginTop = '10px'; futWrap.appendChild(makeEl('div', 'dx-subhead', t('futureTitle'))); futWrap.style.paddingTop = '9px'; futWrap.style.borderTop = '1px solid color-mix(in srgb,var(--dsw-alias-border-l3,#0000001f) 65%,transparent)'; const futRow = makeEl('div', 'dx-choice-row'); cfgRadio(ctrl, futRow, 'dx-future-' + gen, 'show', state.futureNewEntries === 'show', function(v){ setFutureAction(ctrl, v); }, t('futureShow'), t('futureShowDesc')); cfgRadio(ctrl, futRow, 'dx-future-' + gen, 'remember', state.futureNewEntries === 'remember', function(v){ setFutureAction(ctrl, v); }, t('futureRemember'), t('futureRememberDesc')); futWrap.appendChild(futRow); habits.appendChild(futWrap);

  /* Current layout. */
  const layCard = cfgCard(tabLayouts, t('currentLayoutTitle'), t('layoutsDesc'), null, 'current'); const modes = makeEl('div'); modes.appendChild(makeEl('div', 'dx-subhead', t('modeLabel'))); const modeRow = makeEl('div', 'dx-choice-row'); modes.appendChild(modeRow); cfgRadio(ctrl, modeRow, 'dx-mode-' + gen, 'linked', state.mode === 'linked', function(v){ return setModeAction(ctrl, v); }, t('modeLinked'), t('modeLinkedDesc')); cfgRadio(ctrl, modeRow, 'dx-mode-' + gen, 'independent', state.mode === 'independent', function(v){ return setModeAction(ctrl, v); }, t('modeIndependent'), t('modeIndependentDesc')); layCard.appendChild(modes);
  const controls = makeEl('div', 'dx-layout-controls'); layCard.appendChild(controls); const opts = state.layouts.map(function(l){ return {id:l.id, name:l.name}; });
  if (state.mode === 'linked') cfgSelectRow(ctrl, controls, t('currentLayout'), state.current.sidebar, opts, function(id){ return switchLayoutAction(ctrl, 'sidebar', id); }); else { cfgSelectRow(ctrl, controls, t('currentSidebar'), state.current.sidebar, opts, function(id){ return switchLayoutAction(ctrl, 'sidebar', id); }); cfgSelectRow(ctrl, controls, t('currentSettings'), state.current.settings, opts, function(id){ return switchLayoutAction(ctrl, 'settings', id); }); controls.appendChild(makeEl('p', 'dx-note', t('layoutsCurrentNote'))); }
  const newRow = makeEl('div', 'dx-button-row'); newRow.appendChild(cfgButton(t('newBlank'), '', function(){ return newBlankLayoutAction(ctrl); })); newRow.appendChild(cfgButton(t('saveAs'), '', function(){ return saveAsLayoutAction(ctrl); })); layCard.appendChild(newRow);

  /* Saved layouts. */
  const savedCard = cfgCard(tabLayouts, t('savedLayoutsTitle'), '', null, 'saved', '', t('metaLayouts', { n: state.layouts.length })); const list = makeEl('div', 'dx-layout-list dx-layout-list-first'); for (const l of state.layouts) { const item = makeEl('div', 'dx-layout-item'); const used = state.current.sidebar === l.id || state.current.settings === l.id; if (used) item.appendChild(makeEl('span', 'dx-layout-mark')); else { const sp = makeEl('span'); sp.style.width = '17px'; sp.style.flex = 'none'; item.appendChild(sp); } const nm = makeEl('span', 'dx-layout-name', l.name); if (used) nm.appendChild(makeEl('span', 'dx-badge', t('layoutCurrentBadge'))); item.appendChild(nm); item.appendChild(makeEl('span', 'dx-layout-count', t('layoutEntryCount', { n: layoutEntryCount(l) }))); item.appendChild(cfgButton(t('renameLayout'), 'sm ghost', function(){ return renameLayoutAction(ctrl, l.id); }, t('renameLayout') + ' · ' + l.name)); item.appendChild(cfgButton(t('duplicateLayout'), 'sm ghost', function(){ return duplicateLayoutAction(ctrl, l.id); }, t('duplicateLayout') + ' · ' + l.name)); item.appendChild(cfgButton(t('deleteLayout'), 'sm ghost danger', function(){ return deleteLayoutAction(ctrl, l.id); }, t('deleteLayout') + ' · ' + l.name)); list.appendChild(item); } savedCard.appendChild(list);

  /* How the width is remembered. */
  const widthModeCard = cfgCard(tabLayouts, t('widthModeTitle'), '', null, 'widthMode'); const widthChoices = makeEl('div', 'dx-choice-row'); cfgRadio(ctrl, widthChoices, 'dx-width-mode-' + gen, 'layout', ws.widthMode === 'layout', function(v){ return setWidthModeAction(ctrl, v); }, t('widthFollowLayout')); cfgRadio(ctrl, widthChoices, 'dx-width-mode-' + gen, 'global', ws.widthMode === 'global', function(v){ return setWidthModeAction(ctrl, v); }, t('widthGlobal')); widthModeCard.appendChild(widthChoices);

  /* Export. */
  const exportCard = cfgCard(tabBackup, t('exportTitle'), t('dataDesc'), null, 'export'); const dataRow = makeEl('div', 'dx-button-row'); const sameName = state.current.sidebar === state.current.settings; const oneSide = state.mode === 'linked' || sameName; dataRow.appendChild(cfgButton(oneSide ? t('exportCurrent') : t('exportCurrentMerged'), '', function(){ return exportAction(ctrl, oneSide ? 'current' : 'merged'); })); dataRow.appendChild(cfgButton(t('exportAll'), '', function(){ return exportAction(ctrl, 'all'); })); exportCard.appendChild(dataRow);

  /* Import. */
  const importCard = cfgCard(tabBackup, t('importTitle'), '', null, 'import'); const file = makeEl('input', 'dx-import-file'); file.type = 'file'; file.accept = '.json,application/json'; file.setAttribute('aria-label', t('importFileLabel')); file.addEventListener('change', function(){ const f = file.files && file.files[0]; cfgSafe(ctrl, function(){ return importFileChosen(ctrl, f); }); }); ctrl.importFileInput = file; const importRow = makeEl('div', 'dx-button-row'); importRow.appendChild(file); importRow.appendChild(cfgButton(t('importButton'), '', async function(){ if (anyEditing(ctrl) && !(await settleAll(ctrl))) { renderAll(ctrl); return; } if (ctrl.disposed || !ctrl.importFileInput) return; ctrl.importFileInput.value = ''; ctrl.importFileInput.click(); })); importCard.appendChild(importRow); importCard.appendChild(makeEl('p', 'dx-note', t('importDesc')));

  /* Resets. */
  const resetCard = cfgCard(tabBackup, t('resetsTitle'), t('factoryDesc'), null, 'reset', 'danger'); const danger = makeEl('div', 'dx-danger-zone'); const r1 = makeEl('div', 'dx-danger-item'); const c1 = makeEl('div', 'dx-danger-copy'); c1.appendChild(makeEl('span', 'dx-row-title', t('resetCurrent'))); c1.appendChild(makeEl('span', 'dx-row-desc', t('resetCurrentDesc', {widthNote: state.widthMode === 'layout' ? t('resetWidthAlso') : t('resetWidthKeep')}))); r1.appendChild(c1); r1.appendChild(cfgButton(t('resetCurrent'), 'danger', function(){ return resetCurrentAction(ctrl); })); danger.appendChild(r1); const r2 = makeEl('div', 'dx-button-row'); r2.appendChild(cfgButton(t('factoryButton'), 'danger-solid', function(){ return factoryResetAction(ctrl); })); danger.appendChild(r2); resetCard.appendChild(danger);

  /* The guide can be read again at any time from the bottom of the first tab. */
  const guideCard = cfgCard(tabCommon, t('guideCardTitle'), t('guideCardDesc'), null, 'guide', 'accent'); const guideRow = makeEl('div', 'dx-button-row'); guideRow.appendChild(cfgButton(t('guideReplay'), 'primary', function(){ replayGuideAction(ctrl); })); guideCard.appendChild(guideRow);

  /* One status line for export and import results, shared by the whole tab. */
  const statusBox = makeEl('div', 'dx-config-status', ctrl.configStatus || ''); if (!ctrl.configStatus) statusBox.style.display = 'none'; tabBackup.insertBefore(statusBox, tabBackup.firstChild);

  cfgTabBar(ctrl, bar, panels, gen);
  root.appendChild(makeEl('div', 'dx-config-footer', t('sourceCode')));
  return root;
}
function updateConfigPage(ctrl){ const host = ctrl.configHost; if (!host || !host.isConnected) { ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; return; } try { host.replaceChildren(buildConfigPage(ctrl)); } catch (e) { dxWarn('config build', e); } }


/* Boot: connect the plain-DOM controller to the Host's Cordis and settings-slot lifecycles. */
function disposeController(ctrl){
  if (!ctrl || ctrl.disposed) return;
  ctrl.disposed = true;
  /* Cordis teardown means the host is stopping the plugin. The saved switches stay exactly as the user left them, so enabling the plugin again brings back the same handles. Only a manual all-four-gates-off (recorded by toggleGateAction as needsReenable) stays dormant on the next load. An ordinary page refresh does not run this cleanup either. */
  if (ctrl.raf) { try { window.cancelAnimationFrame(ctrl.raf); } catch (_) {} ctrl.raf = 0; }
  if (ctrl.observer) { try { ctrl.observer.disconnect(); } catch (_) {} }
  if (ctrl.gridObserver) { try { ctrl.gridObserver.disconnect(); } catch (_) {} }
  if (ctrl.toastTimer) { clearTimeout(ctrl.toastTimer); ctrl.toastTimer = null; }
  for (const e of (ctrl.toasts || [])) { try { if (e.timer) clearTimeout(e.timer); } catch (_) {} } ctrl.toasts = []; ctrl.toastLast = null;
  for (const pair of (ctrl.listeners || [])) { try { pair[0].removeEventListener(pair[1], pair[2], pair[3]); } catch (_) {} }
  ctrl.listeners = [];
  try { ctrl.closeMenu(); } catch (_) {}
  try { if (ctrl.activeModal && typeof ctrl.activeModal.close === 'function') ctrl.activeModal.close(null); } catch (_) {}
  try { cancelDrag(ctrl); } catch (_) {}
  try { cancelWidthDrag(ctrl); } catch (_) {}
  if (ctrl.toolbar && ctrl.toolbar.parentNode) ctrl.toolbar.parentNode.removeChild(ctrl.toolbar);
  ctrl.toolbar = null;
  if (ctrl.toastEl && ctrl.toastEl.parentNode) ctrl.toastEl.parentNode.removeChild(ctrl.toastEl);
  ctrl.toastEl = null;
  if (ctrl.toastStack && ctrl.toastStack.parentNode) ctrl.toastStack.parentNode.removeChild(ctrl.toastStack);
  ctrl.toastStack = null;
  try { removeResizeHandle(ctrl); } catch (_) {}
  try { clearNativeProps(ctrl, true); } catch (_) {}
  try { clearHostGrid(ctrl); } catch (_) {}
  try { restoreNativeWidth(ctrl); } catch (_) {}
  for (const node of Array.from(document.querySelectorAll('[data-dx-own-page]'))) { try { node.removeAttribute('data-dx-own-page'); } catch (_) {} }
  for (const node of Array.from(document.querySelectorAll('.dx-host-collapsed'))) { try { node.classList.remove('dx-host-collapsed'); } catch (_) {} }
  document.body.classList.remove('dx-editing'); try { syncEditingClass(ctrl, true); } catch (_) {}
  document.body.classList.remove('dx-resizing');
  document.body.style.cursor = '';
  ctrl.configHost = null; ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; ctrl.importFileInput = null;
  const style = document.getElementById('dx-ui-organize-styles'); if (style && style.parentNode) style.parentNode.removeChild(style);
}
return {
  name: PLUGIN_ID,
  inject: ['slots', 'locale'],
  apply: function(ctx){
    let ctrl = null;
    let offLocale = null;
    function UiOrganizeSection(){
      const hostRef = React.useRef(null);
      React.useEffect(function(){
        const host = hostRef.current;
        if (!host || !ctrl || ctrl.disposed) return undefined;
        ctrl.configHost = host;
        renderAll(ctrl);
        return function(){ if (ctrl && ctrl.configHost === host) { ctrl.configHost = null; ctrl.widthNumber = null; ctrl.widthRange = null; ctrl.widthReset = null; ctrl.importFileInput = null; } };
      }, []);
      /* The host renders a settings.section component only for the active section (renderSlot with only: id) and hands it {close}, not an id, so this always renders its mount point. */
      return React.createElement('div', { ref: hostRef, className: 'dx-config-mount', 'data-dx-config-mount': 'true' });
    }
    ctx.effect(function(){
      ctrl = createController(ctx.locale);
      bindInteractions(ctrl);
      try {
        if (ctx.locale && typeof ctx.locale.subscribe === 'function') {
          const ret = ctx.locale.subscribe(function(){ if (ctrl && !ctrl.disposed) renderAll(ctrl); });
          if (typeof ret === 'function') offLocale = ret;
          else if (ret && typeof ret.dispose === 'function') offLocale = function(){ ret.dispose(); };
        }
      } catch (e) { dxWarn('locale subscribe', e); }
      renderAll(ctrl);
      return function(){ try { if (typeof offLocale === 'function') offLocale(); } catch (_) {} offLocale = null; disposeController(ctrl); ctrl = null; };
    }, 'dsh-ui-organize: interface presentation');
    ctx.effect(function(){
      return ctx.slots.inject('settings.section', function(){
        return ctx.slots.register({ name: 'settings.section', id: SECTION_ID, order: 9999, label: function(){ return t('nav'); } }, UiOrganizeSection);
      });
    }, 'dsh-ui-organize: settings section');
  },
};

  },
});
