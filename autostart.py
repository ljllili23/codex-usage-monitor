"""Load the monitor after a fresh launch from the original ChatGPT icon."""
import fcntl
import os
from pathlib import Path
import subprocess
import sys
import time

from monitor import APP, STATE_DIR, chatgpt_pids, debug_ports, launch, running_debug_port


STARTUP_GRACE = 4.0
STARTUP_WINDOW = 25.0
QUIT_CHECK_TIMEOUT = 12.0
QUIT_TIMEOUT = 6.0
REOPEN_DELAY = 1.5
POLL = 1.0
QUIT_REQUEST_MARKER = 'codex-monitor-requesting-quit'
REOPEN_STATUS = {
    'session': '检测到 ChatGPT 启动后的 Codex 会话活动，跳过重开。',
    'typing': '检测到键盘输入，跳过重开。',
    'pointer': '启动窗口内鼠标操作仍未结束，跳过重开。',
    'gone': '原 ChatGPT 窗口已退出。',
    'declined': 'ChatGPT 未接受正常退出请求。',
    'starting': 'ChatGPT 在启动等待时间内未就绪。',
    'background': 'ChatGPT 在启动等待时间内未进入前台。',
    'timeout': '启动等待时间内未收到 macOS 的退出检查结果。',
    'expired': 'ChatGPT 已超过启动等待时间。',
}


def recent_activity(sessions, cutoff):
    def raise_error(error):
        raise error

    try:
        sessions.stat()
    except FileNotFoundError:
        return False
    for directory, _, files in os.walk(sessions, onerror=raise_error):
        for name in files:
            if name.startswith('rollout-') and name.endswith('.jsonl'):
                try:
                    if (Path(directory) / name).lstat().st_mtime >= cutoff:
                        return True
                except FileNotFoundError:
                    continue  # A chat can be archived while we scan.
    return False


def request_quit(pid, observed_at, sessions):
    if recent_activity(sessions, observed_at):
        return 'session'
    deadline = observed_at + STARTUP_WINDOW
    timeout = min(QUIT_CHECK_TIMEOUT, deadline - time.time())
    if timeout <= 0:
        return 'expired'
    command = [
        '/usr/bin/osascript', '-l', 'JavaScript', str(Path(__file__).with_name('quit_at_startup.js')),
        pid, str(APP), str(int(observed_at * 1000)), str(int(deadline * 1000)),
    ]
    try:
        result = subprocess.run(command, check=True, capture_output=True, text=True, timeout=timeout)
    except (subprocess.TimeoutExpired, subprocess.CalledProcessError) as error:
        stderr = error.stderr or ''
        if isinstance(stderr, bytes):
            stderr = stderr.decode(errors='replace')
        if QUIT_REQUEST_MARKER in stderr:
            # The request may already be in flight. Observe the process rather than send it again.
            return 'quit-pending'
        if isinstance(error, subprocess.TimeoutExpired):
            return 'timeout'
        raise
    return result.stdout.strip()


def reopen_after_quit(pids):
    deadline = time.monotonic() + QUIT_TIMEOUT
    while time.monotonic() < deadline:
        remaining = chatgpt_pids()
        if not remaining:
            # Leave a short gap for the old app to unregister from Launch Services.
            time.sleep(REOPEN_DELAY)
            if not chatgpt_pids():
                launch()
                print('已请求以本机调试模式重新打开 ChatGPT，等待标题栏挂载。', flush=True)
                return True
            return False
        if remaining != pids:
            return False
        time.sleep(0.25)
    print('ChatGPT 未在启动阶段退出，监控等待下次打开。', flush=True)
    return False


def worker_running():
    with (STATE_DIR / 'monitor.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return True
        return False


def start_worker(port):
    return subprocess.Popen([
        sys.executable, '-B', '-u', str(Path(__file__).with_name('monitor.py')),
        '--port', str(port), '--verification-file', str(STATE_DIR / 'verification.json'),
    ])


def supervise():
    home = Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex').expanduser()
    sessions = home / 'sessions'
    known_pids = chatgpt_pids()
    observed_at = None
    pending = None
    worker = None
    attach_after = suppress_reopen_until = 0
    print('监控已就绪，将等待通过原图标打开 ChatGPT。', flush=True)
    while True:
        time.sleep(POLL)
        try:
            now = time.monotonic()
            pids = chatgpt_pids()
            if worker is not None and worker.poll() is not None:
                worker = None
            if pids != known_pids:
                known_pids = pids
                observed_at = time.time() if len(pids) == 1 and now >= suppress_reopen_until else None
                if pids:
                    suppress_reopen_until = 0
                pending = None
                attach_after = 0
                if observed_at is not None:
                    print('检测到新启动的 ChatGPT。', flush=True)
            if not pids:
                continue

            age = time.time() - observed_at if observed_at is not None else None
            if age is not None and age >= STARTUP_WINDOW:
                print(REOPEN_STATUS.get(pending, 'ChatGPT 已超过启动等待时间。'), flush=True)
                observed_at = None
            elif age is not None and age >= STARTUP_GRACE:
                started = observed_at
                observed_at = None
                # A debug launch might not be listening yet. Leave it to initialize.
                if not debug_ports(pids):
                    decision = request_quit(next(iter(pids)), started, sessions)
                    if decision in ('starting', 'background', 'timeout', 'pointer'):
                        if decision == 'timeout' and pending != 'timeout':
                            print('macOS 退出检查超时，将在本次启动内重试。', flush=True)
                        observed_at = started
                        pending = decision
                    elif decision in ('sent', 'quit-pending'):
                        if decision == 'quit-pending':
                            print('正在确认 ChatGPT 是否已退出。', flush=True)
                        if reopen_after_quit(pids):
                            suppress_reopen_until = now + QUIT_TIMEOUT + STARTUP_WINDOW
                            continue
                    else:
                        print(REOPEN_STATUS.get(decision, 'ChatGPT 启动检查返回未知状态。'), flush=True)

            if worker is None and now >= attach_after:
                attach_after = now + 3
                if not worker_running():
                    port = running_debug_port(pids)
                    if port:
                        worker = start_worker(port)
                        attach_after = now + 15
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
            print(f'监控启动检查失败（{type(error).__name__}）。', flush=True)
            time.sleep(3)


if __name__ == '__main__':
    os.umask(0o077)
    STATE_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    supervise()
