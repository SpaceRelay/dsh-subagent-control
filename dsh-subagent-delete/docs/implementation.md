# 实现说明 — 子代理删除（dsh-subagent-delete）

子代理删除器：在会话头部「N 个子智能体」处逐个或成批删除/恢复子代理，让计数、界面列表与模型工具看到的子代理列表都和磁盘同步。

## 接入架构

| 层 | 内容 |
|---|---|
| 宿主半 | `index.js`：注册 8 条 `connection.fetch` 路由（`/api/dsh-subagent-delete/*`）、1 个模型工具 `delete_subagent`、回收站清册、目录搬运、批量删除/打断与持久墓碑账本 |
| 浏览器半 | `client.js`：经典脚本 + `window.__ModuleLoader__`，在官方计数格旁并排注册一格（`id: subagent-delete`, `order: 11`），弹层里做单个/批量删除、恢复与批量彻底删除 |
| 数据面 | 单个或一批子树的会话目录搬进同一个 `<trashRoot>/<entryId>/`（同卷 `rename`），投影缓存 `sessions/<id>.json` 一起搬；父会话日志不动 |
| 墓碑 | 账本在 `<dshHome>/subagent-delete/tombstones.json`，由宿主半串行读写；浏览器半从 `/state` 取 `tombstones` 过滤计数与面板；宿主半同时包装 `ctx.subagents.listDescendants`（存在 `listChildren` 时也包装）过滤实时列表 |

## 行为边界

- **删除单个** = 校验 → 停活（仅当插件持有该会话的 `AgentHandle`）→ `rename` 目录 → 搬投影缓存 → 写清册 → 写墓碑账本 → `emit('api-session/removed')`。任一步在写盘前失败，磁盘零变化。
- **批量删除**（`deleteBatch`）三种模式共用一个提交路径 `commitDeletion`：
  - `selected`：每个勾选的顶层行连同其整棵子树；任一目标在运行则整单 `child-running`。
  - `inactive`：每个顶层子树先看整棵里有没有运行中的成员；有的整棵跳过并在 `skipped` 里给出 `runningId`，其余合成一个条目。
  - `all`：不带 `interruptRunning` 时与普通删除一样拒绝任何运行中的目标；带了就循环「重读 catalog → 找运行中成员 → 按深度从深到浅调用 `ctx.subagents.interrupt(id, { kind:'user' })`（同一 id 每秒最多一次）→ 等 40ms」，直到没有运行中的成员；总时限 20 秒，超时 `interrupt-timeout` 且不搬文件。停下来后重新读一遍 catalog，把等待期间新出现的后代一并收走。
- **恢复** = 按清册原路 `rename` 回来 → 删清册 → 去掉这些 id 的墓碑（仅当墓碑仍指向该 `entryId`）→ `emit('api-session:added')` 类刷新。
- **彻底删除** = 先把清册里所有 id 在账本中标成 `permanent: true` 并落盘 → 再删整个 `<entryId>` 目录。账本写不进去就不动目录。单条失败返回 `purge-failed`；批量把失败收进 `failed[]`，已成功的不回滚。
- 运行中的目标、插件加载前就驻留内存的目标、未带 `cascade` 却有下级的单个目标，一律拒绝且不写盘。
- 幽灵行（catalog 有、会话文件无）允许删除，清册记 `moved: false`，只写墓碑。
- **可见性** = `book.map` 里的 id（无论临时还是永久）从 `listDescendants`（以及宿主存在的 `listChildren`）的返回中过滤；恢复删掉记录后立刻重新可见。内部 `listRows` 也走包装后的方法，所以已隐藏的行不会被批量任务再次选中。

## 关键实现约束（为什么这样写）

| 约束 | 后果 |
|---|---|
| 父会话日志 append-only，`subagent/catalog` 无 removal 事件 | 行无法从日志里消失，只能靠浏览器半过滤；卸载插件后计数会复原 |
| `list_agents` 直接调用 `ctx.subagents.listDescendants`（当前宿主只有这一个） | 只在浏览器过滤不够；必须包装服务上的列表方法，且包装要幂等（`VISIBILITY` symbol 保存 holder，book 换了只更新引用） |
| 回收站条目会被彻底删除，重启后 manifest 不再存在 | 墓碑不能只从 manifest 推导；需要独立、原子写入的持久账本，首次运行从旧清册补齐 |
| 批量打断可能遇到父代理边停边派新子代理 | 先打断最深的，再重新读 catalog 直到整棵树安静；提交前再读一次，把新生的后代纳入同一批 |
| `SessionProjectionCache` 独占 `session_projcache` 域 | 插件不能二次 `open` 同名域，只能按文件搬 `sessions/<id>.json` |
| `ctx.agents` 不暴露 `dispose-by-id` | 通过包裹 `resume`/`create` 捕获 `AgentHandle`；只有插件见过的那部分可释放 |
| `session.lock` 在写句柄生命周期内一直持有 | 必须先释放 agent，再移动目录 |
| list cell 的 `(id, priority)` 不能重复，同 id 才是替换 | 用新 id `subagent-delete` 并排追加，**不传 priority**，官方 `subagent-catalog` 原样保留 |
| 客户端投影 store 是 push-only | 计数只能靠服务端清册在渲染期过滤；落点是包 `ctx.sessions.list.set`，不动官方组件 |

## 槽位与路由

- 客户端座位：`conversation.session.header.actions`，固定 `{ id: 'subagent-delete', order: 11 }`（无 priority，不遮蔽官方 `subagent-catalog`）。
- 计数同步靠包一层 `ctx.sessions.list.set`：发布前把墓碑里的 `childId` 从 `projectionsBySession[*].values.subagentCatalog` 过滤掉，`ids`/`byId`/`phase` 原样（子会话仍可打开）。
- 子会话（`origin === 'subagent'`）不渲染计数格，与官方行为一致。
- 路由：`POST /api/dsh-subagent-delete/{state,list,delete,delete-batch,restore,purge,purge-batch,purge-all}`，全部 `requestBody: 'buffered'`，拒绝以 `{ ok: false, code, message }` 返回。
- 批量路由全部经 `enqueueBook` 串行化，与单删、恢复、清理共享同一队列，不会两批同时搬同一个目录。

## 版本与输出契约

- `engines.dsh >=0.2.1-rc.1`（不设上界）、`engines.node >=24`；宿主按 `dsh.bundle` 合成 patch 层，按 `dsh.client.platform = 'web'` 加载浏览器半（桌面版加载同一份 bundle）。
- 工具 `delete_subagent` 输出固定 schema（`ok / dryRun / entryId / parentId / deleted[] / refused{code,message}`），拒绝不走异常而是 `ok: false`；批量能力目前只在 HTTP 路由与面板上。
- 工具的 `name` 相对调用者解析：宿主 `ctx.subagents.resolveName` 只认从根开始的路径、`lead` 和裸 Session id，短名单会原样退回被当成 id。因此先用 `namesOf(caller).self` 拼出 `调用者路径/name` 交给 `resolveName`，未命中再试根相对完整路径；解析不出名字时报 `not-found`，不再误走 `stat`。`sessionId` 则直接传给删除流程。
- 回收站清册 `entry.json` 版本号 `1`，字段见 README；一个条目可含多棵子树，`label` 用「、」连接各顶层行。
- 墓碑账本 `tombstones.json`：`{ version: 1, tombstones: { [id]: { entryId, parentId, deletedAt, permanent } } }`，写入走临时文件 + 原子重命名。

## 测试

`scripts/selftest.mjs`（宿主半，164 项）与 `scripts/client-smoke.mjs`（浏览器半，28 项旧用例加批量界面检查）都是纯 Node，不需要宿主在跑。宿主半覆盖 `delete_subagent` 的根/嵌套调用者短名、完整路径、sessionId 与未知名字，批量三种模式、打断顺序与等待期间新生后代、部分跳过、永久墓碑重启后仍隐藏、可见性包装、部分搬回后的恢复重试等；浏览器半用假 React/fetch 检查勾选、确认、请求体、跳过提示、忙碌禁用态。
