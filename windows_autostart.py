"""Load the monitor after a fresh launch from the original Windows app icon."""
import errno
from pathlib import Path
import os
import subprocess
import sys
import time
from contextlib import redirect_stderr, redirect_stdout

import psutil

from metrics import recent_rollout_activity
from monitor import STATE_DIR, chatgpt_pids, launch, lock_monitor, running_debug_port, tr
from windows_app import executable, launch as launch_desktop
from windows_input import StartupInput, foreground_pid, visible_window
from windows_restart import request_shutdown


STARTUP_WINDOW = 45
WINDOW_SETTLE = 1.5
MIN_LAUNCH_AGE = 4
QUIT_TIMEOUT = 15
POLL = 0.6


def enabled_generation(marker):
    try:
        return marker.read_bytes()
    except FileNotFoundError:
        return None


def try_reopen(process, keep_running, show=None):
    deadline = time.monotonic() + QUIT_TIMEOUT
    while time.monotonic() < deadline:
        try:
            process.wait(timeout=POLL)
        except psutil.TimeoutExpired:
            continue
        if not chatgpt_pids():
            if keep_running():
                launch(show=show)
                print(tr('已打开 ChatGPT 并启用用量监控。', 'Reopened ChatGPT with usage monitoring enabled.'))
            else:
                # Complete the reopen if the helper was disabled after requesting shutdown.
                launch_desktop(show=show)
        return
    if keep_running():
        print(tr('ChatGPT 未在等待时间内退出。', 'ChatGPT remained open after the quit request.'))


def new_launch(pids, previous):
    # A second invocation can focus an already-running app. Only consider a cold start.
    if len(pids) != 1 or pids & previous:
        return None
    process = psutil.Process(int(next(iter(pids))))
    started = process.create_time()
    if 0 <= time.time() - started < STARTUP_WINDOW and len(process.cmdline()) == 1:
        return process, started
    return None


def worker_is_running():
    with (STATE_DIR / 'monitor.lock').open('a') as lock:
        try:
            lock_monitor(lock)
        except OSError as error:
            if error.errno not in (errno.EACCES, errno.EAGAIN):
                raise
            return True
        return False


def quit_when_idle(process, sessions, started, keep_running):
    pid = str(process.pid)
    deadline = time.monotonic() + max(0, STARTUP_WINDOW - (time.time() - started))
    previous_window_mode = None
    settled_since = None
    with StartupInput() as inputs:
        while keep_running() and process.is_running() and time.monotonic() < deadline:
            now = time.monotonic()
            action = inputs.poll()
            focused = foreground_pid() == pid
            if focused and action == 'keyboard':
                report_keyboard_activity()
                return False
            window = visible_window(process.pid)
            window_mode = (window, focused)
            if (settled_since is None or window_mode != previous_window_mode
                    or (focused and action == 'pointer')):
                settled_since = now
            elif window and now - settled_since >= WINDOW_SETTLE and time.time() - started >= MIN_LAUNCH_AGE:
                if recent_rollout_activity(sessions, started):
                    report_session_activity()
                    return False

                pending_action = None

                def still_idle():
                    nonlocal pending_action
                    still_focused = foreground_pid() == pid
                    pending_action = inputs.poll() if still_focused else None
                    return (keep_running() and still_focused == focused and not pending_action
                            and visible_window(process.pid) == window)

                outcome = request_shutdown(process.pid, still_idle)
                if outcome:
                    if window[1]:
                        return 'minimized'
                    return 'foreground' if focused else 'background'
                if outcome is False:
                    print(tr('Windows 未能正常关闭 ChatGPT，跳过自动重开。',
                             'Windows could not close ChatGPT normally; skipping reopen.'))
                    return False
                if pending_action == 'keyboard':
                    report_keyboard_activity()
                    return False
                settled_since = now
            previous_window_mode = window_mode
            time.sleep(0.1)
    if keep_running() and process.is_running():
        print(tr('启动阶段未能正常重开空闲的 ChatGPT 窗口。',
                 'Could not reopen an idle ChatGPT window within the startup period.'))
    return False


def report_session_activity():
    print(tr('检测到 Codex 会话活动，跳过自动重开。',
             'Codex session activity was detected; skipping reopen.'))


def report_keyboard_activity():
    print(tr('ChatGPT 前台有键盘操作，跳过自动重开。',
             'Keyboard input in the foreground ChatGPT app; skipping reopen.'))


def supervise(keep_running):
    sessions = Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex').expanduser() / 'sessions'
    previous = chatgpt_pids()
    worker = None
    next_attach = next_refresh = 0
    print(tr('自动加载已就绪，等待通过原图标打开 ChatGPT。', 'Automatic loading is ready for the original ChatGPT icon.'))
    while keep_running():
        time.sleep(POLL)
        try:
            now = time.monotonic()
            pids = chatgpt_pids()
            if not pids and now >= next_refresh:
                executable.cache_clear()
                next_refresh = now + 30
            if pids != previous:
                candidate = new_launch(pids, previous)
                previous = pids
                next_attach = 0
                if candidate:
                    process, started = candidate
                    mode = quit_when_idle(process, sessions, started, keep_running)
                    if mode:
                        try_reopen(process, keep_running, show=None if mode == 'foreground' else mode)
                        previous = chatgpt_pids()
                        continue

            if pids and now >= next_attach and (worker is None or worker.poll() is not None):
                next_attach = now + 8
                port = None if worker_is_running() else running_debug_port(pids)
                if port is not None:
                    worker = subprocess.Popen([
                        sys.executable, '-B', str(Path(__file__).with_name('windows_launcher.py')),
                        '--port', str(port),
                    ])
        except (OSError, RuntimeError, subprocess.SubprocessError, psutil.Error) as error:
            print(tr(f'自动加载检查失败（{type(error).__name__}）。',
                     f'Automatic loading check failed ({type(error).__name__}).'))
            time.sleep(2)


def main():
    marker = STATE_DIR / 'autostart-enabled'
    generation = enabled_generation(marker)
    if generation is None:
        return

    def keep_running():
        return enabled_generation(marker) == generation

    with (STATE_DIR / 'autostart.log').open('a', encoding='utf-8', buffering=1) as log:
        with redirect_stdout(log), redirect_stderr(log), (STATE_DIR / 'autostart.lock').open('a') as lock:
            deadline = time.monotonic() + 5
            while keep_running():
                try:
                    lock_monitor(lock)
                except OSError as error:
                    if error.errno not in (errno.EACCES, errno.EAGAIN):
                        raise
                    if time.monotonic() >= deadline:
                        return
                    time.sleep(POLL)
                else:
                    supervise(keep_running)
                    return


if __name__ == '__main__':
    main()
