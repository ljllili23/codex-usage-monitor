# Codex Usage Monitor

[English](README.md) · [Windows 安装](#windows-安装) · [下载 macOS 版本](https://github.com/ljllili23/codex-usage-monitor/releases/latest)

适用于 macOS 和 Windows ChatGPT 桌面应用的 Codex 标题栏工具。悬停可看单项指标卡片预览，点击任意指标或末端箭头可打开**概览、用量和步骤**。自动适配**浅色 / 深色主题**，并随系统语言自动在**简体中文**与**英文**之间切换。

![Codex Usage Monitor 概览示例](docs/preview-zh.png)

![Codex Usage Monitor 用量与步骤面板示例](docs/preview-tabs-zh.png)

![浅色主题示例](docs/preview-light.png)

## 显示内容

工具读取当前聊天对应的本地 Codex 日志以及本地 SQLite 会话元数据（`~/.codex/state_5.sqlite`），缺失的数据显示 `—`。

- **会话元信息徽标**：当前模型与推理强度（effort）、工作区目录与 Git 分支、上下文压缩次数、审批与沙盒策略。
- **概览**：最近生成速度、首 token 延迟（TTFT）、加权平均生成速度、模型请求次数、缓存命中率、子代理汇总、上下文窗口缓存拆分，以及账户额度快照。
- **用量**：参照 Antigravity Usage Monitor 统一设计的用量分析页，支持切换统计范围（**`本会话`** / **`今日`** / **`24h`** / **`7天`** / **`14天`** / **`30天`** / **`全部`**），包含核心概览（总 Token、基于官方 API 单价的估算费用、缓存命中率）与三色比例条（`新增输入` / `缓存命中` / `模型输出`）、可悬停查看明细的平滑 SVG **用量趋势**面积图（含峰值徽标），以及分段拆解列表（本会话支持 `Token / 模型 / 子代理 / 工具`，跨会话支持按 Token、费用或会话数排序的 `模型 / 工作区 / 会话`）。
- **步骤**：Antigravity 风格紧凑调用表 **`模型调用`**（`#`、`模型`、`速度 / 耗时`、`上下文 / 思考 / 回复`、绿色 `缓存命中率`、`费用`）、带命令/MCP 工具目标和失败标记的 **`步骤明细`**，以及 **`轮次`** 耗时统计。

生成速度按已完成的输出片段估算，平均速度按片段耗时加权。上下文占比使用最近一次记录的输入 token 和上下文窗口，并在日志提供缓存数据时显示拆分。

额度是带记录时间和重置时间的账户级快照。估算费用依据 OpenAI 官方公开 API 单价（区分未缓存输入、缓存输入与输出/推理 token）按模型计算，未收录的模型显示 `—`。

## Windows 安装

安装 Microsoft Store 版 ChatGPT 桌面应用和 Python 3.10 或更高版本。克隆仓库或解压源码包后，在源码目录打开 PowerShell，运行以下命令。[下载源码 ZIP](https://github.com/ljllili23/codex-usage-monitor/archive/refs/heads/main.zip)

```powershell
py -3 .\install_windows.py
```

安装程序会在 `%LOCALAPPDATA%\Codex Usage Monitor` 创建独立的 Python 环境，并在开始菜单添加 **Codex Usage Monitor**。如果 ChatGPT 已打开，请先按 `Ctrl+Q` 完全退出。之后从开始菜单打开 **Codex Usage Monitor**，再选择一个 Codex 聊天。

这个入口在第一次启动时就带上本机调试参数，ChatGPT 只打开一次。如果希望桌面上显示熟悉的 ChatGPT 图标，可以创建指向 **Codex Usage Monitor** 启动器的快捷方式，再在 Windows 中设置图标。

监控仅使用本机回环连接，随 ChatGPT 退出而停止。日志保存在 `%LOCALAPPDATA%\Codex Usage Monitor\monitor.log`。

### 从原来的 Windows 应用图标自动加载

```powershell
py -3 .\install_windows.py --enable-autostart
```

继续使用桌面、开始菜单或任务栏上原来的 **ChatGPT** 图标。原图标会先以普通模式打开 ChatGPT。标题栏监控需要在进程启动时启用本机调试连接，所以助手可能会让 ChatGPT 短暂退出，再带着所需参数重开一次。窗口最小化时也可以加载。

Windows 任务计划程序在用户登录时启动助手。在 ChatGPT 里点击或滚动会推迟重开，检测到键盘操作或 Codex 会话写入时会跳过重开。若安装时 ChatGPT 已在普通模式运行，可先用完当前会话，再按 `Ctrl+Q` 退出并使用原图标打开。

运行 `py -3 .\install_windows.py --disable-autostart` 可关闭自动加载。启动日志保存在 `%LOCALAPPDATA%\Codex Usage Monitor\autostart.log`。

## macOS 安装

- macOS，以及支持 Codex 的 ChatGPT 桌面应用。已在 macOS 26.5.1 和 ChatGPT 桌面版 `26.1201.41126` 测试。应用更新可能改变界面定位标记。
- Python 3.10 或更高版本。

解压发布包或克隆仓库。在对应目录安装依赖。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

完全退出 ChatGPT，再运行 `./launch.command`，也可以在 Finder 中双击它。启动器可以复用已开启的本地调试会话。刷新进程在后台运行，随 ChatGPT 退出而停止。

### 从 Finder、Spotlight 或 Dock 启动

```sh
.venv/bin/python install_app.py
```

从 `~/Applications` 或 Spotlight 打开 **Codex Usage Monitor**，即可同时启动 ChatGPT 和监控，也可把这个入口固定到 Dock。请保留安装时使用的 Python 环境。如果 ChatGPT 已在普通模式运行，先退出一次再打开启动入口。日志保存在 `~/Library/Application Support/Codex Usage Monitor`。

启动器仅使用本机回环地址进行调试。同一台 Mac 上的其他软件仍可访问运行中的 localhost CDP 端点，因此请只在可信设备上使用。退出以调试模式启动的应用，再正常启动 ChatGPT，即可停止调试会话和叠加层。

### 从原来的 ChatGPT 图标自动加载

```sh
.venv/bin/python install_app.py --enable-autostart
```

继续使用 Dock、Finder 或 Spotlight 里的 ChatGPT 图标。后台助手在当前 macOS 用户下等待 ChatGPT 打开。全新启动时，窗口可能短暂重开一次，以开启本机调试端口。点击或滚动会短暂推迟检查。如果打开后有 Codex 会话活动或键盘输入，助手会跳过这次重开。主动退出 ChatGPT 后，助手会等待下次打开。

运行 `.venv/bin/python install_app.py --disable-autostart` 可关闭自动加载。已开启的本机调试会话随 ChatGPT 退出而结束。启动日志保存在 `~/Library/Application Support/Codex Usage Monitor/autostart.log`。

## 测试

在源码目录安装 Google Chrome、Playwright 及其测试浏览器，再运行测试。

```sh
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium
.venv/bin/python -m unittest discover -s tests
```

Windows 下用 `py -3 -m venv .venv` 创建测试环境。运行时将 `.venv/bin/python` 换成 `.venv\Scripts\python.exe`，并预先安装 `requirements.txt`。

## 参考与灵感

- [Antigravity Usage Monitor](https://github.com/yuhuan-dev/antigravity-usage-monitor)和 [Codex-Monitor](https://github.com/KevinKE93/Codex-Monitor)

独立项目，采用 [MIT 许可证](LICENSE)。
