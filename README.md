# Codex Usage Monitor

[简体中文](README.zh-CN.md) · [Windows installation](#windows-installation) · [Download the macOS package](https://github.com/ljllili23/codex-usage-monitor/releases/latest)

A local titlebar widget for Codex chats in the ChatGPT desktop app on macOS and Windows. Hover over a metric for a quick card preview. Click any metric or the chevron to open **Overview**, **Usage**, and **Steps**. Automatically adapts to **Light / Dark mode** and **English / Simplified Chinese** system locale.

![Preview of Codex Usage Monitor Overview](docs/preview-overview.png)

![Preview of Usage (Session & Range) and Steps tabs](docs/preview-tabs.png)

![Light theme preview](docs/preview-light.png)

## What it shows

The monitor reads local Codex rollout records and SQLite session metadata (`~/.codex/state_5.sqlite`) for the selected chat and cross-session history. Missing fields display `—`.

- **Session header badges**: active model & reasoning effort, workspace folder & git branch, compaction count, and approval/sandbox policy.
- **Overview**: generation speed, time to first token (TTFT), weighted average speed, model call count, cache hit rate, subagent summary, context window cache split, and recorded account quota windows.
- **Usage**: Antigravity-style unified analytics with a scope pill bar (**`Session`**, **`Today`**, **`24h`**, **`7d`**, **`14d`**, **`30d`**, **`All`**), Hero summary (`Total Tokens`, `Est. Cost` from official OpenAI API rates, `Cache Hit Rate`, orange/blue/teal `New Input` / `Cache Read` / `Output` stacked bar), interactive smooth SVG **Usage Trend** area chart (peak badge + hover crosshair), and segmented breakdown (**`Token` / `Models` / `Subagents` / `Tools`** in Session mode; **`Models` / `Workspaces` / `Sessions`** sorted by tokens, cost, or sessions in cross-session mode).
- **Steps**: Antigravity-style segmented **`Calls`** table (`#`, `Model`, `Speed / Span`, `Ctx / Think / Reply`, green `Cache %`, `Cost`), **`Steps`** list with command/MCP target labels and failed markers, and **`Turns`** timing table.

Generation speed is estimated from completed output segments, and the chat average is weighted by segment duration. Context occupancy uses the latest recorded input token count and context window, with a cached and uncached split when available.

Quota figures are account-level snapshots with their recorded time and reset time. Estimated API costs are calculated per request from published OpenAI API standard rates (uncached input, cached input, and output/reasoning); unrecognized models show `—`.

## Windows installation

Install the ChatGPT desktop app from the Microsoft Store and Python 3.10 or newer. Clone this repository or extract the source ZIP, then run the installer from PowerShell in the source folder. [Download the source ZIP](https://github.com/ljllili23/codex-usage-monitor/archive/refs/heads/main.zip)

```powershell
py -3 .\install_windows.py
```

The installer creates a dedicated Python environment in `%LOCALAPPDATA%\Codex Usage Monitor` and adds **Codex Usage Monitor** to your Start menu. If ChatGPT is open, quit it with `Ctrl+Q` first. Then open **Codex Usage Monitor** from Start and select a Codex chat.

This launcher supplies the monitor's local debugging settings on the first launch, so ChatGPT only opens once. For a desktop shortcut with the ChatGPT icon, point the shortcut to the **Codex Usage Monitor** launcher and set its icon in Windows.

The monitor uses a loopback-only connection and stops when ChatGPT exits. Logs are stored in `%LOCALAPPDATA%\Codex Usage Monitor\monitor.log`.

### Automatically load from the original Windows app icon

```powershell
py -3 .\install_windows.py --enable-autostart
```

Use the original **ChatGPT** icon on the desktop, in Start, or on the taskbar. The icon first starts ChatGPT in its ordinary mode. The titlebar monitor needs a local debugging connection that can be enabled at process startup, so the helper may briefly quit and reopen ChatGPT once with that connection enabled, including when it opens minimized.

Windows Task Scheduler starts the helper at sign-in. Clicks and scrolling in ChatGPT delay the restart, and keyboard activity in ChatGPT or a Codex session write skips it. An ordinary ChatGPT session already open at installation can finish before you quit with `Ctrl+Q` and open it from the original icon.

Use `py -3 .\install_windows.py --disable-autostart` to stop automatic loading. Startup logs are in `%LOCALAPPDATA%\Codex Usage Monitor\autostart.log`.

## macOS installation

- macOS with the ChatGPT desktop app and Codex available. Tested on macOS 26.5.1 with ChatGPT desktop build `26.1201.41126`. App updates can change the titlebar and chat selectors.
- Python 3.10 or newer.

Unzip the release package or clone the repository. Run these commands in that folder.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Fully quit ChatGPT, then run `./launch.command` or double-click `launch.command` in Finder. The launcher can reuse an existing local debugging session. The monitor runs in the background until ChatGPT exits.

### Launch from Finder, Spotlight, or the Dock

```sh
.venv/bin/python install_app.py
```

Open **Codex Usage Monitor** from `~/Applications` or Spotlight. It starts ChatGPT with the monitor ready to load and can be pinned to the Dock. Keep the Python environment used to install the launcher available. If ChatGPT is already running without its debugging port, quit it once before opening the launcher. Logs are stored under `~/Library/Application Support/Codex Usage Monitor`.

The launcher uses a loopback-only debugging connection. Other software running on the same Mac can still access a localhost CDP endpoint while it is active; use it only on a trusted machine. Quit the debug-launched app and relaunch ChatGPT normally to stop the debugging session and overlay.

### Automatically load from the original ChatGPT icon

```sh
.venv/bin/python install_app.py --enable-autostart
```

Keep using the ChatGPT icon in the Dock, Finder, or Spotlight. A per-user macOS background helper waits for ChatGPT to open. A fresh foreground launch may briefly close and reopen once so the app can start with its local debugging port. Clicks and scrolling briefly delay the check. The helper skips the restart if it detects Codex activity or keyboard input after ChatGPT opens. It waits for the next launch after you quit ChatGPT.

To disable automatic loading, run `.venv/bin/python install_app.py --disable-autostart`. A debugging session already started ends when you quit ChatGPT. The helper writes startup messages to `~/Library/Application Support/Codex Usage Monitor/autostart.log`.

## Tests

From a source checkout with Google Chrome installed, install Playwright and its test browser, then run the suite.

```sh
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium
.venv/bin/python -m unittest discover -s tests
```

On Windows, create the test environment with `py -3 -m venv .venv`. Use `.venv\Scripts\python.exe` in place of `.venv/bin/python` and install `requirements.txt` before running the suite.

## References and inspiration

- [Antigravity Usage Monitor](https://github.com/yuhuan-dev/antigravity-usage-monitor) and [Codex-Monitor](https://github.com/KevinKE93/Codex-Monitor)

Independent project. [MIT License](LICENSE)
