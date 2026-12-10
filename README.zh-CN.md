# Codex Usage Monitor

[English](README.md) · [下载 macOS 版本](https://github.com/ljllili23/codex-usage-monitor/releases/latest)

适用于 macOS ChatGPT 桌面应用的 Codex 标题栏工具。悬停可看单项指标，点击任意指标或末端箭头可打开**概览、用量和步骤**。读数随选中的聊天切换。

![Codex Usage Monitor 合成示例](docs/preview.png)

## 显示内容

工具只读当前聊天对应的本地 Codex 日志，显示输入、缓存、输出和推理 token、上下文窗口、首 token 延迟、轮次和步骤，以及已记录的账户额度。步骤明细包含事件类型、耗时和日志记录的 token 数。缺失的数据显示 `—`。

生成速度按已完成的输出片段估算，平均速度按片段耗时加权。上下文占比使用最近一次记录的输入 token 和上下文窗口，并在日志提供缓存数据时显示拆分。

额度是带记录时间和重置时间的账户级快照。当前日志数据无法提供真实费用或按工具结果、系统提示词等来源拆分上下文。

## 环境与安装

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

在源码目录安装 Google Chrome 和 Playwright 后运行下列命令。

```sh
.venv/bin/python -m pip install playwright
.venv/bin/python -m unittest discover -s tests
```

## 参考与灵感

- [Antigravity Usage Monitor](https://github.com/yuhuan-dev/antigravity-usage-monitor)和 [Codex-Monitor](https://github.com/KevinKE93/Codex-Monitor)

独立项目，采用 [MIT 许可证](LICENSE)。
