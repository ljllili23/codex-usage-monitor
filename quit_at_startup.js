ObjC.import('AppKit');
ObjC.import('CoreGraphics');

function run([pid, path, observedAt, deadline]) {
    const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(Number(pid));
    if (app.isNil() || ObjC.unwrap(app.bundleURL?.path) !== path) {
        return 'gone';
    }

    const elapsed = (Date.now() - Number(observedAt)) / 1000;
    if (elapsed < 0) return 'gone';
    // Ignore releases from the Dock click and modifier changes during startup.
    const input = [1, 3, 10, 22, 25]; // Mouse down, key down and wheel events.
    if (input.some(type => $.CGEventSourceSecondsSinceLastEventType(0, type) < elapsed - 0.5)) {
        return 'input';
    }
    if (!app.finishedLaunching) return 'starting';
    if (!app.active) return 'background';
    if (Date.now() >= Number(deadline)) return 'expired';
    console.log('codex-monitor-requesting-quit');
    return app.terminate ? 'sent' : 'declined';
}
