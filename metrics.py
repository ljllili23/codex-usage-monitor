"""Read a small set of metrics from a specific Codex rollout, without modifying it."""
import copy
from datetime import datetime, timedelta, timezone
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
# Official OpenAI API pricing per 1M tokens: (input, cached_input, output)
_MODEL_PRICING = (
    ("gpt-6.3-astra", (8.00, 0.40, 40.00)),
    ("gpt-6.2-astra", (8.00, 0.40, 40.00)),
    ("gpt-6-astra", (10.00, 1.00, 50.00)),
    ("gpt-5.6-astra", (8.00, 0.40, 40.00)),
    ("gpt-6.2-sol", (2.00, 0.10, 10.00)),
    ("gpt-6.1-sol", (2.00, 0.10, 10.00)),
    ("gpt-6-sol", (2.00, 0.10, 10.00)),
    ("gpt-5.6-sol", (2.00, 0.10, 10.00)),
    ("gpt-6.1-terra", (1.00, 0.05, 5.00)),
    ("gpt-5.6-terra", (1.00, 0.05, 5.00)),
    ("gpt-6-luna", (0.10, 0.01, 0.50)),
    ("gpt-5.6-luna", (0.40, 0.04, 2.40)),
    ("gpt-5.4-mini", (0.75, 0.075, 4.50)),
    ("gpt-5.4", (2.50, 0.25, 15.00)),
    ("gpt-5.3-codex", (1.75, 0.175, 14.00)),
    ("gpt-5.2", (1.75, 0.175, 14.00)),
    ("gpt-5-mini", (0.25, 0.025, 2.00)),
    ("gpt-5.1", (1.25, 0.125, 10.00)),
    ("gpt-5", (1.25, 0.125, 10.00)),
    ("deepseek-v4-pro", (1.32, 0.044, 3.96)),
    ("deepseek-flash", (0.30, 0.006, 1.20)),
    ("deepseek-chat", (0.30, 0.006, 1.20)),
)

# DeepSeek Off-Peak (50% off Peak): all times outside Mon-Fri 01:00-04:00 & 06:00-10:00 UTC.
_DEEPSEEK_OFFPEAK = {
    "deepseek-v4-pro": (0.66, 0.022, 1.98),
    "deepseek-flash": (0.15, 0.003, 0.60),
    "deepseek-chat": (0.15, 0.003, 0.60),
}

# Official DeepSeek API pricing in CNY (RMB) per 1M tokens: (input, cached_input, output)
_DEEPSEEK_CNY_PEAK = {
    "deepseek-v4-pro": (9.00, 0.30, 27.00),
    "deepseek-flash": (2.00, 0.04, 8.00),
    "deepseek-chat": (2.00, 0.04, 8.00),
}

_DEEPSEEK_CNY_OFFPEAK = {
    "deepseek-v4-pro": (4.50, 0.15, 13.50),
    "deepseek-flash": (1.00, 0.02, 4.00),
    "deepseek-chat": (1.00, 0.02, 4.00),
}

_DEFAULT_USD_TO_CNY = 6.7118
_FX_CACHE = {"at": 0.0, "rate": _DEFAULT_USD_TO_CNY}


def _usd_to_cny():
    now = time.monotonic()
    if now - _FX_CACHE["at"] < 3600.0 and _FX_CACHE["at"] > 0:
        return _FX_CACHE["rate"]
    rate = _DEFAULT_USD_TO_CNY
    fx_path = Path.home() / ".gemini" / "antigravity" / "sidecar_data" / "usage-monitor" / "panel" / "data" / "fx_rates_cache.json"
    try:
        if fx_path.is_file():
            data = json.loads(fx_path.read_text(encoding="utf-8", errors="ignore"))
            val = data.get("rates", {}).get("CNY") if isinstance(data, dict) else None
            if _number(val) and 1.0 < val < 20.0:
                rate = float(val)
    except (OSError, ValueError):
        pass
    _FX_CACHE["at"] = now
    _FX_CACHE["rate"] = rate
    return rate


_LONG_CONTEXT_272K = {
    "gpt-6.3-astra": (16.00, 0.80, 60.00),
    "gpt-6.2-astra": (16.00, 0.80, 60.00),
    "gpt-6.2-sol": (4.00, 0.20, 15.00),
    "gpt-5.4": (5.00, 0.50, 22.50),
}


def _is_deepseek_peak(ts):
    if not _number(ts):
        return True
    try:
        dt = datetime.fromtimestamp(ts, tz=timezone.utc)
    except (ValueError, OverflowError, OSError):
        return True
    if dt.weekday() >= 5:
        return False
    mins = dt.hour * 60 + dt.minute
    return (60 <= mins < 240) or (360 <= mins < 600)


def _lookup_pricing(model_name, input_tokens=0, ts=None):
    if not isinstance(model_name, str) or not model_name:
        return None
    norm = re.sub(r"-\d{4}-\d{2}-\d{2}$", "", model_name.strip().lower())
    for prefix, rates in _MODEL_PRICING:
        if norm == prefix or norm.startswith(prefix + "-"):
            if prefix in _LONG_CONTEXT_272K and isinstance(input_tokens, (int, float)) and input_tokens > 272_000:
                return _LONG_CONTEXT_272K[prefix]
            if prefix in _DEEPSEEK_OFFPEAK and not _is_deepseek_peak(ts):
                return _DEEPSEEK_OFFPEAK[prefix]
            return rates
    return None


def _calc_rate_cost(rates, inp, cached, out):
    if rates is None or not _number(inp) or inp < 0:
        return None
    cached_n = min(inp, max(0, cached)) if _number(cached) else 0
    uncached_n = max(0, inp - cached_n)
    out_n = out if _number(out) and out >= 0 else 0
    r_in, r_cached, r_out = rates
    return round((uncached_n * r_in + cached_n * r_cached + out_n * r_out) / 1_000_000.0, 6)


def _estimate_costs(model_name, inp, cached, out, ts=None):
    usd = _calc_rate_cost(_lookup_pricing(model_name, inp, ts=ts), inp, cached, out)
    if usd is None:
        return None, None
    norm = re.sub(r"-\d{4}-\d{2}-\d{2}$", "", model_name.strip().lower())
    cny_rates = None
    for prefix in _DEEPSEEK_CNY_PEAK:
        if norm == prefix or norm.startswith(prefix + "-"):
            cny_rates = _DEEPSEEK_CNY_PEAK[prefix] if _is_deepseek_peak(ts) else _DEEPSEEK_CNY_OFFPEAK[prefix]
            break
    cny = _calc_rate_cost(cny_rates, inp, cached, out) if cny_rates else round(usd * _usd_to_cny(), 6)
    return usd, cny


def _estimate_cost(model_name, inp, cached, out, ts=None):
    return _estimate_costs(model_name, inp, cached, out, ts=ts)[0]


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


def recent_rollout_activity(sessions, cutoff):
    def raise_error(error):
        raise error

    try:
        sessions.stat()
    except FileNotFoundError:
        return False
    for directory, _, files in os.walk(sessions, onerror=raise_error):
        for name in files:
            if name.startswith('rollout-') and name.endswith('.jsonl'):
                try:
                    if (Path(directory) / name).lstat().st_mtime >= cutoff:
                        return True
                except FileNotFoundError:
                    continue  # A chat can be archived while we scan.
    return False


class SessionMetrics:
    def __init__(self, home: Path):
        self.home = Path(home)
        self._cache = {}
        self._paths = {}
        self._thread_db_cache = {}
        self._history_cache = None
        self._tail_cache = {}

    @staticmethod
    def _empty():
        return {"speed": None, "ttft_ms": None, "context_percent": None, "speed_history": [],
                "detail": {"avg_speed": None, "speed_samples": 0, "context": None,
                           "latest": None, "totals": None, "rate_limits": None,
                           "meta": {"model": None, "effort": None, "cwd": None, "provider": None,
                                    "sandbox": None, "approval": None, "git_branch": None, "compactions": 0},
                           "cost": None, "cost_cny": None, "request_count": 0, "requests": [], "models": {}, "tools": {}, "step_kinds": {},
                           "subagents": {"count": 0, "tokens_used": 0, "items": []},
                           "history": None,
                           "steps": [], "step_count": 0, "turn_count": 0, "turns": [], "ttft_history": []}}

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
            provider = None
            subagents = {"count": 0, "tokens_used": 0, "items": []}
            try:
                with closing(sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=0.3)) as conn:
                    row = conn.execute("SELECT git_branch, model, reasoning_effort, cwd, model_provider FROM threads WHERE id = ?",
                                       (thread_id,)).fetchone()
                    if row:
                        git_branch = row[0] or None
                        provider = row[4] or None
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
            thread_entry = {"at": now, "git_branch": git_branch, "provider": provider, "subagents": subagents}
            if len(self._thread_db_cache) > 64:
                self._thread_db_cache.pop(next(iter(self._thread_db_cache)))
            self._thread_db_cache[thread_id] = thread_entry
        if thread_entry["git_branch"]:
            meta["git_branch"] = thread_entry["git_branch"]
        if thread_entry.get("provider") and not meta["provider"]:
            meta["provider"] = thread_entry["provider"]
        detail["subagents"] = copy.deepcopy(thread_entry["subagents"])

        if self._history_cache is None or now - self._history_cache["at"] >= 30.0:
            history = None
            try:
                with closing(sqlite3.connect(f"{db_path.resolve().as_uri()}?mode=ro", uri=True, timeout=0.3)) as conn:
                    rows = conn.execute(
                        "SELECT id, title, model, cwd, tokens_used, updated_at, rollout_path, model_provider FROM threads"
                    ).fetchall()
                now_epoch = time.time()
                local_now = datetime.fromtimestamp(now_epoch)
                today_dt = local_now.replace(hour=0, minute=0, second=0, microsecond=0)
                today_start = int(today_dt.timestamp())
                windows = [
                    ("today", today_start, "hourly"),
                    ("h24", int(now_epoch - 86400), "hourly"),
                    ("d7", int((today_dt - timedelta(days=6)).timestamp()), "daily"),
                    ("d14", int((today_dt - timedelta(days=13)).timestamp()), "daily"),
                    ("d30", int((today_dt - timedelta(days=29)).timestamp()), "daily"),
                    ("all", 0, "auto"),
                ]

                parsed_rows = []
                rollout_by_tid = {}
                model_ratios = {}
                global_ratios = [0, 0, 0, 0]
                min_ts = None
                for tid, title, model, cwd, tok, upd, rp, mp in rows:
                    tok_i = tok if isinstance(tok, int) and tok > 0 else 0
                    upd_i = upd if isinstance(upd, int) and upd > 0 else 0
                    if upd_i and (min_ts is None or upd_i < min_ts):
                        min_ts = upd_i
                    tid_s = tid or ""
                    mod_s = (model or "").strip() or "unknown"
                    rp_s = rp or ""
                    prov_s = (mp or "").strip().lower() or "openai"
                    parsed_rows.append((
                        tid_s,
                        (title or "").strip(),
                        mod_s,
                        (cwd or "").strip(),
                        tok_i,
                        upd_i,
                        rp_s,
                        prov_s,
                    ))
                    if rp_s and tok_i > 0:
                        tu = self._read_rollout_tail(rp_s)
                        if tu:
                            rollout_by_tid[tid_s] = tu
                            tot_u = tu["input"] + tu["output"]
                            if tot_u > 0:
                                mr = model_ratios.setdefault(mod_s, [0, 0, 0, 0])
                                mr[0] += tot_u
                                mr[1] += tu["input"]
                                mr[2] += tu["cached"]
                                mr[3] += tu["output"]
                                global_ratios[0] += tot_u
                                global_ratios[1] += tu["input"]
                                global_ratios[2] += tu["cached"]
                                global_ratios[3] += tu["output"]

                def _row_usage_and_cost(tid_s, mod_s, tok_i, upd_i=None):
                    tu = rollout_by_tid.get(tid_s)
                    if tu:
                        u, c = _estimate_costs(mod_s, tu["input"], tu["cached"], tu["output"], ts=upd_i)
                        return tu, u, c
                    if tok_i <= 0:
                        return None, None, None
                    mr = model_ratios.get(mod_s)
                    ref = mr if mr and mr[0] >= 10_000 else global_ratios
                    if ref[0] > 0:
                        in_share = min(1.0, max(0.5, ref[1] / ref[0]))
                        cache_of_in = min(1.0, max(0.0, ref[2] / max(1, ref[1])))
                        out_share = max(0.0, ref[3] / ref[0])
                    else:
                        in_share, cache_of_in, out_share = 0.99, 0.92, 0.01
                    est_in = round(tok_i * in_share)
                    est_ca = round(est_in * cache_of_in)
                    est_out = round(tok_i * out_share)
                    u, c = _estimate_costs(mod_s, est_in, est_ca, est_out, ts=upd_i)
                    return None, u, c

                def _build_channel_history(channel_rows):
                    if not channel_rows:
                        return None
                    ch_min_ts = min((r[5] for r in channel_rows if r[5] > 0), default=None)

                    def _build_bucket(cutoff, mode):
                        filtered = [r for r in channel_rows if r[5] >= cutoff] if cutoff > 0 else list(channel_rows)
                        tot_sessions = len(filtered)
                        tot_tokens = sum(r[4] for r in filtered)
                        start_bound = cutoff if cutoff > 0 else (ch_min_ts or today_start)
                        end_bound = int(now_epoch)

                        m_agg = {}
                        p_agg = {}
                        s_list = []
                        u_in = u_cached = u_out = u_reason = u_cov = 0
                        u_cost = u_cost_cny = 0.0
                        has_cost = False
                        t_map = {}

                        effective_mode = mode
                        if effective_mode == "auto":
                            span_days = max(1, (end_bound - start_bound) // 86400 + 1)
                            effective_mode = "daily" if span_days <= 45 else "weekly"

                        for tid, title, model, cwd, tok, upd, rp, _prov in filtered:
                            mb = m_agg.setdefault(model, {"name": model, "sessions": 0, "tokens": 0, "cost": None, "cost_cny": None})
                            mb["sessions"] += 1
                            mb["tokens"] += tok
                            pb = None
                            if cwd:
                                pb = p_agg.setdefault(cwd, {"path": cwd, "name": Path(cwd).name or cwd, "sessions": 0, "tokens": 0, "cost": None, "cost_cny": None})
                                pb["sessions"] += 1
                                pb["tokens"] += tok
                            sess_entry = {"id": tid, "title": (title or model)[:64], "model": model, "tokens": tok, "cost": None, "cost_cny": None, "updated_at": upd}
                            if tok > 0:
                                s_list.append(sess_entry)
                                tu, scost, scost_cny = _row_usage_and_cost(tid, model, tok, upd)
                                if tu:
                                    u_in += tu["input"]
                                    u_cached += tu["cached"]
                                    u_out += tu["output"]
                                    u_reason += tu["reasoning"]
                                    u_cov += tok
                                if scost is not None:
                                    u_cost += scost
                                    u_cost_cny += scost_cny or 0.0
                                    has_cost = True
                                    sess_entry["cost"] = round(scost, 4)
                                    sess_entry["cost_cny"] = round(scost_cny, 4) if scost_cny is not None else None
                                    mb["cost"] = round((mb["cost"] or 0.0) + scost, 4)
                                    if scost_cny is not None:
                                        mb["cost_cny"] = round((mb["cost_cny"] or 0.0) + scost_cny, 4)
                                    if pb is not None:
                                        pb["cost"] = round((pb["cost"] or 0.0) + scost, 4)
                                        if scost_cny is not None:
                                            pb["cost_cny"] = round((pb["cost_cny"] or 0.0) + scost_cny, 4)

                            if upd > 0:
                                dt = datetime.fromtimestamp(upd)
                                if effective_mode == "hourly":
                                    key = dt.replace(minute=0, second=0, microsecond=0)
                                elif effective_mode == "weekly":
                                    key = dt.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=dt.weekday())
                                else:
                                    key = dt.replace(hour=0, minute=0, second=0, microsecond=0)
                                tb = t_map.setdefault(key, {"tokens": 0, "sessions": 0})
                                tb["tokens"] += tok
                                tb["sessions"] += 1

                        trend = []
                        if effective_mode == "hourly":
                            cur = datetime.fromtimestamp(start_bound).replace(minute=0, second=0, microsecond=0)
                            end_dt = local_now.replace(minute=0, second=0, microsecond=0)
                            while cur <= end_dt:
                                tb = t_map.get(cur, {"tokens": 0, "sessions": 0})
                                trend.append({"label": cur.strftime("%H:00"), "tokens": tb["tokens"], "sessions": tb["sessions"]})
                                cur += timedelta(hours=1)
                        elif effective_mode == "weekly":
                            s_dt = datetime.fromtimestamp(start_bound).replace(hour=0, minute=0, second=0, microsecond=0)
                            cur = s_dt - timedelta(days=s_dt.weekday())
                            end_dt = today_dt - timedelta(days=today_dt.weekday())
                            while cur <= end_dt:
                                tb = t_map.get(cur, {"tokens": 0, "sessions": 0})
                                trend.append({"label": cur.strftime("%m/%d"), "tokens": tb["tokens"], "sessions": tb["sessions"]})
                                cur += timedelta(days=7)
                        else:
                            cur = datetime.fromtimestamp(start_bound).replace(hour=0, minute=0, second=0, microsecond=0)
                            while cur <= today_dt:
                                tb = t_map.get(cur, {"tokens": 0, "sessions": 0})
                                trend.append({"label": cur.strftime("%m/%d"), "tokens": tb["tokens"], "sessions": tb["sessions"]})
                                cur += timedelta(days=1)

                        peak = max(trend, key=lambda x: x["tokens"], default=None)
                        top_models = sorted(m_agg.values(), key=lambda x: x["tokens"], reverse=True)[:7]
                        top_projects = sorted(p_agg.values(), key=lambda x: x["tokens"], reverse=True)[:7]
                        top_sessions = sorted(s_list, key=lambda x: x["tokens"], reverse=True)[:10]
                        coverage = round(u_cov / tot_tokens, 3) if tot_tokens > 0 else 0.0
                        breakdown = (
                            {"input": u_in, "cached": u_cached, "output": u_out, "reasoning": u_reason,
                             "cost": round(u_cost, 4) if has_cost else None,
                             "cost_cny": round(u_cost_cny, 4) if has_cost else None,
                             "coverage": coverage}
                            if (u_in > 0 or has_cost) else None
                        )
                        return {
                            "sessions": tot_sessions,
                            "tokens": tot_tokens,
                            "start_ts": start_bound,
                            "end_ts": end_bound,
                            "trend_kind": effective_mode,
                            "trend": trend,
                            "peak": {"label": peak["label"], "tokens": peak["tokens"]} if peak and peak["tokens"] > 0 else None,
                            "breakdown": breakdown,
                            "top_models": top_models,
                            "top_projects": top_projects,
                            "top_sessions": top_sessions,
                        }

                    ch = {key: _build_bucket(cutoff, mode) for key, cutoff, mode in windows}
                    daily_map = {}
                    for tid, title, model, cwd, tok, upd, rp, _prov in channel_rows:
                        if upd <= 0:
                            continue
                        dstr = datetime.fromtimestamp(upd).strftime("%Y-%m-%d")
                        db = daily_map.setdefault(dstr, {
                            "date": dstr, "tokens": 0, "sessions": 0,
                            "input": 0, "cached": 0, "output": 0, "cost": 0.0, "cost_cny": 0.0, "has_cost": False, "cov": 0,
                            "models": {}, "projects": {},
                        })
                        db["tokens"] += tok
                        db["sessions"] += 1
                        mb = db["models"].setdefault(model, {"name": model, "sessions": 0, "tokens": 0, "cost": None, "cost_cny": None})
                        mb["sessions"] += 1
                        mb["tokens"] += tok
                        pb = None
                        if cwd:
                            pb = db["projects"].setdefault(cwd, {"path": cwd, "name": Path(cwd).name or cwd, "sessions": 0, "tokens": 0, "cost": None, "cost_cny": None})
                            pb["sessions"] += 1
                            pb["tokens"] += tok
                        if tok > 0:
                            tu, scost, scost_cny = _row_usage_and_cost(tid, model, tok, upd)
                            if tu:
                                db["input"] += tu["input"]
                                db["cached"] += tu["cached"]
                                db["output"] += tu["output"]
                                db["cov"] += tok
                            if scost is not None:
                                db["cost"] += scost
                                db["cost_cny"] += scost_cny or 0.0
                                db["has_cost"] = True
                                mb["cost"] = round((mb["cost"] or 0.0) + scost, 4)
                                if scost_cny is not None:
                                    mb["cost_cny"] = round((mb["cost_cny"] or 0.0) + scost_cny, 4)
                                if pb is not None:
                                    pb["cost"] = round((pb["cost"] or 0.0) + scost, 4)
                                    if scost_cny is not None:
                                        pb["cost_cny"] = round((pb["cost_cny"] or 0.0) + scost_cny, 4)
                    daily_list = []
                    for dstr in sorted(daily_map):
                        db = daily_map[dstr]
                        daily_list.append({
                            "date": db["date"], "tokens": db["tokens"], "sessions": db["sessions"],
                            "input": db["input"], "cached": db["cached"], "output": db["output"],
                            "cost": round(db["cost"], 4) if db["has_cost"] else None,
                            "cost_cny": round(db["cost_cny"], 4) if db["has_cost"] else None,
                            "cov": db["cov"],
                            "models": sorted(db["models"].values(), key=lambda x: x["tokens"], reverse=True)[:5],
                            "projects": sorted(db["projects"].values(), key=lambda x: x["tokens"], reverse=True)[:5],
                        })
                    ch["daily"] = daily_list[-365:]
                    ch["top_models"] = ch["d30"]["top_models"]
                    ch["top_projects"] = ch["d30"]["top_projects"]
                    return ch

                history = _build_channel_history(parsed_rows) or {
                    "daily": [], "top_models": [], "top_projects": [],
                    **{key: {"sessions": 0, "tokens": 0, "start_ts": None, "end_ts": int(now_epoch),
                             "trend_kind": "daily", "trend": [], "peak": None, "breakdown": None,
                             "top_models": [], "top_projects": [], "top_sessions": []} for key, _, _ in windows},
                }
                official_rows = [r for r in parsed_rows if r[7] == "openai"]
                external_rows = [r for r in parsed_rows if r[7] != "openai"]
                if external_rows:
                    history["channels"] = {
                        "official": _build_channel_history(official_rows),
                        "external": _build_channel_history(external_rows),
                    }
            except sqlite3.Error:
                history = None
            self._history_cache = {"at": now, "data": history}
        detail["history"] = copy.deepcopy(self._history_cache["data"])

    def _read_rollout_tail(self, path_str):
        try:
            path = Path(path_str)
            stat = path.stat()
        except OSError:
            return None
        cached = self._tail_cache.get(path_str)
        if cached and cached[0] == stat.st_mtime_ns and cached[1] == stat.st_size:
            return cached[2]
        result = None
        try:
            with path.open("rb") as fp:
                if stat.st_size > 12288:
                    fp.seek(stat.st_size - 12288)
                lines = fp.read().decode("utf-8", "ignore").splitlines()
            for line in reversed(lines):
                if '"total_token_usage"' not in line:
                    continue
                record = json.loads(line)
                payload = record.get("payload") if isinstance(record, dict) else None
                info = payload.get("info") if isinstance(payload, dict) else None
                usage = _usage(info.get("total_token_usage") if isinstance(info, dict) else None)
                if usage:
                    result = {
                        "input": usage.get("input") or 0,
                        "cached": usage.get("cached") or 0,
                        "output": usage.get("output") or 0,
                        "reasoning": usage.get("reasoning") or 0,
                    }
                    break
        except (OSError, ValueError):
            result = None
        if len(self._tail_cache) > 2000:
            self._tail_cache.pop(next(iter(self._tail_cache)))
        self._tail_cache[path_str] = (stat.st_mtime_ns, stat.st_size, result)
        return result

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
                         "speed_tokens": 0, "speed_duration": 0, "req_speed_tokens": 0,
                         "req_speed_duration": 0, "has_native_ttft": False, "turn_start": None,
                         "req_anchor_ts": None, "req_first_gen_ms": None, "req_last_gen_ms": None}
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
            if isinstance(payload.get("model_provider"), str) and payload["model_provider"]:
                state["metrics"]["detail"]["meta"]["provider"] = payload["model_provider"]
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
                anchor = state.get("req_anchor_ts")
                dur_ms = int(round((timestamp - anchor) * 1000)) if _number(timestamp) and _number(anchor) and timestamp >= anchor else None
                first_gen = state.get("req_first_gen_ms")
                last_gen = state.get("req_last_gen_ms")
                call_ttft = (int(round(first_gen - anchor * 1000.0))
                             if _number(anchor) and _number(first_gen) and 0 <= first_gen - anchor * 1000.0 < 120_000
                             else None)
                out_tok = usage.get("output")
                gen_dur = (last_gen - first_gen
                           if _number(first_gen) and _number(last_gen) and last_gen - first_gen >= 250
                           else None)
                call_speed = (round(out_tok * 1000.0 / gen_dur, 1)
                              if gen_dur is not None and _number(out_tok) and out_tok > 0
                              else None)
                if _number(timestamp):
                    state["req_anchor_ts"] = timestamp
                state["req_first_gen_ms"] = None
                state["req_last_gen_ms"] = None
                if call_ttft is not None and not state["has_native_ttft"]:
                    metrics["ttft_ms"] = call_ttft
                if call_speed is not None:
                    state["req_speed_tokens"] += out_tok
                    state["req_speed_duration"] += gen_dur
                    if detail["speed_samples"] == 0:
                        raw_speed = out_tok * 1000.0 / gen_dur
                        metrics["speed"] = raw_speed
                        detail["avg_speed"] = state["req_speed_tokens"] * 1000.0 / state["req_speed_duration"]
                        history = metrics["speed_history"]
                        history.append(raw_speed)
                        del history[:-_HISTORY_LIMIT]
                call_cost, call_cny = _estimate_costs(model_name, usage.get("input"), usage.get("cached"), out_tok, ts=timestamp)
                detail["requests"].insert(0, {
                    "seq": detail["request_count"],
                    "ts": timestamp,
                    "model": model_name,
                    "duration_ms": dur_ms,
                    "ttft_ms": call_ttft,
                    "speed": call_speed,
                    "cost": call_cost,
                    "cost_cny": call_cny,
                    "input": usage.get("input"),
                    "cached": usage.get("cached"),
                    "output": out_tok,
                    "reasoning": usage.get("reasoning"),
                })
                del detail["requests"][500:]
                bucket = detail["models"].setdefault(model_name, {"requests": 0, "input": 0, "cached": 0, "output": 0, "reasoning": 0, "cost": None, "cost_cny": None})
                bucket["requests"] += 1
                for k in ("input", "cached", "output", "reasoning"):
                    if _number(usage.get(k)):
                        bucket[k] += usage[k]
                if call_cost is not None:
                    bucket["cost"] = round((bucket["cost"] or 0.0) + call_cost, 6)
                    detail["cost"] = round((detail["cost"] or 0.0) + call_cost, 6)
                if call_cny is not None:
                    bucket["cost_cny"] = round((bucket["cost_cny"] or 0.0) + call_cny, 6)
                    detail["cost_cny"] = round((detail["cost_cny"] or 0.0) + call_cny, 6)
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
                if _number(timestamp) and state.get("req_first_gen_ms") is not None:
                    ts_ms = timestamp * 1000.0
                    prev_last = state.get("req_last_gen_ms")
                    state["req_last_gen_ms"] = ts_ms if prev_last is None else max(prev_last, ts_ms)
            elif payload.get("type") == "function_call_output" and _number(timestamp):
                state["req_anchor_ts"] = timestamp
                state["req_first_gen_ms"] = None
                state["req_last_gen_ms"] = None
            return
        if kind != "event_msg":
            return
        event = payload.get("type")
        if event in ("task_started", "user_message"):
            if event == "task_started":
                state["turn_start"] = timestamp
            if _number(timestamp):
                state["req_anchor_ts"] = timestamp
                state["req_first_gen_ms"] = None
                state["req_last_gen_ms"] = None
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
            if ttft is not None:
                detail["ttft_history"].append({"seq": detail["turn_count"], "ttft_ms": ttft, "duration_ms": duration})
                del detail["ttft_history"][:-60]
            state["turn_start"] = None
            if event != "task_complete":
                return
            value = payload.get("time_to_first_token_ms")
            if _number(value) and value >= 0:
                state["has_native_ttft"] = True
                metrics["ttft_ms"] = value
        elif event == "item_completed":
            item = payload.get("item")
            if not isinstance(item, dict) or not isinstance(item.get("type"), str):
                return
            count = payload.get("content_token_count", item.get("content_token_count"))
            start = payload.get("started_at_ms", item.get("started_at_ms"))
            end = payload.get("completed_at_ms", item.get("completed_at_ms"))
            duration = end - start if _number(start) and _number(end) and end >= start else None
            if item["type"] in ("Reasoning", "reasoning", "AgentMessage", "agent_message"):
                if _number(start):
                    prev_first = state.get("req_first_gen_ms")
                    state["req_first_gen_ms"] = start if prev_first is None else min(prev_first, start)
                if _number(end):
                    prev_last = state.get("req_last_gen_ms")
                    state["req_last_gen_ms"] = end if prev_last is None else max(prev_last, end)
            detail["step_count"] += 1
            kinds = detail["step_kinds"]
            if item["type"] in kinds or len(kinds) < 32:
                kinds[item["type"]] = kinds.get(item["type"], 0) + 1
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
                if detail["requests"] and detail["requests"][0].get("speed") is None:
                    detail["requests"][0]["speed"] = round(speed, 1)
                history = metrics["speed_history"]
                history.append(speed)
                del history[:-_HISTORY_LIMIT]
