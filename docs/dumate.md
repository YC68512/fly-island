# 百度搭子（DuMate）会话接入

Fly Island 在 Agent 页列出百度搭子桌面端（DuMate）的会话。与 Claude Code、Codex 不同，DuMate **不安装钩子、不写任何文件**：只读它自己的本地库，因此审批仍在 DuMate 自己的窗口里完成（与 WorkBuddy 同一套做法）。

实现位于 `src-tauri/src/agent_status/dumate_sessions.rs`，从既有的 `list_agent_sessions` 与 `focus_agent_window` 命令接入，没有新增命令、事件或 localStorage key。

## 数据来源

DuMate 桌面端使用 OpenCode 形态的 SQLite 库：

```
%APPDATA%\qianfan-desktop-app\qianfan_desk_xdg\<安装 id>\data\opencode\opencode.db
```

设置环境变量 `DUMATE_HOME` 时优先读该目录。每次重装会换一个安装 id，所以**所有**安装目录都会被读，同一个会话以较新的一条为准。

| 表 | 用途 |
|---|---|
| `session` | 一行一个会话；只取 `parent_id IS NULL` 且未归档、未删除的根会话 |
| `message` | 会话的每一轮；`data` 是 JSON，`role` 区分用户与助手，`modelID` 是本次使用的模型 |
| `part` | 一轮里的流式片段：`reasoning`、`tool`、`step-start`、`step-finish`、`text` |
| `todo` | 会话的任务清单：按 `position` 读取 `COALESCE(NULLIF(subject, ''), content)` 和 `status`，跳过 `cancelled` 与 `time_deleted` 非空的项 |

只读取，不写入、不加锁（`sqlite_read::open` 用只读连接，200 ms busy timeout 到点就让步）。绝不抓 Cookie、密钥或上传会话正文。

## 状态判定

`turn_state()` 用**最新一轮**的 part 判断这一轮走到了哪：

| 情况 | 结果 |
|---|---|
| 最新一轮是用户提问、还没有回复 | 进行中（等模型） |
| 最新 part 是 `step-finish` | 已完成 |
| 最新 part 是 `step-start` / `text` / `reasoning` / `tool` | 进行中（模型还在写） |
| 最新的 `tool` 的 `state.status == "error"` | 失败（重试成功则读作已完成） |
| 拿不到 part | 未知 |

再结合「这一轮最后更新时间距今多久」得出卡片上的最终状态（`session_phase` + `AGENT_RUNNING_STALE_AFTER_MS`）：长时间没有新写入的“进行中”会转为**已过期**，避免一个卡死的会话永远亮着。

### 已知限制：不报“等待审批”

DuMate 的库里**没有**说明哪个工具调用在等用户，所以这个来源目前不会出现 `waiting` 状态。要让“等待审批”可见，只能另找信号（DuMate 的内部接口或桌面 UI 事件）；在拿到可靠信号前，宁可如实显示“进行中”，也不做一个假的等待按钮。

## 缓存

前端以约 1 秒的间隔轮询，所以每次轮询都全量查库代价过高。缓存做法与 `workbuddy_sessions.rs` 一致：

- **缓存键**是主库和 `-wal` 文件各自的（大小, 修改时间）。只看主库是不够的：WAL 模式下新写入先落在 `-wal`，主库文件看起来没变。
- **缓存内容是解析结果**（标题、提示、最后回复、模型、时间、任务进度），**不缓存 `phase`**。`phase` 依赖“现在几点”，每次轮询按当时的 `now` 重算，否则一个“进行中”的会话永远不会变成“已过期”。
- 库数量上限 `CACHE_LIMIT`，超出时整体清空（与 WorkBuddy 同策略）。

## 聚焦

点击会话会把 DuMate 主窗口切到前台。DuMate 的记录里不保存窗口句柄，也不知道窗口当前显示哪个会话，所以取该程序最前面的窗口，这是能做到的最好匹配（`focus_desktop()`）。

## 任务进度

会话的 `todo` 表复用 Claude / Codex 的 `TodoProgress` 逻辑：`completed` 计入 `done`，`in_progress` 的第一条文本（截短到 60 字符）作为 `current`，写入既有的 `todos` 字段（不新增命令、事件或 localStorage key）。`cancelled` 不计入 `total`，避免取消的步骤永远卡住进度；全部完成时不显示进度，只显示未完成的清单。旧库没有 `todo` 表时静默视为无任务清单。

## 静默失败诊断

轮询打开库或 SQL 查询失败时仍回退为空结果（不打断小岛），但会写一条无内容的诊断事件 `[agent] dumate_store stage=<阶段> reason=<原因>`：

- `stage`：`open`、`sessions`、`messages`、`parts`、`todos`。
- `reason`：打开失败为 `open_failed`；查询失败按 SQLite 错误码分为 `busy`（`SQLITE_BUSY` / `SQLITE_LOCKED` 争用，通常短暂）和 `query_failed`（缺表、缺列等 schema 变化）。

同一 `stage` 每 5 分钟最多写一次，避免 1 秒轮询刷屏。事件只含上述固定英文标识，不含库路径、SQL 参数、会话正文或原始报错字符串；可在「设置 → 关于 → 问题排查 → 导出诊断包」的近期事件或日志文件中查看。若导出包里反复出现 `query_failed` 而库里实际有会话，优先怀疑 DuMate 升级改了库结构。

## 升级风险

依赖的是 DuMate 的**内部**库结构，随其版本升级可能变化。所有字段读取都做容错：缺表、缺列、JSON 形状不符时跳过该条会话或该部分数据，而不是报错或显示空卡片。

`cargo test --lib dumate` 覆盖了提问未回复、`step-finish` 完成、工具失败、重试成功、静默转过期、follow-up 提醒、任务清单进度/取消项/完成隐藏/无 `todo` 表兼容、失败日志限频、子会话/归档/删除过滤、空库与外来库，以及磁盘库的缓存失效与时间窗过滤。
