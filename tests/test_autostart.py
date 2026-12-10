from pathlib import Path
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
                self.assertEqual(autostart.request_quit('41', time.time(), sessions), 'skip')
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
              patch('autostart.launch') as launch):
            self.assertTrue(autostart.reopen_after_quit({'41'}))
            launch.assert_called_once_with()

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

    def test_new_ordinary_launch_only_reopens_once(self):
        with (patch('autostart.chatgpt_pids', side_effect=[set(), {'41'}, {'41'}, {'42'}, set()]),
              patch('autostart.time.sleep', side_effect=[None, None, None, None, KeyboardInterrupt]),
              patch('autostart.time.monotonic', side_effect=[10, 13, 14, 15]),
              patch('autostart.time.time', side_effect=[100, 100, 103]),
              patch('autostart.worker_running', return_value=True),
              patch('autostart.debug_ports', return_value=set()),
              patch('autostart.request_quit', return_value='sent') as request,
              patch('autostart.reopen_after_quit', return_value=True) as reopen):
            with self.assertRaises(KeyboardInterrupt):
                autostart.supervise()
            request.assert_called_once_with('41', 100, Path(autostart.os.environ.get('CODEX_HOME') or
                                                            Path.home() / '.codex').expanduser() / 'sessions')
            reopen.assert_called_once_with({'41'})
