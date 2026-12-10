"""Request a normal shutdown of one newly launched app using Restart Manager."""
import ctypes
from ctypes import wintypes


class ProcessIdentity(ctypes.Structure):
    _fields_ = [('pid', wintypes.DWORD), ('creation', wintypes.FILETIME)]


class AppInfo(ctypes.Structure):
    _fields_ = [
        ('process', ProcessIdentity), ('name', wintypes.WCHAR * 256), ('service', wintypes.WCHAR * 64),
        ('type', ctypes.c_int), ('status', wintypes.DWORD), ('session', wintypes.DWORD),
        ('restartable', wintypes.BOOL),
    ]


KERNEL = ctypes.WinDLL('kernel32', use_last_error=True)
KERNEL.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
KERNEL.OpenProcess.restype = wintypes.HANDLE
KERNEL.CloseHandle.argtypes = (wintypes.HANDLE,)
FILETIME_POINTER = ctypes.POINTER(wintypes.FILETIME)
KERNEL.GetProcessTimes.argtypes = (wintypes.HANDLE,) + (FILETIME_POINTER,) * 4

MANAGER = ctypes.WinDLL('Rstrtmgr')
MANAGER.RmStartSession.argtypes = (ctypes.POINTER(wintypes.DWORD), wintypes.DWORD, wintypes.LPWSTR)
MANAGER.RmRegisterResources.argtypes = (
    wintypes.DWORD, wintypes.UINT, ctypes.c_void_p, wintypes.UINT, ctypes.POINTER(ProcessIdentity),
    wintypes.UINT, ctypes.c_void_p,
)
MANAGER.RmGetList.argtypes = (
    wintypes.DWORD, ctypes.POINTER(wintypes.UINT), ctypes.POINTER(wintypes.UINT),
    ctypes.POINTER(AppInfo), ctypes.POINTER(wintypes.DWORD),
)
MANAGER.RmShutdown.argtypes = (wintypes.DWORD, wintypes.DWORD, ctypes.c_void_p)
MANAGER.RmEndSession.argtypes = (wintypes.DWORD,)


def request_shutdown(pid, still_idle):
    """Allow only a clean shutdown of the exact registered process."""
    handle = KERNEL.OpenProcess(0x1000, False, pid)
    if not handle:
        return False
    try:
        creation = wintypes.FILETIME()
        exit_time, kernel_time, user_time = (wintypes.FILETIME() for _ in range(3))
        if not KERNEL.GetProcessTimes(handle, ctypes.byref(creation), ctypes.byref(exit_time),
                                       ctypes.byref(kernel_time), ctypes.byref(user_time)):
            return False
    finally:
        KERNEL.CloseHandle(handle)

    session = wintypes.DWORD()
    key = ctypes.create_unicode_buffer(33)
    if MANAGER.RmStartSession(ctypes.byref(session), 0, key):
        return False
    try:
        target = ProcessIdentity(pid, creation)
        if MANAGER.RmRegisterResources(session, 0, None, 1, ctypes.byref(target), 0, None):
            return False
        needed, count, reboot = wintypes.UINT(), wintypes.UINT(1), wintypes.DWORD()
        application = AppInfo()
        if MANAGER.RmGetList(session, ctypes.byref(needed), ctypes.byref(count),
                             ctypes.byref(application), ctypes.byref(reboot)):
            return False
        if (count.value != 1 or reboot.value or application.service
                or bytes(application.process) != bytes(target)):
            return False
        if not still_idle():
            return None
        return MANAGER.RmShutdown(session, 0, None) == 0
    finally:
        MANAGER.RmEndSession(session)
