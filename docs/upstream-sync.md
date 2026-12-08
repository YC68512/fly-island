# 同步原作者更新 & 推送自己的改动

这份文档写给**没有 AI 助手在旁边时也能自己操作**的场景。每一步都给出可直接复制的 PowerShell 命令，以及"怎么判断成功了"。

仓库位置：`D:\my-tools\百度搭子插件开发\fly-island`

---

## 零、先记住三件事

1. **只有 4 个 git 命令需要开代理**：`pull`、`fetch`、`push`、`clone`。改代码、跑测试、打包**都不需要**。
2. **你的改动在分支 `feature/dumate-native-sessions` 上**，`main` 是原作者的干净代码，别在 `main` 上改东西。
3. **出问题回到起点**：`git checkout feature/dumate-native-sessions` 就能回到你的工作分支。

---

## 一、开工前：检查代理

### 命令

```powershell
$p = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings").ProxyServer
$port = $p.Split(':')[-1]
"系统代理端口: $port"
"端口监听中: " + (Test-NetConnection -ComputerName 127.0.0.1 -Port $port -InformationLevel Quiet -WarningAction SilentlyContinue)
```

### 怎么判断

- 输出 `端口监听中: True` → 代理开着，**可以直接往下做**
- 输出 `False` → **去打开"超实惠加速"，等它连上，再重跑这条命令**

> 为什么要单独查：git 的代理是写死在配置里的（`http.proxy = http://127.0.0.1:7892`），它不管加速软件开没开。代理关着的时候 git 不会立刻报错，而是**卡住等超时几十秒**才失败，很容易让人以为"GitHub 又挂了"。

---

## 二、拉原作者的更新

### 步骤

```powershell
cd "D:\my-tools\百度搭子插件开发\fly-island"

# 1. 切到 main（原作者的干净代码）
git checkout main

# 2. 拉取更新
git pull

# 3. 看更新了什么
git log --oneline -10
```

### 怎么判断成功

- `git pull` 输出里出现 `Fast-forward` 或 `Already up to date`
- `git log` 能看到原作者新提交（作者名可能是 `flyl1u` 或贡献者）

### 如果报错

| 现象 | 原因 | 处理 |
|---|---|---|
| 卡很久后 `Failed to connect` | 代理没开 | 回第一步检查代理 |
| `Please commit your changes` | 当前有未保存改动 | 先 `git status` 看，别硬切 |

---

## 三、把更新合进你的分支

### 步骤

```powershell
# 1. 先干跑检测会不会冲突（推荐，改什么都不动）
git checkout feature/dumate-native-sessions
git merge-tree --write-tree --name-only HEAD main
# 看最后有没有报错信息，没有输出错误 = 不会冲突

# 2. 真合并
git merge main
```

### 怎么判断成功

- 输出 `Merge made by the 'ort' strategy.` 或 `Already up to date.`
- 没有出现 `CONFLICT (content): Merge conflict in ...`

### 出现冲突怎么办

**别慌，也不要乱改。** 抄下冲突文件名，然后：

```powershell
# 放弃这次合并，回到合并前
git merge --abort
```

然后去找 AI 助手处理。冲突文件通常集中在：
- `src/i18n/locales/es.ts`、`ja.ts`、`ko.ts`（三种语言文件）
- `docs/architecture/*.md`（架构文档）

这几处最容易撞，但也最好处理（都是往同一个列表里加条目）。

---

## 四、验证没被改坏（重要，别跳过）

### 步骤

```powershell
# 前端：类型检查 + lint + 行数检查 + 单元测试
pnpm check
```

**耗时约 10-20 秒，832+ 个测试，必须全过。**

然后（改动涉及 Rust 时）：

```powershell
$env:RUSTUP_TOOLCHAIN="stable"
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

### 怎么判断成功

- `pnpm check`：最后显示 `pass N`、`fail 0`
- `cargo test`：最后显示 `test result: ok. N passed; 0 failed`

### 失败怎么办

**先别推送。** 把报错内容抄下来找 AI 助手。常见情况：

- `内联测试模块行数 XX 超过上限 150` → 测试代码需要拆到单独的 `*_tests.rs` 文件
- `文件行数超过上限 400` → 需要拆分文件
- 测试 `fail` → 合并时两个改动逻辑冲突了，需要人工判断

---

## 五、推送你的改动到 fork

### 步骤

```powershell
git push
```

（分支已配置好跟踪关系，不用写完整参数）

### 怎么判断成功

- 输出 `Everything up-to-date` → 没新东西，正常
- 输出 `To https://github.com/YC68512/fly-island.git` + `abc1234..def5678` → **推送成功**

### 报错

| 现象 | 处理 |
|---|---|
| 卡很久后 `Failed to connect` | 代理没开 |
| `rejected ... fetch first` | 远端有你没有的提交，先 `git pull --rebase` 再推 |

---

## 六、完整流程（一页速查）

```powershell
# ── 0. 确认代理开着 ──
$port = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings").ProxyServer.Split(':')[-1]
Test-NetConnection 127.0.0.1 -Port $port -InformationLevel Quiet

cd "D:\my-tools\百度搭子插件开发\fly-island"

# ── 1. 拉更新 ──
git checkout main
git pull
git log --oneline -5

# ── 2. 合进你的分支 ──
git checkout feature/dumate-native-sessions
git merge main

# ── 3. 验证 ──
pnpm check

# ── 4. 推送 ──
git push
```

---

## 七、紧急恢复

### 合并搞砸了，想回到合并前

```powershell
git merge --abort              # 合并进行中时
# 或者：
git reset --hard HEAD~1        # 已经提交了，退回上一个提交（会丢改动！先确认）
```

### 想看自己改过什么

```powershell
git log --oneline main..HEAD   # 你的分支比 main 多出的提交
git diff main..HEAD --stat     # 具体动了哪些文件
```

### 想彻底回到"上游最新、不要我的改动"（危险）

```powershell
git checkout main
git branch -D feature/dumate-native-sessions   # 删掉功能分支（会丢本地改动）
git checkout -b feature/dumate-native-sessions # 重建
```
⚠️ 这只是本地，**远端还有备份**，可以 `git fetch origin` 后用 `git reset --hard origin/feature/dumate-native-sessions` 找回。

### 备份位置

| 备份 | 内容 |
|---|---|
| `bak/pre-upstream-sync` 分支 | 首次合并上游之前的完整状态 |
| GitHub `YC68512/fly-island` | 最新代码的云端副本（最可靠） |
| `D:\工具软件\fly-island\fly-island.exe.bak-*` | 两个历史可执行文件 |

---

## 八、配置速查（万一换机器要重配）

```powershell
# 代理（端口变了就改数字）
git config --global http.proxy  http://127.0.0.1:7892
git config --global https.proxy http://127.0.0.1:7892

# 两个远程
git remote set-url origin https://github.com/YC68512/fly-island.git
git remote add upstream https://github.com/flyl1u/fly-island.git

# 防止误推原作者仓库
git remote set-url --push upstream DISABLED_NEVER_PUSH_TO_UPSTREAM

# main 跟踪原作者
git fetch upstream
git branch --set-upstream-to=upstream/main main
```

**关代理后想临时绕过（不改配置）**：

```powershell
$env:GIT_CONFIG_COUNT=1
$env:GIT_CONFIG_KEY_0="http.proxy"
$env:GIT_CONFIG_VALUE_0=""
git pull
```

---

## 九、什么时候该叫 AI 助手

自己搞**没问题**的情况：
- 拉更新、合并、推送（无冲突）
- 顺序执行上面流程

**建议直接叫人**的情况：
- 出现 `CONFLICT`（合并冲突）
- `pnpm check` 有 `fail`
- 报错看不懂
- 想改代码、加功能
