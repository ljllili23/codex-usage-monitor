"""Install the Windows launcher for the current user."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile


FILES = ('monitor.py', 'metrics.py', 'widget.js', 'details.js', 'windows_app.py', 'windows_launcher.py',
         'windows_autostart.py', 'windows_input.py', 'windows_restart.py')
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
AUTOSTART_SCRIPT = """
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
$name = 'Codex Usage Monitor (' + $identity.User.Value + ')'
$task = Get-ScheduledTask -TaskPath '\\' -TaskName $name -ErrorAction SilentlyContinue
$pythonw = $env:CODEX_MONITOR_PYTHONW
$marker = $env:CODEX_MONITOR_ENABLED_FILE
if ($task -and ($task.Actions.Count -ne 1 -or $task.Actions[0].Execute -ne $pythonw -or
    !$task.Actions[0].Arguments.Contains('windows_autostart.py'))) {
    throw 'The scheduled task name is already used by another application.'
}

if ($env:CODEX_MONITOR_ARGUMENTS) {
    $action = New-ScheduledTaskAction -Execute $pythonw -Argument $env:CODEX_MONITOR_ARGUMENTS -WorkingDirectory $env:CODEX_MONITOR_APP_DIR
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
    $principal = New-ScheduledTaskPrincipal -UserId $identity.User.Value -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew `
        -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
    Register-ScheduledTask -TaskPath '\\' -TaskName $name -Action $action -Trigger $trigger -Principal $principal `
        -Settings $settings -Description 'Load usage metrics when ChatGPT opens' -Force | Out-Null
    $staging = $marker + '.' + [Guid]::NewGuid().ToString()
    try {
        [IO.File]::WriteAllText($staging, [Guid]::NewGuid().ToString())
        Move-Item -LiteralPath $staging -Destination $marker -Force
    } finally {
        if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging }
    }
} elseif (Test-Path -LiteralPath $marker) {
    Remove-Item -LiteralPath $marker
}

$legacy = Join-Path ([Environment]::GetFolderPath('Startup')) 'Codex Usage Monitor.lnk'
if (Test-Path -LiteralPath $legacy) {
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($legacy)
    if ($shortcut.TargetPath -eq $pythonw -and $shortcut.Arguments.Contains('windows_autostart.py')) {
        Remove-Item -LiteralPath $legacy
    }
}

if ($task -or $env:CODEX_MONITOR_ARGUMENTS) {
    $deadline = [DateTime]::UtcNow.AddSeconds(20)
    while ((Get-ScheduledTask -TaskPath '\\' -TaskName $name).State -eq 'Running') {
        if ([DateTime]::UtcNow -ge $deadline) { throw 'The previous monitor helper is still stopping.' }
        Start-Sleep -Milliseconds 250
    }
    if ($env:CODEX_MONITOR_ARGUMENTS) {
        Start-ScheduledTask -TaskPath '\\' -TaskName $name
    } else {
        Unregister-ScheduledTask -TaskPath '\\' -TaskName $name -Confirm:$false
    }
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
    arguments = subprocess.list2cmdline(['-B', str(app / 'windows_autostart.py')]) if app else ''
    powershell(AUTOSTART_SCRIPT, timeout=40, env={
        **os.environ,
        'CODEX_MONITOR_PYTHONW': str(pythonw),
        'CODEX_MONITOR_ARGUMENTS': arguments,
        'CODEX_MONITOR_APP_DIR': str(root),
        'CODEX_MONITOR_ENABLED_FILE': str(root / 'autostart-enabled'),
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
