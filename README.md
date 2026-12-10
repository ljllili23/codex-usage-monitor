# Codex Usage Monitor

[简体中文](README.zh-CN.md) · [Download the macOS package](https://github.com/ljllili23/codex-usage-monitor/releases/latest)

A local titlebar widget for Codex chats in the ChatGPT desktop app on macOS. Hover over a metric for a quick card preview. Click any metric or the chevron to open **Overview**, **Usage**, and **Steps**. Automatically adapts to macOS **Light / Dark mode** and **English / Simplified Chinese** system locale.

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

## Requirements and installation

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

From a source checkout with Google Chrome installed, install Playwright and run the suite.

```sh
.venv/bin/python -m pip install playwright
.venv/bin/python -m unittest discover -s tests
```

## References and inspiration

- [Antigravity Usage Monitor](https://github.com/yuhuan-dev/antigravity-usage-monitor) and [Codex-Monitor](https://github.com/KevinKE93/Codex-Monitor)

Independent project. [MIT License](LICENSE)
