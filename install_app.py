"""Install the macOS launcher or enable automatic loading from ChatGPT."""
import argparse
import importlib.util
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
import tempfile

from monitor import tr


SOURCE = Path(__file__).resolve().parent
BUNDLE_NAME = 'Codex Usage Monitor.app'
BUNDLE_ID = 'local.codex.usage-monitor.launcher'
AGENT_ID = 'local.codex.usage-monitor.autostart'
FILES = ('monitor.py', 'metrics.py', 'widget.js', 'details.js', 'autostart.py', 'quit_at_startup.js')
LAUNCHER = '''#!/bin/bash
set -eu
umask 077
resources="$(cd -- "$(dirname -- "$0")/../Resources" && pwd)"
state="$HOME/Library/Application Support/Codex Usage Monitor"
mkdir -p "$state"
log="$state/monitor.log"
IFS= read -r interpreter < "$resources/python-path"
/usr/bin/nohup "$interpreter" -B -u "$resources/monitor.py" --activate \\
    --verification-file "$state/verification.json" </dev/null >>"$log" 2>&1 &
worker=$!
sleep 1
if ! kill -0 "$worker" 2>/dev/null; then
  wait "$worker" || /usr/bin/open -t "$log"
fi
'''


def build_bundle(bundle, interpreter):
    contents = bundle / 'Contents'
    resources = contents / 'Resources'
    executable = contents / 'MacOS' / 'Launch'
    resources.mkdir(parents=True)
    executable.parent.mkdir()
    for name in FILES:
        shutil.copy2(SOURCE / name, resources / name)
    (resources / 'python-path').write_text(str(interpreter) + '\n', encoding='utf-8')
    executable.write_text(LAUNCHER, encoding='utf-8')
    executable.chmod(0o755)
    with (contents / 'Info.plist').open('wb') as info:
        plistlib.dump({
            'CFBundleIdentifier': BUNDLE_ID,
            'CFBundleName': 'Codex Usage Monitor',
            'CFBundleDisplayName': 'Codex Usage Monitor',
            'CFBundleExecutable': 'Launch',
            'CFBundlePackageType': 'APPL',
            'CFBundleShortVersionString': '0.4.12',
            'CFBundleVersion': '1',
            'LSMinimumSystemVersion': '14.0',
            'LSUIElement': True,
        }, info)


def install(directory, interpreter):
    directory.mkdir(parents=True, exist_ok=True)
    target = directory / BUNDLE_NAME
    if target.exists():
        with (target / 'Contents' / 'Info.plist').open('rb') as stream:
            if plistlib.load(stream).get('CFBundleIdentifier') != BUNDLE_ID:
                raise FileExistsError(tr(f'目标名称已被其他应用占用：{target}',
                                         f'Destination name is already used by another app: {target}'))
    with tempfile.TemporaryDirectory(prefix='.codex-usage-monitor-', dir=directory) as temporary:
        staging = Path(temporary) / BUNDLE_NAME
        backup = Path(temporary) / 'previous.app'
        build_bundle(staging, interpreter)
        subprocess.run(['/usr/bin/codesign', '--force', '--sign', '-', str(staging)], check=True)
        subprocess.run(['/usr/bin/codesign', '--verify', '--strict', str(staging)], check=True)
        if target.exists():
            target.rename(backup)
        try:
            staging.rename(target)
        except OSError:
            if backup.exists():
                backup.rename(target)
            raise
    return target


def set_autostart(target=None, interpreter=None):
    launch_agents = Path.home() / 'Library' / 'LaunchAgents'
    path = launch_agents / f'{AGENT_ID}.plist'
    domain = f'gui/{os.getuid()}'
    job = f'{domain}/{AGENT_ID}'
    launchctl = '/bin/launchctl'
    previous = path.read_bytes() if path.exists() else None
    previous_config = plistlib.loads(previous) if previous is not None else None
    if previous_config is not None and previous_config.get('Label') != AGENT_ID:
        raise FileExistsError(tr(f'自动启动配置路径已被占用：{path}',
                                 f'Autostart plist path is already occupied: {path}'))
    loaded = subprocess.run([launchctl, 'print', job], capture_output=True).returncode == 0
    if target is None:
        if loaded:
            subprocess.run([launchctl, 'bootout', job], check=True)
        path.unlink(missing_ok=True)
        return

    state = Path.home() / 'Library' / 'Application Support' / 'Codex Usage Monitor'
    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    log = str(state / 'autostart.log')
    config = {
        'Label': AGENT_ID,
        'ProgramArguments': [
            str(interpreter), '-B', '-u', str(target / 'Contents' / 'Resources' / 'autostart.py'),
        ],
        'LimitLoadToSessionType': 'Aqua',
        'RunAtLoad': True,
        'KeepAlive': True,
        'Umask': 0o077,
        'StandardOutPath': log,
        'StandardErrorPath': log,
    }
    if loaded and previous_config == config:
        subprocess.run([launchctl, 'kickstart', '-k', job], check=True)
        return
    if loaded:
        subprocess.run([launchctl, 'bootout', job], check=True)
    launch_agents.mkdir(parents=True, exist_ok=True)
    staging = None
    try:
        with tempfile.NamedTemporaryFile(dir=launch_agents, prefix=f'.{AGENT_ID}-',
                                         delete=False) as stream:
            staging = Path(stream.name)
            plistlib.dump(config, stream)
        staging.replace(path)
        subprocess.run([launchctl, 'bootstrap', domain, str(path)], check=True)
    except (OSError, subprocess.SubprocessError):
        if previous is None:
            path.unlink(missing_ok=True)
        else:
            path.write_bytes(previous)
            subprocess.run([launchctl, 'bootstrap', domain, str(path)], check=False)
        raise
    finally:
        if staging is not None:
            staging.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--applications-dir', type=Path, default=Path.home() / 'Applications')
    options = parser.add_mutually_exclusive_group()
    options.add_argument('--enable-autostart', action='store_true',
                         help='Load the monitor when the original ChatGPT app opens')
    options.add_argument('--disable-autostart', action='store_true',
                         help='Stop automatic loading')
    args = parser.parse_args()
    if sys.platform != 'darwin':
        parser.exit(1, tr('启动应用仅支持 macOS。\n', 'Launcher app is only supported on macOS.\n'))
    if not args.disable_autostart and importlib.util.find_spec('websocket') is None:
        parser.exit(1, tr('请先给这个 Python 环境安装 requirements.txt。\n',
                            'Please install requirements.txt into this Python environment first.\n'))
    try:
        if args.disable_autostart:
            set_autostart()
            print(tr('监控自动加载已关闭。', 'Automatic monitor loading disabled.'))
            return
        interpreter = Path(sys.executable).absolute()
        target = install(args.applications_dir.expanduser().absolute(), interpreter)
        if args.enable_autostart:
            set_autostart(target, interpreter)
            print(tr('监控自动加载已启用，继续使用原来的 ChatGPT 图标。',
                     'Automatic monitor loading enabled; keep using the original ChatGPT icon.'))
            return
    except (OSError, subprocess.SubprocessError, plistlib.InvalidFileException) as error:
        parser.exit(1, f'{error}\n')
    print(tr(f'启动入口已安装到 {target}', f'Launcher installed to {target}'))


if __name__ == '__main__':
    main()
