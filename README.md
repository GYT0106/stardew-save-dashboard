# 星露谷存档仪表盘 / Stardew Valley Save Dashboard

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

一个本地运行的星露谷存档查看工具（WPF + WebView2 + React），像素风界面，界面语言跟随系统自动切换中文/英文。

A local Stardew Valley save viewer with a pixel-style UI (WPF + WebView2 + React), with automatic Chinese/English UI based on system language.

## 下载 / Download

前往 [Releases](https://github.com/GYT0106/stardew-save-dashboard/releases) 下载最新的 `StardewSaveDashboard.exe`（星露谷存档仪表盘），双击即可运行（Windows 10/11 x64，需要 WebView2 Runtime，Win11 自带）。

Download the latest `StardewSaveDashboard.exe` from [Releases](https://github.com/GYT0106/stardew-save-dashboard/releases). It is a single-file executable for Windows 10/11 x64 and requires WebView2 Runtime (preinstalled on Windows 11).

## 功能 / Features

- 自动识别并切换存档，未检测到时可手动选择存档文件夹；存档保存后自动刷新 / Auto-detect and switch saves, select a saves folder manually if none found, refreshes when saves change
- 角色形象、物品栏、农场概览与当日/次日天气 / Character preview, inventory, farm overview, today's & tomorrow's weather
- 箱子搜索（支持逗号分隔多关键词）、地图定位与物品详情 / Chest search (comma-separated keywords), map view and item tooltips
- 收集与进度详情，包含 WIKI 的种植时间、获取方式、加工信息等 / Collection details with wiki data such as growth time, source and processing
- 村民好感、生日提醒、礼物偏好与日程检索 / Friendships, birthdays, gift preferences and schedules
- 存档编辑（金币/最爱/外观），自动备份原存档 / Save editing (money/favorite/appearance) with automatic backups
- 适配原版与模组物品、头像、村民 / Supports vanilla and modded items, portraits and NPCs
- 每天首次启动自动检查更新，设置中可开关、手动检查并查看当前版本号；更新弹窗展示本次更新内容，支持忽略版本或一键下载并自动替换；记忆窗口大小与位置 / Daily update check (toggle or manual check in Settings, current version shown), release notes shown in the update dialog, ignore version or one-click auto-replace update, remembers window size and position

## 截图 / Screenshots

| 主页 / Home | 档案统计 / Stats |
| --- | --- |
| ![主页](docs/screenshots/home.png) | ![档案统计](docs/screenshots/stats.png) |

| 收集详情与 WIKI / Collection details | 玩家物品栏 / Inventory |
| --- | --- |
| ![收集详情](docs/screenshots/collection-crop.png) | ![物品栏](docs/screenshots/inventory.png) |

| 箱子与物品 / Chests | 设置 / Settings |
| --- | --- |
| ![箱子与物品](docs/screenshots/chests.png) | ![设置](docs/screenshots/settings.png) |

## 从源码构建 / Build from Source

依赖 / Requirements: Node.js 20+, .NET 10 SDK, PowerShell 7+

```powershell
npm --prefix web install
pwsh -NoProfile -ExecutionPolicy Bypass -File publish.ps1
```

生成文件位于 `release/星露谷存档仪表盘-byGYT0106.exe`。

The output executable is written to `release/星露谷存档仪表盘-byGYT0106.exe`.

## 说明 / Notes

- 本工具只读取本机存档目录，不会上传任何存档数据。
- 编辑存档前请完全退出游戏，并备份重要存档。
- This tool only reads local save files and never uploads them. Fully exit the game and back up important saves before editing.
- 与 ConcernedApe 无关；Stardew Valley 是其各自所有者的商标。
- Not affiliated with ConcernedApe. Stardew Valley is a trademark of its respective owner.

## 开源协议 / License

[MIT](LICENSE)
