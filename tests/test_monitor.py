import os
import plistlib
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from monitor import APP as CHATGPT_APP, is_chinese_locale, launch, owns_debug_listener, tr, watch


APP = 'p6752\nf79\nn127.0.0.1:45678\n'
CHILD = 'p7161\nf79\nn127.0.0.1:45678\n'


class ListenerTest(unittest.TestCase):
    def setUp(self):
        platform = patch('monitor.sys.platform', 'darwin')
        platform.start()
        self.addCleanup(platform.stop)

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

    def test_macos_watch_exits_when_no_debug_listener_appears(self):
        with patch('monitor.chatgpt_pids', return_value=set()), \
                patch('monitor.time.monotonic', side_effect=[0, 9]), \
                patch('monitor.renderer_urls') as urls:
            watch(45678, None)
            urls.assert_not_called()

    def test_system_locale_switches_between_chinese_and_english(self):
        clean_env = {k: v for k, v in os.environ.items() if k not in ('LC_ALL', 'LC_MESSAGES', 'LANG')}
        with patch.dict(os.environ, clean_env, clear=True), \
                patch('monitor.sys.platform', 'darwin'), \
                patch('monitor.Path.read_bytes', side_effect=[
                    plistlib.dumps({'AppleLanguages': ['en-CN', 'zh-Hans-CN']}),
                    plistlib.dumps({'AppleLanguages': ['en-CN', 'zh-Hans-CN']}),
                    plistlib.dumps({'AppleLanguages': ['zh-Hans-CN', 'en-US']}),
                    plistlib.dumps({'AppleLanguages': ['zh-Hans-CN', 'en-US']}),
                    plistlib.dumps({'AppleLanguages': ['ja-JP']}),
                ]):
            self.assertFalse(is_chinese_locale())
            self.assertEqual(tr('中文', 'English'), 'English')
            self.assertTrue(is_chinese_locale())
            self.assertEqual(tr('中文', 'English'), '中文')
            self.assertFalse(is_chinese_locale())
