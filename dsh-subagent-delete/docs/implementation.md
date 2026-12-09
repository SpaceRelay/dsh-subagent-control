# 实现说明 — 子代理删除（dsh-subagent-delete）

子代理删除器：在会话头部「N 个子智能体」处删除/恢复**一个**子代理，并让计数与磁盘同步。

## 接入架构

| 层 | 内容 |
|---|---|
| 宿主半 | `index.js`：注册 5 条 `connection.fetch` 路由（`/api/dsh-subagent-delete/*`）、1 个模型工具 `delete_subagent`、回收站清册与目录搬运 |
| 浏览器半 | `client.js`：经典脚本 + `window.__ModuleLoader__`，在官方计数格旁并排注册一格（`id: subagent-delete`, `order: 11`），弹层里做删除/恢复 |
| 数据面 | 会话目录搬进 `<trashRoot>/<entryId>/`（同卷 `rename`），投影缓存 `sessions/<id>.json` 一起搬；父会话日志不动 |
| 墓碑 | 浏览器半只读服务端清册（`/state`），把 `childIds` 从计数与列表里过滤掉——客户端投影是 push-only，不能本地删行 |

## 行为边界

- **删除** = 校验 → 停活（仅当插件持有该会话的 `AgentHandle`）→ `rename` 目录 → 搬投影缓存 → 写清册 → `emit('api-session/removed')`。任一步在写盘前失败，磁盘零变化。
- **恢复** = 按清册原路 `rename` 回来 → 删清册 → `emit('api-session/added')`。
- **彻底删除** = 删整个 `<entryId>` 目录。
- 运行中的目标、插件加载前就驻留内存的目标、未带 `cascade` 却有下级的目标，一律拒绝且不写盘。
- 幽灵行（catalog 有、会话文件无）允许删除，清册记 `moved: false`。

## 关键实现约束（为什么这样写）

| 约束 | 后果 |
|---|---|
| 父会话日志 append-only，`subagent/catalog` 无 removal 事件 | 行无法从日志里消失，只能靠浏览器半过滤；卸载插件后计数会复原 |
| `SessionProjectionCache` 独占 `session_projcache` 域 | 插件不能二次 `open` 同名域，只能按文件搬 `sessions/<id>.json` |
| `ctx.agents` 不暴露 `dispose-by-id` | 通过包裹 `resume`/`create` 捕获 `AgentHandle`；只有插件见过的那部分可释放 |
| `session.lock` 在写句柄生命周期内一直持有 | 必须先释放 agent，再移动目录 |
| list cell 的 `(id, priority)` 不能重复，同 id 才是替换 | 用新 id `subagent-delete` 并排追加，**不传 priority**，官方 `subagent-catalog` 原样保留 |
| 客户端投影 store 是 push-only | 计数只能靠服务端清册在渲染期过滤；落点是包 `ctx.sessions.list.set`，不动官方组件 |

## 槽位与路由

- 客户端座位：`conversation.session.header.actions`，固定 `{ id: 'subagent-delete', order: 11 }`（无 priority，不遮蔽官方 `subagent-catalog`）。
- 计数同步靠包一层 `ctx.sessions.list.set`：发布前把墓碑里的 `childId` 从 `projectionsBySession[*].values.subagentCatalog` 过滤掉，`ids`/`byId`/`phase` 原样（子会话仍可打开）。
- 子会话（`origin === 'subagent'`）不渲染计数格，与官方行为一致。
- 路由：`POST /api/dsh-subagent-delete/{state,list,delete,restore,purge}`，全部 `requestBody: 'buffered'`，拒绝以 `{ ok: false, code, message }` 返回。

## 版本与输出契约

- `engines.dsh >=0.2.1-rc.1 <0.3.0-0`、`engines.node >=24`；宿主按 `dsh.bundle` 合成 patch 层，按 `dsh.client.platform = 'web'` 加载浏览器半（桌面版加载同一份 bundle）。
- 工具输出固定 schema（`ok / dryRun / entryId / parentId / deleted[] / refused{code,message}`），拒绝不走异常而是 `ok: false`。
- 回收站清册 `entry.json` 版本号 `1`，字段见 README。

## 测试

`scripts/selftest.mjs`（宿主半，58 项）与 `scripts/client-smoke.mjs`（浏览器半，28 项）都是纯 Node，不需要宿主在跑。
