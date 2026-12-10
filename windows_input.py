"""Check input and request the desktop app's normal Ctrl+Q action."""
import ctypes
from ctypes import wintypes


WINDOWS = ctypes.WinDLL('user32', use_last_error=True)
WINDOWS.GetForegroundWindow.restype = wintypes.HWND
WINDOWS.GetWindowThreadProcessId.argtypes = (wintypes.HWND, ctypes.POINTER(wintypes.DWORD))
WINDOWS.GetAsyncKeyState.argtypes = (ctypes.c_int,)
WINDOWS.GetAsyncKeyState.restype = ctypes.c_short
WINDOWS.CreateWindowExW.argtypes = (
    wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.DWORD,
    ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
    wintypes.HWND, wintypes.HMENU, wintypes.HINSTANCE, wintypes.LPVOID,
)
WINDOWS.CreateWindowExW.restype = wintypes.HWND
WINDOWS.DestroyWindow.argtypes = (wintypes.HWND,)
WINDOWS.PeekMessageW.argtypes = (
    ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT, wintypes.UINT,
)
WINDOWS.DefWindowProcW.argtypes = (wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)
WINDOWS.DefWindowProcW.restype = wintypes.LPARAM
WINDOWS.GetRawInputData.argtypes = (
    wintypes.HANDLE, wintypes.UINT, wintypes.LPVOID, ctypes.POINTER(wintypes.UINT), wintypes.UINT,
)
WINDOWS.GetRawInputData.restype = wintypes.UINT

WM_INPUT = 0x00ff
RID_INPUT = 0x10000003
RIDEV_REMOVE = 0x0001
RIDEV_INPUTSINK = 0x0100
RI_KEY_BREAK = 0x0001
MOUSE_BUTTON_DOWN_OR_WHEEL = 0x0d55


class RawDevice(ctypes.Structure):
    _fields_ = [
        ('page', wintypes.USHORT), ('usage', wintypes.USHORT),
        ('flags', wintypes.DWORD), ('window', wintypes.HWND),
    ]


class RawHeader(ctypes.Structure):
    _fields_ = [
        ('type', wintypes.DWORD), ('size', wintypes.DWORD),
        ('device', wintypes.HANDLE), ('parameter', wintypes.WPARAM),
    ]


class RawMouse(ctypes.Structure):
    _fields_ = [
        ('flags', wintypes.USHORT), ('buttons', wintypes.DWORD), ('raw_buttons', wintypes.DWORD),
        ('x', wintypes.LONG), ('y', wintypes.LONG), ('extra', wintypes.DWORD),
    ]


class RawKeyboard(ctypes.Structure):
    _fields_ = [
        ('scan', wintypes.USHORT), ('flags', wintypes.USHORT), ('reserved', wintypes.USHORT),
        ('virtual_key', wintypes.USHORT), ('message', wintypes.UINT), ('extra', wintypes.DWORD),
    ]


class RawData(ctypes.Union):
    _fields_ = [('mouse', RawMouse), ('keyboard', RawKeyboard)]


class RawInput(ctypes.Structure):
    _fields_ = [('header', RawHeader), ('data', RawData)]


WINDOWS.RegisterRawInputDevices.argtypes = (
    ctypes.POINTER(RawDevice), wintypes.UINT, wintypes.UINT,
)


def engagement(event):
    # Only classify an action. The observer never reads key codes or retains input.
    if event.header.type == 1 and not event.data.keyboard.flags & RI_KEY_BREAK:
        return 'keyboard'
    if event.header.type == 0 and event.data.mouse.buttons & MOUSE_BUTTON_DOWN_OR_WHEEL:
        return 'pointer'
    return None


class StartupInput:
    """Observe action types for the duration of a fresh desktop launch."""

    def __enter__(self):
        self.window = WINDOWS.CreateWindowExW(0, 'Static', '', 0, 0, 0, 0, 0, -3, None, None, None)
        if not self.window:
            raise ctypes.WinError(ctypes.get_last_error())
        if not self.register(RIDEV_INPUTSINK, self.window):
            error = ctypes.WinError(ctypes.get_last_error())
            WINDOWS.DestroyWindow(self.window)
            raise error
        return self

    def __exit__(self, *_):
        self.register(RIDEV_REMOVE, None)
        WINDOWS.DestroyWindow(self.window)

    @staticmethod
    def register(flags, window):
        devices = (RawDevice * 2)(RawDevice(1, 2, flags, window), RawDevice(1, 6, flags, window))
        return WINDOWS.RegisterRawInputDevices(devices, len(devices), ctypes.sizeof(RawDevice))

    def poll(self):
        activity = None
        message = wintypes.MSG()
        while WINDOWS.PeekMessageW(ctypes.byref(message), self.window, WM_INPUT, WM_INPUT, 1):
            event = RawInput()
            size = wintypes.UINT(ctypes.sizeof(event))
            try:
                read = WINDOWS.GetRawInputData(message.lParam, RID_INPUT, ctypes.byref(event),
                                               ctypes.byref(size), ctypes.sizeof(RawHeader))
                if read == 0xffffffff:
                    raise ctypes.WinError(ctypes.get_last_error())
                action = engagement(event)
                if action == 'keyboard' or activity is None:
                    activity = action
            finally:
                WINDOWS.DefWindowProcW(message.hWnd, message.message, message.wParam, message.lParam)
        return activity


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
