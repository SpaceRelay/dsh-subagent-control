# dsh-subagent-control 实现说明

面向维护者。用户向说明见 [../README.md](../README.md)。

## 为什么还需要这四个工具

Harness 自带 `list_agents`、`send_message`、`interrupt_agent`，这三件优先用它们。它们留下的空档是：`list_agents` 从树根列整棵树，不提供「只看我自己派的」这个筛子；`send_message` 按名字发给同树的任何智能体，只说「发出去了」；`interrupt_agent` 在出厂配置里是关着的；没有任何工具能一步做到「停下来并改口」。

DSH 0.2.2 起，Agent Team 不再往成员作用域里注册同名工具，成员关系就是普通的子代理血缘，没有 team 标记可解析。本包因此只补这几个空档，不再处理团队角色。

## 工具与底层调用

| 工具 | 参数 | 底层调用 |
| --- | --- | --- |
| `list_subagents` | `scope?`：`children` \| `descendants`（默认 `children`） | `ctx.subagents.listDescendants()`，默认取 `depth === 1` |
| `send_subagent_message` | `subagent_id`、`message`（必填）、`wait_ms?` | 先在调用者子树里解析称呼 → `ctx.subagents.resolveName()` 兜底 → `ctx.subagents.sendMessage()`，然后轮询 `ctx.agents.get(id).inbox` 判断是否已被取走 |
| `interrupt_subagent` | `subagent_id`（必填） | 先确认目标在子树里，再读 `ctx.agents.get(id)` 定状态，再 `ctx.subagents.interrupt()`，带祖先权限 |
| `redirect_subagent` | `subagent_id`、`message`（必填） | 同上先确认、先停，等目标不再 `running`（上限 1.5 秒），再 `sendMessage()` 交新指令 |

输出行格式 `id  状态  "标签"  name=|path=  渠道/模型  depth=`；状态来自 `ctx.agents.get(id)?.status === 'running'`。渠道和模型那一列只在 `dsh-subagent-route` 也在时出现：判断方式是不注入依赖地 `ctx.get('llm')`，拿不到就照旧输出，所以本包对那个插件没有硬依赖。地址那一段是这三个工具真正认的写法：直接子代理印 `name=`，深一层的印 `path=`（它相对调用者的路径），因为深层的裸名可能在另一条分支上被重名用了。

## 报真话的三处

- **`interrupt_subagent` 返回三态**（`running` / `idle` / `not-loaded`），因为 `interrupt()` 本身是 fire-and-return：目标未驻留或正在关闭时它直接返回，什么都不做。原来的实现无条件回 `accepted: true`，等于把「没停成」也说成「已停」，现在按 `ctx.agents.get(id)` 有没有、在不在跑分成三态如实回报。
- **`send_subagent_message` 返回 `claimed` / `pending` / `unobserved`**，靠轮询目标 `inbox` 的 `nextTurn` + `nextStep` 里还有没有这条 `messageId` 来判断。`unobserved` 是目标未驻留（消息落在持久化存储里，进程内看不见）——这种情况不猜，直接说看不见。`wait_ms` 上限 30 秒，默认 0 只查一次。
- **`redirect_subagent` 单独成工具而不是给 `interrupt` 加参数**，因为顺序有意义：`sendMessage()` 内部用的是 `delivery: 'steer'`，如果目标还在跑，新指令会被当作对正在被取消的那一轮的插话；先停、等它真的停下来（`status` 不再是 `running`）、再发，才会被当成新任务。

## 名字寻址

宿主的 `resolveName(caller, name, signal)` 是从**树根**往下解析的：`lead` 返回树根，斜杠路径沿目录逐段下走，查不到且不含 `/` 的文本原样当 Session id 返回。这对根调用者够用，对子代理自己不行——它 `list_subagents` 里看到的是自己手下的名字，可 `resolveName` 从根找，找不到就把它当 id 用，于是发消息报 `unavailable`、打断回一句 `not-loaded`（明明是 `running`），而且不报错。

所以插件先在自己的子树里解析：`listDescendants(caller.id)` 里按 `row.name === reference || row.path === reference` 匹配，命中就返回它的 id；一次都没命中再交给 `resolveName` 兜底（根相对路径和 `lead` 仍然有效）；文本不符合名字形状的直接当 id 透传。重名时报错并列出候选的 id 和 path，不替调用者挑分支——唯一例外是 depth-1 里只命中一个，那正是默认列表显示的那一个。

另外 `interrupt()` 对没有激活记录的 id 是静默返回的，插件曾把这个沉默读成 `not-loaded`，于是一个写错的地址会得到一句笃定的「没在跑」。现在 `interrupt_subagent` 和 `redirect_subagent` 会先确认目标要么已加载、要么在调用者子树里，两者都不是就明确报错；真正的冷子代理仍然如实回 `not-loaded`。

## 行为与边界

- **一次性子代理被隐藏。** 它们无法接受后续消息，列出来只会引诱一次必然失败的调用。
- **坏记录报告而不抛出。** 状态读不出来的子代理以诊断条目返回（`corrupt` / `unsupported` / `unavailable`），不会让整个列表失败。
- **`send_subagent_message` 能发到同树的任何智能体。** 这是 0.2.2 起服务本身的规则，插件不越过它；内置的 `send_message` 做的是同一件事，只是按名字寻址，而且它只说「发出去了」。
- **`interrupt_subagent` 和 `redirect_subagent` 都能到后代**，所以上级也能叫停孙代。
- **每个失败都写明原因**：没有调用者、未知 id、或者不是你的子代理。
- **无配置、无存储。** 核心四工具只读 `subagents` / `agents` 服务，不写任何东西；可选组件额外只读会话日志，见下文。

## 停与改口是两件事

这一节的结论来自 2026-12-10 在真实运行环境里的实测，不是推断。做法是起一个子代理让它跑一条很长的命令，然后在它运行中分别调用这两个工具，再回读子代理自己的会话记录逐条核对。

单独调 `interrupt_subagent` 时，正在跑的那一步会被中止：那条命令的作业先结束，工具结果返回 `Error: tool call aborted`，随后这一回合以「被父级中止」结束。子代理本身还在，只是停下来了，什么也不做。要它接着干活，得再发一条消息，它会在下一个回合读进去再执行。也就是说，停下和交代新任务之间隔着一个回合。

`redirect_subagent` 把这两步连成一次操作。实测记录里的顺序是：旧作业结束、旧回合中止，新指令作为一条待读消息进入收件箱，新的回合立刻启动并把这条消息读进来执行。子代理还是原来那个，上下文没丢，也没有另起一个替身。新指令是在中止之后到达的，所以不会出现「话还没说完就被掐掉」的情况。

顺带记下两个容易误解的点。一是这两个工具返回的都是一句话确认（「已请求中止」「已停下并转交新指令」），那是请求已送达的意思，不是最终结果，判断有没有真停下要回读会话记录或再看一次列表里的状态。二是被打断时队列里已经排着的消息不会丢，它们会在下一个回合照常被读出来，这一点在 `interrupt_subagent` 的实测里确认过。

## 兼容性

- 需要带 `tools`、`subagents`、`agents` 服务的 DSH（0.2.x 及以上）。
- Node `^22.19.0 || >=24.0.0`。
- **零外部依赖**——没有运行时依赖、没有 peer 依赖，不 import 任何包名；唯一的 import 是包内相对路径的共用小函数（`components/shared.js`）。工具是带显式 JSON Schema 的普通工具表对象，所以从 npm 装和从软链装表现一致。

## 同名冲突

`dsh-subagent-library` 也注册全局 `list_subagents`。两个全局同名注册不能同时生效：装其中一个，并记住另一个可能盖住它。

这四个名字是特意选的，**不**与内置的 `list_agents` / `send_message` / `interrupt_agent` 撞名。

## 开发者安装

通过插件面板 / 市场，或者让智能体执行 `plugin_manager install_bundle`。

从检出目录装时传**目录路径**而不是 npm spec。宿主侧插件装完立即生效，不需要重启；四个工具立刻可见，插件行处于启用状态。

## 两个可选组件

两个额外工具作为**独立组件**发布，各自在插件面板里有单独一行和开关（等待子代理 / 委派预算与停因）。两个默认都关闭；打开一个只注册一个工具。

| 组件 | 工具 | 做什么 | 风险 |
| --- | --- | --- | --- |
| 等待子代理 | `wait_subagents` | 等整棵子树跑完（受 `timeout_seconds` 限制）而不是先结束回合 | 最多阻塞到超时 |
| 委派预算与停因 | `subagent_budget` | 只读报告：深度上限、树有多深、每层几个、运行/已停数量，以及每个子代理为什么停了。停因行可用 `subagent_id`、`scope`、`include_completed`、`limit` 收窄 | 只读会话日志，见下 |

「委派预算与停因」的数人部分来自 `ctx.subagents.listDescendants()`，始终统计整棵子树；停因部分通过 `sessionPersistence.open(id, 'read')` 只读每个子代理自己的会话日志，取最后一回合的结束原因（正常结束、被谁叫停、报错码等），`scope` 等参数只收窄停因行。因此这个组件额外注入 `sessionPersistence`：会话存储服务不可用时整个组件不加载。它不写任何东西，也不启动、叫停或发消息。

## 测试

```powershell
npm test    # node test/smoke.mjs && node test/smoke-extras.mjs
node test/schema.mjs "<DSH 安装目录>/node_modules/@deepseek-ai/dsh-tools/lib"
```

`npm test` 覆盖：注册表形状、投影与渲染、服务调用的参数、子树内按名字/路径寻址（含「调用者本身是子代理」这一情形，用一个复刻宿主根锚行为的假 `resolveName`）、重名报错、子树外目标被拒、无调用者时报错、停因对会话日志各种结束形状的投影，以及两个组件各自单独挂载时只注册一个工具。

`test/schema.mjs` 把每个参数与输出 Schema 交给 DSH 安装目录里那份真正的校验器（`assertObjectJsonSchema` / `assertSupportedJsonSchema`）跑一遍。离线自测只能证明定义长得像工具表对象，证明不了 Harness 会收下这套 Schema；这个脚本补上那一段，Schema 写错会在装之前就失败。注意打包后的 `shared-*.js` 把这两个函数导出成压缩别名 `p` 和 `m`，脚本里按别名取。

以上两个脚本都不碰运行中的 Harness。装进 profile 之后另有一轮手工验收：确认四个工具名出现在工具表里，再起一个子代理，依次用 `list_subagents` 列出、`send_subagent_message` 补话、`interrupt_subagent` 叫停、`redirect_subagent` 停下并改口，每一步都回读子代理的会话记录核对真实效果。2026-12-10 这一轮全部通过，结论记在上文「停与改口是两件事」。
