"""Run the monitor from the Start menu and surface startup errors."""
from contextlib import redirect_stderr, redirect_stdout
import ctypes
import sys
import traceback

import monitor


def main():
    log_path = monitor.STATE_DIR / 'monitor.log'
    error = ''
    automatic = '--port' in sys.argv
    try:
        monitor.STATE_DIR.mkdir(parents=True, exist_ok=True)
        with log_path.open('a+', encoding='utf-8', buffering=1) as log:
            log.seek(0, 2)
            start = log.tell()
            with redirect_stdout(log), redirect_stderr(log):
                if not automatic:
                    sys.argv.append('--activate')
                try:
                    monitor.main()
                except SystemExit as exc:
                    if exc.code:
                        log.seek(start)
                        error = log.read(700).strip()
                except Exception:
                    traceback.print_exc()
                    error = monitor.tr('启动失败。', 'Launcher failed.')
    except OSError as exc:
        error = str(exc)
    if error and not automatic:
        message = monitor.tr(f'{error}\n\n日志位置：{log_path}', f'{error}\n\nLog: {log_path}')
        ctypes.windll.user32.MessageBoxW(None, message, 'Codex Usage Monitor', 0x10)


if __name__ == '__main__':
    main()
