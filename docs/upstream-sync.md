# 同步上游与推送（已并入只挑修复指南）

本文档原先写的是「每次整树合并上游」的旧流程，已不再使用；文中的旧仓库路径和固定端口代理配置也已过时。

当前上游同步、挑选修复和推送请统一看：[只挑修复：以后的上游更新怎么处理](upstream-fixes-only.md)。

分支约定：

- 二次开发主分支：`feature/dumate-native-sessions`（也是 Fork 仓库的默认分支）
- `origin`：你的 Fork `https://github.com/YC68512/fly-island.git`
- `upstream`：原作者仓库 `https://github.com/flyl1u/fly-island.git`（push 地址已禁用，只能拉取）
