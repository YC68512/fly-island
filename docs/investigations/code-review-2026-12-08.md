# Fly Island（含百度搭子改动）代码审查与优化报告

审查对象：`fly-island/`（仓库内 fork），重点覆盖你改动的百度搭子（DuMate）部分，兼顾整体代码质量。
审查方式：静态阅读 + 命令实测（`cargo check`、`git show`、跨文件符号对比、单测清点）。
审查日期：2026-12-08

---

## 一、总体结论

代码**能编译、能运行**（`cargo check` 通过，实机 16052 进程运行正常），改动思路也站得住：只读 DuMate 的 SQLite、不写库、不装 hook，与 WorkBuddy 的定位一致。

但存在 **1 个功能性缺陷**、**1 个性能隐患**、**1 组契约/文档不同步**、**若干可读性问题**。下面按严重程度排列，每条都给出文件、行号、证据和建议方案。

| 编号 | 问题 | 严重度 | 影响 |
|---|---|---|---|
| P1 | DuMate 会话无法单独开关，混在别人的数量里 | 高 | 用户无法关闭，且会虚增运行计数 |
| P2 | 图标是临时占位磁贴，且宿主标签回退链路漏了 DuMate | 中 | 视觉上像“未完成的插件” |
| P3 | 每次轮询全量扫库，无缓存（同类模块都有） | 中 | 1 次/秒 × 36 次查询，长期空转 |
| P4 | 契约文档、架构文档、数据存储文档全部未记录 DuMate | 中 | 违反仓库硬性规则，后续易被改坏 |
| P5 | 代码格式与风格不一致（缩进错乱） | 低 | 评审噪音 |
| P6 | 测试覆盖缺前端与 `tests.rs` 集成层 | 中 | 回归保护不足 |

---

## 二、P1（高）：DuMate 会话没有独立开关

### 现象

DuMate 会话在界面上**无法单独隐藏**，且关闭别的来源时会连带影响它的计数。

### 证据

`src/features/agent-status/useIslandAgentSessions.ts:29`

```ts
() => filterSessions(allAgentSessions, { claudeCode: ..., codex: ..., dsh: ..., workbuddy: settings.agentShowWorkbuddy, ...native }),
```

`filterSessions`（`sessionList.ts:71`）的判定是 `filter[session.provider] !== false`：

```ts
const shown = sessions.filter((session) => filter[session.provider] !== false);
```

你只在类型里加了 `dumate?: boolean`（`sessionList.ts:68`），但**没有任何地方真正传入 `dumate` 这个值**。结果是 `filter["dumate"]` 恒为 `undefined`，`undefined !== false` 成立，所以 DuMate 会话**永远显示**。

同时 `settingsDefaults.ts:57-67` 里有一整排 `agentShow*`，唯独没有 `agentShowDumate`；`normalizeAgentSettings.ts:9-28` 同样没读它；`AgentSettingsPage.tsx:61-75` 的设置项也没有 DuMate 一行。三处一起缺，说明是设计遗漏，不是笔误。

次要影响：`withoutHiddenProviders`（`status.ts:58`）用 `AGENT_PROVIDERS.filter((p) => !shown[p])` 判断隐藏来源。由于 `AGENT_PROVIDERS` 只含 `codex`/`claudeCode`，DuMate 不参与，暂不产生错误，但一旦后续补开关，这条链路也需要同步理解。

### 建议

三处一起补，改动很小：

1. `settingsDefaults.ts`：加 `agentShowDumate: true`
2. `normalizeAgentSettings.ts`：加 `agentShowDumate: settings?.agentShowDumate !== false`
3. `useIslandAgentSessions.ts:29`：filter 对象里加 `dumate: settings.agentShowDumate`
4. `AgentSettingsPage.tsx`：在 WorkBuddy 那一行后加一个 `SettingsToggleRow`
5. `i18n` 五个语言文件加 `sources.dumate` 与 `sources.dumateHint`

注意第 3 步要同时把它加进 `AgentSessionSettings` 的 `Pick<...>` 类型列表（`useIslandAgentSessions.ts:11-14`），否则 TS 会报错。

---

## 三、P2（中）：图标资源与宿主标签链路

### 3.1 图标是占位磁贴

`src/assets/brands/dumate.svg` 内容：

```svg
<!-- 临时占位磁贴：等拿到可打包的官方标识后替换为本文件（规则见同目录 README.md）。 -->
<rect width="24" height="24" rx="6" fill="#4b5563"/>
<circle cx="12" cy="12" r="5.4" .../>
```

这是一个灰底加空心圆，任何 App 都能用，**不具辨识度**。同目录 `README.md` 要求每个图标登记来源、官网和许可；`dumate.svg` 未登记。

### 3.2 宿主标签回退漏了 DuMate

`src/features/agent-status/SessionHostLabel.tsx:18`

```ts
const brand = dsh ? "dsh" : host.name === "WorkBuddy" ? "workbuddy" : null;
```

这里按程序名硬编码了两个品牌。DuMate 会话的 `host.name` 是 `"DuMate"`（见 `dumate_sessions.rs:30` 的 `HOST_NAME`），取不到程序图标时会走到 `FALLBACK_ICONS[host.kind]`，也就是一个通用窗口图标，**不会显示你新加的 `dumate.svg`**。

也就是说：你加了图标资源，也接进了 `AgentProviderIcon`，但会话列表的宿主标签这条路径用不到它。

### 建议

1. 拿到官方标识后替换 `dumate.svg`，并在 `src/assets/brands/README.md` 补一行登记（来源、官网、取得日期、权利归属）。
2. 把 `SessionHostLabel.tsx:18` 的硬编码改成映射表，顺带把 `dumate` 接进去。当前写法每加一个桌面端就要改一行三元表达式，已经出现漏改，属于同类问题的复发点：

```ts
// 建议：按 host.name 取品牌，新增桌面端只加一行数据
const DESKTOP_BRANDS: Record<string, AgentProvider> = { WorkBuddy: "workbuddy", DuMate: "dumate" };
const brand = dsh ? "dsh" : DESKTOP_BRANDS[host.name] ?? null;
```

---

## 四、P3（中）：每次轮询全量扫库，无缓存

### 现象

`dumate_sessions.rs` 没有任何缓存。而**同类模块全都有**：

| 模块 | 缓存 |
|---|---|
| `workbuddy_sessions.rs:59` | `static CACHE: Mutex<...>`，带 `CACHE_LIMIT = 256` 上限 |
| `dsh_sessions.rs:15` | `static CHECKPOINTS: Mutex<...>` |
| `dumate_sessions.rs` | **无** |

### 成本量级

前端轮询间隔为 **1000 ms**（`useIslandAgentSessions.ts:24` 传 `1000`，`useAgentSessions.ts:40-42` 用 `setInterval`）。

每次轮询，`dumate_sessions.rs` 会：

- `databases()`（第 44 行）→ **每次** `read_dir` + `canonicalize` 每个安装目录
- `sqlite_read::open`（第 184 行）→ **每次**新建数据库连接
- 对最多 12 个会话（`MAX_SESSIONS`），每个会话再跑 1 次 `session` 查询 + 1 次 `messages`（上限 40 条）+ 最多 2 次 `parts`（上限 80 条）
- 每条 message/part 都要 `serde_json::from_str`

保守估计 **每次轮询约 36 条 SQL + 数百次 JSON 反序列化**，且 `Connection` 每次重建。这对一个常驻托盘、每秒刷新一次的功能来说是无谓开销，笔记本上会影响续航。

### 建议

按 `workbuddy_sessions.rs` 的现成模式加缓存：以「数据库文件 mtime + 大小」做 `Stamp`，未变化直接返回上次解析结果，并保留 `CACHE_LIMIT` 式的上限防止无限增长。改动局限在 `dumate_sessions.rs` 一个文件内，不需要动接口。

---

## 五、P4（中）：文档与契约全部未同步

仓库 `AGENTS.md` 明确要求：对外契约写进 `contracts.md`，数据存放位置写进 `data-storage.md`，架构变化更新 `overview.md`。

实测结果：

| 文档 | 是否提到 DuMate |
|---|---|
| `docs/architecture/contracts.md` | 否（`dumate` 零命中） |
| `docs/architecture/data-storage.md` | 否（零命中） |
| `docs/architecture/overview.md` | 否（第 41/43 行有 DSH、WorkBuddy 的专门段落，无 DuMate） |

而 DuMate 实际引入了新的对外契约：

- 新 provider 值 `"dumate"`（出现在 `api.ts` 的 `AgentProvider` 联合类型里）
- 读取外部路径 `%APPDATA%\qianfan-desktop-app\qianfan_desk_xdg\<install>\data\opencode\opencode.db`
- 可选环境变量 `DUMATE_HOME`
- 新的聚焦分支（`focus.rs:177`）

这些都属于「会被外部引用 / 换机器就要对得上」的信息，按规则必须记录。另外 `docs/` 全目录对「DuMate / 百度搭子」零命中，新人接手时无从得知这个来源是怎么来的。

### 建议

补四处：`contracts.md` 的 provider 值清单、`data-storage.md` 的只读外部路径、`overview.md` 照 DSH/WorkBuddy 的格式加一段、以及一份 `docs/dumate.md` 专题（读哪个库、怎么判状态、有哪些限制）。

> 你写在项目根目录的三份规划 md（`DuMate-原生接入改动方案.md` 等）内容很完整，但放在 `fly-island/` 之外，仓库内看不到。可以把其中「实测结论 + 状态机」部分整理进 `docs/dumate.md`。

---

## 六、P5（低）：格式与风格

`src/features/agent-status/status.ts:23`

```ts
  claudeCode: "Claude Code",
dsh: "DeepSeek Harness",     // ← 缩进丢失
  workbuddy: "WorkBuddy",
```

原行是 `  dsh: "DeepSeek Harness",`，被这次改动改成了顶格。属于无意改动，但会污染 diff、也说明这次改动没有跑格式化。

同类问题：`quotaColors.ts:11` 把 `dumate: "#5c7cfa"` 追加到了长行末尾，该行实测 **161 字符**，邻近的同类行只有 99 字符。

### 建议

`dsh` 那行恢复两个空格缩进；`quotaColors` 按现有换行习惯另起一行。不建议为此专门引入格式化工具（那属于单独的一次提交）。

---

## 七、P6（中）：测试覆盖

对比同类来源的测试数量（`agent_status/tests.rs` 与 `mod.rs` 中的命中数）：

| provider | 引用数 |
|---|---|
| workbuddy | 14 |
| codebuddy | 7 |
| dsh | 8 |
| **dumate** | **3** |

`dumate_sessions.rs` 自带的 6 个单测质量不错（覆盖了 running/completed/failed/retry/stale/子会话过滤），但：

- **前端零测试**：`tests/` 目录全量搜索 `dumate` 为空。`dumate` 出现在 `api.ts` 的联合类型、`sessionList.ts` 的 `SessionFilter`、`quotaColors.ts` 的 `Record<AgentProvider, string>` —— 这三处都是**编译器能保证、运行时却没人验证**的位置。`quotaColors` 是 `Record` 全量类型，漏一个就编译失败，这点没问题；但 `filterSessions` 的行为（见 P1）恰恰是编译器管不到的地方，而它现在就错了。
- **`tests.rs` 集成层零覆盖**：`list_agent_sessions` 的编排（第 313 行）没有被任何测试触及。

### 建议

补两个小测试即可获得主要保护：

1. `tests/unit/agent-session-list.test.mjs` 里加一例：`filterSessions` 对 `dumate` 为 `false` 时会隐藏，为 `undefined` 时显示（这条一旦补上，P1 类问题下次就会被发现）。
2. `agent_status/tests.rs` 加一例：`list_agent_sessions` 在 `native` 不含 `dumate` 时仍返回 DuMate（明确“不受 native 门控”这一设计意图），避免以后有人误以为它该受 `wants()` 控制而“顺手修正”。

---

## 八、其它观察（非缺陷，供决策）

### 8.1 DuMate 不走 `native` 门控，是否需要节流

`mod.rs:313` 无条件调用 `dumate_sessions::list_sessions(...)`，而 cursor/codebuddy/hermes 等都在 `if wants("...")` 里、并套了 `throttled()`。

从设计上讲这是对的：DuMate 是本地只读、不需要用户开启。但既然无条件执行，**P3 的缓存问题就更值得修** —— 它是唯一一个“无论如何每秒都跑”的重来源。

### 8.2 `turn_state` 的 `step-finish` 判定

`dumate_sessions.rs:129-142` 用「最新 part 是不是 `step-finish`」判断本轮结束。这个假设依赖 DuMate 写入 part 的顺序，属于内部实现细节。代码注释已声明「A tool that waits for the user would be `TurnState::AwaitingUser`；the store does not say which ones do, so DuMate sessions never report "waiting" yet」，这个降级说明写得很诚实，保持即可。

建议在 `docs/dumate.md` 里把这个依赖和「升级可能改表结构」的风险一并记下（你的实施计划 3.3/3.4 已有这段内容，搬进去即可）。

### 8.3 `databases()` 每次轮询都 `canonicalize`

`dumate_sessions.rs:54`：每次调用都对所有候选路径做 `canonicalize()`（一次系统调用），只为去重排序。配合 P3 的缓存一起解决即可。

---

## 九、建议的修复顺序

1. **P1 会话开关**（用户可感知的功能缺口，改动 4 个文件 + i18n）
2. **P2.2 宿主标签映射表**（顺带修掉硬编码复发点）
3. **P3 缓存**（照 `workbuddy_sessions.rs` 抄，收益最大）
4. **P4 文档补录**（仓库规则要求，不做会在后续提交里被 `pnpm check` 之外的流程漏掉）
5. **P6 两个测试**
6. **P5 格式**
7. P2.1 等官方图标到位后再替换，不阻塞

---

## 十、本次审查未覆盖的部分

- 只跑了 `cargo check`，未跑完整 `cargo test`（此前实测有 2 个 `plugin_host` 用例因需要先构建 `plugins/example-hello` 而失败，属环境前置条件，与本次改动无关）。
- 未实机点击验证 DuMate 会话在岛上的显示效果（构建产物已更新，但界面交互建议你自己点一遍确认）。
- 未审查 `workbuddy_*` 等既有大文件（`workbuddy_connection.rs` 815 行接近 800 行上限），那属于原作者存量代码，不在本次改动范围。
