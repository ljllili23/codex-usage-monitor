ObjC.import('AppKit');
ObjC.import('CoreGraphics');

function run([pid, path, observedAt, deadline, readyAt, readyKeyCount]) {
    const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(Number(pid));
    if (app.isNil() || ObjC.unwrap(app.bundleURL?.path) !== path) {
        return 'gone';
    }

    const elapsed = (Date.now() - Number(observedAt)) / 1000;
    if (elapsed < 0) return 'gone';
    if (!app.finishedLaunching) return 'starting';
    if (!app.active) return 'background';
    if (Date.now() >= Number(deadline)) return 'expired';
    // Ignore keys pressed before ChatGPT finished launching and became active.
    const eventAge = type => $.CGEventSourceSecondsSinceLastEventType(0, type);
    const keyCount = $.CGEventSourceCounterForEventType(0, 10);
    const readyMs = Number(readyAt || 0);
    if (!readyMs) {
        if (eventAge(10) < 0.8 || [1, 3, 22, 25].some(type => eventAge(type) < 1.2)) {
            return `settling:${Date.now()}:${keyCount}`;
        }
        console.log('codex-monitor-requesting-quit');
        return app.terminate ? 'sent' : 'declined';
    }
    const deltaKeys = keyCount - Number(readyKeyCount || 0);
    if (deltaKeys >= 2) return 'typing';
    const pointerIdle = Math.max(Math.min((Date.now() - readyMs) / 1000, 1.5), 0.8);
    if (eventAge(10) < 0.8 || [1, 3, 22, 25].some(type => eventAge(type) < pointerIdle)) {
        return 'pointer';
    }
    console.log('codex-monitor-requesting-quit');
    return app.terminate ? 'sent' : 'declined';
}
