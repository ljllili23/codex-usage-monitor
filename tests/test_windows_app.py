import errno
from pathlib import Path
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

if sys.platform != 'win32':
    raise unittest.SkipTest('Windows desktop integration')

import monitor
import psutil
import windows_app
import windows_autostart
import windows_input
import windows_restart


def listener(address, pid):
    return SimpleNamespace(laddr=SimpleNamespace(ip=address, port=45678), pid=pid, status=psutil.CONN_LISTEN)


class WindowsAppTest(unittest.TestCase):
    def test_autostart_only_considers_fresh_cold_launches(self):
        started = time.time()
        process = SimpleNamespace(create_time=lambda: started, cmdline=lambda: ['ChatGPT.exe'])
        with patch('psutil.Process', return_value=process):
            self.assertEqual(windows_autostart.new_launch({'100'}, set()), (process, started))
            self.assertIsNone(windows_autostart.new_launch({'100'}, {'100'}))
            self.assertIsNone(windows_autostart.new_launch({'100', '200'}, set()))
            process.cmdline = lambda: ['ChatGPT.exe', '--remote-debugging-port=45678']
            self.assertIsNone(windows_autostart.new_launch({'100'}, set()))

    def test_skips_restart_when_codex_has_written_to_a_session(self):
        process = SimpleNamespace(pid=100, is_running=lambda: True)
        with patch('windows_autostart.StartupInput') as inputs, \
                patch('windows_autostart.foreground_pid', return_value='100'), \
                patch('windows_autostart.visible_window', return_value=(1234, False)), \
                patch('windows_autostart.WINDOW_SETTLE', 0), \
                patch('windows_autostart.recent_rollout_activity', return_value=True), \
                patch('windows_autostart.request_shutdown') as shutdown:
            inputs.return_value.__enter__.return_value.poll.return_value = None
            self.assertFalse(windows_autostart.quit_when_idle(process, Path('sessions'), time.time() - 5, lambda: True))
            shutdown.assert_not_called()

    def test_only_actual_foreground_input_changes_the_startup_decision(self):
        process = SimpleNamespace(pid=100, is_running=lambda: True)
        with patch('windows_autostart.StartupInput') as inputs, \
                patch('windows_autostart.foreground_pid', side_effect=['200', '100', '100', '100', '100']), \
                patch('windows_autostart.visible_window', return_value=(1234, False)), \
                patch('windows_autostart.WINDOW_SETTLE', 0), \
                patch('windows_autostart.recent_rollout_activity', return_value=False), \
                patch('windows_autostart.request_shutdown', side_effect=lambda pid, guard: guard()) as shutdown:
            inputs.return_value.__enter__.return_value.poll.side_effect = ['keyboard', None, 'pointer', None, None]
            self.assertEqual(windows_autostart.quit_when_idle(process, Path('sessions'), time.time() - 5, lambda: True),
                             'foreground')
            self.assertEqual(shutdown.call_args.args[0], process.pid)

        with patch('windows_autostart.StartupInput') as inputs, \
                patch('windows_autostart.foreground_pid', return_value='100'), \
                patch('windows_autostart.request_shutdown') as shutdown:
            inputs.return_value.__enter__.return_value.poll.return_value = 'keyboard'
            self.assertFalse(windows_autostart.quit_when_idle(process, Path('sessions'), time.time() - 5, lambda: True))
            shutdown.assert_not_called()

    def test_a_minimized_window_can_reopen_while_another_app_receives_input(self):
        process = SimpleNamespace(pid=100, is_running=lambda: True)
        with patch('windows_autostart.StartupInput') as inputs, \
                patch('windows_autostart.foreground_pid', return_value='200'), \
                patch('windows_autostart.visible_window', return_value=(1234, True)), \
                patch('windows_autostart.WINDOW_SETTLE', 0), \
                patch('windows_autostart.recent_rollout_activity', return_value=False), \
                patch('windows_autostart.request_shutdown', side_effect=lambda pid, guard: guard()) as shutdown:
            inputs.return_value.__enter__.return_value.poll.return_value = 'keyboard'
            self.assertEqual(
                windows_autostart.quit_when_idle(process, Path('sessions'), time.time() - 5, lambda: True),
                'minimized',
            )
            self.assertEqual(shutdown.call_args.args[0], process.pid)

    def test_restart_manager_requires_the_exact_process_and_never_forces_shutdown(self):
        def read_times(_handle, created, *_):
            created._obj.dwLowDateTime = 1234
            return 1

        def list_target(_session, _needed, _count, application, _reboot):
            application._obj.process.pid = target_pid
            application._obj.process.creation.dwLowDateTime = 1234
            return 0

        with patch.object(windows_restart.KERNEL, 'OpenProcess', return_value=123), \
                patch.object(windows_restart.KERNEL, 'GetProcessTimes', side_effect=read_times), \
                patch.object(windows_restart.KERNEL, 'CloseHandle'), \
                patch.object(windows_restart.MANAGER, 'RmStartSession', return_value=0), \
                patch.object(windows_restart.MANAGER, 'RmRegisterResources', return_value=0), \
                patch.object(windows_restart.MANAGER, 'RmGetList', side_effect=list_target), \
                patch.object(windows_restart.MANAGER, 'RmEndSession'), \
                patch.object(windows_restart.MANAGER, 'RmShutdown', return_value=0) as shutdown:
            target_pid = 200
            self.assertFalse(windows_restart.request_shutdown(100, lambda: True))
            target_pid = 100
            self.assertIsNone(windows_restart.request_shutdown(100, lambda: False))
            shutdown.assert_not_called()
            self.assertTrue(windows_restart.request_shutdown(100, lambda: True))
            self.assertEqual(shutdown.call_args.args[1], 0)

    def test_raw_input_ignores_mouse_motion_and_key_releases(self):
        event = windows_input.RawInput()
        event.data.mouse.x = 20
        event.data.mouse.y = -11
        self.assertIsNone(windows_input.engagement(event))
        event.data.mouse.buttons = 2
        self.assertIsNone(windows_input.engagement(event))
        event.data.mouse.buttons = 1
        self.assertEqual(windows_input.engagement(event), 'pointer')
        event.data.mouse.buttons = 0x400
        self.assertEqual(windows_input.engagement(event), 'pointer')
        event.header.type = 1
        event.data.keyboard.flags = windows_input.RI_KEY_BREAK
        self.assertIsNone(windows_input.engagement(event))
        event.data.keyboard.flags = 0
        self.assertEqual(windows_input.engagement(event), 'keyboard')

    def test_raw_input_passes_received_win32_message_to_default_window_procedure(self):
        window = windows_input.StartupInput()
        window.window = 123
        messages = iter((True, False))

        def fill_message(message, *_):
            if not next(messages):
                return False
            message._obj.hWnd = window.window
            message._obj.message = windows_input.WM_INPUT
            message._obj.wParam = 1
            message._obj.lParam = 42
            return True

        def fill_input(_handle, _command, event, size, _header_size):
            event._obj.header.type = 1
            return size._obj.value

        with patch.object(windows_input.WINDOWS, 'PeekMessageW', side_effect=fill_message), \
                patch.object(windows_input.WINDOWS, 'GetRawInputData', side_effect=fill_input), \
                patch.object(windows_input.WINDOWS, 'DefWindowProcW') as default:
            self.assertEqual(window.poll(), 'keyboard')
            default.assert_called_once_with(123, windows_input.WM_INPUT, 1, 42)

    def test_reopens_only_after_exit_and_when_no_other_window_launched(self):
        process = Mock()
        process.wait.side_effect = [psutil.TimeoutExpired(1), 0]
        with patch('windows_autostart.chatgpt_pids', return_value=set()), patch('windows_autostart.launch') as launch:
            windows_autostart.try_reopen(process, lambda: True)
            self.assertEqual(process.wait.call_count, 2)
            launch.assert_called_once()
        process.wait.side_effect = None
        with patch('windows_autostart.chatgpt_pids', return_value={'200'}), patch('windows_autostart.launch') as launch:
            windows_autostart.try_reopen(process, lambda: True)
            launch.assert_not_called()

    def test_finishes_an_in_flight_reopen_when_automatic_loading_is_disabled(self):
        with patch('windows_autostart.chatgpt_pids', return_value=set()), \
                patch('windows_autostart.launch') as debug_launch, \
                patch('windows_autostart.launch_desktop') as normal_launch:
            windows_autostart.try_reopen(Mock(), lambda: False)
            normal_launch.assert_called_once_with(show=None)
            debug_launch.assert_not_called()

    def test_ignores_renderer_processes_and_other_installations(self):
        app = Path(r'C:\Program Files\WindowsApps\OpenAI.Codex\app\ChatGPT.exe')
        processes = [SimpleNamespace(pid=pid, info={'name': 'ChatGPT.exe'}) for pid in (100, 200, 300)]
        details = [
            SimpleNamespace(exe=lambda: str(app), cmdline=lambda: [str(app)]),
            SimpleNamespace(exe=lambda: str(app), cmdline=lambda: [str(app), '--type=renderer']),
            SimpleNamespace(exe=lambda: r'C:\Other\ChatGPT.exe'),
        ]
        with patch('windows_app.executable', return_value=app), \
                patch('psutil.process_iter', return_value=processes), \
                patch('psutil.Process', side_effect=details):
            self.assertEqual(windows_app.chatgpt_pids(), {'100'})

    def test_debug_port_requires_only_loopback_listeners_owned_by_chatgpt(self):
        ipv4 = listener('127.0.0.1', 100)
        ipv6 = listener('::1', 100)
        cases = (
            ([ipv4], True),
            ([ipv4, ipv6], True),
            ([ipv6], False),
            ([ipv4, listener('0.0.0.0', 100)], False),
            ([ipv4, listener('::1', 200)], False),
        )
        for listeners, expected in cases:
            with self.subTest(listeners=listeners), patch('psutil.net_connections', return_value=listeners):
                self.assertEqual(windows_app.owns_debug_listener(45678, {'100'}), expected)

    def test_monitor_lock_prevents_duplicate_workers_and_releases_on_close(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'monitor.lock'
            with path.open('a') as first, path.open('a') as second:
                monitor.lock_monitor(first)
                with self.assertRaises(OSError) as error:
                    monitor.lock_monitor(second)
                self.assertEqual(error.exception.errno, errno.EACCES)
            with path.open('a') as next_worker:
                monitor.lock_monitor(next_worker)
