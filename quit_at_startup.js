ObjC.import('AppKit');
ObjC.import('CoreGraphics');

function run([pid, path, observedAt, deadline]) {
    const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(Number(pid));
    if (app.isNil() || ObjC.unwrap(app.bundleURL?.path) !== path) {
        return 'gone';
    }

    const elapsed = (Date.now() - Number(observedAt)) / 1000;
    if (elapsed < 0) return 'gone';
    if (!app.finishedLaunching) return 'starting';
    if (!app.active) return 'background';
    if (Date.now() >= Number(deadline)) return 'expired';
    // A key press may have changed the draft. Let clicks and scrolling settle briefly.
    const eventAge = type => $.CGEventSourceSecondsSinceLastEventType(0, type);
    if (eventAge(10) < elapsed - 0.5) return 'typing';
    const pointerIdle = Math.min(elapsed - 0.5, 1.5);
    if ([1, 3, 22, 25].some(type => eventAge(type) < pointerIdle)) return 'pointer';
    console.log('codex-monitor-requesting-quit');
    return app.terminate ? 'sent' : 'declined';
}
