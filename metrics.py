"""Read a small set of metrics from a specific Codex rollout, without modifying it."""
import copy
from datetime import datetime
import json
import math
import os
from pathlib import Path
import re
from contextlib import closing
import sqlite3
import time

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
        self._thread_db_cache = {}
        self._history_cache = None

    @staticmethod
    def _empty():
        return {"speed": None, "ttft_ms": None, "context_percent": None, "speed_history": [],
                "detail": {"avg_speed": None, "speed_samples": 0, "context": None,
                           "latest": None, "totals": None, "rate_limits": None,
                           "meta": {"model": None, "effort": None, "cwd": None,
                                    "sandbox": None, "approval": None, "git_branch": None, "compactions": 0},
                           "request_count": 0, "requests": [], "models": {}, "tools": {},
                           "subagents": {"count": 0, "tokens_used": 0, "items": []},
                           "history": None,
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
                result = copy.deepcopy(state["metrics"])
                self._enrich_from_sqlite(thread_id, result)
                return result
            self._paths.pop(thread_id, None)
        for path in self._candidates(thread_id):
            state = self._scan(path, thread_id)
            if state and state["verified"]:
                self._paths[thread_id] = path
                while len(self._paths) > 64:
                    self._paths.pop(next(iter(self._paths)))
                result = copy.deepcopy(state["metrics"])
                self._enrich_from_sqlite(thread_id, result)
                return result
        return self._empty()

    def _enrich_from_sqlite(self, thread_id, metrics):
        db_path = self.home / "state_5.sqlite"
        if not db_path.is_file():
            return
        now = time.monotonic()
        detail = metrics["detail"]
        meta = detail["meta"]
        thread_entry = self._thread_db_cache.get(thread_id)
        if thread_entry is None or now - thread_entry["at"] >= 5.0:
            git_branch = None
            subagents = {"count": 0, "tokens_used": 0, "items": []}
            try:
                with closing(sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=0.3)) as conn:
                    row = conn.execute("SELECT git_branch, model, reasoning_effort, cwd FROM threads WHERE id = ?",
                                       (thread_id,)).fetchone()
                    if row:
                        git_branch = row[0] or None
                        if not meta["model"] and row[1]:
                            meta["model"] = row[1]
                        if not meta["effort"] and row[2]:
                            meta["effort"] = row[2]
                        if not meta["cwd"] and row[3]:
                            meta["cwd"] = row[3]
                    edges = conn.execute(
                        "SELECT e.child_thread_id, e.status, t.title, t.model, t.tokens_used "
                        "FROM thread_spawn_edges e LEFT JOIN threads t ON t.id = e.child_thread_id "
                        "WHERE e.parent_thread_id = ? ORDER BY COALESCE(t.updated_at, 0) DESC",
                        (thread_id,),
                    ).fetchall()
                    if edges:
                        total_tokens = sum(r[4] for r in edges if isinstance(r[4], int) and r[4] > 0)
                        items = [{
                            "id": r[0],
                            "status": r[1] or "",
                            "title": (r[2] or "")[:80],
                            "model": r[3] or "",
                            "tokens": r[4] if isinstance(r[4], int) and r[4] >= 0 else None,
                        } for r in edges[:8]]
                        subagents = {"count": len(edges), "tokens_used": total_tokens, "items": items}
            except sqlite3.Error:
                pass
            thread_entry = {"at": now, "git_branch": git_branch, "subagents": subagents}
            if len(self._thread_db_cache) > 64:
                self._thread_db_cache.pop(next(iter(self._thread_db_cache)))
            self._thread_db_cache[thread_id] = thread_entry
        if thread_entry["git_branch"]:
            meta["git_branch"] = thread_entry["git_branch"]
        detail["subagents"] = copy.deepcopy(thread_entry["subagents"])

        if self._history_cache is None or now - self._history_cache["at"] >= 15.0:
            history = None
            try:
                with closing(sqlite3.connect(f"file:{db_path}?mode=ro", uri=True, timeout=0.3)) as conn:
                    now_epoch = time.time()
                    local_now = datetime.fromtimestamp(now_epoch)
                    today_start = int(local_now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
                    d7_start = int(now_epoch - 7 * 86400)
                    d30_start = int(now_epoch - 30 * 86400)
                    row = conn.execute(
                        "SELECT "
                        "COUNT(*), COALESCE(SUM(tokens_used), 0), "
                        "SUM(CASE WHEN updated_at >= ? THEN 1 ELSE 0 END), COALESCE(SUM(CASE WHEN updated_at >= ? THEN tokens_used ELSE 0 END), 0), "
                        "SUM(CASE WHEN updated_at >= ? THEN 1 ELSE 0 END), COALESCE(SUM(CASE WHEN updated_at >= ? THEN tokens_used ELSE 0 END), 0), "
                        "SUM(CASE WHEN updated_at >= ? THEN 1 ELSE 0 END), COALESCE(SUM(CASE WHEN updated_at >= ? THEN tokens_used ELSE 0 END), 0) "
                        "FROM threads",
                        (today_start, today_start, d7_start, d7_start, d30_start, d30_start),
                    ).fetchone()
                    def _breakdown(cutoff):
                        models = [
                            {"name": r[0] or "unknown", "sessions": r[1], "tokens": r[2]}
                            for r in conn.execute(
                                "SELECT COALESCE(NULLIF(model, ''), 'unknown') AS m, COUNT(*), COALESCE(SUM(tokens_used), 0) "
                                "FROM threads WHERE updated_at >= ? GROUP BY m ORDER BY 3 DESC LIMIT 6",
                                (cutoff,),
                            ).fetchall()
                        ]
                        projects = [
                            {"path": r[0] or "", "name": Path(r[0]).name or r[0] if r[0] else "—", "sessions": r[1], "tokens": r[2]}
                            for r in conn.execute(
                                "SELECT COALESCE(cwd, '') AS c, COUNT(*), COALESCE(SUM(tokens_used), 0) "
                                "FROM threads WHERE updated_at >= ? AND COALESCE(cwd, '') != '' GROUP BY c ORDER BY 3 DESC LIMIT 6",
                                (cutoff,),
                            ).fetchall()
                        ]
                        return models, projects

                    if row:
                        today_m, today_p = _breakdown(today_start)
                        d7_m, d7_p = _breakdown(d7_start)
                        d30_m, d30_p = _breakdown(d30_start)
                        all_m, all_p = _breakdown(0)
                        history = {
                            "all": {"sessions": row[0] or 0, "tokens": row[1] or 0, "top_models": all_m, "top_projects": all_p},
                            "today": {"sessions": row[2] or 0, "tokens": row[3] or 0, "top_models": today_m, "top_projects": today_p},
                            "d7": {"sessions": row[4] or 0, "tokens": row[5] or 0, "top_models": d7_m, "top_projects": d7_p},
                            "d30": {"sessions": row[6] or 0, "tokens": row[7] or 0, "top_models": d30_m, "top_projects": d30_p},
                            "top_models": d30_m,
                            "top_projects": d30_p,
                        }
            except sqlite3.Error:
                history = None
            self._history_cache = {"at": now, "data": history}
        detail["history"] = copy.deepcopy(self._history_cache["data"])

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
        if kind == "session_meta":
            if not state["verified"]:
                if payload.get("id", payload.get("session_id")) != thread_id:
                    state["rejected"] = True
                    return
                state["verified"] = True
            if isinstance(payload.get("cwd"), str) and payload["cwd"]:
                state["metrics"]["detail"]["meta"]["cwd"] = payload["cwd"]
            git = payload.get("git")
            if isinstance(git, dict) and isinstance(git.get("branch"), str) and git["branch"]:
                state["metrics"]["detail"]["meta"]["git_branch"] = git["branch"]
            return
        if not state["verified"]:
            return
        metrics = state["metrics"]
        detail = metrics["detail"]
        meta = detail["meta"]
        timestamp = _timestamp(record.get("timestamp"))
        if kind == "turn_context":
            if isinstance(payload.get("model"), str) and payload["model"]:
                meta["model"] = payload["model"]
            if isinstance(payload.get("effort"), str) and payload["effort"]:
                meta["effort"] = payload["effort"]
            if isinstance(payload.get("cwd"), str) and payload["cwd"]:
                meta["cwd"] = payload["cwd"]
            if isinstance(payload.get("approval_policy"), str) and payload["approval_policy"]:
                meta["approval"] = payload["approval_policy"]
            sandbox = payload.get("sandbox_policy")
            if isinstance(sandbox, dict) and isinstance(sandbox.get("type"), str):
                meta["sandbox"] = sandbox["type"]
            return
        if kind == "compacted":
            meta["compactions"] += 1
            return
        if kind == "token_usage_record":
            usage = _usage(payload.get("usage"))
            model_name = payload.get("model") if isinstance(payload.get("model"), str) and payload["model"] else (meta["model"] or "unknown")
            if not meta["model"] and model_name != "unknown":
                meta["model"] = model_name
            if usage:
                detail["request_count"] += 1
                detail["requests"].insert(0, {
                    "ts": timestamp,
                    "model": model_name,
                    "input": usage.get("input"),
                    "cached": usage.get("cached"),
                    "output": usage.get("output"),
                    "reasoning": usage.get("reasoning"),
                })
                del detail["requests"][20:]
                bucket = detail["models"].setdefault(model_name, {"requests": 0, "input": 0, "cached": 0, "output": 0, "reasoning": 0})
                bucket["requests"] += 1
                for k in ("input", "cached", "output", "reasoning"):
                    if _number(usage.get(k)):
                        bucket[k] += usage[k]
            return
        if kind == "response_item":
            if payload.get("type") in ("custom_tool_call", "function_call"):
                name = payload.get("name")
                if isinstance(name, str) and name:
                    ns = payload.get("namespace")
                    full = f"{ns}:{name}" if isinstance(ns, str) and ns else name
                    tools = detail["tools"]
                    if full in tools or len(tools) < 64:
                        tools[full] = tools.get(full, 0) + 1
            return
        if kind != "event_msg":
            return
        event = payload.get("type")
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
            step_entry = {"kind": item["type"], "duration_ms": duration,
                          "tokens": count if _number(count) and count >= 0 else None}
            label = None
            if item["type"] == "McpToolCall":
                srv, tl = item.get("server"), item.get("tool")
                if isinstance(srv, str) and isinstance(tl, str) and srv and tl:
                    label = f"{srv}:{tl}"
            elif item["type"] == "SubAgentActivity":
                lbl_parts = [x for x in (item.get("model"), item.get("agent_path")) if isinstance(x, str) and x]
                if lbl_parts:
                    label = " · ".join(lbl_parts)
            elif item["type"] == "Extension" and isinstance(item.get("kind"), str) and item["kind"]:
                label = item["kind"]
            elif item["type"] == "CommandExecution":
                cmd = item.get("command")
                if isinstance(cmd, list) and cmd:
                    tail = str(cmd[-1]).strip().splitlines()[0]
                    if tail:
                        label = tail[:44]
                elif isinstance(cmd, str) and cmd.strip():
                    label = cmd.strip().splitlines()[0][:44]
            if label:
                step_entry["label"] = label
            if item.get("status") == "failed":
                step_entry["failed"] = True
            detail["steps"].insert(0, step_entry)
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
