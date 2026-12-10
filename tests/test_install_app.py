"""Check the optional app bundle without starting ChatGPT or touching user settings."""
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from install_app import BUNDLE_ID, BUNDLE_NAME, FILES, build_bundle, install


class InstallAppTest(unittest.TestCase):
    def test_build_bundle_with_monitor_runtime(self):
        with tempfile.TemporaryDirectory() as temp:
            bundle = Path(temp) / BUNDLE_NAME
            interpreter = Path('/example/User Files/.venv/bin/python')
            build_bundle(bundle, interpreter)
            contents = bundle / 'Contents'
            info = plistlib.loads((contents / 'Info.plist').read_bytes())
            launcher = contents / 'MacOS' / info['CFBundleExecutable']
            self.assertEqual(info['CFBundleIdentifier'], BUNDLE_ID)
            self.assertTrue(info['LSUIElement'])
            if sys.platform != 'win32':
                self.assertTrue(launcher.stat().st_mode & 0o111)
                subprocess.run(['/bin/bash', '-n', str(launcher)], check=True)
            self.assertIn(' -B -u ', launcher.read_text())
            for name in FILES:
                self.assertTrue((contents / 'Resources' / name).is_file())
            self.assertEqual((contents / 'Resources' / 'python-path').read_text().strip(), str(interpreter))

    def test_preserves_an_unrelated_app_at_the_destination(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            info = directory / BUNDLE_NAME / 'Contents' / 'Info.plist'
            info.parent.mkdir(parents=True)
            info.write_bytes(plistlib.dumps({'CFBundleIdentifier': 'example.other-app'}))
            with patch('install_app.subprocess.run') as run:
                with self.assertRaises(FileExistsError):
                    install(directory, Path('/example/python'))
            run.assert_not_called()
            self.assertEqual(plistlib.loads(info.read_bytes())['CFBundleIdentifier'], 'example.other-app')
