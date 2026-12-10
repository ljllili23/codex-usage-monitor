#!/bin/bash
set -eu

monitor_folder="$(cd -- "$(dirname -- "$0")" && pwd)"
is_zh=0
lang_pref="${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}"
if [[ -z "$lang_pref" || "$lang_pref" == "C" || "$lang_pref" == "POSIX" ]]; then
  lang_pref="$(/usr/bin/defaults read -g AppleLanguages 2>/dev/null | grep -oE '[A-Za-z]{2,8}([-_][A-Za-z0-9]+)*' | head -n 1 || true)"
fi
case "$lang_pref" in
  zh*|ZH*|Zh*|zH*) is_zh=1 ;;
esac

monitor_python=""
for candidate in "$monitor_folder/.venv/bin/python" /opt/homebrew/bin/python3 /usr/local/bin/python3 /usr/bin/python3; do
  if [[ -x "$candidate" ]] && "$candidate" -c 'import websocket' 2>/dev/null; then
    monitor_python="$candidate"
    break
  fi
done
if [[ -z "$monitor_python" ]]; then
  if [[ "$is_zh" == "1" ]]; then
    echo '需要带 websocket-client 的 Python 3。'
  else
    echo 'Python 3 with websocket-client is required.'
  fi
  exit 1
fi
monitor_log="$monitor_folder/monitor.log"
verify_file="$monitor_folder/verification.json"
if [[ "$is_zh" == "1" ]]; then
  monitor_log="$monitor_folder/运行日志.log"
  verify_file="$monitor_folder/验证结果.json"
fi
nohup "$monitor_python" -u "$monitor_folder/monitor.py" \
  --verification-file "$verify_file" </dev/null >>"$monitor_log" 2>&1 &
monitor_pid=$!
sleep 2
if kill -0 "$monitor_pid" 2>/dev/null; then
  if [[ "$is_zh" == "1" ]]; then
    echo '标题栏监控已在后台启动，可以关闭此终端窗口。'
  else
    echo 'Titlebar monitor started in the background; you can close this terminal window.'
  fi
else
  tail -n 5 "$monitor_log"
fi
