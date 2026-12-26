# 只挑修复：以后的上游更新怎么处理

从 **v3.7.0** 起，这个分支不再整树合并上游更新，只在需要时挑 `fix:` 提交。

原因：功能已经足够用。v3.7.0 基线里已有的功能（含外部存储、窗口置顶）照常保留，但不想再继续整树引入后续新功能。整树合并每次要处理冲突、跑全量回归，成本高；只挑 `fix:` 只拿你需要的修复。

## 基线

| 项 | 值 |
|---|---|
| 基线标签 | `baseline/v3.7.0` |
| 基线提交 | `3b7bab3` |
| 对应上游 | v3.7.0（`a6ed07e`） |
| 分支 | `feature/dumate-native-sessions` |

基线上已有的本地功能（这些是你要守住的）：

- 百度搭子（DuMate）会话与提醒
- 截图 / 长截图的默认保存位置
- 长截图采样提速（30ms）
- 微软翻译（免密钥）
- 翻译窗口打开时不自动填剪贴板

## 什么时候看上游

不需要定期检查。**只有当你遇到问题、怀疑是上游已修的 bug 时**，才去看。

或者每隔一两个月扫一眼发布说明，看有没有影响你的修复。

## 操作流程

### 第一步：拉取上游，但不要合并

```powershell
cd "D:\my-tools\fly-island-src"
# 直连 GitHub 失败时走系统代理（端口以当前系统代理设置为准，下面是 7892 的写法）
git -c http.proxy=http://127.0.0.1:7892 -c http.version=HTTP/1.1 fetch upstream
```

推送到 Fork（第七步 `git push`）时同理：直连失败就改用 `git -c http.proxy=http://127.0.0.1:7892 -c http.version=HTTP/1.1 push`。

### 第二步：只看 `fix:` 类型的提交，并核对它们此刻还在不在上游 HEAD

```powershell
# 列出基线之后的所有修复（注意：包含后来被上游 revert 的提交）
git log --oneline --grep="^fix" baseline/v3.7.0..upstream/main
```

> **重要：被上游 revert 的提交仍会出现在上面的 `git log` 里。** cherry-pick 不会从上游祖先链里抹掉原提交；上游一旦 revert，只有提交历史能看出 revert，代码本身已退回。
>
> 2026-12-26 已核实：上游最新提交是 [`bdcd16b6` / PR #268](https://github.com/flyl1u/fly-island/pull/268)「Revert the five December 24 merges to isolate reported regressions」，因多起回归报告（尚未归因到具体提交）一次性 revert 了 **#264、#267、#266、#263、#262**，把上游代码退回 v3.7.2 基线（`3ac0682c`）。其中 #262、#263、#266 已挑进本分支（对应 `1cdf2d13`、`5a4534b3`、`cef0ed14`），挑入后仍保留；在单独观察剪贴板迁移与 hook 安装行为的同时，留意上游后续以独立 draft PR 重新提交的修正版。
>
> **挑任何 `fix` 前必须先做这两步核对：**
>
> 1. 看上游 HEAD 上相关文件最近有没有 revert（路径从 `git show --stat <hash>` 拿）：
>    ```powershell
>    git log --oneline -10 upstream/main -- <文件路径>
>    git show upstream/main:<文件路径>   # 确认修复后的代码此刻真的在文件里
>    ```
> 2. 如果上游刚 revert、还没重新合入修正版：对**本分支还没挑过**的修复，不要直接挑它的原版提交；对本分支**已经挑过**的，不要盲目再挑（会冲突或空提交），也不要盲目照 revert 提交回退本地——先看上游重新合入的版本和原因说明。

同时看一眼完整的提交列表，判断有没有别的类型也值得拿：

```powershell
git log --oneline baseline/v3.7.0..upstream/main
```

### 第三步：判断每个修复是否值得挑

| 这个修复… | 挑它吗 |
|---|---|
| 修的是你在用的功能（截图、翻译、AI 会话、待办、音乐） | ✅ 挑 |
| 修的是安全 / 崩溃 / 数据丢失 | ✅ 挑 |
| 修的是你用不到的功能（外部存储、窗口置顶、彩蛋） | ❌ 跳过 |
| 明显依赖基线之后才有的新功能（如快捷网址 `quick-links`，`4af707d4` 不在本分支） | ❌ 跳过（挑也会失败） |
| 上游已 revert、且尚未以新 PR 重新合入的修复（本分支尚未挑过的） | ⏸ 暂缓，等修正版 |

### 第四步：挑它

```powershell
git cherry-pick <提交号>
```

**成功**（输出 `[feature/... abc1234] fix(...)`）→ 继续第五步。

**冲突**（输出 `error: could not apply`）→ 说明这个修复依赖你没有的代码，**直接放弃**：

```powershell
git cherry-pick --abort
```

放弃不是失败。它准确说明「这个修复离不开那个功能，而你不要那个功能」，属于正常取舍。

### 第五步：验证

按改动范围选最小充分的验证：

```powershell
# 前端改动
pnpm check

# Rust 改动（用项目 rust-toolchain.toml 指定的 1.99.1，不要设 RUSTUP_TOOLCHAIN=stable）
$env:Path = "C:\Users\lenovo\.cargo\bin;$env:Path"
$env:CARGO_HOME = "C:\Users\lenovo\.cargo"
$env:RUSTUP_HOME = "C:\Users\lenovo\.rustup"
Remove-Item Env:\RUSTUP_TOOLCHAIN -ErrorAction SilentlyContinue
# 首次或清理过 target 后，需先编译测试依赖的示例插件（与 src-tauri 同一默认 target 目录）
cargo build --manifest-path plugins/example-hello/Cargo.toml --target-dir src-tauri/target
cargo test --manifest-path src-tauri/Cargo.toml --lib
```

如果改到了你的 5 个功能所在区域，再跑对应的回归页：

```powershell
pnpm test:regression screenshot   # 截图保存、长截图
pnpm test:regression translation  # 微软翻译、剪贴板开关
pnpm test:regression agent        # DuMate
```

**不需要跑全量回归。** 那是整树合并才需要的。

### 第六步：构建并部署

```powershell
# 同样使用默认的 rust-toolchain.toml 工具链（1.99.1），不设 RUSTUP_TOOLCHAIN
$env:Path = "C:\Users\lenovo\.cargo\bin;$env:Path"
$env:CARGO_HOME = "C:\Users\lenovo\.cargo"
$env:RUSTUP_HOME = "C:\Users\lenovo\.rustup"
Remove-Item Env:\RUSTUP_TOOLCHAIN -ErrorAction SilentlyContinue
pnpm tauri build --no-bundle
```

装到：

```
D:\my-tools\fly-island-app\fly-island.exe
```

### 第七步：推送

```powershell
git push origin feature/dumate-native-sessions
```

## 常见的坑

### 挑不动（冲突）很常见

上游的功能是**成体系**的。比如「外部存储插件」涉及：

```
win32/volume.rs、device_notify.rs、icon.rs、file_op.rs、drop_files.rs
features/external-storage/（15 个文件）
i18n/sections/externalStorage.ts（653 行）
```

挑一个修复只要牵涉其中一环，就会失败。**这是正常的，不代表操作错了。**

### 不要挑 `feat:` 提交

`feat:` 是功能，而当前的策略就是不要新功能。挑它等于绕过这个决定。

### 版本号会保持不变

Cherry-pick 不会改 `package.json` 的版本号。你会一直显示 `3.7.0`，即使已经挑了几个修复进来。

如果想标记一下，可以自己加个后缀（如 `3.7.0+fix1`），但**没必要**——版本号只有发布给别人时才重要。

### 不要忘记基线标签

`baseline/v3.7.0` 记录了「上次完整对齐上游的位置」。没有它，`git log baseline/v3.7.0..upstream/main` 就列不出新提交。

如果哪天怀疑标签丢了：

```powershell
git tag --list "baseline/*"
```

## 如果哪天想恢复整树合并

只要把那个标签删掉、照旧 `git merge upstream/main` 即可。cherry-pick 不会破坏合并关系（它只复制提交内容，不改历史结构）。

**但会有一个后果**：你挑过的修复，在整树合并时会「重复出现」。Git 通常能识别（内容相同），偶尔会产生空提交冲突，手动处理即可。

## 一句话总结

> 上游发版了 → `git fetch upstream` → 只看 `fix:` → 挑得动就挑、挑不动就放弃 → 验证 → 构建 → 推送。
>
> 不用处理冲突到深夜，因为挑不动可以直接放弃。
