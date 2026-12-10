import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

if sys.platform == 'win32':
    raise unittest.SkipTest('The launchd helper runs on macOS.')

import autostart


class AutostartTest(unittest.TestCase):
    def test_only_rollout_writes_after_launch_defer_quit(self):
        with tempfile.TemporaryDirectory() as directory:
            sessions = Path(directory) / 'sessions'
            self.assertFalse(autostart.recent_activity(sessions, 0))
            archived_date = sessions / '2024' / '01' / '01'
            archived_date.mkdir(parents=True)
            rollout = archived_date / 'rollout-example.jsonl'
            rollout.touch()
            now = time.time()
            os.utime(rollout, (now, now))
            with patch('autostart.subprocess.run') as run:
                self.assertEqual(autostart.request_quit('41', now - 1, sessions), 'session')
            run.assert_not_called()
            with patch('autostart.subprocess.run') as run:
                run.return_value.stdout = 'sent'
                self.assertEqual(autostart.request_quit('41', now + 1, sessions), 'sent')
            run.assert_called_once()

    def test_quit_must_complete_before_reopening(self):
        clock = [0, 1, autostart.QUIT_TIMEOUT + 1]
        with (patch('autostart.descendant_processes', return_value={}),
              patch('autostart.time.monotonic', side_effect=clock),
              patch('autostart.time.sleep'),
              patch('autostart.chatgpt_pids', return_value={'41'}),
              patch('autostart.launch') as launch):
            self.assertFalse(autostart.reopen_after_quit({'41'}))
            launch.assert_not_called()
        with (patch('autostart.descendant_processes', return_value={'99': '/codex app-server'}),
              patch('autostart.live_pids', side_effect=[{'99'}, set()]),
              patch('autostart.chatgpt_pids', return_value=set()),
              patch('autostart.time.sleep'),
              patch('autostart.launch') as launch):
            self.assertTrue(autostart.reopen_after_quit({'41'}))
            launch.assert_called_once_with()
        with (patch('autostart.descendant_processes', return_value={}),
              patch('autostart.chatgpt_pids', side_effect=[set(), {'42'}]),
              patch('autostart.time.sleep'),
              patch('autostart.launch') as launch):
            self.assertFalse(autostart.reopen_after_quit({'41'}))
            launch.assert_not_called()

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

    def test_startup_waits_for_rpc_settle_retries_then_allows_next_manual_launch(self):
        pids = [set(), {'41'}, {'41'}, {'41'}, {'41'}, {'41'}, {'41'}, {'42'}, set(), {'43'}, {'43'}, {'43'}]
        # pid {'41'} appears -> 100
        # 104: codex_desktop_startup_done False -> defers
        # 105: codex_desktop_startup_done True (rpc_ready_at=105), 0 < 2.0 -> defers
        # 107: 107-105=2.0 -> request_quit -> 'timeout'
        # 108: request_quit -> 'settling:108000:55'
        # 109: request_quit -> 'sent' -> reopen
        # pid {'42'} reopened -> ignored
        # pid {'43'} appears -> 120; 124: codex_desktop_startup_done True (rpc_ready_at=124); 126: +2s -> 'typing'
        times = [100, 100, 104, 104, 105, 105, 107, 107, 108, 108, 109, 109, 120, 120, 124, 124, 126, 126]
        with (patch('autostart.chatgpt_pids', side_effect=pids),
              patch('autostart.time.sleep', side_effect=[None] * 11 + [KeyboardInterrupt]),
              patch('autostart.time.monotonic', side_effect=[10, 14, 15, 17, 18, 19, 20, 21, 22, 25, 27]),
              patch('autostart.time.time', side_effect=times),
              patch('autostart.worker_running', return_value=True),
              patch('autostart.debug_ports', return_value=set()),
              patch('autostart.is_early_intercept_safe', return_value=False),
              patch('autostart.codex_desktop_startup_done', side_effect=[False, True, True]),
              patch('autostart.request_quit', side_effect=['timeout', 'settling:108000:55', 'sent', 'typing']) as request,
              patch('autostart.reopen_after_quit', return_value=True) as reopen):
            with self.assertRaises(KeyboardInterrupt):
                autostart.supervise()
            self.assertEqual([call.args[:5] for call in request.call_args_list],
                             [('41', 100, request.call_args_list[0].args[2], 0, 0),
                              ('41', 100, request.call_args_list[1].args[2], 0, 0),
                              ('41', 100, request.call_args_list[2].args[2], 108000, 55),
                              ('43', 120, request.call_args_list[3].args[2], 0, 0)])
            reopen.assert_called_once_with({'41'})

    def test_early_intercept_reopens_plain_launch_immediately(self):
        pids = [set(), {'41'}, {'42'}, set()]
        with (patch('autostart.chatgpt_pids', side_effect=pids),
              patch('autostart.time.sleep', side_effect=[None, None, None, KeyboardInterrupt]),
              patch('autostart.time.monotonic', side_effect=[10, 10.5, 11, 12]),
              patch('autostart.time.time', side_effect=[100, 100.3, 101]),
              patch('autostart.worker_running', return_value=True),
              patch('autostart.debug_ports', side_effect=[set(), {61154}]),
              patch('autostart.recent_activity', return_value=False),
              patch('autostart.is_early_intercept_safe', return_value=True),
              patch('autostart.early_intercept', return_value=True) as intercept,
              patch('autostart.request_quit') as request):
            with self.assertRaises(KeyboardInterrupt):
                autostart.supervise()
            intercept.assert_called_once_with({'41'})
            request.assert_not_called()
