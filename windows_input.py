"""Observe window state and distinguish interaction from pointer movement."""
import ctypes
from ctypes import wintypes


WINDOWS = ctypes.WinDLL('user32', use_last_error=True)
WINDOWS.GetForegroundWindow.restype = wintypes.HWND
WINDOWS.GetWindowThreadProcessId.argtypes = (wintypes.HWND, ctypes.POINTER(wintypes.DWORD))
WINDOWS.GetWindow.argtypes = (wintypes.HWND, wintypes.UINT)
WINDOWS.GetWindow.restype = wintypes.HWND
WINDOWS.IsWindowVisible.argtypes = (wintypes.HWND,)
WINDOW_VISITOR = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
WINDOWS.EnumWindows.argtypes = (WINDOW_VISITOR, wintypes.LPARAM)
DWM = ctypes.WinDLL('dwmapi')
DWM.DwmGetWindowAttribute.argtypes = (wintypes.HWND, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD)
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


class WindowPlacement(ctypes.Structure):
    _fields_ = [
        ('size', wintypes.UINT), ('flags', wintypes.UINT), ('show', wintypes.UINT),
        ('minimum', wintypes.POINT), ('maximum', wintypes.POINT), ('normal', wintypes.RECT),
    ]


WINDOWS.GetWindowPlacement.argtypes = (wintypes.HWND, ctypes.POINTER(WindowPlacement))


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


def foreground_pid():
    pid = wintypes.DWORD()
    WINDOWS.GetWindowThreadProcessId(WINDOWS.GetForegroundWindow(), ctypes.byref(pid))
    return str(pid.value)


def visible_window(pid):
    window = None

    @WINDOW_VISITOR
    def visit(hwnd, _):
        nonlocal window
        owner = wintypes.DWORD()
        WINDOWS.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if (owner.value != pid or not WINDOWS.IsWindowVisible(hwnd)
                or WINDOWS.GetWindow(hwnd, 4)):  # GW_OWNER
            return True
        placement = WindowPlacement(ctypes.sizeof(WindowPlacement))
        cloaked = wintypes.DWORD()
        if (not WINDOWS.GetWindowPlacement(hwnd, ctypes.byref(placement))
                or placement.normal.right - placement.normal.left < 200
                or placement.normal.bottom - placement.normal.top < 100
                or DWM.DwmGetWindowAttribute(hwnd, 14, ctypes.byref(cloaked), ctypes.sizeof(cloaked))
                or cloaked.value):
            return True
        window = (hwnd, placement.show == 2)  # SW_SHOWMINIMIZED
        return False

    WINDOWS.EnumWindows(visit, 0)
    return window
