"""Check input and request the desktop app's normal Ctrl+Q action."""
import ctypes
from ctypes import wintypes


WINDOWS = ctypes.WinDLL('user32', use_last_error=True)
WINDOWS.GetForegroundWindow.restype = wintypes.HWND
WINDOWS.GetWindowThreadProcessId.argtypes = (wintypes.HWND, ctypes.POINTER(wintypes.DWORD))
WINDOWS.GetAsyncKeyState.argtypes = (ctypes.c_int,)
WINDOWS.GetAsyncKeyState.restype = ctypes.c_short


class LastInput(ctypes.Structure):
    _fields_ = [('size', wintypes.UINT), ('tick', wintypes.DWORD)]


class KeyInput(ctypes.Structure):
    _fields_ = [
        ('key', wintypes.WORD), ('scan', wintypes.WORD), ('flags', wintypes.DWORD),
        ('time', wintypes.DWORD), ('extra', wintypes.WPARAM),
    ]


class MouseInput(ctypes.Structure):
    _fields_ = [
        ('x', wintypes.LONG), ('y', wintypes.LONG), ('data', wintypes.DWORD),
        ('flags', wintypes.DWORD), ('time', wintypes.DWORD), ('extra', wintypes.WPARAM),
    ]


class InputData(ctypes.Union):
    _fields_ = [('key', KeyInput), ('mouse', MouseInput)]


class Input(ctypes.Structure):
    _fields_ = [('type', wintypes.DWORD), ('data', InputData)]


WINDOWS.SendInput.argtypes = (wintypes.UINT, ctypes.POINTER(Input), ctypes.c_int)
WINDOWS.SendInput.restype = wintypes.UINT


def last_input():
    info = LastInput(ctypes.sizeof(LastInput))
    if not WINDOWS.GetLastInputInfo(ctypes.byref(info)):
        raise ctypes.WinError(ctypes.get_last_error())
    return info.tick


def foreground_pid():
    pid = wintypes.DWORD()
    WINDOWS.GetWindowThreadProcessId(WINDOWS.GetForegroundWindow(), ctypes.byref(pid))
    return str(pid.value)


def request_quit(pid, input_tick):
    def event(key, release=False):
        return Input(1, InputData(key=KeyInput(key, 0, 2 if release else 0)))

    ctrl, q = 0x11, 0x51
    keys = (Input * 4)(event(ctrl), event(q), event(q, True), event(ctrl, True))
    held_keys = (0x01, 0x02, 0x04, 0x10, ctrl, 0x12, 0x5b, 0x5c)
    if any(WINDOWS.GetAsyncKeyState(key) < 0 for key in held_keys):
        return False
    if last_input() != input_tick or foreground_pid() != pid:
        return False
    sent = WINDOWS.SendInput(len(keys), keys, ctypes.sizeof(Input))
    if 0 < sent < len(keys):
        release = (Input * 2)(event(q, True), event(ctrl, True))
        WINDOWS.SendInput(len(release), release, ctypes.sizeof(Input))
    return sent == len(keys)
