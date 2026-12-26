# dsh-subagent-delete

**逐个或成批删掉不想要的子代理，移进本机回收站，误删能恢复，头部计数和子代理列表跟着变干净。**

> [English](README.en.md) | 中文

删除**单个或一批**子代理（即子会话），让会话头部「N 个子智能体」的计数与磁盘保持一致，也让 `list_agents` 这类列表不再显示已经删掉的行。桌面版（Electron）与 Web 版共用同一份插件。

## 它解决什么

1. 官方只有 `archiveSession` / `unarchiveSession`，没有删除会话的接口；归档只是把 id 加进 `archivedSessionIds`，磁盘文件一动不动。
2. 父会话日志是 append-only 的：`subagent/catalog` 事件只增不减，因此子代理一旦被创建，它在父会话 catalog 里的那一行**永久存在**，插件无法通过改日志消除。
3. 头部计数直接取父会话 catalog 的行数（`projections[sessionId].values.subagentCatalog`），所以「文件删了」不等于「不再计数」。
4. `list_agents` 走的 `ctx.subagents.listDescendants`（旧版还有 `listChildren`）同样直接读这份只增不减的 catalog，所以「文件删了」也不等于「列表里不见了」。

本插件的做法：把子会话目录搬进可恢复的回收站，并维护一份持久的墓碑账本（`<dshHome>/subagent-delete/tombstones.json`）。浏览器半按它过滤计数与面板，宿主半把它包进 `ctx.subagents.listDescendants`（宿主存在 `listChildren` 时也一并包装），让模型工具和界面看到同一份事实。父会话日志一个字节都不改。

## 功能

- 会话头部多出一个删除按钮（回收站图标 + 已删除条数），官方那格「N 个子智能体」原样不动，只是数字会随删除下降。
- 每一行：名称、label、模式（可继续 / 一次性 / 外部 / 未知）、运行态、下级数量，以及一个勾选框（运行中的行不能勾）。
- 删除单个：目标在运行 → 整单拒绝且磁盘零变化；目标还有下级 → 先返回 `has-children`，客户端二次确认后按 `cascade` 删除整棵子树。
- **批量删除**（面板工具栏）：
  - **删除选中**：把勾选的每棵子树作为一个回收站条目移走。运行中的行不会被勾选；若某个被选中的目标在执行前一刻仍在运行，整单拒绝、磁盘零变化。
  - **删除未运行**：从每个顶层子代理开始检查，整棵子树里没有任何运行中的成员才删；只要有一成员在跑，整棵子树跳过，并在面板里列出被跳过的名字。
  - **全部删除**：先按「叶子优先」逐个打断运行中的子代理，等整棵树安静下来（最多等 20 秒），再把全部子树放进**同一个**回收站条目。中途新冒出来的子代理也会被收进去。超时会拒绝并保持磁盘不变。
- **回收站批量清理**：勾选若干条目后「彻底删除选中」，或「清空回收站」；两者都要再点一次确认。
- 幽灵行：catalog 里还留着、会话文件早已不在的行，同样可以删除（只写墓碑，没有目录可搬），计数照样下降。
- 回收站区：**恢复**（目录搬回原位、墓碑消失、计数与列表复原）与**彻底删除**（真删，不可恢复；该行的 id 永久留在墓碑账本里，重启后也不会重新冒出来）。
- 模型工具 `delete_subagent`（`sessionId` 或 `name`、`cascade`、`dryRun`、`parentId`）。`name` 相对调用者解析：短名（如 `worker`）或调用者之下的斜杠路径都行，从根开始的完整路径同样接受；`sessionId` 直接指定目标，不做名字解析。
- 8 个 HTTP 路由，供浏览器半与外部脚本使用。

## 安装

1. 打开 设置 → 插件 → 市场，搜索 `dsh-subagent-delete`
2. 点安装
3. **完全退出 DSH，再重新打开**

桌面版（Electron）与 Web 版共用同一份插件，装一次即可。需要 DSH 0.2.2 或更新。

### 从本地目录装（改代码时用）

插件是零依赖的本地包（只 import `node:` 内置模块），也可以直接从源码目录挂上去。

```bash
dsh plugin --profile web add "D:/path/to/dsh-subagent-control/dsh-subagent-delete"
```

桌面版的 profile 由 Electron 独占，命令行会被拒绝（`profile "desktop" is managed exclusively by the Electron application`），所以改成手工三步：

1. 在 `$DSH_HOME/profiles/desktop/package.json` 的 `dependencies` 里加
   `"dsh-subagent-delete": "link:D:/path/to/dsh-subagent-control/dsh-subagent-delete"`；
2. 在同一个文件的 `dsh.profile.bundles` 数组里加 `"dsh-subagent-delete"`；
3. 在该 profile 目录下跑 `pnpm install`，它会按 `dependencies` 建好链接。

然后**完全退出桌面版再重开**（Electron 宿主只在启动时合成 profile）。

> 也可以在桌面版的插件市场界面里安装本包，效果相同。

### 验证安装

```bash
dsh --profile web --dump-config | tail -20
# 末尾应出现：
#   - id: subagent-delete
#     name: dsh-subagent-delete
#     config: { trashRoot: null, headerMode: additive }
```

## 配置

`cordis.patch.yml` 里的 `config`，全部可选：

| 键 | 默认值 | 说明 |
| --- | --- | --- |
| `dshHome` | `$DSH_HOME` → `~/.dsh` | 宿主家目录；插件只读它来推导下面两项 |
| `trashRoot` | `<dshHome>/session-trash` | 回收站根目录。**必须与会话目录同卷**，否则 `rename` 报 `EXDEV` |
| `projcacheDir` | `<dshHome>/storages/session_projcache/sessions` | 投影缓存目录；删除时同步搬走该会话的 `.json` |
| `headerMode` | `additive` | 只剩 `additive` 一种行为：用新 id 并排多一格。`shadow`（复用官方 cell id 顶掉原计数格）已废弃，配了也按 `additive` 走 |

## 数据落盘

删除一个子代理（或一批，整批共用一个 `entryId`）后：

```
<trashRoot>/<entryId>/
  entry.json                     清册：parentId、childIds、label、name、deletedAt、items[].originalDir/moved
  sessions/<childId>/            原 <sessions>/<slug>/<childId>/ 整个目录
  projcache/<childId>.json       原投影缓存记录
```

- `entry.json` 的 `items[].moved: false` 表示这是幽灵行（没有目录可搬），恢复只需删清册。
- 恢复按清册原路搬回，然后删除清册并去掉这些 id 的墓碑；彻底删除直接删整个 `<entryId>` 目录，但这些 id 在墓碑账本里标成 `permanent: true`，永久隐藏。
- 墓碑账本独立于回收站存放：`<dshHome>/subagent-delete/tombstones.json`。首次升级时从旧清册自动补齐；账本损坏会明确报错，不会假装没删过。
- 父会话的 `session.v4.jsonl.zstd` 永远不被修改。

## 接口

全部 `POST` + `application/json`，路径前缀 `/api/dsh-subagent-delete`：

| 路由 | 请求 | 返回 |
| --- | --- | --- |
| `/state` | `{}` | `{ ok, headerMode, trash: [...], tombstones: [...] }` |
| `/list` | `{ parentId }` | `{ ok, parentId, children: [...], descendants, diagnostics, trash }` |
| `/delete` | `{ childId, parentId?, cascade?, dryRun? }` | `{ ok, entryId, childIds, parentId }` |
| `/delete-batch` | `{ parentId, mode: 'selected', childIds: [...], dryRun? }` | `{ ok, entryId, childIds, parentId }`；`selected` 一次提交选中的多棵子树 |
| `/delete-batch` | `{ parentId, mode: 'inactive', dryRun? }` | `{ ok, entryId?, childIds, parentId, skipped: [{ id, label, runningId }] }` |
| `/delete-batch` | `{ parentId, mode: 'all', interruptRunning: true, dryRun? }` | 先打断运行中的成员再整批搬走，返回同上（无 `skipped`）；不带 `interruptRunning` 时只要有一个成员在运行就整单拒绝 |
| `/restore` | `{ entryId }` | `{ ok, childIds, parentId }` |
| `/purge` | `{ entryId }` | `{ ok, childIds, parentId }` |
| `/purge-batch` | `{ entryIds: [...] }` | `{ ok, purged: [...], childIds: [...], failed: [{ entryId, message }] }` |
| `/purge-all` | `{}` | `{ ok, purged: [...], childIds: [...], failed: [...] }` |

拒绝一律 `HTTP 200` + `{ ok: false, code, message }`。

批量接口的 `dryRun: true` 只报告会动哪些 id，不移动、不打断、不写墓碑。`mode: 'all'` 的 `skipped` 仅在 dry run 时用来列出当前正在运行的 id。

## 拒绝码

| code | 含义 | 磁盘 |
| --- | --- | --- |
| `bad-request` | 参数缺失/非法（含路径穿越） | 未变 |
| `not-a-subagent` | 目标不是子会话（有 `origin` 但不是 `subagent`） | 未变 |
| `not-found` | 没有该会话目录，且调用方没给 `parentId` | 未变 |
| `has-children` | 目标还有下级，未传 `cascade` | 未变 |
| `child-running` | 目标或其后代正在运行 | 未变 |
| `child-resident` | 目标仍驻留内存且插件没拿到它的 handle（插件加载前就已存在） | 未变 |
| `cross-device` | 回收站与会话目录不在同一卷 | 已回滚 |
| `rename-failed` | 移动被占用/权限挡住，重试后仍失败 | 已回滚 |
| `interrupt-timeout` | `mode: 'all'` 等了 20 秒仍有子代理没停下来 | 未移动任何文件（已发出的打断不会撤回） |
| `purge-failed` | 单条 `/purge` 删除目录失败 | 墓碑已是永久，文件可能残留 |

## 风险与限制

- **官方计数格怎么降的**：插件不碰官方组件，而是在浏览器半包一层会话列表快照（`ctx.sessions.list.set`），把墓碑里的行从 `subagentCatalog` 里过滤掉。官方计数格照旧读这份快照，数字自然少算。宿主升级若改了 `subagentCatalog` 的投影 key 或列表快照形状，过滤会静默失效（计数复原，删除功能仍在）。
- **`list_agents` 怎么跟着变干净**：宿主半把 `ctx.subagents.listDescendants` 包了一层（宿主若还提供 `listChildren` 也一并包装），返回前按同一本墓碑账本过滤；恢复的行立刻重新可见，彻底删除的行重启后也回不来。若宿主未来改了这些方法的返回形状或不再可写，插件会在日志里告警，删除本身仍可用。
- **官方那格可能整格消失**：官方在条目为 0 时不渲染计数格（`entries.length > 0` 才可见），删光后按钮会不见，属官方行为；此时用本插件自己那格恢复。
- **重启才会生效**：改完 profile 必须重启宿主；重启会中断正在跑的会话（含正在跑的子代理）。
- **运行中的子代理默认不能删**：单删和「删除未运行」都会跳过或拒绝正在运行的子树。「全部删除」是唯一会替你打断它们的入口，必须显式确认；它只负责停下来再搬文件，不保证保留运行中的输出。
- **插件加载前就驻留内存的子会话**：插件通过包裹 `ctx.agents.resume/create` 拿到 `AgentHandle`，只能释放它自己见过的那部分。启动时已在内存里的子会话会被 `child-resident` 拒绝——重启宿主后再删。
- **父会话日志无法清理**：catalog 行永久存在，计数和列表靠墓碑过滤。若卸载本插件，被删行会重新出现在计数和列表里（可恢复的目录仍在回收站里，可用 `/restore` 搬回；已彻底删除的只剩永久墓碑，但卸载后没人再读它）。
- **投影缓存**：`session_projcache` 域被 `SessionProjectionCache` 独占，插件不能二次 open，因此直接按文件搬（`sessions/<id>.json`）。宿主重启后会用磁盘事实重建，缓存丢了不影响正确性。
- **跨卷会失败**：`trashRoot` 必须与会话目录同卷，否则 `rename` 抛 `EXDEV`，插件报 `cross-device` 并回滚。
- **桌面版与 Web 版共用同一个 `$DSH_HOME`** 时，回收站是共享的：一端删除，另一端刷新后同样看到墓碑。

## 测试

```bash
npm test    # 宿主半 164 项 + 浏览器半 28 项旧用例及批量界面检查
```

两套测试都不联网、不碰真实会话：它们在临时目录里建夹具。

## 兼容性

- `engines.dsh`: `>=0.2.1-rc.1`（不设上界；实测 0.2.2-rc.5、0.3.0-rc.5、0.4.0-alpha.1）。
- `engines.node`: `>=24`。
- 不兼容时宿主会在启动时把该行标成 `disabled` 并打印告警；用
  `dsh plugin --profile <p> allow-version dsh-subagent-delete@0.1.0 --dsh-version <exact> --accept-risk` 放行。

## 技术细节

宿主半与浏览器半怎么分工、为什么父会话日志一个字节都不改、哪些约束逼出了现在的写法：[docs/implementation.md](docs/implementation.md)。

## 许可

MITNC-1.1
