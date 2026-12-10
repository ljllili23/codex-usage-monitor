"""Find and start the Windows ChatGPT desktop app."""
import ctypes
from functools import lru_cache
import os
from pathlib import Path
import subprocess


def state_directory():
    return Path(os.environ['LOCALAPPDATA']) / 'Codex Usage Monitor'


def is_chinese_locale():
    return ctypes.windll.kernel32.GetUserDefaultUILanguage() & 0x3ff == 0x04


def powershell(script, *, env=None, timeout=20):
    shell = Path(os.environ['SystemRoot']) / 'System32' / 'WindowsPowerShell' / 'v1.0' / 'powershell.exe'
    command = "[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); $ErrorActionPreference = 'Stop'; " + script
    result = subprocess.run(
        [str(shell), '-NoProfile', '-NonInteractive', '-Command', command],
        env=env, capture_output=True, encoding='utf-8', errors='replace', timeout=timeout,
        creationflags=subprocess.CREATE_NO_WINDOW,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or 'PowerShell command failed.')
    return result.stdout.strip()


@lru_cache(maxsize=1)
def executable():
    location = powershell(
        'Get-AppxPackage -Name OpenAI.Codex | Sort-Object Version -Descending | '
        'Select-Object -First 1 -ExpandProperty InstallLocation'
    )
    app = Path(location) / 'app' / 'ChatGPT.exe'
    if not location or not app.is_file():
        message = ('找不到当前用户的 ChatGPT 桌面应用。请安装 Microsoft Store 版 ChatGPT。'
                   if is_chinese_locale() else
                   'ChatGPT desktop app was not found for this user. Install ChatGPT from the Microsoft Store.')
        raise RuntimeError(message)
    return app


def chatgpt_pids():
    import psutil

    app = os.path.normcase(executable())
    pids = set()
    for process in psutil.process_iter(['name']):
        if (process.info['name'] or '').casefold() != 'chatgpt.exe':
            continue
        try:
            current = psutil.Process(process.pid)
            if (os.path.normcase(current.exe()) == app
                    and not any(arg.startswith('--type=') for arg in current.cmdline()[1:])):
                pids.add(str(process.pid))
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return pids


def command_lines(pids):
    import psutil

    lines = []
    for pid in pids:
        try:
            lines.append(subprocess.list2cmdline(psutil.Process(int(pid)).cmdline()))
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return '\n'.join(lines)


def owns_debug_listener(port, pids):
    import psutil

    listeners = [
        entry for entry in psutil.net_connections(kind='tcp')
        if entry.status == psutil.CONN_LISTEN and entry.laddr.port == port
    ]
    return (
        any(entry.laddr.ip == '127.0.0.1' for entry in listeners)
        and all(entry.laddr.ip in ('127.0.0.1', '::1') and str(entry.pid) in pids for entry in listeners)
    )


def launch(*args, show=None):
    startup = None
    if show:
        startup = subprocess.STARTUPINFO()
        startup.dwFlags = subprocess.STARTF_USESHOWWINDOW
        startup.wShowWindow = {'background': 4, 'minimized': 7}[show]
    subprocess.Popen([str(executable()), *args], startupinfo=startup)
