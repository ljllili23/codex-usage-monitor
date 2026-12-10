"""Read a small set of metrics from a specific Codex rollout, without modifying it."""
import copy
import json
import math
import os
import re
from pathlib import Path
from datetime import datetime

_UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\Z")
_HISTORY_LIMIT = 30


def _timestamp(value):
    if not isinstance(value, str):
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except (ValueError, OverflowError, OSError):
        return None


def _usage(value):
    if not isinstance(value, dict):
        return None
    result = {}
    for key, source in (("input", "input_tokens"), ("cached", "cached_input_tokens"),
                        ("output", "output_tokens"), ("reasoning", "reasoning_output_tokens")):
        n = value.get(source)
        result[key] = n if _number(n) and n >= 0 else None
    return result


def _number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


class SessionMetrics:
    def __init__(self, home: Path):
        self.home = Path(home)
        self._cache = {}
        self._paths = {}

    @staticmethod
    def _empty():
        return {"speed": None, "ttft_ms": None, "context_percent": None, "speed_history": [],
                "detail": {"avg_speed": None, "speed_samples": 0, "context": None,
                           "latest": None, "totals": None, "rate_limits": None,
                           "steps": [], "step_count": 0, "turn_count": 0, "turns": []}}

    def _candidates(self, thread_id):
        suffix = "-" + thread_id + ".jsonl"
        for root in (self.home / "sessions", self.home / "archived_sessions"):
            try:
                resolved_root = root.resolve(strict=True)
            except OSError:
                continue
            for directory, dirs, files in os.walk(str(root), followlinks=False):
                # Never descend through a symlink, including on platforms where walk differs.
                dirs[:] = [d for d in dirs if not (Path(directory) / d).is_symlink()]
                for name in sorted(files):
                    if not name.startswith("rollout-") or not name.endswith(suffix):
                        continue
                    path = Path(directory) / name
                    try:
                        resolved = path.resolve(strict=True)
                        resolved.relative_to(resolved_root)
                        if path.is_symlink() or not resolved.is_file():
                            continue
                    except (OSError, ValueError):
                        continue
                    yield resolved

    def read(self, thread_id: str) -> dict:
        if not isinstance(thread_id, str) or not _UUID.fullmatch(thread_id):
            return self._empty()
        known = self._paths.get(thread_id)
        if known is not None:
            try:
                roots = [(self.home / name).resolve(strict=True) for name in
                         ("sessions", "archived_sessions") if (self.home / name).exists()]
                safe = known.resolve(strict=True) == known and any(
                    known == root or root in known.parents for root in roots)
            except OSError:
                safe = False
            state = self._scan(known, thread_id) if safe else None
            if state and state["verified"] and not state["rejected"]:
                return copy.deepcopy(state["metrics"])
            self._paths.pop(thread_id, None)
        for path in self._candidates(thread_id):
            state = self._scan(path, thread_id)
            if state and state["verified"]:
                self._paths[thread_id] = path
                while len(self._paths) > 64:
                    self._paths.pop(next(iter(self._paths)))
                return copy.deepcopy(state["metrics"])
        return self._empty()

    def _scan(self, path, thread_id):
        try:
            stat = path.stat()
            key = (path, thread_id)
            state = self._cache.get(key)
            identity = (stat.st_dev, stat.st_ino)
            if (state is None or state["identity"] != identity or stat.st_size < state["offset"]
                    or (stat.st_mtime_ns != state["mtime"] and
                        (state["rejected"] or stat.st_size == state["offset"]))):
                state = {"identity": identity, "offset": 0, "pending": b"", "verified": False,
                         "rejected": False, "metrics": self._empty(), "mtime": stat.st_mtime_ns,
                         "speed_tokens": 0, "speed_duration": 0, "turn_start": None}
                self._cache.pop(key, None)
                self._cache[key] = state
                while len(self._cache) > 64:
                    self._cache.pop(next(iter(self._cache)))
            if state["rejected"]:
                return state
            with path.open("rb") as stream:
                stream.seek(state["offset"])
                while True:
                    chunk = stream.read(65536)
                    if not chunk:
                        break
                    state["offset"] += len(chunk)
                    lines = (state["pending"] + chunk).split(b"\n")
                    state["pending"] = lines.pop()
                    for line in lines:
                        self._consume(state, line, thread_id)
                        if state["rejected"]:
                            break
                    if state["rejected"]:
                        break
                state["mtime"] = stat.st_mtime_ns
            return state
        except OSError:
            return None

    @staticmethod
    def _consume(state, line, thread_id):
        try:
            record = json.loads(line)
        except (ValueError, UnicodeDecodeError):
            return
        if not isinstance(record, dict):
            return
        kind = record.get("type")
        payload = record.get("payload")
        if not isinstance(payload, dict):
            return
        if kind == "session_meta" and not state["verified"]:
            if payload.get("id", payload.get("session_id")) != thread_id:
                state["rejected"] = True
            else:
                state["verified"] = True
            return
        if not state["verified"]:
            return
        metrics = state["metrics"]
        if kind != "event_msg":
            return
        event = payload.get("type")
        detail = metrics["detail"]
        timestamp = _timestamp(record.get("timestamp"))
        if event == "task_started":
            state["turn_start"] = timestamp
        elif event == "token_count":
            limits = payload.get("rate_limits")
            if isinstance(limits, dict) and limits.get("limit_id") in (None, "codex", "default"):
                windows = []
                for name in ("primary", "secondary"):
                    window = limits.get(name)
                    if not isinstance(window, dict):
                        continue
                    minutes, used, resets = (window.get("window_minutes"), window.get("used_percent"),
                                             window.get("resets_at"))
                    if not (_number(minutes) and minutes > 0 and _number(used) and 0 <= used <= 100):
                        continue
                    windows.append({"minutes": minutes, "used_percent": used,
                                    "resets_at": resets if _number(resets) and resets >= 0 else None})
                if windows:
                    detail["rate_limits"] = {"observed_at": timestamp, "windows": windows}
            info = payload.get("info")
            if not isinstance(info, dict):
                return
            detail["latest"] = _usage(info.get("last_token_usage"))
            detail["totals"] = _usage(info.get("total_token_usage"))
            usage = info.get("last_token_usage")
            tokens = usage.get("input_tokens") if isinstance(usage, dict) else None
            window = info.get("model_context_window")
            if _number(tokens) and tokens >= 0 and _number(window) and window > 0:
                metrics["context_percent"] = tokens * 100.0 / window
                cached = usage.get("cached_input_tokens")
                detail["context"] = {"input": tokens, "cached": cached if _number(cached) and cached >= 0 else None, "window": window}
        elif event in ("task_complete", "turn_aborted"):
            duration = payload.get("duration_ms")
            if not (_number(duration) and duration >= 0):
                start = state["turn_start"]
                duration = max(0, (timestamp - start) * 1000) if timestamp is not None and start is not None and timestamp >= start else None
            value = payload.get("time_to_first_token_ms")
            ttft = value if _number(value) and value >= 0 else None
            detail["turn_count"] += 1
            detail["turns"].insert(0, {"duration_ms": duration, "ttft_ms": ttft,
                                       "status": "completed" if event == "task_complete" else "aborted"})
            del detail["turns"][6:]
            state["turn_start"] = None
            if event != "task_complete":
                return
            value = payload.get("time_to_first_token_ms")
            if _number(value) and value >= 0:
                metrics["ttft_ms"] = value
        elif event == "item_completed":
            item = payload.get("item")
            if not isinstance(item, dict) or not isinstance(item.get("type"), str):
                return
            count = payload.get("content_token_count", item.get("content_token_count"))
            start = payload.get("started_at_ms", item.get("started_at_ms"))
            end = payload.get("completed_at_ms", item.get("completed_at_ms"))
            duration = end - start if _number(start) and _number(end) and end >= start else None
            detail["step_count"] += 1
            detail["steps"].insert(0, {"kind": item["type"], "duration_ms": duration,
                                       "tokens": count if _number(count) and count >= 0 else None})
            del detail["steps"][20:]
            if item.get("type") not in ("AgentMessage", "agent_message"):
                return
            if _number(count) and count > 0 and _number(start) and _number(end) and end - start >= 250:
                speed = count * 1000.0 / (end - start)
                state["speed_tokens"] += count
                state["speed_duration"] += end - start
                detail["speed_samples"] += 1
                detail["avg_speed"] = state["speed_tokens"] * 1000.0 / state["speed_duration"]
                metrics["speed"] = speed
                history = metrics["speed_history"]
                history.append(speed)
                del history[:-_HISTORY_LIMIT]
