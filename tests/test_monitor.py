from types import SimpleNamespace
import unittest
from unittest.mock import patch

from monitor import APP as CHATGPT_APP, launch, owns_debug_listener


APP = 'p6752\nf79\nn127.0.0.1:45678\n'
CHILD = 'p7161\nf79\nn127.0.0.1:45678\n'


class ListenerTest(unittest.TestCase):
    def test_accepts_listener_inherited_by_app_child(self):
        with patch('monitor.subprocess.run', side_effect=[
            SimpleNamespace(stdout=APP + CHILD), SimpleNamespace(stdout='6752 1\n7161 6752\n'),
        ]):
            self.assertTrue(owns_debug_listener(45678, {'6752'}))

    def test_rejects_matching_endpoint_from_unrelated_process(self):
        with patch('monitor.subprocess.run', side_effect=[
            SimpleNamespace(stdout=APP + CHILD), SimpleNamespace(stdout='6752 1\n7161 1\n'),
        ]):
            self.assertFalse(owns_debug_listener(45678, {'6752'}))

    def test_requires_main_app_to_hold_loopback_listener(self):
        for output in (CHILD, APP.replace('127.0.0.1', '*')):
            with self.subTest(), patch('monitor.subprocess.run', return_value=SimpleNamespace(stdout=output)):
                self.assertFalse(owns_debug_listener(45678, {'6752'}))

    def test_cold_launch_adds_loopback_args(self):
        with patch.object(type(CHATGPT_APP), 'is_dir', return_value=True), patch('monitor.chatgpt_pids', return_value=set()), \
                patch('monitor.socket.socket') as socket, patch('monitor.subprocess.run') as run:
            socket.return_value.__enter__.return_value.getsockname.return_value = ('127.0.0.1', 45678)
            self.assertEqual(launch(), 45678)
        run.assert_called_once_with(['/usr/bin/open', '-a', str(CHATGPT_APP), '--args',
                                     '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=45678'], check=True)
