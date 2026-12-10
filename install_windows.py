"""Install the Windows launcher for the current user."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile


FILES = ('monitor.py', 'metrics.py', 'widget.js', 'details.js', 'windows_app.py', 'windows_launcher.py',
         'windows_autostart.py', 'windows_input.py')
SOURCE = Path(__file__).resolve().parent
SHORTCUT_SCRIPT = """
$link = $env:CODEX_MONITOR_LINK
$shell = New-Object -ComObject WScript.Shell
if ((Test-Path -LiteralPath $link) -and
    ($shell.CreateShortcut($link).TargetPath -ne $env:CODEX_MONITOR_PYTHONW)) {
    throw 'The Start menu shortcut is already used by another installation.'
}
$staging = Join-Path (Split-Path -LiteralPath $link) ('.codex-monitor-' + [Guid]::NewGuid().ToString() + '.lnk')
try {
    $shortcut = $shell.CreateShortcut($staging)
    $shortcut.TargetPath = $env:CODEX_MONITOR_PYTHONW
    $shortcut.Arguments = $env:CODEX_MONITOR_ARGUMENTS
    $shortcut.WorkingDirectory = $env:CODEX_MONITOR_APP_DIR
    $shortcut.Description = $env:CODEX_MONITOR_DESCRIPTION
    $shortcut.Save()
    Move-Item -LiteralPath $staging -Destination $link -Force
} finally {
    if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging }
}
"""


def shortcut_path(folder):
    from windows_app import powershell

    return Path(powershell(f"[Environment]::GetFolderPath('{folder}')")) / 'Codex Usage Monitor.lnk'


def create_shortcut(link, pythonw, root, arguments, description):
    from windows_app import powershell

    powershell(SHORTCUT_SCRIPT, env={
        **os.environ,
        'CODEX_MONITOR_LINK': str(link),
        'CODEX_MONITOR_PYTHONW': str(pythonw),
        'CODEX_MONITOR_ARGUMENTS': subprocess.list2cmdline(arguments),
        'CODEX_MONITOR_APP_DIR': str(root),
        'CODEX_MONITOR_DESCRIPTION': description,
    })


def install():
    from windows_app import executable, state_directory

    executable()
    root = state_directory()
    root.mkdir(parents=True, exist_ok=True)
    venv = root / 'venv'
    python = venv / 'Scripts' / 'python.exe'
    pythonw = python.with_name('pythonw.exe')
    if not pythonw.is_file():
        subprocess.run([sys.executable, '-m', 'venv', str(venv)], check=True)
    subprocess.run(
        [str(python), '-m', 'pip', 'install', '--disable-pip-version-check', '-r', str(SOURCE / 'requirements.txt')],
        check=True,
    )

    with tempfile.TemporaryDirectory(prefix='.install-', dir=root) as workdir:
        staging = Path(workdir) / 'app'
        staging.mkdir()
        digest = hashlib.sha256()
        for name in FILES:
            payload = (SOURCE / name).read_bytes()
            digest.update(hashlib.sha256(payload).digest())
            (staging / name).write_bytes(payload)
        app = root / f'app-{digest.hexdigest()[:16]}'
        try:
            staging.rename(app)
        except FileExistsError:
            if not app.is_dir():
                raise
    link = shortcut_path('Programs')
    create_shortcut(link, pythonw, root, ['-B', str(app / 'windows_launcher.py')],
                    'Start ChatGPT with Codex usage metrics')
    return link, app


def set_autostart(app=None):
    from windows_app import powershell, state_directory

    root = state_directory()
    pythonw = root / 'venv' / 'Scripts' / 'pythonw.exe'
    link = shortcut_path('Startup')
    if app is not None:
        arguments = ['-B', str(app / 'windows_autostart.py'), '--startup-link', str(link)]
        create_shortcut(link, pythonw, root, arguments, 'Load the monitor when ChatGPT opens')
        subprocess.Popen([str(pythonw), *arguments], cwd=root)
    else:
        powershell("""
            $link = $env:CODEX_MONITOR_LINK
            if (Test-Path -LiteralPath $link) {
                $shell = New-Object -ComObject WScript.Shell
                $existing = $shell.CreateShortcut($link)
                if ($existing.TargetPath -ne $env:CODEX_MONITOR_PYTHONW -or
                    !$existing.Arguments.Contains('windows_autostart.py')) {
                    throw 'The startup shortcut is already used by another application.'
                }
                Remove-Item -LiteralPath $link
            }
        """, env={
            **os.environ,
            'CODEX_MONITOR_LINK': str(link),
            'CODEX_MONITOR_PYTHONW': str(pythonw),
        })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument('--enable-autostart', action='store_true', help='Load the monitor from the original app icon')
    options.add_argument('--disable-autostart', action='store_true', help='Stop automatic loading')
    args = parser.parse_args()
    if sys.platform != 'win32':
        parser.exit(1, 'This installer is for Windows.\n')
    if sys.version_info < (3, 10):
        parser.exit(1, 'Python 3.10 or newer is required.\n')
    from windows_app import is_chinese_locale

    try:
        if args.disable_autostart:
            set_autostart()
            print('已关闭监控自动加载。' if is_chinese_locale() else 'Automatic loading disabled.')
            return
        shortcut, app = install()
        if args.enable_autostart:
            set_autostart(app)
            print('已启用监控自动加载，可以使用原来的 ChatGPT 图标。'
                  if is_chinese_locale() else 'Automatic loading enabled for the original ChatGPT icon.')
    except (OSError, RuntimeError, subprocess.SubprocessError) as error:
        parser.exit(1, f'{error}\n')
    print(f'启动入口已安装到 {shortcut}' if is_chinese_locale() else f'Launcher installed to {shortcut}')


if __name__ == '__main__':
    main()
