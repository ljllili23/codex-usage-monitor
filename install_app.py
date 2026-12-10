"""Install a macOS launch shortcut that starts Codex with Usage Monitor."""
import argparse
import importlib.util
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
import tempfile


SOURCE = Path(__file__).resolve().parent
BUNDLE_NAME = 'Codex Usage Monitor.app'
BUNDLE_ID = 'local.codex.usage-monitor.launcher'
FILES = ('monitor.py', 'metrics.py', 'widget.js', 'details.js')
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
            'CFBundleShortVersionString': '0.2.0',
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
                raise FileExistsError(f'目标名称已被其他应用占用：{target}')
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--applications-dir', type=Path, default=Path.home() / 'Applications')
    args = parser.parse_args()
    if sys.platform != 'darwin':
        parser.exit(1, '启动应用仅支持 macOS。\n')
    if importlib.util.find_spec('websocket') is None:
        parser.exit(1, '请先给这个 Python 环境安装 requirements.txt。\n')
    try:
        target = install(args.applications_dir.expanduser(), Path(sys.executable).absolute())
    except (OSError, subprocess.SubprocessError, plistlib.InvalidFileException) as error:
        parser.exit(1, f'{error}\n')
    print(f'启动入口已安装到 {target}')


if __name__ == '__main__':
    main()
