"""Load the monitor after a fresh launch from the original ChatGPT icon."""
import fcntl
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import time

from monitor import APP, STATE_DIR, chatgpt_pids, debug_ports, launch, running_debug_port, tr


STARTUP_GRACE = 4.0
STARTUP_WINDOW = 55.0
EARLY_INTERCEPT_MAX_AGE = 1.5
RPC_SETTLE_DELAY = 2.0
RPC_READY_CAP = 35.0
QUIT_CHECK_TIMEOUT = 12.0
QUIT_TIMEOUT = 10.0
REOPEN_DELAY = 1.5
TEARDOWN_WAIT = 5.0
POLL = 0.5
QUIT_REQUEST_MARKER = 'codex-monitor-requesting-quit'
REOPEN_STATUS = {
    'session': ('检测到 ChatGPT 启动后的 Codex 会话活动，跳过重开。',
                'Detected Codex session activity after ChatGPT launch; skipping reopen.'),
    'typing': ('检测到键盘输入，跳过重开。',
               'Detected keyboard input; skipping reopen.'),
    'settling': ('启动窗口内输入操作仍未结束，跳过重开。',
                 'Input activity did not settle within the startup window; skipping reopen.'),
    'pointer': ('启动窗口内鼠标操作仍未结束，跳过重开。',
                'Pointer activity did not settle within the startup window; skipping reopen.'),
    'gone': ('原 ChatGPT 窗口已退出。',
             'Original ChatGPT window exited.'),
    'declined': ('ChatGPT 未接受正常退出请求。',
                 'ChatGPT declined the quit request.'),
    'starting': ('ChatGPT 在启动等待时间内未就绪。',
                 'ChatGPT did not finish launching within the startup window.'),
    'background': ('ChatGPT 在启动等待时间内未进入前台。',
                   'ChatGPT did not come to the foreground within the startup window.'),
    'timeout': ('启动等待时间内未收到 macOS 的退出检查结果。',
                'Timed out waiting for macOS quit check within the startup window.'),
    'expired': ('ChatGPT 已超过启动等待时间。',
                'ChatGPT exceeded the startup wait window.'),
}


def status_text(code, fallback_zh, fallback_en):
    zh, en = REOPEN_STATUS.get(code, (fallback_zh, fallback_en))
    return tr(zh, en)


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


def request_quit(pid, observed_at, sessions, ready_at=0, ready_key_count=0):
    if recent_activity(sessions, observed_at):
        return 'session'
    deadline = observed_at + STARTUP_WINDOW
    timeout = min(QUIT_CHECK_TIMEOUT, deadline - time.time())
    if timeout <= 0:
        return 'expired'
    command = [
        '/usr/bin/osascript', '-l', 'JavaScript', str(Path(__file__).with_name('quit_at_startup.js')),
        pid, str(APP), str(int(observed_at * 1000)), str(int(deadline * 1000)),
        str(int(ready_at)), str(int(ready_key_count)),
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


def descendant_processes(roots):
    if not roots:
        return {}
    result = subprocess.run(['/bin/ps', '-axo', 'pid=,ppid=,args='], capture_output=True, text=True, check=True)
    children = {}
    args_by_pid = {}
    for line in result.stdout.splitlines():
        parts = line.split(None, 2)
        if len(parts) < 3:
            continue
        pid, ppid, args = parts
        children.setdefault(ppid, []).append(pid)
        args_by_pid[pid] = args
    descendants = {}
    queue = list(roots)
    seen = set(roots)
    while queue:
        parent = queue.pop(0)
        for child in children.get(parent, ()):
            if child in seen:
                continue
            seen.add(child)
            descendants[child] = args_by_pid.get(child, '')
            queue.append(child)
    return descendants


def app_server_running(pids):
    for args in descendant_processes(pids).values():
        if 'app-server' in args and '/codex' in args:
            return True
    return False


def codex_desktop_startup_done(home, observed_at):
    db_path = home / 'logs_2.sqlite'
    if not db_path.is_file():
        return False
    try:
        with sqlite3.connect(f'file:{db_path}?mode=ro', uri=True, timeout=0.5) as conn:
            row = conn.execute(
                "SELECT max(ts) FROM logs WHERE ts >= ? AND feedback_log_body LIKE '%Codex Desktop%'",
                (int(observed_at),),
            ).fetchone()
            return bool(row and row[0] is not None)
    except sqlite3.Error:
        return False


def is_early_intercept_safe(pids):
    if len(pids) != 1:
        return False
    pid = next(iter(pids))
    try:
        args_res = subprocess.run(
            ['/bin/ps', '-ww', '-p', pid, '-o', 'args='],
            capture_output=True, text=True, check=True,
        )
    except subprocess.SubprocessError:
        return False
    cmdline = args_res.stdout.strip()
    expected = str(APP / 'Contents/MacOS/ChatGPT')
    if not cmdline.startswith(expected):
        return False
    rest = cmdline[len(expected):].strip()
    if rest and not all(tok.startswith('-psn_') for tok in rest.split()):
        return False
    try:
        env_res = subprocess.run(
            ['/bin/ps', '-Eww', '-p', pid, '-o', 'args='],
            capture_output=True, text=True, check=False,
        )
        if 'CODEX_ELECTRON_START_IN_BACKGROUND=1' in env_res.stdout:
            return False
    except subprocess.SubprocessError:
        pass
    for args in descendant_processes(pids).values():
        if 'Aperitif Renderer' in args or 'node.mojom.NodeService' in args:
            return False
    return True


def early_intercept(pids):
    descendants = set(descendant_processes(pids).keys())
    for target in pids | descendants:
        try:
            os.kill(int(target), 9)
        except (ProcessLookupError, PermissionError, ValueError):
            pass
    deadline = time.monotonic() + 2.0
    while time.monotonic() < deadline:
        if not chatgpt_pids():
            time.sleep(0.3)
            if not chatgpt_pids():
                launch()
                print(tr('已于启动早期切换为本机调试模式打开 ChatGPT，等待标题栏挂载。',
                         'Switched early to local debug launch for ChatGPT; waiting for titlebar mount.'), flush=True)
                return True
            return False
        time.sleep(0.1)
    return False


def live_pids(pids):
    alive = set()
    for pid in pids:
        try:
            os.kill(int(pid), 0)
        except ProcessLookupError:
            continue
        except PermissionError:
            alive.add(pid)
        except ValueError:
            continue
        else:
            alive.add(pid)
    return alive


def reopen_after_quit(pids):
    tracked_helpers = {
        pid for pid, args in descendant_processes(pids).items()
        if 'browser_crashpad_handler' not in args
    }
    deadline = time.monotonic() + QUIT_TIMEOUT
    while time.monotonic() < deadline:
        remaining = chatgpt_pids()
        if not remaining:
            # Leave a gap for the old app-server and helper processes to exit cleanly.
            time.sleep(REOPEN_DELAY)
            teardown_deadline = time.monotonic() + TEARDOWN_WAIT
            while tracked_helpers and time.monotonic() < teardown_deadline:
                tracked_helpers = live_pids(tracked_helpers)
                if not tracked_helpers:
                    break
                time.sleep(0.25)
            if not chatgpt_pids():
                launch()
                print(tr('已请求以本机调试模式重新打开 ChatGPT，等待标题栏挂载。',
                         'Requested reopening ChatGPT with local debug port; waiting for titlebar mount.'), flush=True)
                return True
            return False
        if remaining != pids:
            return False
        time.sleep(0.25)
    print(tr('ChatGPT 未在启动阶段退出，监控等待下次打开。',
             'ChatGPT did not exit during startup; waiting for next launch.'), flush=True)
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
    rpc_ready_at = None
    ready_at = 0
    ready_key_count = 0
    pending = None
    worker = None
    attach_after = suppress_reopen_until = 0
    print(tr('监控已就绪，将等待通过原图标打开 ChatGPT。',
             'Monitor is ready and waiting for ChatGPT to launch from its icon.'), flush=True)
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
                rpc_ready_at = None
                ready_at = 0
                ready_key_count = 0
                pending = None
                attach_after = 0
                if observed_at is not None:
                    print(tr('检测到新启动的 ChatGPT。', 'Detected newly launched ChatGPT.'), flush=True)
            if not pids:
                continue

            age = time.time() - observed_at if observed_at is not None else None
            if (age is not None and age < EARLY_INTERCEPT_MAX_AGE
                    and not debug_ports(pids)
                    and not recent_activity(sessions, observed_at)
                    and is_early_intercept_safe(pids)):
                if early_intercept(pids):
                    observed_at = None
                    suppress_reopen_until = now + QUIT_TIMEOUT + STARTUP_WINDOW
                    continue
            if age is not None and age >= STARTUP_WINDOW:
                print(status_text(pending, 'ChatGPT 已超过启动等待时间。',
                                  'ChatGPT exceeded the startup wait window.'), flush=True)
                observed_at = None
            elif age is not None and age >= STARTUP_GRACE:
                started = observed_at
                observed_at = None
                # A debug launch might not be listening yet. Leave it to initialize.
                if not debug_ports(pids):
                    now_wall = time.time()
                    if rpc_ready_at is None and codex_desktop_startup_done(home, started):
                        rpc_ready_at = now_wall
                    rpc_settled = (
                        (rpc_ready_at is not None and now_wall - rpc_ready_at >= RPC_SETTLE_DELAY)
                        or age >= RPC_READY_CAP
                    )
                    if not rpc_settled:
                        observed_at = started
                        pending = 'starting'
                        continue
                    decision = request_quit(next(iter(pids)), started, sessions, ready_at, ready_key_count)
                    if decision.startswith('settling:'):
                        parts = decision.split(':', 2)
                        ready_at = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else int(time.time() * 1000)
                        ready_key_count = int(parts[2]) if len(parts) > 2 and parts[2].isdigit() else 0
                        observed_at = started
                        pending = 'settling'
                    elif decision in ('starting', 'background', 'timeout', 'pointer'):
                        if decision == 'timeout' and pending != 'timeout':
                            print(tr('macOS 退出检查超时，将在本次启动内重试。',
                                     'macOS quit check timed out; retrying within this launch.'), flush=True)
                        observed_at = started
                        pending = decision
                    elif decision in ('sent', 'quit-pending'):
                        if decision == 'quit-pending':
                            print(tr('正在确认 ChatGPT 是否已退出。',
                                     'Checking whether ChatGPT has exited.'), flush=True)
                        if reopen_after_quit(pids):
                            suppress_reopen_until = now + QUIT_TIMEOUT + STARTUP_WINDOW
                            continue
                    else:
                        print(status_text(decision, 'ChatGPT 启动检查返回未知状态。',
                                          'ChatGPT startup check returned an unknown status.'), flush=True)

            if worker is None and now >= attach_after:
                attach_after = now + 3
                if not worker_running():
                    port = running_debug_port(pids)
                    if port:
                        worker = start_worker(port)
                        attach_after = now + 15
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
            print(tr(f'监控启动检查失败（{type(error).__name__}）。',
                     f'Monitor startup check failed ({type(error).__name__}).'), flush=True)
            time.sleep(3)


if __name__ == '__main__':
    os.umask(0o077)
    STATE_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    supervise()
