from contextlib import closing
from datetime import datetime, timezone
import json
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright

import metrics
import monitor


class RichMetricsTest(unittest.TestCase):
    def test_parses_meta_requests_tools_steps_subagents_and_history(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sessions = root / 'sessions'
            sessions.mkdir()
            db_path = root / 'state_5.sqlite'
            now = int(time.time())

            parent_id = '11111111-1111-1111-1111-111111111111'
            child_id = '22222222-2222-2222-2222-222222222222'
            old_id = '33333333-3333-3333-3333-333333333333'
            with closing(sqlite3.connect(db_path)) as conn:
                conn.executescript(
                    """
                    CREATE TABLE threads (
                        id TEXT PRIMARY KEY,
                        rollout_path TEXT NOT NULL,
                        created_at INTEGER NOT NULL,
                        updated_at INTEGER NOT NULL,
                        source TEXT NOT NULL,
                        model_provider TEXT NOT NULL,
                        cwd TEXT NOT NULL,
                        title TEXT NOT NULL,
                        sandbox_policy TEXT NOT NULL,
                        approval_mode TEXT NOT NULL,
                        tokens_used INTEGER NOT NULL DEFAULT 0,
                        has_user_event INTEGER NOT NULL DEFAULT 0,
                        archived INTEGER NOT NULL DEFAULT 0,
                        git_branch TEXT,
                        agent_nickname TEXT,
                        agent_role TEXT,
                        model TEXT,
                        reasoning_effort TEXT
                    );
                    CREATE TABLE thread_spawn_edges (
                        parent_thread_id TEXT NOT NULL,
                        child_thread_id TEXT NOT NULL PRIMARY KEY,
                        status TEXT NOT NULL
                    );
                    """
                )
                conn.execute(
                    "INSERT INTO threads (id, rollout_path, created_at, updated_at, source, model_provider, cwd, title, sandbox_policy, approval_mode, tokens_used, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (parent_id, str(sessions / f'rollout-2026-12-10-{parent_id}.jsonl'), now - 60, now, 'chatgpt', 'openai', '/tmp/work/codex-monitor', 'Parent chat', 'workspace-write', 'never', 50000, 'gpt-5.4'),
                )
                conn.execute(
                    "INSERT INTO threads (id, rollout_path, created_at, updated_at, source, model_provider, cwd, title, sandbox_policy, approval_mode, tokens_used, agent_nickname, agent_role, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (child_id, str(sessions / 'rollout-child.jsonl'), now - 30, now - 5, 'subagent', 'openai', '/tmp/work/codex-monitor', 'Audit UI', 'read-only', 'never', 12400, 'UI Auditor', 'explorer', 'gpt-5.4-mini'),
                )
                conn.execute(
                    "INSERT INTO threads (id, rollout_path, created_at, updated_at, source, model_provider, cwd, title, sandbox_policy, approval_mode, tokens_used, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (old_id, str(sessions / 'rollout-old.jsonl'), now - 10 * 86400, now - 10 * 86400, 'cli', 'openai', '/tmp/work/other-app', 'Old chat', 'read-only', 'never', 20000, 'gpt-5.3'),
                )
                conn.execute(
                    "INSERT INTO threads (id, rollout_path, created_at, updated_at, source, model_provider, cwd, title, sandbox_policy, approval_mode, tokens_used, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    ('44444444-4444-4444-4444-444444444444', str(sessions / 'rollout-missing-old.jsonl'), now - 60 * 86400, now - 60 * 86400, 'cli', 'openai', '/tmp/work/legacy', 'Legacy rotated', 'read-only', 'never', 40000, 'gpt-5.6-sol'),
                )
                conn.execute(
                    "INSERT INTO thread_spawn_edges VALUES (?, ?, ?)",
                    (parent_id, child_id, 'completed'),
                )
                conn.commit()

            rollout = sessions / f'rollout-2026-12-10T10-00-00-{parent_id}.jsonl'
            events = [
                {
                    'timestamp': '2026-12-10T10:00:00Z',
                    'type': 'session_meta',
                    'payload': {
                        'id': parent_id,
                        'cwd': '/tmp/work/codex-monitor',
                        'git': {'branch': 'main'},
                    },
                },
                {
                    'timestamp': '2026-12-10T10:00:01Z',
                    'type': 'turn_context',
                    'payload': {
                        'model': 'gpt-5.4',
                        'effort': 'high',
                        'sandbox_policy': {'type': 'workspace-write'},
                        'approval_policy': 'on-request',
                    },
                },
                {
                    'timestamp': '2026-12-10T10:00:05Z',
                    'type': 'token_usage_record',
                    'payload': {
                        'model': 'gpt-5.4',
                        'usage': {'input_tokens': 10000, 'cached_input_tokens': 8000, 'output_tokens': 500, 'reasoning_output_tokens': 120},
                    },
                },
                {
                    'timestamp': '2026-12-10T10:00:06Z',
                    'type': 'compacted',
                    'payload': {'message': 'summary'},
                },
                {
                    'timestamp': '2026-12-10T10:00:08Z',
                    'type': 'response_item',
                    'payload': {
                        'type': 'function_call',
                        'name': 'exec_command',
                        'arguments': '{"cmd":"pytest -q"}',
                    },
                },
                {
                    'timestamp': '2026-12-10T10:00:08Z',
                    'type': 'response_item',
                    'payload': {
                        'type': 'function_call',
                        'namespace': 'github',
                        'name': 'get_pull_request',
                        'arguments': '{}',
                    },
                },
                {
                    'timestamp': '2026-12-10T10:00:09Z',
                    'type': 'event_msg',
                    'payload': {
                        'type': 'item_completed',
                        'item': {'type': 'CommandExecution', 'duration_ms': 420, 'command': 'pytest -q', 'status': 'failed'},
                    },
                },
                {
                    'timestamp': '2026-12-10T10:00:10Z',
                    'type': 'event_msg',
                    'payload': {
                        'type': 'item_completed',
                        'item': {'type': 'McpToolCall', 'duration_ms': 150, 'server': 'github', 'tool': 'get_pull_request'},
                    },
                },
            ]
            rollout.write_text('\n'.join(json.dumps(e) for e in events) + '\n', encoding='utf-8')

            reader = metrics.SessionMetrics(root)
            data = reader.read(parent_id)

            detail = data['detail']
            self.assertEqual(detail['meta']['model'], 'gpt-5.4')
            self.assertEqual(detail['meta']['effort'], 'high')
            self.assertEqual(detail['meta']['cwd'], '/tmp/work/codex-monitor')
            self.assertEqual(detail['meta']['git_branch'], 'main')
            self.assertEqual(detail['meta']['sandbox'], 'workspace-write')
            self.assertEqual(detail['meta']['approval'], 'on-request')
            self.assertEqual(detail['meta']['compactions'], 1)
            self.assertEqual(detail['request_count'], 1)
            self.assertAlmostEqual(detail['cost'], 0.0145, places=4)
            self.assertAlmostEqual(detail['requests'][0]['cost'], 0.0145, places=4)
            self.assertEqual(detail['models']['gpt-5.4']['requests'], 1)
            self.assertEqual(detail['models']['gpt-5.4']['cached'], 8000)
            self.assertEqual(detail['tools']['exec_command'], 1)
            self.assertEqual(detail['tools']['github:get_pull_request'], 1)
            self.assertEqual(detail['steps'][0]['label'], 'github:get_pull_request')
            self.assertEqual(detail['steps'][1]['label'], 'pytest -q')
            self.assertTrue(detail['steps'][1]['failed'])
            self.assertEqual(detail['step_kinds']['CommandExecution'], 1)
            self.assertEqual(detail['step_kinds']['McpToolCall'], 1)
            self.assertEqual(detail['subagents']['count'], 1)
            self.assertEqual(detail['subagents']['tokens_used'], 12400)
            self.assertEqual(detail['subagents']['items'][0]['status'], 'completed')
            self.assertEqual(detail['history']['today']['sessions'], 2)
            self.assertEqual(detail['history']['today']['top_models'][0]['name'], 'gpt-5.4')
            self.assertEqual(detail['history']['h24']['sessions'], 2)
            self.assertEqual(detail['history']['d30']['sessions'], 3)
            self.assertEqual(detail['history']['all']['sessions'], 4)
            self.assertGreater(detail['history']['all']['breakdown']['cost'], detail['history']['d30']['breakdown']['cost'])
            self.assertEqual(len(detail['history']['d30']['top_projects']), 2)
            self.assertTrue(len(detail['history']['d30']['trend']) >= 1)
            self.assertTrue(len(detail['history']['daily']) >= 1)
            self.assertEqual(detail['history']['all']['top_sessions'][0]['id'], parent_id)

    def test_extracts_per_call_ttft_and_speed_from_reasoning_spans(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            sessions = root / 'sessions'
            sessions.mkdir()
            tid = 'aaaaaaaa-1111-2222-3333-444444444444'
            rollout = sessions / f'rollout-2026-12-10T10-00-00-{tid}.jsonl'
            base_ms = 1796900000000
            events = [
                {'timestamp': '2026-12-10T10:00:00Z', 'type': 'session_meta', 'payload': {'id': tid}},
                {'timestamp': '2026-12-10T10:00:01Z', 'type': 'response_item', 'payload': {'type': 'function_call_output'}},
                {
                    'timestamp': '2026-12-10T10:00:04.500Z', 'type': 'event_msg',
                    'payload': {'type': 'item_completed', 'item': {'type': 'Reasoning', 'started_at_ms': 1796899202500, 'completed_at_ms': 1796899204000}},
                },
            ]
            # Use matching epoch ms for 2026-12-10T10:00:01Z = 1796896801000? Compute dynamically via datetime!
            from datetime import datetime, timezone
            anchor_ts = datetime(2026, 12, 10, 10, 0, 1, tzinfo=timezone.utc).timestamp() * 1000
            events = [
                {'timestamp': '2026-12-10T10:00:00Z', 'type': 'session_meta', 'payload': {'id': tid}},
                {'timestamp': '2026-12-10T10:00:01Z', 'type': 'response_item', 'payload': {'type': 'function_call_output'}},
                {
                    'timestamp': '2026-12-10T10:00:04.500Z', 'type': 'event_msg',
                    'payload': {'type': 'item_completed', 'item': {'type': 'Reasoning', 'started_at_ms': anchor_ts + 2500, 'completed_at_ms': anchor_ts + 4000}},
                },
                {'timestamp': '2026-12-10T10:00:05.500Z', 'type': 'response_item', 'payload': {'type': 'function_call', 'name': 'exec_command', 'arguments': '{}'}},
                {
                    'timestamp': '2026-12-10T10:00:05.600Z', 'type': 'token_usage_record',
                    'payload': {'model': 'gpt-6.2-sol', 'usage': {'input_tokens': 10000, 'cached_input_tokens': 9000, 'output_tokens': 150, 'reasoning_output_tokens': 90}},
                },
            ]
            rollout.write_text('\n'.join(json.dumps(e) for e in events) + '\n', encoding='utf-8')
            req = metrics.SessionMetrics(root).read(tid)['detail']['requests'][0]
            self.assertEqual(req['ttft_ms'], 2500)
            self.assertAlmostEqual(req['speed'], 75.0, places=1)

    def test_gpt_6_3_astra_standard_and_long_context_pricing(self):
        # Standard <= 272k: $8.00 / $0.40 / $40.00 per 1M
        self.assertAlmostEqual(metrics._estimate_cost('gpt-6.3-astra', 100_000, 80_000, 1_000), 0.232, places=6)
        # Long-context > 272k: $16.00 / $0.80 / $60.00 per 1M
        self.assertAlmostEqual(metrics._estimate_cost('gpt-6.3-astra', 300_000, 250_000, 1_000), 1.06, places=6)
        # gpt-6.2-sol long-context > 272k: $4.00 / $0.20 / $15.00 per 1M
        self.assertAlmostEqual(metrics._estimate_cost('gpt-6.2-sol', 300_000, 250_000, 1_000), 0.265, places=6)

    def test_third_party_deepseek_fallback_speed_ttft_and_pricing(self):
        # Peak: Friday 2026-12-11 08:00:00Z -> $0.30 / $0.006 / $1.20
        peak_ts = datetime(2026, 12, 11, 8, 0, 0, tzinfo=timezone.utc).timestamp()
        # Off-peak: Friday 2026-12-11 12:00:00Z -> $0.15 / $0.003 / $0.60
        offpeak_ts = datetime(2026, 12, 11, 12, 0, 0, tzinfo=timezone.utc).timestamp()
        self.assertAlmostEqual(metrics._estimate_cost('deepseek-flash', 100_000, 90_000, 1_000, ts=peak_ts), 0.00474, places=6)
        self.assertAlmostEqual(metrics._estimate_cost('deepseek-flash', 100_000, 90_000, 1_000, ts=offpeak_ts), 0.00237, places=6)
        self.assertAlmostEqual(metrics._estimate_cost('deepseek-v4-pro', 100_000, 90_000, 1_000, ts=offpeak_ts), 0.01056, places=6)

        tid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            sdir = home / 'sessions' / '2026' / '12' / '17'
            sdir.mkdir(parents=True)
            rollout = sdir / f'rollout-2026-12-17T16-52-49-{tid}.jsonl'
            t0 = int(datetime(2026, 12, 17, 9, 0, 0, tzinfo=timezone.utc).timestamp() * 1000)
            events = [
                {'timestamp': '2026-12-17T09:00:00.000Z', 'type': 'session_meta', 'payload': {'id': tid}},
                {'timestamp': '2026-12-17T09:00:00.000Z', 'type': 'event_msg', 'payload': {'type': 'task_started'}},
                {
                    'timestamp': '2026-12-17T09:00:04.000Z', 'type': 'event_msg',
                    'payload': {'type': 'item_completed', 'started_at_ms': t0 + 1500, 'completed_at_ms': t0 + 3500, 'item': {'type': 'Reasoning'}},
                },
                {
                    'timestamp': '2026-12-17T09:00:04.050Z', 'type': 'token_usage_record',
                    'payload': {'model': 'deepseek-flash', 'usage': {'input_tokens': 100000, 'cached_input_tokens': 90000, 'output_tokens': 400}},
                },
            ]
            rollout.write_text('\n'.join(json.dumps(e) for e in events) + '\n', encoding='utf-8')
            res = metrics.SessionMetrics(home).read(tid)
            self.assertAlmostEqual(res['speed'], 200.0, places=1)
            self.assertEqual(res['speed_history'], [200.0])
            self.assertEqual(res['ttft_ms'], 1500)
            self.assertAlmostEqual(res['detail']['avg_speed'], 200.0, places=1)
            # 2026-12-17 is Thursday, 09:00 UTC is Peak:
            # USD: 10k*0.30 + 90k*0.006 + 400*1.20 = 0.00402
            # CNY: 10k*2.00 + 90k*0.04 + 400*8.00 = 0.0268
            self.assertAlmostEqual(res['detail']['cost'], 0.00402, places=6)
            self.assertAlmostEqual(res['detail']['cost_cny'], 0.0268, places=6)
            self.assertAlmostEqual(res['detail']['requests'][0]['cost_cny'], 0.0268, places=6)
            # Off-peak CNY check: 10k*1.00 + 90k*0.02 + 1000*4.00 = 0.0158
            self.assertAlmostEqual(metrics._estimate_costs('deepseek-flash', 100_000, 90_000, 1_000, ts=offpeak_ts)[1], 0.0158, places=6)
            # Official vs external SQLite channel isolation check
            db_path = home / 'state_5.sqlite'
            with closing(sqlite3.connect(db_path)) as conn:
                conn.execute("""CREATE TABLE threads (
                    id TEXT PRIMARY KEY, rollout_path TEXT, created_at INTEGER, updated_at INTEGER,
                    source TEXT, model_provider TEXT, cwd TEXT, title TEXT, sandbox_policy TEXT,
                    approval_mode TEXT, tokens_used INTEGER DEFAULT 0, model TEXT,
                    git_branch TEXT, reasoning_effort TEXT
                )""")
                conn.execute("""CREATE TABLE thread_spawn_edges (
                    parent_thread_id TEXT, child_thread_id TEXT, status TEXT
                )""")
                now_s = int(datetime(2026, 12, 17, 9, 0, 0, tzinfo=timezone.utc).timestamp())
                conn.execute("INSERT INTO threads VALUES (?, ?, ?, ?, 'chatgpt', 'deepseek', '/repo', 'DeepSeek chat', 'read-only', 'never', 100400, 'deepseek-flash', 'main', 'max')",
                             (tid, str(rollout), now_s - 60, now_s, ))
                conn.execute("INSERT INTO threads VALUES (?, ?, ?, ?, 'chatgpt', 'openai', '/repo', 'GPT chat', 'read-only', 'never', 500000, 'gpt-6.2-sol', 'main', 'high')",
                             ('bbbbbbbb-cccc-dddd-eeee-ffffffffffff', '', now_s - 120, now_s - 30))
                conn.commit()
            with_hist = metrics.SessionMetrics(home).read(tid)
            self.assertEqual(with_hist['detail']['meta']['provider'], 'deepseek')
            channels = with_hist['detail']['history']['channels']
            self.assertEqual(channels['official']['all']['sessions'], 1)
            self.assertEqual(channels['official']['all']['tokens'], 500000)
            self.assertEqual(channels['external']['all']['sessions'], 1)
            self.assertEqual(channels['external']['all']['tokens'], 100400)


class RichDetailsUiTest(unittest.TestCase):
    def test_renders_enriched_tabs_and_history(self):
        thread_id = '11111111-1111-1111-1111-111111111111'
        html = f"""<!doctype html><meta charset="utf-8">
        <style>
          [data-app-shell-main-titlebar] {{ display:flex; align-items:center; height:42px }}
          .ms-auto {{ margin-inline-start:auto; display:flex; gap:8px }}
        </style>
        <body>
        <header data-app-shell-main-titlebar><span>Workspace</span><div class="ms-auto"><button type="button">Settings</button></div></header>
        <nav><div data-app-action-sidebar-thread-id="local:{thread_id}" data-app-action-sidebar-thread-active="true">Chat</div></nav>
        <main data-above-composer-conversation-id="local:{thread_id}"><input></main>
        </body></html>"""
        payload = {
            'speed': 42.5,
            'ttft_ms': 1200,
            'context_percent': 25.0,
            'speed_history': [40.0, 42.5],
            'detail': {
                'avg_speed': 41.2,
                'speed_samples': 2,
                'context': {'input': 25000, 'cached': 20000, 'window': 100000},
                'latest': {'input': 25000, 'cached': 20000, 'output': 600, 'reasoning': 150},
                'totals': {'input': 50000, 'cached': 40000, 'output': 1200, 'reasoning': 300},
                'rate_limits': {'observed_at': 1796800000, 'windows': [{'minutes': 300, 'used_percent': 10.0, 'resets_at': 1796818000}]},
                'meta': {
                    'model': 'gpt-5.4',
                    'effort': 'high',
                    'cwd': '/Users/dev/codex-monitor',
                    'sandbox': 'workspace-write',
                    'approval': 'never',
                    'git_branch': 'main',
                    'compactions': 2,
                },
                'cost': 0.053,
                'request_count': 3,
                'requests': [
                    {'seq': 2, 'ts': '2026-12-10T10:00:05Z', 'model': 'gpt-5.4', 'speed': 42.5, 'duration_ms': 1400, 'cost': 0.0265, 'input': 25000, 'cached': 20000, 'output': 600, 'reasoning': 150},
                    {'seq': 1, 'ts': '2026-12-10T10:00:01Z', 'model': 'gpt-6-luna', 'speed': 18.2, 'duration_ms': 2100, 'cost': 0.0412, 'input': 15000, 'cached': 12000, 'output': 400, 'reasoning': 100},
                ],
                'models': {
                    'gpt-5.4': {'requests': 3, 'input': 50000, 'cached': 40000, 'output': 1200, 'reasoning': 300, 'cost': 0.053},
                },
                'tools': {'exec_command': 5, 'github:get_pull_request': 2},
                'subagents': {
                    'count': 1,
                    'tokens_used': 12400,
                    'items': [{'id': 'c1', 'status': 'completed', 'title': 'Audit UI', 'model': 'gpt-5.4-mini', 'tokens': 12400}],
                },
                'history': {
                    'today': {
                        'sessions': 4, 'tokens': 120000, 'start_ts': 1796832000, 'end_ts': 1796889000,
                        'trend_kind': 'hourly',
                        'trend': [{'label': '09:00', 'tokens': 40000, 'sessions': 1}, {'label': '10:00', 'tokens': 80000, 'sessions': 3}],
                        'peak': {'label': '10:00', 'tokens': 80000},
                        'breakdown': {'input': 118000, 'cached': 100000, 'output': 2000, 'reasoning': 400, 'coverage': 1.0},
                        'top_models': [{'name': 'gpt-6-luna', 'sessions': 4, 'tokens': 120000}],
                        'top_projects': [{'path': '/Users/dev/today-proj', 'name': 'today-proj', 'sessions': 4, 'tokens': 120000}],
                        'top_sessions': [{'id': 's1', 'title': 'Fix chat routing', 'model': 'gpt-6-luna', 'tokens': 80000}],
                    },
                    'h24': {'sessions': 5, 'tokens': 240000, 'start_ts': 1796802600, 'end_ts': 1796889000, 'trend_kind': 'hourly', 'trend': [], 'top_models': [], 'top_projects': [], 'top_sessions': []},
                    'd7': {'sessions': 12, 'tokens': 540000, 'start_ts': 1796342400, 'end_ts': 1796889000, 'trend_kind': 'daily', 'trend': [], 'top_models': [], 'top_projects': [], 'top_sessions': []},
                    'd14': {'sessions': 18, 'tokens': 840000, 'start_ts': 1795737600, 'end_ts': 1796889000, 'trend_kind': 'daily', 'trend': [], 'top_models': [], 'top_projects': [], 'top_sessions': []},
                    'd30': {
                        'sessions': 30, 'tokens': 1500000, 'start_ts': 1794355200, 'end_ts': 1796889000,
                        'trend_kind': 'daily',
                        'trend': [
                            {'label': '11/15', 'tokens': 100000, 'sessions': 2},
                            {'label': '11/25', 'tokens': 620000, 'sessions': 8},
                            {'label': '12/10', 'tokens': 280000, 'sessions': 5},
                        ],
                        'peak': {'label': '11/25', 'tokens': 620000},
                        'breakdown': {'input': 1480000, 'cached': 1350000, 'output': 20000, 'reasoning': 5000, 'coverage': 1.0},
                        'top_models': [{'name': 'gpt-6.2-sol', 'sessions': 25, 'tokens': 1300000}],
                        'top_projects': [{'path': '/Users/dev/codex-monitor', 'name': 'codex-monitor', 'sessions': 20, 'tokens': 1100000}],
                        'top_sessions': [{'id': 's2', 'title': 'Build Usage Trend', 'model': 'gpt-6.2-sol', 'tokens': 620000}],
                    },
                    'all': {
                        'sessions': 42, 'tokens': 2100000, 'start_ts': 1790000000, 'end_ts': 1796889000,
                        'trend_kind': 'weekly',
                        'trend': [{'label': '10/01', 'tokens': 900000, 'sessions': 12}, {'label': '11/25', 'tokens': 1200000, 'sessions': 30}],
                        'peak': {'label': '11/25', 'tokens': 1200000},
                        'top_models': [{'name': 'gpt-6.1-sol', 'sessions': 42, 'tokens': 2100000}],
                        'top_projects': [{'path': '/Users/dev/all-proj', 'name': 'all-proj', 'sessions': 42, 'tokens': 2100000}],
                        'top_sessions': [{'id': 's3', 'title': 'Legacy session', 'model': 'gpt-6.1-sol', 'tokens': 900000}],
                    },
                    'top_models': [{'name': 'gpt-6.2-sol', 'sessions': 25, 'tokens': 1300000}],
                    'top_projects': [{'path': '/Users/dev/codex-monitor', 'name': 'codex-monitor', 'sessions': 20, 'tokens': 1100000}],
                    'daily': [
                        {
                            'date': '2026-12-08', 'tokens': 310000, 'sessions': 3,
                            'input': 300000, 'cached': 240000, 'output': 10000, 'cost': 0.42, 'cov': 310000,
                            'models': [{'name': 'gpt-6.2-sol', 'sessions': 3, 'tokens': 310000, 'cost': 0.42}],
                            'projects': [{'path': '/Users/dev/codex-monitor', 'name': 'codex-monitor', 'sessions': 3, 'tokens': 310000, 'cost': 0.42}],
                        },
                        {
                            'date': '2026-12-10', 'tokens': 590000, 'sessions': 6,
                            'input': 570000, 'cached': 510000, 'output': 20000, 'cost': 0.88, 'cov': 590000,
                            'models': [{'name': 'gpt-6.2-sol', 'sessions': 6, 'tokens': 590000, 'cost': 0.88}],
                            'projects': [{'path': '/Users/dev/codex-monitor', 'name': 'codex-monitor', 'sessions': 6, 'tokens': 590000, 'cost': 0.88}],
                        },
                    ],
                },
                'step_kinds': {'CommandExecution': 4, 'FileChange': 2},
                'turns': [{'status': 'completed', 'duration_ms': 3200, 'ttft_ms': 1200}],
                'ttft_history': [{'seq': 1, 'ttft_ms': 900}, {'seq': 2, 'ttft_ms': 1500}],
                'turn_count': 2,
                'steps': [
                    {'kind': 'CommandExecution', 'duration_ms': 420, 'tokens': None, 'label': 'pytest -q', 'failed': True},
                ],
                'step_count': 1,
            },
        }
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 960, 'height': 720})
            page.set_content(html)
            state = page.evaluate(monitor.build_widget('en-US'))
            page.evaluate(f'args => {monitor.CONTROLLER}.update(...args)', [thread_id, state['revision'], payload])
            page.get_by_role('button', name='Session details').click()
            panel = page.get_by_role('dialog', name='Current Chat')
            overview_text = panel.inner_text()
            self.assertIn('gpt-5.4 · high', overview_text)
            self.assertIn('codex-monitor · main', overview_text)
            self.assertIn('2 compact', overview_text)
            self.assertIn('80%', overview_text)
            self.assertIn('Est. Cost', overview_text)
            self.assertIn('$0.053', overview_text)
            self.assertGreaterEqual(panel.locator('[data-ov-spark] path').count(), 2)

            panel.get_by_role('tab', name='Usage').click()
            usage_text = panel.inner_text()
            self.assertIn('Est. Cost', usage_text)
            self.assertIn('$0.053', usage_text)
            self.assertIn('Cache Hit Rate', usage_text)
            self.assertIn('New Input', usage_text)
            self.assertIn('Context Trend', usage_text)
            self.assertIn('Session · 2 compact', usage_text)
            self.assertIn('Token Usage', usage_text)
            panel.get_by_role('button', name='Models (1)').click()
            self.assertIn('gpt-5.4', panel.inner_text())
            panel.get_by_role('button', name='Subagents (1)').click()
            self.assertIn('Audit UI', panel.inner_text())
            panel.get_by_role('button', name='Tools (2)').click()
            self.assertIn('exec_command', panel.inner_text())

            panel.get_by_role('button', name='30d').click()
            self.assertIn('Usage Trend', panel.inner_text())
            self.assertIn('Peak 11/25 · 620.0k', panel.inner_text())
            glider_tf = panel.locator('[data-usage-ranges] .pill-glider').evaluate('el => el.style.transform')
            self.assertIn('translateX(', glider_tf)
            panel.get_by_role('button', name='Workspaces (1)').click()
            self.assertIn('codex-monitor', panel.inner_text())
            panel.get_by_role('button', name='Sessions (1)').click()
            self.assertIn('Build Usage Trend', panel.inner_text())
            panel.get_by_role('button', name='Today').click()
            self.assertIn('Peak 10:00 · 80.0k', panel.inner_text())
            self.assertIn('Fix chat routing', panel.inner_text())
            panel.get_by_role('button', name='All').click()
            self.assertIn('2.1M', panel.inner_text())
            self.assertIn('Legacy session', panel.inner_text())
            panel.get_by_role('button', name='Custom').click()
            panel.locator('[data-date-from]').fill('2026-12-08')
            panel.locator('[data-date-to]').fill('2026-12-10')
            custom_text = panel.inner_text()
            self.assertIn('900.0k', custom_text)
            self.assertIn('$1.30', custom_text)
            self.assertIn('Peak 12/10 · 590.0k', custom_text)

            panel.get_by_role('tab', name='Steps').click()
            calls_text = panel.inner_text()
            self.assertIn('Ctx / Think / Reply', calls_text)
            self.assertIn('42.5 tok/s', calls_text)
            self.assertIn('25.0k / 150 / 600', calls_text)
            self.assertIn('80.0%', calls_text)
            self.assertIn('$0.026', calls_text)
            panel.locator('[data-s-sorts]').get_by_role('button', name='Cost').click()
            first_row_model = panel.locator('[data-request-rows] tr').first.inner_text()
            self.assertIn('gpt-6-luna', first_row_model)
            panel.locator('[data-s-sorts]').get_by_role('button', name='Slow').click()
            first_slow_row = panel.locator('[data-request-rows] tr').first.inner_text()
            self.assertIn('18.2 tok/s', first_slow_row)
            glider_tf = panel.locator('.session-tab-glider').evaluate('el => el.style.transform')
            self.assertIn('200%', glider_tf)
            panel.get_by_role('button', name='Steps (1)').click()
            steps_text = panel.inner_text()
            self.assertIn('pytest -q', steps_text)
            self.assertIn('Failed', steps_text)
            panel.get_by_role('button', name='Turns (2)').click()
            self.assertIn('3.2 s', panel.inner_text())
            panel.get_by_role('button', name='Analytics').click()
            analytics_text = panel.inner_text()
            self.assertIn('Avg Speed', analytics_text)
            self.assertIn('Fastest', analytics_text)
            self.assertIn('Median TTFT', analytics_text)
            self.assertIn('Avg Call Span', analytics_text)
            self.assertIn('Session Trend', analytics_text)
            self.assertIn('Trend Fit', analytics_text)
            self.assertIn('LOESS', analytics_text)
            self.assertIn('Models Summary', analytics_text)
            self.assertIn('Step Breakdown', analytics_text)
            self.assertIn('File Edit', analytics_text)
            self.assertIn('exec_command', analytics_text)
            self.assertGreaterEqual(panel.locator('[data-a-fit-svg] circle').count(), 2)
            self.assertEqual(panel.locator('[data-a-line-svg] text.a-axis-txt').count(), 4)
            self.assertIn('Peak #2 · 5.6k', panel.inner_text())
            panel.locator('[data-a-line-metrics]').get_by_role('button', name='Output').click()
            self.assertIn('Peak #2 · 600', panel.inner_text())
            panel.locator('[data-a-line-metrics]').get_by_role('button', name='Cost').click()
            self.assertIn('Peak #1 · $0.041', panel.inner_text())
            panel.locator('[data-a-fit-metrics]').get_by_role('button', name='Cache').click()
            self.assertIn('avg 80.0%', panel.inner_text())
            panel.locator('[data-a-fit-metrics]').get_by_role('button', name='TTFT').click()
            self.assertIn('2 turns · avg 1.2 s', panel.inner_text())
            panel.locator('.session-close').click()
            page.locator('button[data-metric="speed"]').click()
            self.assertEqual(panel.locator('.session-tab[aria-selected="true"]').get_attribute('id'), 'ct-tab-steps')
            browser.close()

    def test_detects_new_chat_with_empty_hidden_composer_banner(self):
        active_id = '01a25f24-cf28-79f1-ba79-ab1f397cb5e3'
        inactive_id = '01a25a2b-30dc-7f10-bbf4-064470d1c96e'
        html = f"""<!doctype html><meta charset="utf-8">
        <style>
          [data-app-shell-main-titlebar] {{ display:flex; align-items:center; height:42px }}
          .ms-auto {{ margin-inline-start:auto; display:flex; gap:8px }}
          .hidden {{ display:none }}
          [data-above-composer-conversation-id]:empty {{ display:none }}
        </style>
        <body>
        <header data-app-shell-main-titlebar><span>jeep</span><div class="ms-auto"><button type="button">Review</button></div></header>
        <nav>
          <div data-app-action-sidebar-thread-id="local:client-new-thread:f91a000f-0bfe-4139-9534-a63661358181" data-app-action-sidebar-thread-active="true">New</div>
          <div data-app-action-sidebar-thread-id="local:{inactive_id}" data-app-action-sidebar-thread-active="false">Old</div>
        </nav>
        <div class="hidden"><div data-above-composer-conversation-id="{inactive_id}"></div></div>
        <div style="width:736px;height:98px"><div data-above-composer-conversation-id="{active_id}"></div></div>
        </body></html>"""
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 960, 'height': 720})
            page.set_content(html)
            state = page.evaluate(monitor.build_widget('en-US'))
            self.assertEqual(state['thread'], active_id)
            browser.close()

    def test_chart_brush_zoom_and_reset(self):
        thread = '22222222-2222-2222-2222-222222222222'
        html = f"""<!doctype html><meta charset="utf-8">
        <header data-app-shell-main-titlebar><div class="ms-auto"></div></header>
        <nav><div data-app-action-sidebar-thread-id="local:{thread}" data-app-action-sidebar-thread-active="true">A</div></nav>
        <div data-above-composer-conversation-id="local:{thread}"></div>"""
        reqs = [
            {
                'seq': 10 - i,
                'ts': 1700001000 - i * 30,
                'model': 'gpt-5',
                'input': 20000 + (9 - i) * 5000,
                'cached': 15000 + (9 - i) * 4000,
                'output': 150 + i * 20,
                'reasoning': 20,
                'speed': 30.0 + (i % 4) * 12.0,
                'ttft_ms': 400 + i * 50,
                'duration_ms': 2000 + i * 150,
                'cost': 0.01 + i * 0.002,
            }
            for i in range(10)
        ]
        reading = {
            'speed': 42.0, 'ttft_ms': 550, 'context_percent': 45, 'speed_history': [30, 42, 54],
            'detail': {
                'meta': {'cwd': '/repo', 'model': 'gpt-5', 'compactions': 0},
                'context': {'input': 65000, 'cached': 51000, 'window': 128000},
                'latest': {'input': 65000, 'cached': 51000, 'output': 330, 'reasoning': 20},
                'totals': {'input': 425000, 'cached': 330000, 'output': 2400, 'reasoning': 200},
                'cost': 0.19,
                'avg_speed': 44.0,
                'request_count': 10,
                'turn_count': 2,
                'step_count': 4,
                'requests': reqs,
                'models': {'gpt-5': {'requests': 10, 'input': 425000, 'cached': 330000, 'output': 2400, 'reasoning': 200, 'cost': 0.19}},
            },
        }
        def drag_slice(page, locator, start_frac=0.22, end_frac=0.72):
            box = locator.bounding_box()
            y = box['y'] + box['height'] * 0.5
            x0 = box['x'] + box['width'] * start_frac
            x1 = box['x'] + box['width'] * end_frac
            page.mouse.move(x0, y)
            page.mouse.down()
            page.mouse.move(x1, y, steps=8)
            page.mouse.up()

        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 980, 'height': 820})
            page.set_content(html)
            st = page.evaluate(monitor.build_widget('en-US'))
            page.evaluate(f"args => window[Symbol.for('local.codex.titlebar.metrics.v1')].update(...args)", [thread, st['revision'], reading])
            page.locator('[data-metric="context"]').click()
            panel = page.locator('#ct-session-detail')
            panel.get_by_role('tab', name='Usage').click()
            # 1. Context Trend drag-zoom and Reset button
            self.assertEqual(panel.locator('[data-u-trend-meta]').inner_text(), 'Context (10 pts) · Hover or drag to zoom')
            self.assertTrue(panel.locator('[data-u-reset]').is_hidden())
            drag_slice(page, panel.locator('[data-u-svg]'), 0.22, 0.72)
            self.assertFalse(panel.locator('[data-u-reset]').is_hidden())
            self.assertIn('Reset (', panel.locator('[data-u-reset]').inner_text())
            self.assertNotIn('(10 pts)', panel.locator('[data-u-trend-meta]').inner_text())
            panel.locator('[data-u-reset]').click()
            self.assertTrue(panel.locator('[data-u-reset]').is_hidden())
            self.assertIn('(10 pts)', panel.locator('[data-u-trend-meta]').inner_text())

            # 2. Analytics Session Trend & Trend Fit drag-zoom + dblclick/button reset
            panel.get_by_role('tab', name='Steps').click()
            panel.get_by_role('button', name='Analytics').click()
            self.assertIn('10 calls', panel.locator('[data-a-line-badge]').inner_text())
            drag_slice(page, panel.locator('[data-a-line-svg]'), 0.25, 0.75)
            self.assertFalse(panel.locator('[data-a-line-reset]').is_hidden())
            self.assertIn('Reset (#', panel.locator('[data-a-line-reset]').inner_text())
            self.assertNotIn('10 calls', panel.locator('[data-a-line-badge]').inner_text())
            panel.locator('[data-a-line-svg]').dblclick()
            self.assertTrue(panel.locator('[data-a-line-reset]').is_hidden())
            self.assertIn('10 calls', panel.locator('[data-a-line-badge]').inner_text())

            self.assertIn('10 pts', panel.locator('[data-a-fit-badge]').inner_text())
            drag_slice(page, panel.locator('[data-a-fit-svg]'), 0.25, 0.78)
            self.assertFalse(panel.locator('[data-a-fit-reset]').is_hidden())
            self.assertIn('Reset (#', panel.locator('[data-a-fit-reset]').inner_text())
            self.assertNotIn('10 pts', panel.locator('[data-a-fit-badge]').inner_text())
            panel.locator('[data-a-fit-reset]').click()
            self.assertTrue(panel.locator('[data-a-fit-reset]').is_hidden())
            self.assertIn('10 pts', panel.locator('[data-a-fit-badge]').inner_text())
            browser.close()

    def test_docks_in_nested_ms_auto_on_the_right(self):
        thread = '33333333-3333-3333-3333-333333333333'
        html = f"""<!doctype html><meta charset="utf-8">
        <style>
          [data-app-shell-main-titlebar] {{ display:flex; align-items:center; width:900px; height:42px }}
          .flex-1 {{ flex:1 1 0%; min-width:0 }}
          .toolbar {{ display:flex; align-items:center; width:100%; justify-content:space-between }}
          .ms-auto {{ margin-inline-start:auto; display:flex; align-items:center; gap:6px }}
        </style>
        <div data-app-shell-main-titlebar="true"></div>
        <nav><div data-app-action-sidebar-thread-id="local:{thread}" data-app-action-sidebar-thread-active="true">Chat</div></nav>
        <div style="width:700px;height:80px"><div data-above-composer-conversation-id="local:{thread}"></div></div>"""
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 980, 'height': 600})
            page.set_content(html)
            # Mount before React portal renders nested toolbar, then insert toolbar dynamically.
            page.evaluate(monitor.build_widget('en-US'))
            page.evaluate("""() => {
              const tb = document.querySelector('[data-app-shell-main-titlebar]');
              const wrap = document.createElement('div');
              wrap.className = 'flex-1';
              wrap.innerHTML = '<div data-app-shell-focus-area="main"><div class="toolbar"><button id="title-btn" type="button">Long chat title</button><div class="ms-auto"><button id="share-btn" type="button">Share</button></div></div></div>';
              tb.appendChild(wrap);
            }""")
            host = page.locator('[data-codex-titlebar-metrics]')
            page.wait_for_function("() => document.querySelector('.ms-auto > [data-codex-titlebar-metrics]') !== null")
            host_box = host.bounding_box()
            title_box = page.locator('#title-btn').bounding_box()
            share_box = page.locator('#share-btn').bounding_box()
            self.assertGreater(host_box['x'], title_box['x'] + title_box['width'])
            self.assertLess(host_box['x'] + host_box['width'], share_box['x'])
            browser.close()

    def test_deepseek_auto_rmb_currency_and_channel_isolation(self):
        thread = '44444444-4444-4444-4444-444444444444'
        html = f"""<!doctype html><meta charset="utf-8">
        <header data-app-shell-main-titlebar><div class="ms-auto"></div></header>
        <nav><div data-app-action-sidebar-thread-id="local:{thread}" data-app-action-sidebar-thread-active="true">A</div></nav>
        <div data-above-composer-conversation-id="local:{thread}"></div>"""
        payload = {
            'speed': 280.0, 'ttft_ms': 4200, 'context_percent': 30.0, 'speed_history': [280.0],
            'detail': {
                'meta': {'model': 'deepseek-flash', 'provider': 'deepseek', 'cwd': '/repo', 'compactions': 0},
                'context': {'input': 100000, 'cached': 95000, 'window': 996147},
                'latest': {'input': 100000, 'cached': 95000, 'output': 500, 'reasoning': 200},
                'totals': {'input': 100000, 'cached': 95000, 'output': 500, 'reasoning': 200},
                'cost': 0.015, 'cost_cny': 0.102,
                'avg_speed': 280.0, 'request_count': 1,
                'requests': [{'seq': 1, 'ts': 1700000000, 'model': 'deepseek-flash', 'speed': 280.0, 'duration_ms': 5000, 'cost': 0.015, 'cost_cny': 0.102, 'input': 100000, 'cached': 95000, 'output': 500, 'reasoning': 200}],
                'models': {'deepseek-flash': {'requests': 1, 'input': 100000, 'cached': 95000, 'output': 500, 'reasoning': 200, 'cost': 0.015, 'cost_cny': 0.102}},
                'history': {
                    'all': {'sessions': 11, 'tokens': 1100000, 'start_ts': 1700000000, 'end_ts': 1700005000, 'trend_kind': 'daily', 'trend': [], 'peak': None, 'breakdown': {'input': 1000000, 'cached': 900000, 'output': 10000, 'cost': 99.0, 'cost_cny': 660.0, 'coverage': 1.0}, 'top_models': [], 'top_projects': [], 'top_sessions': []},
                    'daily': [], 'top_models': [], 'top_projects': [],
                    'channels': {
                        'official': {'all': {'sessions': 10, 'tokens': 1000000, 'start_ts': 1700000000, 'end_ts': 1700005000, 'trend_kind': 'daily', 'trend': [], 'peak': None, 'breakdown': {'input': 900000, 'cached': 800000, 'output': 9000, 'cost': 98.5, 'cost_cny': 657.0, 'coverage': 1.0}, 'top_models': [{'name': 'gpt-6.2-sol', 'sessions': 10, 'tokens': 1000000, 'cost': 98.5, 'cost_cny': 657.0}], 'top_projects': [], 'top_sessions': []}, 'daily': [], 'top_models': [], 'top_projects': []},
                        'external': {'all': {'sessions': 1, 'tokens': 100000, 'start_ts': 1700000000, 'end_ts': 1700005000, 'trend_kind': 'daily', 'trend': [], 'peak': None, 'breakdown': {'input': 100000, 'cached': 95000, 'output': 500, 'cost': 0.5, 'cost_cny': 3.25, 'coverage': 1.0}, 'top_models': [{'name': 'deepseek-flash', 'sessions': 1, 'tokens': 100000, 'cost': 0.5, 'cost_cny': 3.25}], 'top_projects': [], 'top_sessions': []}, 'daily': [], 'top_models': [], 'top_projects': []},
                    },
                },
            },
        }
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 980, 'height': 820})
            page.set_content(html)
            st = page.evaluate(monitor.build_widget('en-US'))
            page.evaluate(f"args => {monitor.CONTROLLER}.update(...args)", [thread, st['revision'], payload])
            page.locator('[data-metric="speed"]').click()
            panel = page.locator('#ct-session-detail')
            self.assertEqual(panel.locator('[data-currency-toggle]').inner_text(), '¥ RMB')
            self.assertEqual(panel.locator('[data-stat="cost"]').inner_text(), '¥0.102')

            panel.get_by_role('tab', name='Usage').click()
            panel.get_by_role('button', name='All').first.click()
            # Automatically isolated to 3rd-Party channel + ¥ RMB (never mixed with OpenAI $98.50)
            self.assertEqual(panel.locator('[data-u-mid]').inner_text(), '¥3.25')
            self.assertIn('deepseek-flash', panel.inner_text())
            self.assertNotIn('gpt-6.2-sol', panel.inner_text())

            # Switch to Official channel -> automatically shows OpenAI in USD
            panel.locator('[data-usage-channels]').get_by_role('button', name='Official').click()
            self.assertEqual(panel.locator('[data-u-mid]').inner_text(), '$98.50')
            self.assertIn('gpt-6.2-sol', panel.inner_text())

            # Header currency toggle flips Official to CNY and back to USD
            panel.locator('[data-currency-toggle]').click()
            self.assertEqual(panel.locator('[data-currency-toggle]').inner_text(), '¥ RMB')
            self.assertEqual(panel.locator('[data-u-mid]').inner_text(), '¥657.00')
            browser.close()
