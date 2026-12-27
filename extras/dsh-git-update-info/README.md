# DSH 0.4 Git 插件版本检查增强

适用于 DSH Desktop `0.4.0-rc.1`。这是一个**可选的本机增强补丁**，不会随红队插件加载而自动执行，也不修改会话、预设或红队组件。

## 作用

DSH 原生「插件 → 我的 → 版本信息」只对 npm 注册表安装的包查询版本。用 `github:owner/repo#<完整提交>` 安装的插件没有注册表版本列表，因此缺少「已是最新 / 可更新到 x.y.z」状态。

本补丁让版本面板同时支持 GitHub 固定提交安装：

- 用 `git ls-remote --symref` 读取仓库默认分支的最新提交；不消耗 GitHub REST API 配额。
- 读取该提交根目录（或 GitHub spec 的 `path:` 子目录）里的 `package.json`，按语义版本判断是否有新版。
- 读取 `engines` / `peerDependencies`，复用 DSH 的插件兼容性判定；不兼容的版本不会作为可升级候选。
- 发现新版时显示原生「升级到 x.y.z」按钮与版本行，沿用 DSH 已有的 Git `updateBundle` 流程；目标固定到完整提交，失败会恢复旧版本。
- 顶部「刷新」与版本卡片「重新检查」都包含这类 Git 插件。

当前只支持 GitHub 仓库，不改变 npm、本地目录和其他 Git 托管方的行为。

## 使用前提

补丁修改的是 DSH 安装资源，不是红队插件目录。目标应用必须已经从解包目录运行，例如
`/Applications/DeepSeek Harness.app/Contents/Resources/app`，且 `app.asar` 已移开。官方更新会恢复密封包并覆盖本补丁，需要重新应用或改用未来官方版本。

脚本只支持与 `patch-data.json` 中 SHA-256 完全一致的 `0.4.0-rc.1` 官方文件；其他版本会拒绝修改，不会猜测锚点。

## 应用、检查与恢复

```sh
# 检查（不写盘）
node extras/dsh-git-update-info/apply.mjs /Applications/DeepSeek\ Harness.app/Contents/Resources/app --check

# 应用
node extras/dsh-git-update-info/apply.mjs /Applications/DeepSeek\ Harness.app/Contents/Resources/app
```

应用前会把两个原始文件保存为同目录的 `*.dsh-git-update.orig`。脚本幂等，已经打过补丁时只报告状态。
改完后按 `Cmd+Q` 完全退出并重新打开 DSH。进入
**插件 → 目标插件 → 版本信息 → 重新检查** 即可看到远端状态；点击升级后复用 DSH 的 Git 更新对话框。

恢复官方文件：完全退出 DSH，再用两个 `*.dsh-git-update.orig` 覆盖对应的 `index.js` 与 `client.js`。

## 已验证范围

- 宿主与客户端补丁文件通过 JavaScript 语法检查，真实远端检查返回 `1.3.0 → 1.4.0` 的候选与完整提交 spec。
- `apply.mjs` 对官方原件完成试运行、实际写入、二次运行幂等验证，产物与开发用补丁逐字节一致。
- 宿主模块已用 Electron 的 Node 模式从解包目录成功加载。更新按钮的完整安装流程依赖实际重启后的 DSH 界面与宿主，应由使用者在目标环境确认。
