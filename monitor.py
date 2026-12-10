"""Mount only the title-bar metrics widget in a local Codex renderer."""
import argparse
import fcntl
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener

import websocket

from metrics import SessionMetrics


APP = Path('/Applications/ChatGPT.app')
STATE_DIR = Path.home() / 'Library' / 'Application Support' / 'Codex Usage Monitor'
DETAILS_JS = Path(__file__).with_name('details.js').read_text(encoding='utf-8')
TITLEBAR_JS = Path(__file__).with_name('widget.js').read_text(encoding='utf-8')
WIDGET = f'(() => {{\n{DETAILS_JS}\nreturn {TITLEBAR_JS}\n}})()'
CONTROLLER = "window[Symbol.for('local.codex.titlebar.metrics.v1')]"
WIDGET_VERSION = 4
HTTP = build_opener(ProxyHandler({}))
POLL_SECONDS = 0.85


class DebugConnection:
    def __init__(self, url):
        self.socket = websocket.create_connection(url, timeout=2, suppress_origin=True,
                                                  http_no_proxy=['127.0.0.1'])
        self.request_id = 0

    def evaluate(self, expression):
        self.request_id += 1
        request_id = self.request_id
        self.socket.send(json.dumps({'id': request_id, 'method': 'Runtime.evaluate', 'params': {
            'expression': expression, 'returnByValue': True, 'userGesture': False,
        }}))
        deadline = time.monotonic() + 2
        while time.monotonic() < deadline:
            reply = json.loads(self.socket.recv())
            if reply.get('id') != request_id:
                continue
            result = reply.get('result', {})
            if 'error' in reply or 'exceptionDetails' in result:
                raise RuntimeError('标题栏组件执行失败')
            return result.get('result', {}).get('value')
        raise TimeoutError('Codex 渲染器未响应')

    def close(self, remove_widget=False):
        if remove_widget:
            try:
                self.evaluate(f'{CONTROLLER}?.dispose()')
            except (RuntimeError, OSError, websocket.WebSocketException, ValueError):
                pass
        self.socket.close(timeout=0.2)


def renderer_urls(port):
    with HTTP.open(f'http://127.0.0.1:{port}/json/list', timeout=1) as reply:
        targets = json.load(reply)
    for target in targets:
        page = urlsplit(target.get('url', ''))
        if target.get('type') != 'page' or page.scheme != 'app' or page.netloc not in ('-', 'codex'):
            continue
        if page.path != '/index.html' or 'avatar-overlay' in page.query:
            continue
        endpoint = urlsplit(target.get('webSocketDebuggerUrl', ''))
        if (endpoint.scheme == 'ws' and endpoint.hostname in ('localhost', '127.0.0.1') and
                endpoint.port == port and endpoint.path.startswith('/devtools/page/')):
            yield f'ws://127.0.0.1:{port}{endpoint.path}'


def chatgpt_pids():
    executable = str(APP / 'Contents/MacOS/ChatGPT')
    result = subprocess.run(['/bin/ps', '-axo', 'pid=,comm='], capture_output=True, text=True, check=True)
    pids = set()
    for line in result.stdout.splitlines():
        parts = line.split(maxsplit=1)
        if len(parts) == 2 and parts[1] == executable:
            pids.add(parts[0])
    return pids


def owns_debug_listener(port, pids):
    command = ['/usr/sbin/lsof', '-nP', f'-iTCP:{port}', '-sTCP:LISTEN', '-Fpfn']
    result = subprocess.run(command, capture_output=True, text=True, timeout=2)
    listeners = {}
    pid = fd = None
    for line in result.stdout.splitlines():
        field, value = line[:1], line[1:]
        if field == 'p':
            pid, fd = value, None
        elif field == 'f':
            fd = value
        elif field == 'n' and pid is not None and fd is not None:
            listeners.setdefault(pid, set()).add((fd, value))

    app_sockets = set().union(*(listeners[pid] for pid in listeners.keys() & pids))
    endpoints = {address for sockets in listeners.values() for _, address in sockets}
    if not any(address == f'127.0.0.1:{port}' for _, address in app_sockets):
        return False
    if not endpoints <= {f'127.0.0.1:{port}', f'[::1]:{port}'}:
        return False
    additional_owners = listeners.keys() - pids
    if not additional_owners:
        return True
    if any(not listeners[pid] <= app_sockets for pid in additional_owners):
        return False

    result = subprocess.run(['/bin/ps', '-axo', 'pid=,ppid='], capture_output=True, text=True, check=True)
    parents = dict(line.split() for line in result.stdout.splitlines() if line.strip())
    for pid in additional_owners:
        visited = set()
        while pid not in pids and pid in parents and pid not in visited:
            visited.add(pid)
            pid = parents[pid]
        if pid not in pids:
            return False
    return True


def debug_ports(pids):
    result = subprocess.run(['/bin/ps', '-ww', '-p', ','.join(sorted(pids)), '-o', 'args='],
                            capture_output=True, text=True, check=True)
    port_flags = re.findall(r'(?:^|\s)--remote-debugging-port(?:=|\s)([0-9]+)(?=\s|$)', result.stdout)
    return {int(port) for port in port_flags if 1 <= int(port) <= 65535}


def running_debug_port(pids):
    active_ports = [port for port in debug_ports(pids) if owns_debug_listener(port, pids)]
    return active_ports[0] if len(active_ports) == 1 else None


def launch():
    if not APP.is_dir():
        raise RuntimeError('找不到 /Applications/ChatGPT.app')
    pids = chatgpt_pids()
    if pids:
        port = running_debug_port(pids)
        if port is not None:
            print('已找到当前 ChatGPT 的本地调试端口，正在恢复刷新。', flush=True)
            return port
        raise RuntimeError('当前 ChatGPT 没有可用的本地调试端口。请完全退出后再打开这个启动器。')
    with socket.socket() as reservation:
        reservation.bind(('127.0.0.1', 0))
        port = reservation.getsockname()[1]
    subprocess.run(['/usr/bin/open', '-a', str(APP), '--args', '--remote-debugging-address=127.0.0.1',
                    f'--remote-debugging-port={port}'], check=True)
    return port


def activate_running_app():
    if chatgpt_pids():
        subprocess.run(['/usr/bin/open', '-a', str(APP)], check=True)


def record_verification(path, records, check):
    if not check or (records and records[-1] == check):
        return
    records.append(check)
    del records[:-24]
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent,
                                         prefix='.titlebar-verification-', delete=False) as stream:
            tmp = Path(stream.name)
            json.dump(records, stream, ensure_ascii=False, indent=2)
        tmp.replace(path)
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)


def watch(port, metrics, verification_file=None, resume_existing=False):
    connections = {}
    notified = False
    records = []
    attached_pids = set()
    last_error = None
    deadline = time.monotonic() + 30
    try:
        while True:
            pids = chatgpt_pids()
            if notified and not attached_pids & pids:
                break
            try:
                targets = set(renderer_urls(port)) if owns_debug_listener(port, pids) else set()
            except (URLError, OSError, ValueError, subprocess.TimeoutExpired):
                targets = set()
            for url in connections.keys() - targets:
                connections.pop(url).close()
            for url in targets:
                try:
                    connection = connections.get(url)
                    if connection is None:
                        connection = connections[url] = DebugConnection(url)
                    state = connection.evaluate(f'{CONTROLLER}?.status()')
                    if (not state and not resume_existing) or (
                            state and state.get('mounted') and state.get('version') != WIDGET_VERSION):
                        state = connection.evaluate(WIDGET)
                    if not state or not state.get('mounted'):
                        continue
                    if not notified:
                        print('标题栏已挂载。退出 ChatGPT 后刷新进程会停止。', flush=True)
                        notified = True
                        attached_pids = pids
                    thread = state.get('thread')
                    if thread:
                        arguments = json.dumps([thread, state['revision'], metrics.read(thread)], allow_nan=False)
                        check = connection.evaluate(f'{CONTROLLER}?.update(...{arguments})')
                        if verification_file:
                            record_verification(verification_file, records, check)
                    last_error = None
                except (RuntimeError, OSError, websocket.WebSocketException, ValueError) as error:
                    message = f'标题栏刷新失败（{type(error).__name__}），稍后重试。'
                    if last_error != message:
                        print(message, flush=True)
                        last_error = message
                    if url in connections:
                        connections.pop(url).close()
            if not notified and time.monotonic() >= deadline:
                raise RuntimeError('没有找到可用的本地 Codex 标题栏。请检查当前桌面版本是否支持此调试入口。')
            time.sleep(POLL_SECONDS)
    finally:
        for connection in connections.values():
            connection.close(remove_widget=not resume_existing)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, help='Attach to an already enabled local ChatGPT debugging port')
    parser.add_argument('--verification-file', type=Path, help='Write a local record of the applied title-bar readings')
    parser.add_argument('--resume-existing', action='store_true', help='Refresh only an already-mounted title bar')
    parser.add_argument('--activate', action='store_true', help='Bring a running ChatGPT app to the foreground')
    args = parser.parse_args()
    try:
        if args.activate:
            activate_running_app()
        STATE_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
        with (STATE_DIR / 'monitor.lock').open('a') as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                print('标题栏监控已在运行。')
                return
            if args.port is not None:
                port = args.port
            elif args.resume_existing:
                pids = chatgpt_pids()
                port = running_debug_port(pids) if pids else None
                if port is None:
                    raise RuntimeError('没有找到当前 ChatGPT 的本地调试端口。')
            else:
                port = launch()
            if not 1 <= port <= 65535:
                raise RuntimeError('调试端口必须介于 1 和 65535 之间')
            metrics = SessionMetrics(Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex').expanduser())
            watch(port, metrics, args.verification_file, args.resume_existing)
    except KeyboardInterrupt:
        print('\n标题栏监控已退出。')
    except (RuntimeError, OSError, subprocess.SubprocessError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
