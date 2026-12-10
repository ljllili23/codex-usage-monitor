import json
import tempfile
import unittest
from pathlib import Path

from metrics import SessionMetrics

ID = '12345678-1234-1234-1234-123456789abc'
OTHER = '12345678-1234-1234-1234-123456789abd'


def line(kind, **payload):
    return json.dumps({'type': kind, 'payload': payload}) + '\n'


class MetricsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name)
        self.root = self.home / 'sessions' / '2026' / '01'
        self.root.mkdir(parents=True)
        self.path = self.root / ('rollout-2026-' + ID + '.jsonl')
        self.reader = SessionMetrics(self.home)

    def tearDown(self):
        self.tmp.cleanup()

    def append(self, text):
        with self.path.open('a') as f:
            f.write(text)

    def test_incremental_metrics_and_incomplete_line(self):
        self.append(line('session_meta', id=ID))
        self.append(line('event_msg', type='token_count', info={'last_token_usage': {'input_tokens': 25}, 'model_context_window': 100}))
        self.append(line('event_msg', type='task_complete', time_to_first_token_ms=77))
        event = line('event_msg', type='item_completed', item={'type': 'AgentMessage', 'phase': 'final_answer'}, content_token_count=12, started_at_ms=1000, completed_at_ms=1600)
        self.append(event[:-1])
        first = self.reader.read(ID)
        self.assertEqual((first['context_percent'], first['ttft_ms'], first['speed']), (25, 77, None))
        self.append('\n')
        second = self.reader.read(ID)
        self.assertEqual((second['speed'], second['speed_history']), (20, [20]))
        self.assertEqual(self.reader.read(ID), second)
        second['speed_history'].append(999)
        self.assertEqual(self.reader.read(ID)['speed_history'], [20])

    def test_identity_and_filename(self):
        self.append(line('session_meta', id=OTHER))
        self.assertIsNone(self.reader.read(ID)['speed'])
        self.assertEqual(self.reader.read(ID.upper())['speed_history'], [])
        self.path.write_text(line('session_meta', session_id=ID) + line('event_msg', type='task_complete', time_to_first_token_ms=9))
        self.assertEqual(self.reader.read(ID)['ttft_ms'], 9)
        self.assertIsNone(self.reader.read(OTHER)['ttft_ms'])

    def test_bounded_history_and_invalid_events(self):
        self.append(line('session_meta', id=ID))
        for n in range(40):
            self.append(line('event_msg', type='item_completed', item={'type': 'AgentMessage', 'content_token_count': n + 1, 'started_at_ms': 0, 'completed_at_ms': 1000}))
        self.append(line('event_msg', type='item_completed', item={'type': 'AgentMessage', 'content_token_count': 100, 'started_at_ms': 0, 'completed_at_ms': 249}))
        result = self.reader.read(ID)
        self.assertEqual(result['speed'], 40)
        self.assertEqual(result['speed_history'], list(range(11, 41)))

    def test_detail_incremental_and_copy(self):
        self.append(line('session_meta', id=ID))
        self.append(line('event_msg', type='token_count', info={
            'last_token_usage': {'input_tokens': 50, 'cached_input_tokens': 30, 'output_tokens': 4},
            'total_token_usage': {'input_tokens': 100, 'reasoning_output_tokens': 7},
            'model_context_window': 200}))
        for count, duration in ((10, 500), (30, 1500)):
            self.append(line('event_msg', type='item_completed', item={'type': 'AgentMessage'},
                             content_token_count=count, started_at_ms=0, completed_at_ms=duration))
        self.append(line('event_msg', type='item_completed', item={'type': 'CommandExecution'},
                         started_at_ms=1, completed_at_ms=301))
        result = self.reader.read(ID)
        detail = result['detail']
        self.assertEqual((detail['avg_speed'], detail['speed_samples']), (20, 2))
        self.assertEqual(detail['context'], {'input': 50, 'cached': 30, 'window': 200})
        self.assertEqual(detail['latest'], {'input': 50, 'cached': 30, 'output': 4, 'reasoning': None})
        self.assertEqual(detail['totals'], {'input': 100, 'cached': None, 'output': None, 'reasoning': 7})
        self.assertEqual(detail['steps'][0], {'kind': 'CommandExecution', 'duration_ms': 300, 'tokens': None})
        self.assertEqual(detail['step_count'], 3)
        detail['steps'][0]['kind'] = 'changed'
        detail['context']['input'] = 0
        self.assertEqual(self.reader.read(ID)['detail']['steps'][0]['kind'], 'CommandExecution')
        self.assertEqual(self.reader.read(ID)['detail']['context']['input'], 50)

    def test_rate_limit_snapshots_and_turns(self):
        self.append(line('session_meta', id=ID))
        self.append(json.dumps({'timestamp': '2026-01-01T00:00:00Z', 'type': 'event_msg',
            'payload': {'type': 'token_count', 'info': None, 'rate_limits': {
                'limit_id': 'codex', 'primary': {'window_minutes': 300, 'used_percent': 25, 'resets_at': 100},
                'secondary': {'window_minutes': 0, 'used_percent': 4}}}}) + '\n')
        self.append(line('event_msg', type='token_count', rate_limits={'limit_id': 'other',
            'primary': {'window_minutes': 1, 'used_percent': 99}}))
        for i in range(8):
            self.append(line('event_msg', type='task_complete' if i % 2 == 0 else 'turn_aborted',
                             duration_ms=100 + i, time_to_first_token_ms=5))
        detail = self.reader.read(ID)['detail']
        self.assertEqual(detail['rate_limits'], {'observed_at': 1767225600, 'windows': [
            {'minutes': 300, 'used_percent': 25, 'resets_at': 100}]})
        self.assertEqual(detail['turn_count'], 8)
        self.assertEqual(len(detail['turns']), 6)
        self.assertEqual(detail['turns'][0], {'duration_ms': 107, 'ttft_ms': 5, 'status': 'aborted'})

    def test_bounded_steps_and_weighted_speed(self):
        self.append(line('session_meta', id=ID))
        for count, duration in [(10, 500), (30, 3000)]:
            self.append(line('event_msg', type='item_completed', item={'type': 'AgentMessage'},
                             content_token_count=count, started_at_ms=0, completed_at_ms=duration))
        for _ in range(25):
            self.append(line('event_msg', type='item_completed', item={'type': 'CommandExecution'}))
        detail = self.reader.read(ID)['detail']
        self.assertAlmostEqual(detail['avg_speed'], 40 * 1000 / 3500)
        self.assertEqual(detail['step_count'], 27)
        self.assertEqual(len(detail['steps']), 20)

    def test_cached_path_moves_to_archive(self):
        self.path.write_text(line('session_meta', id=ID) + line('event_msg', type='task_complete', time_to_first_token_ms=10))
        self.assertEqual(self.reader.read(ID)['ttft_ms'], 10)
        archive = self.home / 'archived_sessions'
        archive.mkdir()
        self.path.rename(archive / self.path.name)
        self.assertEqual(self.reader.read(ID)['ttft_ms'], 10)

    def test_archive_and_symlink(self):
        archive = self.home / 'archived_sessions'
        archive.mkdir()
        target = self.home / ('rollout-2026-' + ID + '.jsonl')
        target.write_text(line('session_meta', id=ID) + line('event_msg', type='task_complete', time_to_first_token_ms=1))
        (self.root / target.name).symlink_to(target)
        self.assertIsNone(self.reader.read(ID)['ttft_ms'])
        (archive / target.name).write_text(target.read_text())
        self.assertEqual(self.reader.read(ID)['ttft_ms'], 1)


if __name__ == '__main__':
    unittest.main()
