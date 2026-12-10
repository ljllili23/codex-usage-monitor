from pathlib import Path
import subprocess
import tempfile
import time
import unittest
from unittest.mock import patch

import autostart


class AutostartTest(unittest.TestCase):
    def test_recent_rollout_write_defers_quit(self):
        with tempfile.TemporaryDirectory() as directory:
            sessions = Path(directory) / 'sessions'
            self.assertFalse(autostart.recent_activity(sessions, 0))
            archived_date = sessions / '2024' / '01' / '01'
            archived_date.mkdir(parents=True)
            (archived_date / 'rollout-example.jsonl').touch()
            with patch('autostart.subprocess.run') as run:
                self.assertEqual(autostart.request_quit('41', time.time(), sessions), 'session')
            run.assert_not_called()

    def test_quit_must_complete_before_reopening(self):
        clock = [0, 1, 7]
        with (patch('autostart.time.monotonic', side_effect=clock),
              patch('autostart.time.sleep'),
              patch('autostart.chatgpt_pids', return_value={'41'}),
              patch('autostart.launch') as launch):
            self.assertFalse(autostart.reopen_after_quit({'41'}))
            launch.assert_not_called()
        with (patch('autostart.chatgpt_pids', return_value=set()),
              patch('autostart.time.sleep'),
              patch('autostart.launch') as launch):
            self.assertTrue(autostart.reopen_after_quit({'41'}))
            launch.assert_called_once_with()

    def test_quit_check_timeout_reports_if_quit_may_have_been_requested(self):
        with tempfile.TemporaryDirectory() as directory:
            sessions = Path(directory) / 'sessions'
            timeout = subprocess.TimeoutExpired([], 12)
            pending = subprocess.TimeoutExpired([], 12, stderr=autostart.QUIT_REQUEST_MARKER.encode())
            with patch('autostart.subprocess.run', side_effect=[timeout, pending]) as run:
                now = time.time()
                self.assertEqual(autostart.request_quit('41', now, sessions), 'timeout')
                self.assertEqual(autostart.request_quit('41', now, sessions), 'quit-pending')
            self.assertEqual(run.call_args.kwargs['timeout'], autostart.QUIT_CHECK_TIMEOUT)

    def test_existing_app_and_manual_quit_do_not_trigger_reopen(self):
        with (patch('autostart.chatgpt_pids', side_effect=[{'41'}, {'41'}, set()]),
              patch('autostart.worker_running', return_value=True),
              patch('autostart.time.sleep', side_effect=[None, None, KeyboardInterrupt]),
              patch('autostart.request_quit') as request,
              patch('autostart.launch') as launch):
            with self.assertRaises(KeyboardInterrupt):
                autostart.supervise()
            request.assert_not_called()
            launch.assert_not_called()

    def test_slow_ordinary_launch_retries_preflight_and_only_reopens_once(self):
        with (patch('autostart.chatgpt_pids', side_effect=[set(), {'41'}, {'41'}, {'41'}, {'42'}, set()]),
              patch('autostart.time.sleep', side_effect=[None, None, None, None, None, KeyboardInterrupt]),
              patch('autostart.time.monotonic', side_effect=[10, 13, 19, 20, 21]),
              patch('autostart.time.time', side_effect=[100, 100, 103, 109]),
              patch('autostart.worker_running', return_value=True),
              patch('autostart.debug_ports', return_value=set()),
              patch('autostart.request_quit', side_effect=['timeout', 'sent']) as request,
              patch('autostart.reopen_after_quit', return_value=True) as reopen):
            with self.assertRaises(KeyboardInterrupt):
                autostart.supervise()
            self.assertEqual(request.call_count, 2)
            self.assertEqual([call.args[:2] for call in request.call_args_list], [('41', 100), ('41', 100)])
            reopen.assert_called_once_with({'41'})
