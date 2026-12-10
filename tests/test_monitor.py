from types import SimpleNamespace
import unittest
from unittest.mock import patch

from monitor import owns_debug_listener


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
