#!/bin/bash
set -eu

monitor_folder="$(cd -- "$(dirname -- "$0")" && pwd)"
monitor_python=""
for candidate in "$monitor_folder/.venv/bin/python" /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3; do
  if [[ -x "$candidate" ]] && "$candidate" -c 'import websocket' 2>/dev/null; then
    monitor_python="$candidate"
    break
  fi
done
if [[ -z "$monitor_python" ]]; then
  echo '需要带 websocket-client 的 Python 3。'
  exit 1
fi
monitor_log="$monitor_folder/运行日志.log"
nohup "$monitor_python" -u "$monitor_folder/monitor.py" \
  --verification-file "$monitor_folder/验证结果.json" </dev/null >>"$monitor_log" 2>&1 &
monitor_pid=$!
sleep 2
if kill -0 "$monitor_pid" 2>/dev/null; then
  echo '标题栏监控已在后台启动，可以关闭此终端窗口。'
else
  tail -n 5 "$monitor_log"
fi
