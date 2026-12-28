# dsh-subagent-control

**让任意智能体都能列出、追问、中止自己派出的子代理。**

`list_subagents` · `send_subagent_message` · `interrupt_subagent` · `redirect_subagent`

> [English](README.en.md) | 中文

这个仓库一共七个包，都要各自安装。你现在看的是第一个：给智能体用的子代理管理工具。另外六个在下面的「相关插件」里。

DSH 里，智能体可以把一部分活交给另一个智能体去做，被派出去的那个叫「子代理」。这个插件让派活的那一方能看见它们、给它们补话、把它们叫停。

## 什么时候用得上

- 派了几个子代理分头干活，想知道还有谁在跑、跑到哪一步
- 想给某个正在干活的子代理补一句话
- 想叫停跑偏的那个，让它停下来
- 想让一个子代理改做别的事：先叫停再改口，希望这一下不要分成两步
- 子代理自己又派了一层，上面也要管得住

## 四个工具

| 工具 | 做什么 | 参数 |
| --- | --- | --- |
| `list_subagents` | 列出自己派出的子代理 | `scope`：`children`（默认，直接子代理）/ `descendants`（整棵子树） |
| `send_subagent_message` | 给一个子代理补一句话 | `subagent_id`、`message`、`wait_ms`（可选） |
| `interrupt_subagent` | 叫停某个子代理当前这一轮 | `subagent_id` |
| `redirect_subagent` | 叫停之后立刻改口，一步做完 | `subagent_id`、`message` |

装好之后，智能体调一次 `list_subagents`，拿到的是每个子代理一行：

```
3b0f9c1e  running   "review the patch"  name=reviewer  depth=1
7d2a44b0  inactive  "check the tests"   path=reviewer/checker  depth=2
```

从左往右是：id、当前状态、引号里它正在做的任务、可称呼的名字、深度。`depth=1` 是你直接派出去的，`depth=2` 是它再派出去的。`running` 表示正在跑；`inactive` 只表示这一刻没有回合在执行，不是子代理没了，发条消息就能唤醒。

名字那一段就是这三个工具认的地址，照着抄就行：你直接派出去的用 `name=`，更深一层的用 `path=`（从你这一层往下，用斜杠连起来）。之所以分两种写法，是因为深一层的名字可能在另一条分支上被重名用了，光看名字分不清是哪一个，加上它从你这一层的位置就不会认错。

要是你另外装了 `dsh-subagent-route`，每行中间还会多出一段它现在用的渠道和模型，方便你决定要不要给它换一个。

补话、打断、改口都只要一个地址（或者 id）加一句话。有一点值得知道：它们都会告诉你实际发生了什么，而不是只说一句「已提交」。打断的时候，如果那个子代理当时根本没在跑，你会看到「没有可停的回合」，而不是一个假的成功；补话的时候，如果对方还没取走这句话，你会看到「还在队列里等着」。要是给了一个既没在跑、也不在你手下的地址，会直接报错说找不到，而不是回你一句「没在跑」——这两件事听起来像，但一个是地址写错了，一个是它真的闲着。

改口这件事单独有个工具，是因为它必须一次做完：先停下当前这一轮，等它真的停下来，再把新指令交过去。分成两次调用的话，中间那句新话可能被当成对正在被取消的活儿的插话，而不是一个新任务。

## 安装

1. 打开 设置 → 插件 → 市场，搜索 `dsh-subagent-control`
2. 点安装
3. **不用重启**——这是纯宿主侧插件，装完四个工具立刻可用

带界面页的插件才需要完全退出 DSH 再打开，这个不是。

## 可选功能（两个，默认关闭）

| 面板里显示的名字 | 工具 | 作用 |
| --- | --- | --- |
| 等待子代理 | `wait_subagents` | 在当前回合等整棵子树跑完，而不是先结束回合 |
| 委派预算与停因 | `subagent_budget` | 只读报告：深度上限、每层的人数、在跑和已停的数量，以及每个子代理为什么停了（正常结束、被谁叫停、报错原因） |

在 设置 → 插件 → 已安装 → `dsh-subagent-control` 下面逐个打开，打开一个只注册一个工具。

## 相关插件

- [dsh-team-limits](https://github.com/SpaceRelay/dsh-subagent-control/tree/main/team-limits) —— 调 Agent Team 的任务数上限，以及新会话是否默认开启团队协作
- [dsh-human-wait](https://github.com/SpaceRelay/dsh-subagent-control/tree/main/human-wait) —— 等你的回答、审阅计划或批准请求时，不让 120 秒的运行限时把它判成超时
- [dsh-find-session](https://github.com/SpaceRelay/dsh-subagent-control/tree/main/dsh-find-session) —— 会话内 / 跨会话关键词查找
- [dsh-subagent-route](https://github.com/SpaceRelay/dsh-subagent-control/tree/main/subagent-route) —— 在任何一个对话里，把子代理派到别的渠道或别的模型上；已经派出去的也能中途换
- [dsh-subagent-delete](https://github.com/SpaceRelay/dsh-subagent-control/tree/main/dsh-subagent-delete) —— 逐个或成批删掉不想要的子代理（可一键全删，先停掉运行中的），移进本机回收站，误删能恢复，头部计数和子代理列表跟着降，彻底删除后永久隐藏
- [dsh-ui-organize](https://github.com/SpaceRelay/dsh-subagent-control/tree/main/dsh-ui-organize) —— 整理左侧栏和设置左列的入口：隐藏、排序、置顶、分组、调宽度，还能存多套布局；纯本地运行，不联网

它们各有各的用途，所以是六个独立的包，要单独安装，不会跟着本包装上。

## 常见问题

**装完怎么确认能用？** 让智能体调一次 `list_subagents`。这些工具是给智能体用的，界面上不会多出按钮。

**为什么只列出一两个？** 默认只列直接子代理。要看整棵树，`scope=descendants`。

**inactive 的还能用吗？** 能。它只是这一刻没在干活，发条消息就醒。

**和 `dsh-subagent-library` 冲突吗？** 两者都注册 `list_subagents`，同时装只有一个生效，选一个。

## 隐私与开销

- 只读子代理列表，不写文件、不联网、没有配置项；打开「委派预算与停因」后还会只读子代理自己的会话记录来看停因，同样不写任何东西
- 零依赖，不引入任何运行时包

## 卸载

在插件面板里停用或卸载，不会留下任何残留。

## 技术细节

实现、与内置工具的边界、两个组件的细节、测试：[docs/implementation.md](https://github.com/SpaceRelay/dsh-subagent-control/blob/main/docs/implementation.md)

## 许可

MITNC-1.1，见 [LICENSE](./LICENSE)。源码与问题反馈：[github.com/SpaceRelay/dsh-subagent-control](https://github.com/SpaceRelay/dsh-subagent-control)。
